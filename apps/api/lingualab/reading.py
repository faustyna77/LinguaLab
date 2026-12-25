"""Reading aloud: a passage from the user's material, a recording checked word by word, and model audio per word or sentence."""
import logging
import random
import re
from difflib import SequenceMatcher
from datetime import timedelta
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel
from sqlalchemy import select, func, delete
from sqlalchemy.orm import Session
from .ai import ai
from . import pronunciation
from .auth import identity
from .common import owned, quota_lock, read_limited, check_wav
from .config import settings
from .database import session
from .models import Chunk, Document, LiveListening, ReadingAttempt, ReadingPassage, now
from .scoring import words

log = logging.getLogger("lingualab")
router = APIRouter(prefix="/v1/readings", tags=["reading"])


class NewReading(BaseModel):
    document_id: str
    level: Literal["A1", "A2", "B1", "B2", "C1", "C2"] = "B1"
    accent: Literal["gb", "us"] = "gb"


def sentences_of(text: str) -> list[list[str]]:
    """The passage as sentences of display tokens; token numbers are global and stable, so clients can ask for audio by number."""
    return [part.split() for part in re.split(r"(?<=[.!?])\s+", text.strip()) if part.split()]


def bare(token: str) -> str:
    return re.sub(r"^\W+|\W+$", "", token)


def align(expected: list[str], heard: list[str]) -> list[dict]:
    """One entry per expected word. Matching words are kept first (so reading only the start of a text still marks it right),
    and what lies between two matches is paired up in order as mispronounced, the rest as missed."""
    result: list[dict] = []
    for tag, i1, i2, j1, j2 in SequenceMatcher(None, expected, heard, autojunk=False).get_opcodes():
        if tag == "equal":
            result += [{"type": "equal", "actual": heard[j], "at": j} for j in range(j1, j2)]
        elif tag in ("replace", "delete"):
            for offset, _ in enumerate(expected[i1:i2]):
                if j1 + offset < j2:
                    result.append({"type": "substitution", "actual": heard[j1 + offset], "at": j1 + offset})
                else:
                    result.append({"type": "deletion", "actual": ""})
    return result


def check(text: str, transcript: str, sounds: list[pronunciation.Sound] | None = None) -> dict:
    """Marks every token right or wrong by aligning what the student said with the passage.

    `sounds` holds the acoustic verdict per transcript word with its place in the recording."""
    tokens = [token for sentence in sentences_of(text) for token in sentence]
    spans = [words(token) for token in tokens]
    flat = [word for span in spans for word in span]
    if not flat:
        raise ValueError("Tekst nie zawiera słów")
    outcome = align(flat, words(transcript))
    marks = []
    cursor = 0
    for span in spans:
        if not span:
            marks.append({"status": "skip", "heard": ""})
            continue
        ops = outcome[cursor:cursor + len(span)]
        cursor += len(span)
        if all(op["type"] == "equal" for op in ops):
            verdicts = [sounds[op["at"]].needs_practice for op in ops] if sounds else [False]
            status = "mispronounced" if any(verdicts) else "unrated" if None in verdicts else "ok"
            marks.append({"status": status, "heard": ""})
        else:
            heard = " ".join(op["actual"] for op in ops if op["type"] == "substitution")
            marks.append({"status": "wrong" if heard else "missed", "heard": heard})
        spoken = [sounds[op["at"]] for op in ops if "at" in op] if sounds else []
        if spoken and all(sound.start is not None for sound in spoken):
            marks[-1] |= {"start": spoken[0].start, "end": spoken[-1].end}
    correct = sum(m["status"] in ("ok", "unrated") for m in marks)
    total = sum(m["status"] != "skip" for m in marks)
    return {"tokens": marks, "correct": correct, "total": total}


def view(passage: ReadingPassage, filename: str | None, attempt: ReadingAttempt | None = None, stats: tuple[int, float | None] = (0, None)):
    marks = attempt.result["tokens"] if attempt else None
    number, sentences = 0, []
    for index, tokens in enumerate(sentences_of(passage.text)):
        items = []
        for token in tokens:
            mark = marks[number] if marks and number < len(marks) else {"status": "idle", "heard": ""}
            items.append({"i": number, "text": token, **mark})
            number += 1
        sentences.append({"i": index, "tokens": items, "has_errors": any(t["status"] in ("wrong", "missed", "mispronounced") for t in items)})
    result = {"id": passage.id, "level": passage.level, "accent": passage.accent, "filename": filename,
        "created_at": passage.created_at.isoformat(), "sentences": sentences, "attempt": None,
        "attempt_count": stats[0], "best_accuracy": stats[1]}
    if attempt:
        result["attempt"] = {"id": attempt.id, "transcript": attempt.transcript, "accuracy": round(attempt.accuracy, 1),
            "assessment": attempt.result.get("assessment", "transcript"),
            "correct": attempt.result["correct"], "total": attempt.result["total"], "created_at": attempt.created_at.isoformat()}
    return result


def attempt_stats(db: Session, passage_id: str) -> tuple[int, float | None]:
    count, best = db.execute(select(func.count(ReadingAttempt.id), func.max(ReadingAttempt.accuracy))
        .where(ReadingAttempt.passage_id == passage_id)).one()
    return count, round(best, 1) if best is not None else None


def latest_attempt(db: Session, passage_id: str) -> ReadingAttempt | None:
    return db.scalar(select(ReadingAttempt).where(ReadingAttempt.passage_id == passage_id)
        .order_by(ReadingAttempt.created_at.desc()).limit(1))


def material_excerpt(db: Session, doc: Document) -> str:
    """A random stretch of the material, so a new passage is not the same every time."""
    chunks = list(db.scalars(select(Chunk).where(Chunk.document_id == doc.id).order_by(Chunk.position)))
    if not chunks:
        raise HTTPException(409, "Nie znaleziono treści dokumentu. Ponów przetwarzanie.")
    start = random.randrange(len(chunks))
    context = ""
    for chunk in chunks[start:] + chunks[:start]:
        if len(context) + len(chunk.content) > 2500 and context:
            break
        context += chunk.content + "\n"
    return context[:3000]


@router.post("", status_code=201)
def create(body: NewReading, user: str = Depends(identity), db: Session = Depends(session)):
    quota_lock(db, user)
    doc = owned(db, Document, body.document_id, user, lock=True)
    if doc.status != "ready":
        raise HTTPException(409, "Wybierz gotowy dokument.")
    today = db.scalar(select(func.count()).select_from(ReadingPassage).where(ReadingPassage.owner_id == user,
        ReadingPassage.created_at >= now() - timedelta(days=1)))
    if today >= settings().max_daily_readings:
        raise HTTPException(429, "Osiągnięto dzienny limit tekstów do czytania.")
    text = ai().passage(material_excerpt(db, doc), body.level)
    passage = ReadingPassage(owner_id=user, document_id=doc.id, level=body.level, accent=body.accent, text=text)
    db.add(passage)
    db.commit()
    return view(passage, doc.filename)


@router.get("")
def listing(user: str = Depends(identity), db: Session = Depends(session)):
    rows = db.execute(select(ReadingPassage, Document.filename, func.count(ReadingAttempt.id), func.max(ReadingAttempt.accuracy))
        .outerjoin(ReadingAttempt, ReadingAttempt.passage_id == ReadingPassage.id)
        .outerjoin(Document, Document.id == ReadingPassage.document_id)
        .where(ReadingPassage.owner_id == user).group_by(ReadingPassage.id, Document.filename)
        .order_by(ReadingPassage.created_at.desc()).limit(50))
    return [{"id": p.id, "filename": f, "level": p.level, "accent": p.accent, "created_at": p.created_at.isoformat(),
        "preview": " ".join(p.text.split()[:12]) + ("…" if len(p.text.split()) > 12 else ""),
        "attempt_count": n, "best_accuracy": round(best, 1) if best is not None else None} for p, f, n, best in rows]


def detail(db: Session, user: str, reading_id: str):
    passage = owned(db, ReadingPassage, reading_id, user)
    filename = db.scalar(select(Document.filename).where(Document.id == passage.document_id)) if passage.document_id else None
    return passage, filename


@router.get("/{reading_id}")
def get_reading(reading_id: str, user: str = Depends(identity), db: Session = Depends(session)):
    passage, filename = detail(db, user, reading_id)
    return view(passage, filename, latest_attempt(db, passage.id), attempt_stats(db, passage.id))


@router.delete("/{reading_id}", status_code=204)
def delete_reading(reading_id: str, user: str = Depends(identity), db: Session = Depends(session)):
    passage = owned(db, ReadingPassage, reading_id, user)
    db.execute(delete(ReadingAttempt).where(ReadingAttempt.passage_id == passage.id))
    db.delete(passage)
    db.commit()
    return Response(status_code=204)


async def recording(request: Request):
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind not in ("audio/wav", "audio/x-wav", "audio/wave"):
        raise HTTPException(415, "Nieobsługiwany format nagrania.")
    return check_wav(await read_limited(request, settings().max_turn_audio_bytes, "Nagranie jest zbyt długie. Czytaj krótszy fragment."))


async def live_piece(request: Request):
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind not in ("audio/wav", "audio/x-wav", "audio/wave"):
        raise HTTPException(415, "Nieobsługiwany format nagrania.")
    return check_wav(await read_limited(request, settings().max_live_audio_bytes, "Fragment nagrania jest zbyt długi."))


@router.post("/{reading_id}/listen")
def listen(reading_id: str, audio: bytes = Depends(live_piece), user: str = Depends(identity), db: Session = Depends(session)):
    """The words in a few seconds of sound, for highlighting while the student is still reading. Nothing but a counter is stored."""
    quota_lock(db, user)
    owned(db, ReadingPassage, reading_id, user)
    today = db.get(LiveListening, (user, now().date()))
    if today is None:
        today = LiveListening(owner_id=user, day=now().date(), requests=0)
        db.add(today)
    if today.requests >= settings().max_daily_live_requests:
        raise HTTPException(429, "Osiągnięto dzienny limit podświetlania na żywo.")
    today.requests += 1
    db.commit()  # releases the lock and the connection before the slow part
    return {"text": " ".join(ai().transcribe(audio).split())[:1000]}


@router.post("/{reading_id}/attempts", status_code=201)
def attempt(reading_id: str, audio: bytes = Depends(recording), user: str = Depends(identity), db: Session = Depends(session)):
    quota_lock(db, user)
    passage, filename = detail(db, user, reading_id)
    today = db.scalar(select(func.count()).select_from(ReadingAttempt).where(ReadingAttempt.owner_id == user,
        ReadingAttempt.created_at >= now() - timedelta(days=1)))
    if today >= settings().max_daily_reading_attempts:
        raise HTTPException(429, "Osiągnięto dzienny limit sprawdzeń czytania.")
    transcript = " ".join(ai().transcribe(audio).split())[:3000]
    if not words(transcript):
        raise HTTPException(422, "Nie usłyszeliśmy czytania. Mów bliżej mikrofonu i spróbuj ponownie.")
    # The recogniser forgives bad pronunciation, so the sounds of the recognised words are checked separately.
    sounds = None
    if settings().pronunciation_check and settings().provider("stt") != "mock":
        try:
            sounds = pronunciation.assess(audio, words(transcript), passage.accent)
        except pronunciation.Unavailable as exc:
            log.warning("Reading scored from transcript only: %s", exc)
    result = {**check(passage.text, transcript, sounds), "assessment": "pronunciation" if sounds else "transcript"}
    row = ReadingAttempt(passage_id=passage.id, owner_id=user, transcript=transcript, result=result,
        accuracy=round(result["correct"] / max(1, result["total"]) * 100, 1))
    db.add(row)
    db.commit()
    return view(passage, filename, row, attempt_stats(db, passage.id))


@router.get("/{reading_id}/audio")
def model_audio(reading_id: str, word: int | None = Query(None, ge=0), sentence: int | None = Query(None, ge=0),
        user: str = Depends(identity), db: Session = Depends(session)):
    """Reference pronunciation of one word or one sentence — only text of the user's own passage can be spoken."""
    if (word is None) == (sentence is None):
        raise HTTPException(422, "Podaj dokładnie jedno: słowo albo zdanie.")
    passage = owned(db, ReadingPassage, reading_id, user)
    parts = sentences_of(passage.text)
    if sentence is not None:
        if sentence >= len(parts):
            raise HTTPException(404, "Nie znaleziono zasobu.")
        text = " ".join(parts[sentence])
    else:
        tokens = [token for part in parts for token in part]
        text = bare(tokens[word]) if word < len(tokens) else ""
        if not text:
            raise HTTPException(404, "Nie znaleziono zasobu.")
    content, mime = ai().audio(text, passage.accent)
    return Response(content, media_type=mime, headers={"Cache-Control": "private, max-age=86400"})
