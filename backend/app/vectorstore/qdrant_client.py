"""Qdrant local persistent vector store client and health check."""

from pathlib import Path
from typing import Dict, Optional

from qdrant_client import QdrantClient

from app.core.config import get_settings

_qdrant_client: Optional[QdrantClient] = None


def get_qdrant_client() -> QdrantClient:
    """Return a singleton QdrantClient using local persistent storage."""
    global _qdrant_client
    if _qdrant_client is None:
        settings = get_settings()
        qdrant_dir = Path(settings.qdrant_path).resolve()
        qdrant_dir.mkdir(parents=True, exist_ok=True)
        _qdrant_client = QdrantClient(path=str(qdrant_dir))
    return _qdrant_client


def check_qdrant_health() -> Dict[str, object]:
    """Verify Qdrant local storage is accessible."""
    try:
        client = get_qdrant_client()
        collections = client.get_collections()
        return {
            "status": "healthy",
            "collections_count": len(collections.collections),
        }
    except Exception as exc:
        return {"status": "unhealthy", "error": str(exc)}
