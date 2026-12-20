from hashlib import sha256
from fastapi import HTTPException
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
