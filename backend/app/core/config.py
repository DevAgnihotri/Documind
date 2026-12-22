"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Central configuration for DocuMind."""

    app_name: str = "DocuMind"
    app_env: str = "development"
    log_level: str = "INFO"

    backend_host: str = "127.0.0.1"
    backend_port: int = 8000
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    sqlite_db_path: str = "./data/documind.db"
    qdrant_path: str = "./data/qdrant_storage"
    upload_dir: str = "./data/uploads"
    qdrant_collection_name: str = "documind_chunks"

    # Ingestion & Embeddings (CPU-friendly defaults for 8 GB RAM)
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    embedding_batch_size: int = 32
    chunk_size_tokens: int = 500
    chunk_overlap_tokens: int = 75
    parent_chunk_size_tokens: int = 1200
    max_file_size_mb: int = 25

    # Retrieval & Reranking
    initial_top_k: int = 30
    final_top_k: int = 6
    rrf_k: int = 60
    similarity_threshold: float = 0.0
    enable_reranker: bool = False
    reranker_model: str = "cross-encoder/ms-marco-MiniLM-L-6-v2"

    llm_provider: str = "gemini"
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    groq_api_key: str = ""
    groq_model: str = ""
    openrouter_api_key: str = ""
    openrouter_model: str = "openrouter/free"

    langsmith_tracing: bool = False
    langsmith_api_key: str = ""
    langsmith_project: str = "documind"

    model_config = SettingsConfigDict(
        env_file="../.env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origin_list(self) -> List[str]:
        """Parse comma-separated CORS origins."""
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    def ensure_directories(self) -> None:
        """Ensure local storage directories exist."""
        Path(self.sqlite_db_path).parent.mkdir(parents=True, exist_ok=True)
        Path(self.qdrant_path).mkdir(parents=True, exist_ok=True)
        Path(self.upload_dir).mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings."""
    settings = Settings()
    settings.ensure_directories()
    return settings
