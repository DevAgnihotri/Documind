"""LangGraph workflow orchestrating auth, query understanding, hybrid retrieval, context, and generation."""

import time
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, TypedDict

from langgraph.graph import END, StateGraph

from app.auth.policy import UserContext
from app.context.engineering import ContextResult, build_context
from app.llm.generator import GenerationResult, generate_grounded_answer
from app.llm.providers import BaseLLMProvider
from app.query.schemas import QueryIntent, QueryUnderstandingResult
from app.query.understanding import understand_query
from app.retrieval.hybrid import RetrievalResult, hybrid_retrieve


class WorkflowState(TypedDict, total=False):
    execution_id: str
    query: str
    user: Optional[UserContext]
    disable_llm: bool
    llm_provider: Optional[BaseLLMProvider]
    auth_error: Optional[str]
    understanding: Optional[QueryUnderstandingResult]
    filters: Dict[str, Any]
    include_non_approved: bool
    retrieval: Optional[RetrievalResult]
    context: Optional[ContextResult]
    generation: Optional[GenerationResult]
    node_trace: List[Dict[str, Any]]
    warnings: List[str]


def _trace(
    state: WorkflowState,
    node: str,
    t0: float,
    status: str,
    count: int = 0,
    purpose: str = "",
    input_data: Optional[Dict[str, Any]] = None,
    output_data: Optional[Dict[str, Any]] = None,
    warnings: Optional[List[str]] = None,
) -> List[Dict[str, Any]]:
    trace = list(state.get("node_trace", []))
    trace.append(
        {
            "node": node,
            "duration_ms": round((time.perf_counter() - t0) * 1000, 2),
            "status": status,
            "count": count,
            "started_at": datetime.now(timezone.utc).isoformat(),
            "purpose": purpose,
            "input": input_data or {},
            "output": output_data or {},
            "warnings": warnings or [],
        }
    )
    return trace


def validate_auth_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    exec_id = state.get("execution_id") or str(uuid.uuid4())
    user = state.get("user")
    if user is None or not user.username:
        return {
            "execution_id": exec_id,
            "auth_error": "Authentication required.",
            "node_trace": _trace(
                state,
                "validate_auth",
                t0,
                "denied",
                0,
                purpose="Verify authenticated user identity and RBAC/ABAC context.",
                input_data={"has_user": False},
                output_data={"authorized": False, "error": "Authentication required."},
            ),
        }
    return {
        "execution_id": exec_id,
        "auth_error": None,
        "node_trace": _trace(
            state,
            "validate_auth",
            t0,
            "ok",
            1,
            purpose="Verify authenticated user identity and RBAC/ABAC context.",
            input_data={"username": user.username},
            output_data={
                "authorized": True,
                "role": user.role,
                "department": user.department,
                "region": user.region,
            },
        ),
    }


def understand_query_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = understand_query(state["query"], user=state.get("user"))
    return {
        "understanding": res,
        "warnings": list(state.get("warnings", [])) + res.warnings,
        "node_trace": _trace(
            state,
            "understand_query",
            t0,
            "ok",
            len(res.expanded_queries),
            purpose="Classify intent, extract entities (years, IDs, departments), and expand query.",
            input_data={"original_query": state["query"]},
            output_data={
                "intent": res.intent.value,
                "rewritten_query": res.rewritten_query,
                "expanded_queries": res.expanded_queries,
                "subquestions": res.subquestions,
                "prefer_keyword": res.prefer_keyword,
                "entities": res.entities.model_dump(),
            },
            warnings=res.warnings,
        ),
    }


def build_filters_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    u = state["understanding"]
    filters = dict(u.metadata_filters) if u else {}
    include_non_approved = not (u.prefer_approved_only if u else True)
    user = state.get("user")
    return {
        "filters": filters,
        "include_non_approved": include_non_approved,
        "node_trace": _trace(
            state,
            "build_filters",
            t0,
            "ok",
            len(filters),
            purpose="Build permission-preserving metadata filters without broadening access.",
            input_data={
                "user_role": user.role if user else None,
                "user_department": user.department if user else None,
                "prefer_approved_only": u.prefer_approved_only if u else True,
            },
            output_data={
                "filters": filters,
                "include_non_approved": include_non_approved,
            },
        ),
    }


def hybrid_retrieve_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    u = state["understanding"]
    mode = "keyword" if (u and u.prefer_keyword) else "hybrid"
    query_used = u.rewritten_query if u else state["query"]
    ret = hybrid_retrieve(
        query=query_used,
        user=state["user"],
        filters=state.get("filters"),
        include_non_approved=state.get("include_non_approved", False),
        mode=mode,
    )
    return {
        "retrieval": ret,
        "warnings": list(state.get("warnings", [])) + ret.warnings,
        "node_trace": _trace(
            state,
            "hybrid_retrieve",
            t0,
            "ok",
            len(ret.final_chunks),
            purpose="Run authorized Qdrant semantic + SQLite FTS5 keyword search with RRF fusion.",
            input_data={
                "query": query_used,
                "mode": mode,
                "filters": state.get("filters", {}),
            },
            output_data={
                "semantic_count": len(ret.semantic_candidates),
                "keyword_count": len(ret.keyword_candidates),
                "rrf_count": len(ret.rrf_rankings),
                "final_count": len(ret.final_chunks),
                "insufficient_evidence": ret.insufficient_evidence,
                "latencies_ms": ret.latencies_ms,
                "top_results": [
                    {
                        "doc_id": c.doc_id,
                        "rrf_rank": c.rrf_rank,
                        "rrf_score": round(c.rrf_score, 5),
                        "semantic_score": round(c.semantic_score, 4) if c.semantic_score is not None else None,
                        "keyword_score": round(c.keyword_score, 4) if c.keyword_score is not None else None,
                    }
                    for c in ret.final_chunks
                ],
            },
            warnings=ret.warnings,
        ),
    }


def build_context_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    u = state["understanding"]
    ret = state["retrieval"]
    chronological = bool(u and u.intent == QueryIntent.VERSION_COMPARISON)
    ctx = build_context(
        query=state["query"],
        candidates=ret.final_chunks if ret else [],
        user=state["user"],
        subquestions=u.subquestions if u else [],
        chronological=chronological,
        include_non_approved=state.get("include_non_approved", False),
    )
    return {
        "context": ctx,
        "node_trace": _trace(
            state,
            "build_context",
            t0,
            "ok",
            len(ctx.included_items),
            purpose="Expand authorized parents, deduplicate, order, compress, and enforce token budget.",
            input_data={
                "candidate_count": len(ret.final_chunks) if ret else 0,
                "chronological": chronological,
            },
            output_data={
                "included_count": len(ctx.included_items),
                "excluded_count": len(ctx.excluded_items),
                "total_tokens_used": ctx.total_tokens_used,
                "max_context_tokens": ctx.max_context_tokens,
                "conflicting_versions": ctx.conflicting_versions,
                "missing_subquestions": ctx.missing_subquestions,
                "diagnostics": ctx.diagnostics,
                "included_doc_ids": [i.doc_id for i in ctx.included_items],
            },
        ),
    }


def generate_answer_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    ctx = state["context"]
    gen = generate_grounded_answer(
        query=state["query"],
        context=ctx,
        provider=state.get("llm_provider"),
        disable_llm=state.get("disable_llm", False),
    )
    return {
        "generation": gen,
        "warnings": list(state.get("warnings", [])) + gen.warnings,
        "node_trace": _trace(
            state,
            "generate_answer",
            t0,
            "ok" if not gen.warnings else "warning",
            len(gen.citations),
            purpose="Call configured LLM provider with untrusted <EVIDENCE> blocks and validate citations.",
            input_data={
                "context_tokens": ctx.total_tokens_used,
                "evidence_items": len(ctx.included_items),
                "disable_llm": state.get("disable_llm", False),
            },
            output_data={
                "provider": gen.provider,
                "model": gen.model,
                "token_usage": gen.token_usage,
                "evidence_coverage": gen.evidence_coverage,
                "citations_count": len(gen.citations),
                "cited_doc_ids": [c.doc_id for c in gen.citations],
            },
            warnings=gen.warnings,
        ),
    }


def finalize_response_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    if state.get("auth_error"):
        gen = GenerationResult(
            answer=state["auth_error"],
            evidence_coverage="none",
            insufficient_evidence=True,
            warnings=[state["auth_error"]],
        )
        return {
            "generation": gen,
            "node_trace": _trace(
                state,
                "finalize",
                t0,
                "auth_error",
                0,
                purpose="Assemble final structured API response.",
                output_data={"status": "auth_error", "insufficient_evidence": True},
                warnings=[state["auth_error"]],
            ),
        }

    if state.get("generation") is None:
        ctx = state.get("context")
        gen = GenerationResult(
            answer="Insufficient authorized evidence was found in the knowledge base to answer this question.",
            evidence_coverage="none",
            conflicting_versions=ctx.conflicting_versions if ctx else [],
            insufficient_evidence=True,
        )
        return {
            "generation": gen,
            "node_trace": _trace(
                state,
                "finalize",
                t0,
                "insufficient_evidence",
                0,
                purpose="Assemble final structured API response.",
                output_data={"status": "insufficient_evidence", "insufficient_evidence": True},
            ),
        }

    gen = state["generation"]
    return {
        "node_trace": _trace(
            state,
            "finalize",
            t0,
            "ok",
            len(gen.citations),
            purpose="Assemble final structured API response.",
            output_data={
                "status": "ok",
                "evidence_coverage": gen.evidence_coverage,
                "citations_count": len(gen.citations),
                "insufficient_evidence": gen.insufficient_evidence,
            },
        )
    }


def _route_after_auth(state: WorkflowState) -> str:
    return "finalize" if state.get("auth_error") else "understand_query"


def _route_after_retrieval(state: WorkflowState) -> str:
    ret = state.get("retrieval")
    if ret is None or ret.insufficient_evidence or not ret.final_chunks:
        return "finalize"
    return "build_context"


def _route_after_context(state: WorkflowState) -> str:
    ctx = state.get("context")
    if ctx is None or ctx.insufficient_evidence or not ctx.included_items:
        return "finalize"
    return "generate_answer"


def build_rag_graph():
    """Compile and return the DocuMind LangGraph workflow."""
    graph = StateGraph(WorkflowState)
    graph.add_node("validate_auth", validate_auth_node)
    graph.add_node("understand_query", understand_query_node)
    graph.add_node("build_filters", build_filters_node)
    graph.add_node("hybrid_retrieve", hybrid_retrieve_node)
    graph.add_node("build_context", build_context_node)
    graph.add_node("generate_answer", generate_answer_node)
    graph.add_node("finalize", finalize_response_node)

    graph.set_entry_point("validate_auth")
    graph.add_conditional_edges("validate_auth", _route_after_auth)
    graph.add_edge("understand_query", "build_filters")
    graph.add_edge("build_filters", "hybrid_retrieve")
    graph.add_conditional_edges("hybrid_retrieve", _route_after_retrieval)
    graph.add_conditional_edges("build_context", _route_after_context)
    graph.add_edge("generate_answer", "finalize")
    graph.add_edge("finalize", END)

    return graph.compile()


rag_workflow = build_rag_graph()
