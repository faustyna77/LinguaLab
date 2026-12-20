"""Vocabulary: AI-extracted word lists, Leitner spaced repetition and four exercise modes."""
import logging
import random
import re
from datetime import timedelta
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.orm import Session
from .ai import ai
from .auth import identity
from .common import owned, quota_lock
from .config import settings
from .database import session
from .models import Chunk, Document, VocabItem, now
from .scoring import words

log = logging.getLogger("lingualab")
router = APIRouter(prefix="/v1/vocab", tags=["vocabulary"])
# Leitner boxes: days until the next review after a correct answer from the given box.
INTERVAL_DAYS = [1, 3, 7, 14, 30, 60]
LEARNED_BOX = 3
PASS_SCORE = 70
Direction = Literal["en-pl", "pl-en"]


def key_of(term: str) -> str:
    return " ".join(words(term))[:80]


def view(item: VocabItem):
    return {"id": item.id, "term": item.term, "translation": item.translation, "example": item.example,
        "example_pl": item.example_pl, "document_id": item.document_id, "box": item.box,
        "learned": item.box >= LEARNED_BOX, "due": item.due_at <= now(), "due_at": item.due_at.isoformat(),
        "correct_count": item.correct_count, "wrong_count": item.wrong_count}


def apply_review(item: VocabItem, correct: bool):
    moment = now()
    if correct:
        item.due_at = moment + timedelta(days=INTERVAL_DAYS[min(item.box, len(INTERVAL_DAYS) - 1)])
        item.box = min(item.box + 1, 5)
        item.correct_count += 1
    else:
        item.box, item.due_at = 0, moment
        item.wrong_count += 1
    item.last_reviewed_at = moment


def counts(db: Session, user: str):
    moment = now()
    total, due, learned = db.execute(select(func.count(VocabItem.id),
        func.count(VocabItem.id).filter(VocabItem.due_at <= moment),
        func.count(VocabItem.id).filter(VocabItem.box >= LEARNED_BOX)).where(VocabItem.owner_id == user)).one()
    return {"total": total, "due": due, "learned": learned}


class ExtractRequest(BaseModel):
    document_id: str
    count: int = Field(default=12, ge=3, le=20)
    level: Literal["A1", "A2", "B1", "B2", "C1", "C2"] = "B1"


def clean(value, limit: int) -> str:
    return " ".join(str(value or "").split())[:limit].strip()


@router.post("/extract", status_code=201)
def extract(body: ExtractRequest, user: str = Depends(identity), db: Session = Depends(session)):
    quota_lock(db, user)
    cfg = settings()
    doc = owned(db, Document, body.document_id, user)
    if doc.status != "ready":
        raise HTTPException(409, "Wybierz gotowy dokument.")
    total = counts(db, user)["total"]
    today = db.scalar(select(func.count()).select_from(VocabItem).where(VocabItem.owner_id == user,
        VocabItem.created_at >= now() - timedelta(days=1)))
    if total >= cfg.max_vocab_items or today >= cfg.max_daily_vocab_items:
        raise HTTPException(429, "Osiągnięto limit słówek. Usuń część lub wróć jutro.")
    context = ""
    for chunk in db.scalars(select(Chunk).where(Chunk.document_id == doc.id).order_by(Chunk.position)):
        if len(context) + len(chunk.content) > 6000:
            break
        context += chunk.content + "\n"
    if not context.strip():
        raise HTTPException(409, "Nie znaleziono treści dokumentu. Ponów przetwarzanie.")
    existing = {k for (k,) in db.execute(select(VocabItem.term_key).where(VocabItem.owner_id == user))}
    known = list(db.scalars(select(VocabItem.term).where(VocabItem.owner_id == user)
        .order_by(VocabItem.created_at.desc()).limit(80)))
    created = []
    for raw in ai().vocabulary(context, body.count, body.level, known):
        if not isinstance(raw, dict):
            continue
        term, translation = clean(raw.get("term"), 80), clean(raw.get("translation"), 160)
        example, example_pl = clean(raw.get("example"), 300), clean(raw.get("example_pl"), 300)
        key = key_of(term)
        if not (term and translation and example and example_pl and key) or key in existing:
            continue
        if len(created) >= min(body.count, cfg.max_vocab_items - total, cfg.max_daily_vocab_items - today):
            break
        existing.add(key)
        item = VocabItem(owner_id=user, document_id=doc.id, term=term, term_key=key, translation=translation,
            example=example, example_pl=example_pl)
        db.add(item)
        created.append(item)
    db.commit()
    return {"created": [view(i) for i in created], "requested": body.count, **counts(db, user)}


@router.get("")
def list_items(document_id: str | None = None, user: str = Depends(identity), db: Session = Depends(session)):
    query = select(VocabItem).where(VocabItem.owner_id == user)
    if document_id:
        query = query.where(VocabItem.document_id == document_id)
    items = db.scalars(query.order_by(VocabItem.created_at.desc(), VocabItem.term).limit(1000))
    return {"items": [view(i) for i in items], **counts(db, user)}


@router.get("/stats")
def stats(user: str = Depends(identity), db: Session = Depends(session)):
    return counts(db, user)


@router.delete("/{item_id}", status_code=204)
def delete_item(item_id: str, user: str = Depends(identity), db: Session = Depends(session)):
    db.delete(owned(db, VocabItem, item_id, user))
    db.commit()
    return Response(status_code=204)


class SessionRequest(BaseModel):
    mode: Literal["flashcards", "quiz", "cloze", "translate"]
    direction: Direction | Literal["mixed"] = "mixed"
    limit: int = Field(default=10, ge=3, le=20)
    document_id: str | None = None


def blank(example: str, term: str) -> str | None:
    pattern = re.compile(r"(?<!\w)" + r"\s+".join(re.escape(part) for part in term.split()) + r"(?!\w)", re.IGNORECASE)
    return pattern.sub("_____", example, count=1) if pattern.search(example) else None


@router.post("/session")
def new_session(body: SessionRequest, user: str = Depends(identity), db: Session = Depends(session)):
    query = select(VocabItem).where(VocabItem.owner_id == user)
    if body.document_id:
        query = query.where(VocabItem.document_id == body.document_id)
    pool = list(db.scalars(query.order_by(VocabItem.due_at, VocabItem.box)))
    if body.mode == "cloze":
        pool = [i for i in pool if blank(i.example, i.term)]
    if not pool:
        raise HTTPException(409, "Najpierw dodaj słówka z materiału.")
    if body.mode == "quiz" and len(pool) < 2:
        raise HTTPException(409, "Quiz potrzebuje co najmniej 2 słówek.")
    moment, chosen = now(), pool[:body.limit]
    random.shuffle(chosen)
    everything = list(db.scalars(select(VocabItem).where(VocabItem.owner_id == user)))
    exercises = []
    for item in chosen:
        direction = random.choice(["en-pl", "pl-en"]) if body.direction == "mixed" else body.direction
        base = {"id": item.id, "mode": body.mode, "direction": direction, "due": item.due_at <= moment}
        if body.mode == "flashcards":
            front, back = (item.term, item.translation) if direction == "en-pl" else (item.translation, item.term)
            exercises.append({**base, "prompt": front, "answer": back, "example": item.example,
                "example_pl": item.example_pl, "speak": item.term})
        elif body.mode == "quiz":
            pick = (lambda i: i.translation) if direction == "en-pl" else (lambda i: i.term)
            correct = pick(item)
            others = list({pick(o) for o in everything if o.id != item.id and pick(o).lower() != correct.lower()})
            options = random.sample(others, min(3, len(others))) + [correct]
            random.shuffle(options)
            exercises.append({**base, "prompt": item.term if direction == "en-pl" else item.translation,
                "options": options})
        elif body.mode == "cloze":
            exercises.append({**base, "direction": "pl-en", "prompt": blank(item.example, item.term),
                "hint": item.translation, "hint_pl": item.example_pl})
        else:
            exercises.append({**base, "prompt": item.example if direction == "en-pl" else item.example_pl,
                "focus": item.term if direction == "en-pl" else item.translation})
    return {"mode": body.mode, "exercises": exercises, **counts(db, user)}


def within_one_edit(a: str, b: str) -> bool:
    if a == b:
        return True
    if abs(len(a) - len(b)) > 1:
        return False
    if len(a) > len(b):
        a, b = b, a
    i = 0
    while i < len(a) and a[i] == b[i]:
        i += 1
    return a[i + 1:] == b[i + 1:] if len(a) == len(b) else a[i:] == b[i + 1:]


def check_text(answer: str, expected: str):
    """Returns (correct, close): one typo is forgiven for terms of five or more characters."""
    given, wanted = key_of(answer), key_of(expected)
    if given == wanted:
        return True, False
    close = len(wanted) >= 5 and within_one_edit(given, wanted)
    return close, close


class ReviewRequest(BaseModel):
    known: bool


@router.post("/{item_id}/review")
def review(item_id: str, body: ReviewRequest, user: str = Depends(identity), db: Session = Depends(session)):
    item = owned(db, VocabItem, item_id, user, lock=True)
    apply_review(item, body.known)
    db.commit()
    return view(item)


class AnswerRequest(BaseModel):
    mode: Literal["quiz", "cloze", "translate"]
    direction: Direction = "en-pl"
    answer: str = Field(min_length=1, max_length=500)
    language: Literal["pl", "en"] = "pl"


@router.post("/{item_id}/answer")
def answer(item_id: str, body: AnswerRequest, user: str = Depends(identity), db: Session = Depends(session)):
    quota_lock(db, user)
    item = owned(db, VocabItem, item_id, user, lock=True)
    result = {}
    if body.mode == "quiz":
        expected = item.translation if body.direction == "en-pl" else item.term
        correct = key_of(body.answer) == key_of(expected)
        result = {"expected": expected}
    elif body.mode == "cloze":
        expected = item.term
        correct, close = check_text(body.answer, expected)
        result = {"expected": expected, "close": close and key_of(body.answer) != key_of(expected)}
    else:
        reference = item.example_pl if body.direction == "en-pl" else item.example
        source = item.example if body.direction == "en-pl" else item.example_pl
        try:
            verdict = ai().judge_translation(source, reference, body.answer, body.direction, body.language)
        except Exception as exc:
            log.warning("Translation judge unavailable: %s", type(exc).__name__)
            raise HTTPException(503, "Ocena tłumaczenia jest chwilowo niedostępna. Spróbuj ponownie.") from None
        correct = verdict["score"] >= PASS_SCORE
        result = {"expected": reference, "score": verdict["score"], "feedback": verdict["feedback"],
            "better": verdict["better"]}
    apply_review(item, correct)
    db.commit()
    return {"correct": correct, **result, "example": item.example, "example_pl": item.example_pl,
        "item": view(item)}


@router.get("/{item_id}/audio")
def audio(item_id: str, accent: Literal["gb", "us"] = "gb", user: str = Depends(identity),
        db: Session = Depends(session)):
    item = owned(db, VocabItem, item_id, user)
    content, mime = ai().audio(item.term, accent)
    return Response(content, media_type=mime)
