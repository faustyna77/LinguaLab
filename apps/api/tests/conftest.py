import os
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session
from sqlalchemy.pool import StaticPool
from qdrant_client import QdrantClient
from lingualab.config import settings
from lingualab.database import session
from lingualab.storage import storage
from lingualab.ai import ai
from lingualab.vectors import Vectors
from lingualab import main
from lingualab.models import Base


@pytest.fixture
def client(tmp_path, monkeypatch):
    env = {"APP_ENV":"test", "AUTH_MODE":"local", "LOCAL_AUTH_SECRET":"test-only-secret-at-least-thirty-two-characters",
           "DATABASE_URL":"sqlite://", "AI_MODE":"mock", "STORAGE_MODE":"local", "LOCAL_STORAGE_PATH":str(tmp_path),
           "VECTOR_DIMENSIONS":"32", "QDRANT_COLLECTION":"test_"+uuid4().hex}
    for key,value in env.items():
        monkeypatch.setenv(key, value)
    settings.cache_clear()
    storage.cache_clear()
    ai.cache_clear()
    url = os.environ.get("TEST_DATABASE_URL", "sqlite://")
    engine = create_engine(url, **({"connect_args":{"check_same_thread":False}, "poolclass":StaticPool} if url == "sqlite://" else {}))
    if url == "sqlite://":
        @event.listens_for(engine, "connect")
        def foreign_keys(connection, _):
            connection.execute("PRAGMA foreign_keys=ON")
    Base.metadata.create_all(engine)
    def db():
        with Session(engine) as value:
            yield value
    main.app.dependency_overrides[session] = db
    vectors = Vectors(QdrantClient(url=os.environ["TEST_QDRANT_URL"]) if os.environ.get("TEST_QDRANT_URL") else QdrantClient(":memory:"))
    monkeypatch.setattr(main, "vectors", lambda: vectors)
    with TestClient(main.app, raise_server_exceptions=False) as value:
        yield value
    main.app.dependency_overrides.clear()
    if vectors.client.collection_exists(vectors.collection):
        vectors.client.delete_collection(vectors.collection)
    vectors.client.close()
    Base.metadata.drop_all(engine)
    engine.dispose()
    settings.cache_clear()
    storage.cache_clear()
    ai.cache_clear()


def headers(client, email="alice@example.test"):
    response = client.post("/v1/local-session", json={"email":email})
    assert response.status_code == 200, response.text
    return {"Authorization":"Bearer "+response.json()["access_token"]}


def upload(client, auth, text=b"Learning English makes technical discussions easier. Practice every day to improve your skills.", name="notes.txt"):
    response = client.post("/v1/documents", headers=auth, json={"filename":name,"size_bytes":len(text)})
    assert response.status_code == 201, response.text
    document = response.json()
    response = client.put(document["upload_url"].replace("http://localhost:8000", ""), headers=auth, content=text)
    assert response.status_code == 204, response.text
    return document
