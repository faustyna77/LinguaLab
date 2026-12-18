import io
from urllib.parse import parse_qs, urlsplit
import pytest
from botocore.response import StreamingBody
from botocore.stub import Stubber
from lingualab.config import settings
from lingualab.storage import Storage


def s3_storage():
    cfg = settings()
    cfg.storage_mode = "s3"
    cfg.s3_endpoint_url = "https://account.r2.cloudflarestorage.com"
    cfg.s3_access_key_id, cfg.s3_secret_access_key = "test-access", "test-secret"
    return Storage()


def test_r2_presigned_upload_is_scoped(client):
    store = s3_storage()
    result = store.upload("owner/document")
    url = urlsplit(result["upload_url"])
    assert url.netloc == "account.r2.cloudflarestorage.com"
    assert url.path.endswith("/lingualab/owner/document")
    assert parse_qs(url.query)["X-Amz-Expires"] == ["300"]
    assert result["upload_headers"]["Content-Type"] == "application/octet-stream"


def test_s3_bounded_read_and_delete(client):
    store = s3_storage()
    with Stubber(store.client) as stub:
        stub.add_response("get_object",{"ContentLength":5,"Body":StreamingBody(io.BytesIO(b"hello"),5)},
                          {"Bucket":"lingualab","Key":"owner/doc"})
        assert store.read("owner/doc") == b"hello"
        stub.add_response("delete_object",{}, {"Bucket":"lingualab","Key":"owner/doc"})
        store.delete("owner/doc")
        stub.assert_no_pending_responses()


def test_s3_rejects_oversize(client):
    store = s3_storage()
    with Stubber(store.client) as stub:
        stub.add_response("get_object",{"ContentLength":20*1024*1024,"Body":StreamingBody(io.BytesIO(b"x"),1)},
                          {"Bucket":"lingualab","Key":"owner/doc"})
        with pytest.raises(ValueError,match="limit"):
            store.read("owner/doc")
