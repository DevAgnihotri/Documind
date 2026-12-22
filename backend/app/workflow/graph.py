"""LangGraph workflow orchestrating auth, query understanding, hybrid retrieval, context, and generation."""

import time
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


def _trace(state: WorkflowState, node: str, t0: float, status: str, count: int = 0) -> List[Dict[str, Any]]:
    trace = list(state.get("node_trace", []))
    trace.append(
        {
            "node": node,
            "duration_ms": round((time.perf_counter() - t0) * 1000, 2),
            "status": status,
            "count": count,
        }
    )
    return trace


def validate_auth_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    user = state.get("user")
    if user is None or not user.username:
        return {
            "auth_error": "Authentication required.",
            "node_trace": _trace(state, "validate_auth", t0, "denied"),
        }
    return {"auth_error": None, "node_trace": _trace(state, "validate_auth", t0, "ok")}


def understand_query_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    res = understand_query(state["query"], user=state.get("user"))
    return {
        "understanding": res,
        "warnings": list(state.get("warnings", [])) + res.warnings,
        "node_trace": _trace(state, "understand_query", t0, "ok", len(res.expanded_queries)),
    }


def build_filters_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    u = state["understanding"]
    filters = dict(u.metadata_filters) if u else {}
    include_non_approved = not (u.prefer_approved_only if u else True)
    return {
        "filters": filters,
        "include_non_approved": include_non_approved,
        "node_trace": _trace(state, "build_filters", t0, "ok", len(filters)),
    }


def hybrid_retrieve_node(state: WorkflowState) -> Dict[str, Any]:
    t0 = time.perf_counter()
    u = state["understanding"]
    mode = "keyword" if (u and u.prefer_keyword) else "hybrid"
    ret = hybrid_retrieve(
        query=u.rewritten_query if u else state["query"],
        user=state["user"],
        filters=state.get("filters"),
        include_non_approved=state.get("include_non_approved", False),
        mode=mode,
    )
    return {
        "retrieval": ret,
        "warnings": list(state.get("warnings", [])) + ret.warnings,
        "node_trace": _trace(state, "hybrid_retrieve", t0, "ok", len(ret.final_chunks)),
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
        "node_trace": _trace(state, "build_context", t0, "ok", len(ctx.included_items)),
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
        "node_trace": _trace(state, "generate_answer", t0, "ok", len(gen.citations)),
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
        return {"generation": gen, "node_trace": _trace(state, "finalize", t0, "auth_error")}

    if state.get("generation") is None:
        ctx = state.get("context")
        gen = GenerationResult(
            answer="Insufficient authorized evidence was found in the knowledge base to answer this question.",
            evidence_coverage="none",
            conflicting_versions=ctx.conflicting_versions if ctx else [],
            insufficient_evidence=True,
        )
        return {"generation": gen, "node_trace": _trace(state, "finalize", t0, "insufficient_evidence")}

    return {"node_trace": _trace(state, "finalize", t0, "ok")}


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
