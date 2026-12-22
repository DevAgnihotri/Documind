"""Local CPU embedding generator using FastEmbed."""

from typing import List, Optional

from fastembed import TextEmbedding

from app.core.config import get_settings

_embedder: Optional[TextEmbedding] = None


def get_embedder() -> TextEmbedding:
    """Return singleton FastEmbed TextEmbedding model."""
    global _embedder
    if _embedder is None:
        settings = get_settings()
        _embedder = TextEmbedding(model_name=settings.embedding_model)
    return _embedder


def embed_texts(texts: List[str], batch_size: Optional[int] = None) -> List[List[float]]:
    """Generate local CPU embeddings in batches."""
    if not texts:
        return []
    settings = get_settings()
    bs = batch_size or settings.embedding_batch_size
    model = get_embedder()
    vectors: List[List[float]] = []
    for i in range(0, len(texts), bs):
        batch = texts[i : i + bs]
        for vec in model.embed(batch):
            vectors.append(vec.tolist())
    return vectors
