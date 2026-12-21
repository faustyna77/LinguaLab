from hashlib import sha256
from fastapi import HTTPException, Request
from sqlalchemy import select
from sqlalchemy.orm import Session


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


async def read_limited(request: Request, limit: int, too_long: str) -> bytes:
    """Reads a request body, refusing anything over `limit` bytes before and while streaming."""
    length = request.headers.get("content-length", "0")
    if length.isdigit() and int(length) > limit:
        raise HTTPException(413, too_long)
    body = bytearray()
    async for part in request.stream():
        body.extend(part)
        if len(body) > limit:
            raise HTTPException(413, too_long)
    return bytes(body)


def check_wav(data: bytes) -> bytes:
    if len(data) < 1000 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise HTTPException(422, "Nie udało się odczytać nagrania. Spróbuj nagrać ponownie.")
    return data
