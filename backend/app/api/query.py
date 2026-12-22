"""Query understanding and LangGraph RAG ask API endpoints."""

from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from app.api.auth import get_current_user
from app.auth.policy import UserContext
from app.llm.generator import Citation
from app.query.schemas import QueryUnderstandingResult
from app.query.understanding import understand_query
from app.workflow.graph import rag_workflow

router = APIRouter(prefix="/api/query", tags=["query"])


class QueryUnderstandRequest(BaseModel):
    query: str
    use_llm: bool = False


class AskRequest(BaseModel):
    query: str
    disable_llm: bool = False


class AskResponse(BaseModel):
    execution_id: str = ""
    query: str = ""
    answer: str
    citations: List[Citation] = Field(default_factory=list)
    evidence_coverage: str
    conflicting_versions: List[str] = Field(default_factory=list)
    insufficient_evidence: bool
    provider: str
    model: str
    token_usage: Dict[str, int] = Field(default_factory=dict)
    latency_ms: float
    node_trace: List[Dict[str, Any]] = Field(default_factory=list)
    warnings: List[str] = Field(default_factory=list)
    pipeline: Dict[str, Any] = Field(default_factory=dict)


@router.post("/understand", response_model=QueryUnderstandingResult)
def understand_query_endpoint(
    req: QueryUnderstandRequest,
    user: UserContext = Depends(get_current_user),
) -> QueryUnderstandingResult:
    """Analyze and transform a user query while preserving user permissions."""
    return understand_query(req.query, user=user, use_llm=req.use_llm)


@router.post("/ask", response_model=AskResponse)
def ask_endpoint(
    req: AskRequest,
    user: UserContext = Depends(get_current_user),
) -> AskResponse:
    """Execute the full LangGraph RAG workflow for an authenticated user."""
    final_state = rag_workflow.invoke(
        {"query": req.query, "user": user, "disable_llm": req.disable_llm}
    )
    gen = final_state["generation"]
    ret = final_state.get("retrieval")
    ctx = final_state.get("context")
    u = final_state.get("understanding")
    return AskResponse(
        execution_id=final_state.get("execution_id", ""),
        query=req.query,
        answer=gen.answer,
        citations=gen.citations,
        evidence_coverage=gen.evidence_coverage,
        conflicting_versions=gen.conflicting_versions,
        insufficient_evidence=gen.insufficient_evidence,
        provider=gen.provider,
        model=gen.model,
        token_usage=gen.token_usage,
        latency_ms=gen.latency_ms,
        node_trace=final_state.get("node_trace", []),
        warnings=final_state.get("warnings", []),
        pipeline={
            "intent": u.intent.value if u else None,
            "rewritten_query": u.rewritten_query if u else None,
            "filters": final_state.get("filters", {}),
            "semantic_count": len(ret.semantic_candidates) if ret else 0,
            "keyword_count": len(ret.keyword_candidates) if ret else 0,
            "rrf_count": len(ret.rrf_rankings) if ret else 0,
            "tokens_used": ctx.total_tokens_used if ctx else 0,
        },
    )
