from datetime import timedelta
from types import SimpleNamespace
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from fastapi.security import HTTPAuthorizationCredentials
from fastapi import HTTPException
from lingualab import auth
from lingualab.config import Settings, settings
from lingualab.models import now
from lingualab.vectors import Vectors


def test_neon_jwt_signature_and_claims(client,monkeypatch):
    cfg = settings()
    cfg.auth_mode, cfg.neon_auth_base_url = "neon", "https://auth.example.test/project/auth"
    private = Ed25519PrivateKey.generate()
    public = private.public_key()
    monkeypatch.setattr(auth,"jwks",lambda:SimpleNamespace(get_signing_key_from_jwt=lambda _:SimpleNamespace(key=public)))
    claims={"sub":"alice","iss":"https://auth.example.test","aud":"https://auth.example.test","exp":now()+timedelta(minutes=1)}
    def credential(payload,key=private):
        return HTTPAuthorizationCredentials(scheme="Bearer",credentials=jwt.encode(payload,key,algorithm="EdDSA"))
    assert auth.identity(credential(claims)) == "alice"
    for bad in ({**claims,"aud":"wrong"},{**claims,"iss":"wrong"},{**claims,"exp":now()-timedelta(minutes=1)},{**claims,"sub":""}):
        with pytest.raises(HTTPException) as exc:
            auth.identity(credential(bad))
        assert exc.value.status_code == 401
    with pytest.raises(HTTPException):
        auth.identity(credential(claims,Ed25519PrivateKey.generate()))
    assert client.post("/v1/local-session",json={"email":"a@example.test"}).status_code == 404


def test_hosting_rejects_local_auth(monkeypatch):
    monkeypatch.setenv("VERCEL","1")
    with pytest.raises(ValueError,match="zabronione"):
        Settings(app_env="local",auth_mode="local",local_auth_secret="x"*40,ai_mode="mock",database_url="sqlite://")


def test_qdrant_filters_both_owner_and_document():
    f = Vectors.filter("alice","doc1")
    assert {(c.key,c.match.value) for c in f.must} == {("owner_id","alice"),("document_id","doc1")}


def test_real_vector_adapter_isolates_tenants(client):
    from lingualab import main
    vector = main.vectors()
    embedding = [1.0]+[0.0]*31
    from uuid import uuid4
    a,b,c = [SimpleNamespace(id=str(uuid4())) for _ in range(3)]
    vector.replace("alice","doc1",[a],[embedding])
    vector.replace("bob","doc1",[b],[embedding])
    vector.replace("alice","doc2",[c],[embedding])
    assert vector.search("alice","doc1",embedding) == [a.id]
    vector.delete("alice","doc1")
    assert vector.search("alice","doc1",embedding) == []
    assert vector.search("bob","doc1",embedding) == [b.id]
