from functools import lru_cache
from sqlalchemy import create_engine
from sqlalchemy.orm import Session
from .config import settings


@lru_cache
def engine():
    url = settings().database_url.replace("postgresql://", "postgresql+psycopg://", 1)
    return create_engine(url, pool_pre_ping=True, pool_size=3, max_overflow=2)


def session():
    with Session(engine()) as db:
        yield db
