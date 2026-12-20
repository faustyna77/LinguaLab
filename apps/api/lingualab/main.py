from collections import Counter
from datetime import timedelta
from hashlib import sha256
from typing import Literal
from uuid import uuid4
import logging
import os
import jwt
from fastapi import FastAPI, Depends, HTTPException, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import select, func, delete
from sqlalchemy.orm import Session
from .config import settings
from .database import session
from .auth import identity
from .models import Document, Chunk, Dictation, Attempt, Conversation, ConversationTurn, now
from .extraction import suffix, extract
from .storage import storage
from .vectors import vectors
from .ai import ai
from .cloudflare_ai import ProviderUnavailable
from .scoring import score

log = logging.getLogger("lingualab")
app = FastAPI(title="LinguaLab AI", version="0.1.0")
# Settings are validated when serving requests; importing OpenAPI never needs secrets.
app.add_middleware(CORSMiddleware, allow_origins=os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(","),
    allow_credentials=False, allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"])


@app.middleware("http")
async def security_headers(request: Request, call_next):
    length = request.headers.get("content-length", "0")
    if length.isdigit() and int(length) > 11 * 1024 * 1024:
        return Response(status_code=413)
    if request.headers.get("content-type", "").startswith("application/json"):
        body = bytearray()
        async for part in request.stream():
            body.extend(part)
            if len(body) > 65536:
                return Response(status_code=413)
        request._body = bytes(body)
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    return response


@app.exception_handler(ProviderUnavailable)
async def ai_unavailable(request: Request, exc: ProviderUnavailable):
    from fastapi.responses import JSONResponse
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(Exception)
async def service_error(request: Request, exc: Exception):
    log.error("Unhandled service failure: %s", type(exc).__name__)
    from fastapi.responses import JSONResponse
    return JSONResponse(status_code=503, content={"detail": "Usługa jest chwilowo niedostępna. Spróbuj ponownie."})


@app.get("/health")
def health():
    return {"status": "ok"}


class LocalLogin(BaseModel):
    email: str = Field(min_length=3, max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


@app.post("/v1/local-session")
def local_session(body: LocalLogin):
    cfg = settings()
    if cfg.auth_mode != "local":
        raise HTTPException(404)
    # This is explicitly a local test identity selector, not password authentication.
    token = jwt.encode({"sub": "local-"+sha256(body.email.lower().encode()).hexdigest()[:32],
        "iss": "lingualab-local", "aud": "lingualab-local", "exp": now()+timedelta(hours=8)},
        cfg.local_auth_secret, algorithm="HS256")
    return {"access_token": token, "mode": "local-test-only"}


def doc_view(doc: Document):
    return {"id": doc.id, "filename": doc.filename, "size_bytes": doc.size_bytes,
        "status": doc.status, "error": doc.error, "created_at": doc.created_at.isoformat()}


def owned(db: Session, model, item_id: str, user: str, lock=False):
    query = select(model).where(model.id == item_id, model.owner_id == user)
    if lock:
        query = query.with_for_update()
    item = db.scalar(query)
    if item is None:
        raise HTTPException(404, "Nie znaleziono zasobu.")
    return item


def quota_lock(db: Session, user: str):
    if db.bind.dialect.name == "postgresql":
        # Serializes per-account quota checks across serverless instances.
        from sqlalchemy import text
        key = int.from_bytes(sha256(user.encode()).digest()[:8], signed=True)
        db.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": key})


class UploadRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    size_bytes: int = Field(gt=0)


@app.get("/v1/documents")
def list_documents(user: str = Depends(identity), db: Session = Depends(session)):
    return [doc_view(d) for d in db.scalars(select(Document).where(Document.owner_id == user).order_by(Document.created_at.desc()))]


@app.post("/v1/documents", status_code=201)
def create_document(body: UploadRequest, user: str = Depends(identity), db: Session = Depends(session)):
    cfg = settings()
    try:
        suffix(body.filename)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None
    if body.size_bytes > cfg.max_upload_bytes:
        raise HTTPException(413, "Plik przekracza limit rozmiaru.")
    quota_lock(db, user)
    count = db.scalar(select(func.count()).select_from(Document).where(Document.owner_id == user))
    if count >= cfg.max_documents:
        raise HTTPException(409, "Osiągnięto limit dokumentów. Usuń niepotrzebne materiały.")
    key = f"{sha256(user.encode()).hexdigest()}/{uuid4()}"
    doc = Document(owner_id=user, filename=body.filename, size_bytes=body.size_bytes, object_key=key)
    upload = storage().upload(key)
    db.add(doc)
    db.commit()
    return {**doc_view(doc), **upload, "max_upload_bytes": cfg.max_upload_bytes}


@app.put("/v1/local-upload/{key:path}", status_code=204)
async def local_upload(key: str, request: Request, user: str = Depends(identity), db: Session = Depends(session)):
    if settings().storage_mode != "local":
        raise HTTPException(404)
    doc = db.scalar(select(Document).where(Document.object_key == key, Document.owner_id == user))
    if not doc or doc.status not in ("uploaded", "error"):
        raise HTTPException(404)
    content = bytearray()
    async for part in request.stream():
        content.extend(part)
        if len(content) > settings().max_upload_bytes:
            raise HTTPException(413, "Plik przekracza limit rozmiaru.")
    if len(content) != doc.size_bytes:
        raise HTTPException(422, "Rozmiar pliku nie zgadza się z deklaracją.")
    target = storage().path(key)
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(content)
    return Response(status_code=204)


@app.post("/v1/documents/{document_id}/process")
def process_document(document_id: str, reindex: bool = False, user: str = Depends(identity), db: Session = Depends(session)):
    doc = owned(db, Document, document_id, user, lock=True)
    if doc.status == "ready" and not reindex:
        return doc_view(doc)
    if doc.status == "deleting":
        raise HTTPException(409, "Dokument jest usuwany.")
    updated = doc.updated_at
    if updated.tzinfo is None:
        updated = updated.replace(tzinfo=now().tzinfo)
    if doc.status == "processing" and updated > now()-timedelta(minutes=5):
        raise HTTPException(409, "Dokument jest przetwarzany. Odśwież jego stan.")
    doc.status, doc.error, doc.updated_at = "processing", None, now()
    db.commit()
    try:
        content = storage().read(doc.object_key)
        if len(content) != doc.size_bytes:
            raise ValueError("Rozmiar przesłanego pliku nie zgadza się z deklaracją.")
        texts = extract(doc.filename, content)
        embeddings = ai().embed(texts)
        # Reacquire the row after IO. Deletion or competing retry must not resurrect the document.
        db.expire_all()
        doc = owned(db, Document, document_id, user, lock=True)
        if doc.status != "processing":
            raise HTTPException(409, "Stan dokumentu zmienił się podczas przetwarzania.")
        db.execute(delete(Chunk).where(Chunk.document_id == doc.id))
        chunks = [Chunk(id=str(uuid4()), document_id=doc.id, position=i, content=t) for i, t in enumerate(texts)]
        db.add_all(chunks)
        db.flush()
        vectors().replace(user, doc.id, chunks, embeddings)
        doc.status, doc.updated_at = "ready", now()
        db.commit()
        return doc_view(doc)
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        doc = owned(db, Document, document_id, user, lock=True)
        if doc.status == "processing":
            message = str(exc) if isinstance(exc, (ValueError, UnicodeError)) else "Nie udało się przetworzyć dokumentu. Spróbuj ponownie."
            doc.status, doc.error, doc.updated_at = "error", message[:500], now()
            db.commit()
        log.warning("Document processing failed: %s", type(exc).__name__)
        raise HTTPException(422 if isinstance(exc, (ValueError, UnicodeError)) else 503,
                            doc.error or "Przetwarzanie przerwane.") from None


@app.delete("/v1/documents/{document_id}", status_code=204)
def delete_document(document_id: str, user: str = Depends(identity), db: Session = Depends(session)):
    doc = owned(db, Document, document_id, user, lock=True)
    doc.status, doc.updated_at = "deleting", now()
    db.commit()
    # Tombstone remains on failure, so this endpoint can safely be retried.
    vectors().delete(user, doc.id)
    storage().delete(doc.object_key)
    db.delete(doc)
    db.commit()
    return Response(status_code=204)


class NewDictation(BaseModel):
    document_id: str
    level: Literal["A1", "A2", "B1", "B2", "C1", "C2"] = "B1"
    accent: Literal["gb", "us"] = "gb"
    language: Literal["pl", "en"] = "pl"


@app.post("/v1/dictations", status_code=201)
def new_dictation(body: NewDictation, user: str = Depends(identity), db: Session = Depends(session)):
    quota_lock(db, user)
    doc = owned(db, Document, body.document_id, user, lock=True)
    if doc.status != "ready":
        raise HTTPException(409, "Wybierz gotowy dokument.")
    count = db.scalar(select(func.count()).select_from(Dictation).where(Dictation.owner_id == user,
        Dictation.created_at >= now()-timedelta(days=1)))
    if count >= settings().max_daily_dictations:
        raise HTTPException(429, "Osiągnięto dzienny limit ćwiczeń.")
    embedding = ai().embed([f"English learning practice CEFR {body.level}"])[0]
    ids = vectors().search(user, doc.id, embedding)
    chunks = list(db.scalars(select(Chunk).where(Chunk.id.in_(ids), Chunk.document_id == doc.id).order_by(Chunk.position)))
    if not chunks:
        raise HTTPException(409, "Nie znaleziono kontekstu. Ponów przetwarzanie dokumentu.")
    reference = ai().sentence("\n".join(c.content for c in chunks), body.level)
    exercise = Dictation(owner_id=user, document_id=doc.id, level=body.level,
        accent=body.accent, language=body.language, reference=reference)
    db.add(exercise)
    db.commit()
    return {"id": exercise.id, "level": exercise.level, "accent": exercise.accent,
        "language": exercise.language, "ai_mode": settings().provider("text")}


@app.get("/v1/dictations/{dictation_id}/audio")
def audio(dictation_id: str, user: str = Depends(identity), db: Session = Depends(session)):
    exercise = owned(db, Dictation, dictation_id, user)
    content, mime = ai().audio(exercise.reference, exercise.accent)
    return Response(content, media_type=mime)


class Submission(BaseModel):
    answer: str = Field(max_length=4000)


def attempt_view(attempt: Attempt, exercise: Dictation, filename: str):
    return {"id": attempt.id, "dictation_id": exercise.id, "filename": filename, "level": exercise.level,
        "reference": exercise.reference, "answer": attempt.answer,
        "created_at": attempt.created_at.isoformat(), **attempt.result}


@app.post("/v1/dictations/{dictation_id}/submit")
def submit(dictation_id: str, body: Submission, user: str = Depends(identity), db: Session = Depends(session)):
    exercise = owned(db, Dictation, dictation_id, user, lock=True)
    doc = owned(db, Document, exercise.document_id, user)
    existing = db.scalar(select(Attempt).where(Attempt.dictation_id == exercise.id, Attempt.owner_id == user))
    if existing:
        if existing.answer != body.answer:
            raise HTTPException(409, "To ćwiczenie zostało już ocenione.")
        return attempt_view(existing, exercise, doc.filename)
    result = score(exercise.reference, body.answer)
    try:
        explanation = ai().explain(exercise.reference, body.answer, result, exercise.language)
    except Exception as exc:
        log.warning("Explanation unavailable: %s", type(exc).__name__)
        explanation = "Wyjaśnienie AI jest chwilowo niedostępne. Ocena i różnice słowne zostały zapisane."
    result["explanation"] = explanation
    attempt = Attempt(owner_id=user, dictation_id=exercise.id, answer=body.answer, result=result)
    db.add(attempt)
    db.commit()
    return attempt_view(attempt, exercise, doc.filename)


@app.get("/v1/history")
def history(user: str = Depends(identity), db: Session = Depends(session)):
    rows = db.execute(select(Attempt, Dictation, Document.filename).join(Dictation,
        Dictation.id == Attempt.dictation_id).join(Document, Document.id == Dictation.document_id)
        .where(Attempt.owner_id == user, Dictation.owner_id == user, Document.owner_id == user)
        .order_by(Attempt.created_at.desc()).limit(200))
    return [attempt_view(a, e, f) for a, e, f in rows]


@app.get("/v1/dashboard")
def dashboard(user: str = Depends(identity), db: Session = Depends(session)):
    attempts = list(db.scalars(select(Attempt).where(Attempt.owner_id == user)))
    mistakes = Counter((op["expected"] or "+"+op["actual"]) for attempt in attempts
        for op in attempt.result["operations"] if op["type"] != "equal")
    return {"documents": db.scalar(select(func.count()).select_from(Document).where(Document.owner_id == user,
            Document.status != "deleting")), "exercises": len(attempts),
        "average_accuracy": round(sum(a.result["accuracy"] for a in attempts)/len(attempts), 2) if attempts else None,
        "frequent_mistakes": [{"word": word, "count": count} for word, count in mistakes.most_common(8)],
        "ai_mode": settings().provider("text")}


MAX_TURNS_PER_CONVERSATION = 40


class NewConversation(BaseModel):
    document_id: str | None = None
    voice: str | None = Field(default=None, max_length=32)
    level: Literal["A1", "A2", "B1", "B2", "C1", "C2"] = "B1"
    accent: Literal["gb", "us"] = "gb"
    language: Literal["pl", "en"] = "pl"


class TextTurn(BaseModel):
    text: str = Field(min_length=1, max_length=1000)


def turn_view(turn: ConversationTurn):
    return {"position": turn.position, "transcript": turn.transcript, "corrected": turn.corrected,
        "corrections": turn.corrections, "reply": turn.reply, "created_at": turn.created_at.isoformat()}


def conversation_view(conv: Conversation, turns=None, filename=None):
    view = {"id": conv.id, "document_id": conv.document_id, "filename": filename, "level": conv.level,
        "accent": conv.accent, "language": conv.language, "greeting": conv.greeting, "voice": conv.voice,
        "created_at": conv.created_at.isoformat()}
    if turns is not None:
        view["turns"] = [turn_view(t) for t in turns]
    return view


async def turn_input(request: Request):
    """Reads either a typed message (JSON) or a recorded utterance (WAV), within the size limit."""
    limit = settings().max_turn_audio_bytes
    length = request.headers.get("content-length", "0")
    if length.isdigit() and int(length) > limit:
        raise HTTPException(413, "Nagranie jest zbyt długie. Nagraj krótszą wypowiedź.")
    body = bytearray()
    async for part in request.stream():
        body.extend(part)
        if len(body) > limit:
            raise HTTPException(413, "Nagranie jest zbyt długie. Nagraj krótszą wypowiedź.")
    kind = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if kind == "application/json":
        try:
            return "text", TextTurn.model_validate_json(bytes(body)).text.strip()
        except ValueError:
            raise HTTPException(422, "Wpisz wiadomość (do 1000 znaków).") from None
    if kind in ("audio/wav", "audio/x-wav", "audio/wave"):
        data = bytes(body)
        if len(data) < 1000 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
            raise HTTPException(422, "Nie udało się odczytać nagrania. Spróbuj nagrać ponownie.")
        return "audio", data
    raise HTTPException(415, "Nieobsługiwany format wiadomości.")


def conversation_context(db: Session, user: str, conv: Conversation, utterance: str) -> str:
    if not conv.document_id:
        return ""
    try:
        embedding = ai().embed([utterance])[0]
        ids = vectors().search(user, conv.document_id, embedding)
        chunks = db.scalars(select(Chunk).where(Chunk.id.in_(ids), Chunk.document_id == conv.document_id)
            .order_by(Chunk.position))
        return "\n".join(c.content for c in chunks)[:2500]
    except Exception as exc:
        log.warning("Conversation context unavailable: %s", type(exc).__name__)
        return ""


@app.get("/v1/voices")
def voices(user: str = Depends(identity)):
    return {"provider": settings().provider("tts"), "voices": ai().voices()}


@app.post("/v1/conversations", status_code=201)
def new_conversation(body: NewConversation, user: str = Depends(identity), db: Session = Depends(session)):
    quota_lock(db, user)
    available = {voice["id"]: voice for voice in ai().voices()}
    if body.voice and (body.voice not in available or available[body.voice]["accent"] != body.accent):
        raise HTTPException(422, "Wybrany głos nie pasuje do odmiany angielskiego.")
    filename = None
    if body.document_id:
        doc = owned(db, Document, body.document_id, user)
        if doc.status != "ready":
            raise HTTPException(409, "Wybierz gotowy dokument.")
        filename = doc.filename
    since = now()-timedelta(days=1)
    started = db.scalar(select(func.count()).select_from(Conversation).where(Conversation.owner_id == user,
        Conversation.created_at >= since))
    if started >= settings().max_daily_dictations:
        raise HTTPException(429, "Osiągnięto dzienny limit rozmów.")
    greeting = ai().greeting(body.accent, body.level, filename or "")
    conv = Conversation(owner_id=user, document_id=body.document_id, accent=body.accent, language=body.language,
        level=body.level, greeting=greeting, voice=body.voice)
    db.add(conv)
    db.commit()
    return conversation_view(conv, [], filename)


@app.get("/v1/conversations")
def list_conversations(user: str = Depends(identity), db: Session = Depends(session)):
    rows = db.execute(select(Conversation, func.count(ConversationTurn.id), Document.filename)
        .outerjoin(ConversationTurn, ConversationTurn.conversation_id == Conversation.id)
        .outerjoin(Document, Document.id == Conversation.document_id)
        .where(Conversation.owner_id == user).group_by(Conversation.id, Document.filename)
        .order_by(Conversation.created_at.desc()).limit(50))
    return [{**conversation_view(c, None, f), "turn_count": n} for c, n, f in rows]


def conversation_detail(db: Session, user: str, conversation_id: str):
    conv = owned(db, Conversation, conversation_id, user)
    turns = list(db.scalars(select(ConversationTurn).where(ConversationTurn.conversation_id == conv.id,
        ConversationTurn.owner_id == user).order_by(ConversationTurn.position)))
    filename = db.scalar(select(Document.filename).where(Document.id == conv.document_id)) if conv.document_id else None
    return conv, turns, filename


@app.get("/v1/conversations/{conversation_id}")
def get_conversation(conversation_id: str, user: str = Depends(identity), db: Session = Depends(session)):
    conv, turns, filename = conversation_detail(db, user, conversation_id)
    return conversation_view(conv, turns, filename)


@app.delete("/v1/conversations/{conversation_id}", status_code=204)
def delete_conversation(conversation_id: str, user: str = Depends(identity), db: Session = Depends(session)):
    conv = owned(db, Conversation, conversation_id, user)
    db.execute(delete(ConversationTurn).where(ConversationTurn.conversation_id == conv.id))
    db.delete(conv)
    db.commit()
    return Response(status_code=204)


@app.post("/v1/conversations/{conversation_id}/turns", status_code=201)
def new_turn(conversation_id: str, payload=Depends(turn_input), user: str = Depends(identity),
        db: Session = Depends(session)):
    kind, content = payload
    quota_lock(db, user)
    conv = owned(db, Conversation, conversation_id, user, lock=True)
    count = db.scalar(select(func.count()).select_from(ConversationTurn).where(ConversationTurn.owner_id == user,
        ConversationTurn.created_at >= now()-timedelta(days=1)))
    if count >= settings().max_daily_turns:
        raise HTTPException(429, "Osiągnięto dzienny limit wypowiedzi.")
    previous = list(db.scalars(select(ConversationTurn).where(ConversationTurn.conversation_id == conv.id)
        .order_by(ConversationTurn.position)))
    if len(previous) >= MAX_TURNS_PER_CONVERSATION:
        raise HTTPException(409, "Ta rozmowa jest już długa. Zacznij nową.")
    utterance = ai().transcribe(content) if kind == "audio" else content
    utterance = " ".join(utterance.split())[:1000]
    if not utterance:
        raise HTTPException(422, "Nie usłyszeliśmy wypowiedzi. Mów bliżej mikrofonu i spróbuj ponownie.")
    history = [{"role": "tutor", "text": conv.greeting}]
    for turn in previous:
        history += [{"role": "student", "text": turn.transcript}, {"role": "tutor", "text": turn.reply}]
    result = ai().converse(history, utterance, conversation_context(db, user, conv, utterance),
        conv.accent, conv.language, conv.level)
    turn = ConversationTurn(conversation_id=conv.id, owner_id=user, position=len(previous)+1, transcript=utterance,
        corrected=result["corrected"], corrections=result["corrections"], reply=result["reply"])
    db.add(turn)
    db.commit()
    return turn_view(turn)


@app.get("/v1/conversations/{conversation_id}/turns/{position}/audio")
def turn_audio(conversation_id: str, position: int, user: str = Depends(identity), db: Session = Depends(session)):
    conv = owned(db, Conversation, conversation_id, user)
    if position == 0:
        text = conv.greeting
    else:
        turn = db.scalar(select(ConversationTurn).where(ConversationTurn.conversation_id == conv.id,
            ConversationTurn.owner_id == user, ConversationTurn.position == position))
        if turn is None:
            raise HTTPException(404, "Nie znaleziono zasobu.")
        text = turn.reply
    content, mime = ai().audio(text, conv.accent, conv.voice)
    return Response(content, media_type=mime)
