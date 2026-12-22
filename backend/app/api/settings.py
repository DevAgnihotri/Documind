"""Read-only non-secret system settings API endpoint."""

from typing import Any, Dict

from fastapi import APIRouter, Depends

from app.api.auth import get_current_user
from app.auth.policy import UserContext
from app.core.config import get_settings

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def get_safe_settings(user: UserContext = Depends(get_current_user)) -> Dict[str, Any]:
    """Return active non-secret configuration without exposing any API keys."""
    s = get_settings()
    return {
        "app_name": s.app_name,
        "app_env": s.app_env,
        "llm": {
            "active_provider": s.llm_provider,
            "gemini": {
                "model": s.gemini_model,
                "api_key_configured": bool(s.gemini_api_key),
            },
            "groq": {
                "model": s.groq_model or None,
                "api_key_configured": bool(s.groq_api_key),
            },
            "openrouter": {
                "model": s.openrouter_model or None,
                "api_key_configured": bool(s.openrouter_api_key),
            },
        },
        "ingestion": {
            "embedding_model": s.embedding_model,
            "embedding_batch_size": s.embedding_batch_size,
            "chunk_size_tokens": s.chunk_size_tokens,
            "chunk_overlap_tokens": s.chunk_overlap_tokens,
            "parent_chunk_size_tokens": s.parent_chunk_size_tokens,
            "max_file_size_mb": s.max_file_size_mb,
        },
        "retrieval": {
            "initial_top_k": s.initial_top_k,
            "final_top_k": s.final_top_k,
            "rrf_k": s.rrf_k,
            "similarity_threshold": s.similarity_threshold,
            "enable_reranker": s.enable_reranker,
            "reranker_model": s.reranker_model,
        },
        "observability": {
            "langsmith_tracing": s.langsmith_tracing,
            "langsmith_project": s.langsmith_project,
            "langsmith_api_key_configured": bool(s.langsmith_api_key),
        },
        "viewer": {
            "username": user.username,
            "role": user.role,
        },
    }
