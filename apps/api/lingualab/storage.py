from functools import lru_cache
from pathlib import Path
import boto3
from botocore.config import Config
from .config import settings


class Storage:
    def __init__(self):
        self.cfg = settings()
        if self.cfg.storage_mode == "s3":
            self.client = boto3.client("s3", endpoint_url=self.cfg.s3_endpoint_url,
                aws_access_key_id=self.cfg.s3_access_key_id, aws_secret_access_key=self.cfg.s3_secret_access_key,
                region_name="auto", config=Config(signature_version="s3v4", connect_timeout=10, read_timeout=30,
                retries={"max_attempts": 2}))

    def upload(self, key: str) -> dict:
        if self.cfg.storage_mode == "local":
            return {"upload_url": f"{self.cfg.public_api_url}/v1/local-upload/{key}", "upload_headers": {}}
        url = self.client.generate_presigned_url("put_object", Params={"Bucket": self.cfg.s3_bucket,
            "Key": key, "ContentType": "application/octet-stream"}, ExpiresIn=300)
        return {"upload_url": url, "upload_headers": {"Content-Type": "application/octet-stream"}}

    def path(self, key: str) -> Path:
        root = Path(self.cfg.local_storage_path).resolve()
        target = (root / key).resolve()
        if not target.is_relative_to(root):
            raise ValueError("Niepoprawny klucz obiektu")
        return target

    def read(self, key: str) -> bytes:
        limit = self.cfg.max_upload_bytes
        if self.cfg.storage_mode == "local":
            with self.path(key).open("rb") as f:
                body = f.read(limit + 1)
        else:
            response = self.client.get_object(Bucket=self.cfg.s3_bucket, Key=key)
            with response["Body"] as f:
                if response["ContentLength"] > limit:
                    raise ValueError("Plik przekracza limit rozmiaru.")
                body = f.read(limit + 1)
        if not body or len(body) > limit:
            raise ValueError("Plik jest pusty lub przekracza limit rozmiaru.")
        return body

    def delete(self, key: str):
        if self.cfg.storage_mode == "local":
            self.path(key).unlink(missing_ok=True)
        else:
            self.client.delete_object(Bucket=self.cfg.s3_bucket, Key=key)


@lru_cache
def storage():
    return Storage()
