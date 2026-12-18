import pytest
from conftest import headers, upload
from lingualab import main


def exercise(client, auth, document):
    response = client.post(f"/v1/documents/{document['id']}/process", headers=auth)
    assert response.status_code == 200, response.text
    response = client.post("/v1/dictations", headers=auth, json={"document_id":document["id"],"level":"B1"})
    assert response.status_code == 201, response.text
    return response.json()


def test_full_flow_and_isolation(client):
    alice, bob = headers(client), headers(client,"bob@example.test")
    doc = upload(client, alice)
    ex = exercise(client, alice, doc)
    assert "reference" not in ex and "sentence" not in ex
    assert client.get("/v1/documents", headers=bob).json() == []
    for path in (f"/v1/documents/{doc['id']}/process", f"/v1/dictations/{ex['id']}/submit"):
        assert client.post(path, headers=bob, json={"answer":"test"}).status_code == 404
    assert client.get(f"/v1/dictations/{ex['id']}/audio", headers=bob).status_code == 404
    assert client.delete(f"/v1/documents/{doc['id']}", headers=bob).status_code == 404
    audio = client.get(f"/v1/dictations/{ex['id']}/audio", headers=alice)
    assert audio.status_code == 200 and audio.content[:4] == b"RIFF"
    answer = "Learning English makes technical discussions easier."
    result = client.post(f"/v1/dictations/{ex['id']}/submit", headers=alice, json={"answer":answer})
    assert result.status_code == 200, result.text
    assert result.json()["accuracy"] == 100
    assert result.json()["reference"] == answer
    retry = client.post(f"/v1/dictations/{ex['id']}/submit", headers=alice, json={"answer":answer})
    assert retry.json()["id"] == result.json()["id"]
    assert client.post(f"/v1/dictations/{ex['id']}/submit", headers=alice, json={"answer":"changed"}).status_code == 409
    assert len(client.get("/v1/history", headers=alice).json()) == 1
    assert client.get("/v1/history", headers=bob).json() == []
    dashboard = client.get("/v1/dashboard", headers=alice).json()
    assert dashboard["average_accuracy"] == 100 and dashboard["exercises"] == 1
    assert client.delete(f"/v1/documents/{doc['id']}", headers=alice).status_code == 204
    assert client.get("/v1/history", headers=alice).json() == []
    assert client.get(f"/v1/dictations/{ex['id']}/audio", headers=alice).status_code == 404


def test_auth_required(client):
    for path in ("/v1/documents", "/v1/history", "/v1/dashboard"):
        assert client.get(path).status_code == 401
        assert client.get(path, headers={"Authorization":"Bearer forged"}).status_code == 401


@pytest.mark.parametrize("filename,size,status", [("evil.exe",5,422),("../notes.txt",5,422),("large.pdf",11*1024*1024,413),("empty.txt",0,422)])
def test_upload_validation(client, filename,size,status):
    assert client.post("/v1/documents", headers=headers(client), json={"filename":filename,"size_bytes":size}).status_code == status


def test_bad_file_and_retry(client):
    auth = headers(client)
    doc = upload(client, auth, b"this is not a real pdf document", "bad.pdf")
    response = client.post(f"/v1/documents/{doc['id']}/process", headers=auth)
    assert response.status_code == 422
    assert client.get("/v1/documents", headers=auth).json()[0]["status"] == "error"
    assert client.post("/v1/dictations", headers=auth, json={"document_id":doc["id"]}).status_code == 409


def test_explanation_failure_keeps_score(client, monkeypatch):
    auth = headers(client)
    ex = exercise(client, auth, upload(client,auth))
    def failed(*args):
        raise RuntimeError("provider secret must never be shown")
    monkeypatch.setattr(main.ai(),"explain",failed)
    response = client.post(f"/v1/dictations/{ex['id']}/submit",headers=auth,json={"answer":""})
    assert response.status_code == 200 and response.json()["accuracy"] == 0
    assert "secret" not in response.text
    assert len(client.get("/v1/history",headers=auth).json()) == 1


def test_empty_dashboard(client):
    response = client.get("/v1/dashboard", headers=headers(client)).json()
    assert response["documents"] == response["exercises"] == 0
    assert response["average_accuracy"] is None


def test_processing_retry_after_service_failure(client,monkeypatch):
    auth = headers(client)
    doc = upload(client,auth)
    original = main.ai().embed
    def failed(*args):
        raise RuntimeError("unavailable")
    monkeypatch.setattr(main.ai(), "embed", failed)
    assert client.post(f"/v1/documents/{doc['id']}/process",headers=auth).status_code == 503
    monkeypatch.setattr(main.ai(), "embed", original)
    assert client.post(f"/v1/documents/{doc['id']}/process",headers=auth).json()["status"] == "ready"


def test_local_upload_owner_and_size(client):
    auth = headers(client)
    doc = upload(client,auth)
    path = doc["upload_url"].replace("http://localhost:8000", "")
    assert client.put(path,headers=headers(client,"bob@example.test"),content=b"x").status_code == 404
    assert client.put(path,headers=auth,content=b"x").status_code == 422


def test_document_quota(client,monkeypatch):
    auth = headers(client)
    monkeypatch.setattr(main.settings(), "max_documents", 1)
    upload(client,auth)
    assert client.post("/v1/documents",headers=auth,json={"filename":"two.txt","size_bytes":4}).status_code == 409


def test_oversized_json_is_bounded(client):
    auth = headers(client)
    response = client.post("/v1/documents",headers=auth,
        json={"filename":"notes.txt","size_bytes":1,"ignored":"x"*70000})
    assert response.status_code == 413


def test_delete_failure_can_be_retried(client,monkeypatch):
    auth = headers(client)
    doc = upload(client,auth)
    exercise(client,auth,doc)
    original = main.storage().delete
    def fail(*args):
        raise RuntimeError("storage temporarily unavailable")
    monkeypatch.setattr(main.storage(), "delete", fail)
    assert client.delete(f"/v1/documents/{doc['id']}",headers=auth).status_code == 503
    assert client.get("/v1/documents",headers=auth).json()[0]["status"] == "deleting"
    assert client.post("/v1/dictations",headers=auth,json={"document_id":doc["id"]}).status_code == 409
    monkeypatch.setattr(main.storage(), "delete", original)
    assert client.delete(f"/v1/documents/{doc['id']}",headers=auth).status_code == 204


def test_explicit_reindex_preserves_attempts(client):
    auth = headers(client)
    doc = upload(client, auth)
    ex = exercise(client, auth, doc)
    result = client.post(f"/v1/dictations/{ex['id']}/submit", headers=auth, json={"answer":"test"})
    assert result.status_code == 200
    response = client.post(f"/v1/documents/{doc['id']}/process?reindex=true", headers=auth)
    assert response.status_code == 200 and response.json()["status"] == "ready"
    assert len(client.get("/v1/history", headers=auth).json()) == 1
    assert client.post("/v1/dictations",headers=auth,json={"document_id":doc["id"]}).status_code == 201
