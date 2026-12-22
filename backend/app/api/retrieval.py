"""Hybrid retrieval API endpoint."""

from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.auth import get_current_user
from app.auth.policy import UserContext
from app.retrieval.hybrid import RetrievalResult, hybrid_retrieve

router = APIRouter(prefix="/api/retrieval", tags=["retrieval"])


class RetrievalSearchRequest(BaseModel):
    query: str
    filters: Optional[Dict[str, Any]] = None
    initial_top_k: Optional[int] = None
    final_top_k: Optional[int] = None
    include_non_approved: bool = False
    mode: str = "hybrid"


@router.post("/search", response_model=RetrievalResult)
def search_documents(
    req: RetrievalSearchRequest,
    user: UserContext = Depends(get_current_user),
) -> RetrievalResult:
    """Run authorized hybrid retrieval (semantic + FTS5 + RRF)."""
    return hybrid_retrieve(
        query=req.query,
        user=user,
        filters=req.filters,
        initial_top_k=req.initial_top_k,
        final_top_k=req.final_top_k,
        include_non_approved=req.include_non_approved,
        mode=req.mode,
    )
