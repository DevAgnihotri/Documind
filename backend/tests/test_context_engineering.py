"""Tests for Phase 7 context engineering."""

from app.auth.policy import UserContext
from app.context.engineering import build_context, deduplicate_evidence, ContextEvidenceItem
from app.retrieval.hybrid import RetrievalCandidate, hybrid_retrieve


def test_parent_expansion_and_chronological_versions() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    ret = hybrid_retrieve(
        "refund exceptions 2023 2024 2025",
        fin_mgr,
        filters={"departments": ["Finance"], "years": [2023, 2024, 2025]},
        include_non_approved=True,
        final_top_k=8,
    )
    ctx = build_context(
        "Compare refund exceptions 2023 to 2025",
        ret.final_chunks,
        fin_mgr,
        subquestions=["2023", "2024", "2025"],
        chronological=True,
        include_non_approved=True,
    )
    assert ctx.insufficient_evidence is False
    assert len(ctx.conflicting_versions) >= 1
    assert "POL-FIN-REF-2025" in ctx.formatted_context
    assert ctx.total_tokens_used <= ctx.max_context_tokens


def test_deduplication_preserves_distinct_versions() -> None:
    items = [
        ContextEvidenceItem(
            chunk_uid="c1", doc_id="D1", title="T", department="Finance",
            version="1.0", year=2023, text="Refund limit is 50,000.", token_count=10
        ),
        ContextEvidenceItem(
            chunk_uid="c2", doc_id="D1", title="T", department="Finance",
            version="1.0", year=2023, text="Refund limit is 50,000.", token_count=10
        ),
        ContextEvidenceItem(
            chunk_uid="c3", doc_id="D1", title="T", department="Finance",
            version="2.0", year=2024, text="Refund limit is 50,000.", token_count=10
        ),
    ]
    unique, removed = deduplicate_evidence(items)
    assert removed == 1
    assert len(unique) == 2


def test_token_budget_and_unauthorized_exclusion() -> None:
    eng_emp = UserContext("eng_emp", "employee", "Engineering", "IN-BLR")
    unauth_cand = RetrievalCandidate(
        chunk_uid="x1", doc_id="POL-FIN-XC123-2025", title="Secret Finance",
        department="Finance", doc_type="policy", classification="confidential",
        region="GLOBAL", status="approved", text="Secret USD 5,000 rule."
    )
    ctx = build_context("XC123", [unauth_cand], eng_emp, max_context_tokens=500)
    assert ctx.insufficient_evidence is True
    assert ctx.formatted_context == ""


def test_empty_retrieval_and_small_budget() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    empty_ctx = build_context("anything", [], fin_mgr)
    assert empty_ctx.insufficient_evidence is True

    cands = [
        RetrievalCandidate(
            chunk_uid=f"c{i}", doc_id=f"D{i}", title=f"Doc {i}",
            department="Finance", doc_type="policy", classification="internal",
            region="GLOBAL", status="approved",
            text=" ".join(["word"] * 120), rrf_score=1.0 / (i + 1)
        )
        for i in range(4)
    ]
    budget_ctx = build_context("test", cands, fin_mgr, max_context_tokens=200)
    assert budget_ctx.total_tokens_used <= 200
    assert budget_ctx.diagnostics["excluded_count"] > 0
