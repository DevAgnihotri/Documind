"""Tests for Phase 6 hybrid retrieval (Qdrant + SQLite FTS5 + RRF + RBAC/ABAC)."""

from unittest.mock import patch

from app.auth.policy import UserContext
from app.retrieval.hybrid import hybrid_retrieve


def test_semantic_keyword_and_hybrid_modes() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")

    sem = hybrid_retrieve("enterprise refund policy", fin_mgr, mode="semantic")
    assert len(sem.semantic_candidates) > 0
    assert len(sem.keyword_candidates) == 0

    kw = hybrid_retrieve("enterprise refund policy", fin_mgr, mode="keyword")
    assert len(kw.keyword_candidates) > 0
    assert len(kw.semantic_candidates) == 0

    hyb = hybrid_retrieve("enterprise refund policy", fin_mgr, mode="hybrid")
    assert len(hyb.final_chunks) > 0
    # Verify deduplication in RRF
    uids = [c.chunk_uid for c in hyb.rrf_rankings]
    assert len(uids) == len(set(uids))


def test_exact_identifier_and_authorization() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    eng_emp = UserContext("eng_emp", "employee", "Engineering", "IN-BLR")

    # Finance Manager can retrieve confidential Policy XC123
    res_mgr = hybrid_retrieve("XC123", fin_mgr, mode="hybrid")
    assert any(c.policy_id == "XC123" for c in res_mgr.final_chunks)

    # Engineering Employee is denied Policy XC123
    res_eng = hybrid_retrieve("XC123", eng_emp, mode="hybrid")
    assert not any(c.policy_id == "XC123" for c in res_eng.rrf_rankings)


def test_filters_and_version_comparison() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    res = hybrid_retrieve(
        "refund exceptions",
        fin_mgr,
        filters={"departments": ["Finance"], "years": [2023, 2024, 2025]},
        include_non_approved=True,
        final_top_k=8,
    )
    years_found = {c.year for c in res.final_chunks if c.policy_id == "REF-ENT-01"}
    assert years_found == {2023, 2024, 2025}


def test_empty_and_qdrant_unavailable() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    empty_res = hybrid_retrieve("   ", fin_mgr)
    assert empty_res.insufficient_evidence is True
    assert empty_res.final_chunks == []

    with patch("app.retrieval.hybrid.get_qdrant_client", side_effect=RuntimeError("Qdrant down")):
        degraded = hybrid_retrieve("refund policy", fin_mgr, mode="hybrid")
        assert any("Qdrant down" in w for w in degraded.warnings)
        assert len(degraded.keyword_candidates) > 0
