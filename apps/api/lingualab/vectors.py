from functools import lru_cache
from qdrant_client import QdrantClient, models
from .config import settings


class Vectors:
    def __init__(self, client=None):
        cfg = settings()
        self.client = client or QdrantClient(url=cfg.qdrant_url, api_key=cfg.qdrant_api_key or None, timeout=30)
        self.collection = cfg.qdrant_collection + ("_mock" if cfg.provider("embedding") == "mock" else "")
        self.dimensions = cfg.vector_dimensions

    def ensure(self):
        if not self.client.collection_exists(self.collection):
            self.client.create_collection(self.collection, vectors_config=models.VectorParams(
                size=self.dimensions, distance=models.Distance.COSINE))
            for field in ("owner_id", "document_id"):
                self.client.create_payload_index(self.collection, field_name=field,
                    field_schema=models.PayloadSchemaType.KEYWORD, wait=True)

    @staticmethod
    def filter(owner: str, document: str):
        return models.Filter(must=[models.FieldCondition(key=k, match=models.MatchValue(value=v))
            for k, v in (("owner_id", owner), ("document_id", document))])

    def replace(self, owner: str, document: str, chunks: list, embeddings: list):
        self.ensure()
        self.delete(owner, document)
        self.client.upsert(self.collection, points=[models.PointStruct(id=chunk.id, vector=vector,
            payload={"owner_id": owner, "document_id": document})
            for chunk, vector in zip(chunks, embeddings, strict=True)], wait=True)

    def search(self, owner: str, document: str, embedding: list) -> list[str]:
        result = self.client.query_points(self.collection, query=embedding,
            query_filter=self.filter(owner, document), limit=3, with_payload=False)
        return [str(point.id) for point in result.points]

    def delete(self, owner: str, document: str):
        if self.client.collection_exists(self.collection):
            self.client.delete(self.collection, points_selector=models.FilterSelector(
                filter=self.filter(owner, document)), wait=True)


@lru_cache
def vectors():
    return Vectors()
