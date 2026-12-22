"""Tests for Phase 9 LangGraph workflow orchestration."""

from unittest.mock import MagicMock

from app.auth.policy import UserContext
from app.llm.providers import LLMResponse, ProviderError
from app.workflow.graph import rag_workflow


def test_workflow_end_to_end_with_mocked_llm() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    mock_llm = MagicMock()
    mock_llm.provider_name = "gemini"
    mock_llm.model = "gemini-3.8-flash"
    mock_llm.generate.return_value = LLMResponse(
        text="The 2025 refund window is 45 days [POL-FIN-REF-2025].",
        provider="gemini",
        model="gemini-3.8-flash",
        token_usage={"total_tokens": 42},
        latency_ms=120.0,
    )

    state = rag_workflow.invoke(
        {"query": "What is the current enterprise refund policy?", "user": fin_mgr, "llm_provider": mock_llm}
    )
    gen = state["generation"]
    assert gen.insufficient_evidence is False
    assert "45 days" in gen.answer
    assert any(c.doc_id == "POL-FIN-REF-2025" for c in gen.citations)
    assert [n["node"] for n in state["node_trace"]] == [
        "validate_auth",
        "understand_query",
        "build_filters",
        "hybrid_retrieve",
        "build_context",
        "generate_answer",
        "finalize",
    ]


def test_workflow_auth_failure_and_insufficient_evidence() -> None:
    # Missing user -> routes directly to finalize
    s_unauth = rag_workflow.invoke({"query": "refund policy", "user": None})
    assert s_unauth["generation"].insufficient_evidence is True
    assert [n["node"] for n in s_unauth["node_trace"]] == ["validate_auth", "finalize"]

    # Unauthorized cross-department query -> empty retrieval -> routes to finalize without calling LLM
    eng_emp = UserContext("eng_emp", "employee", "Engineering", "IN-BLR")
    mock_llm = MagicMock()
    s_denied = rag_workflow.invoke({"query": "Find policy XC123", "user": eng_emp, "llm_provider": mock_llm})
    assert s_denied["generation"].insufficient_evidence is True
    mock_llm.generate.assert_not_called()


def test_workflow_provider_timeout_handling() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    failing_llm = MagicMock()
    failing_llm.provider_name = "gemini"
    failing_llm.model = "gemini-3.8-flash"
    failing_llm.generate.side_effect = ProviderError("gemini request timed out.")

    state = rag_workflow.invoke(
        {"query": "What is the current enterprise refund policy?", "user": fin_mgr, "llm_provider": failing_llm}
    )
    assert any("timed out" in w for w in state["warnings"])
    assert len(state["generation"].citations) > 0


def test_workflow_conflicting_versions_and_citation_filtering() -> None:
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    mock_llm = MagicMock()
    mock_llm.provider_name = "gemini"
    mock_llm.model = "gemini-3.8-flash"
    # LLM cites POL-FIN-REF-2025 and invents FAKE-DOC-999
    mock_llm.generate.return_value = LLMResponse(
        text="2023 had 14 days, 2024 had 30 days, 2025 has 45 days [POL-FIN-REF-2025] [FAKE-DOC-999].",
        provider="gemini",
        model="gemini-3.8-flash",
        token_usage={"total_tokens": 55},
    )
    state = rag_workflow.invoke(
        {"query": "Compare refund exceptions from 2023 to 2025", "user": fin_mgr, "llm_provider": mock_llm}
    )
    gen = state["generation"]
    assert len(gen.conflicting_versions) >= 1
    assert not any(c.doc_id == "FAKE-DOC-999" for c in gen.citations)
    assert any(c.doc_id == "POL-FIN-REF-2025" for c in gen.citations)


def test_ask_endpoint_http_compatibility() -> None:
    import asyncio
    import httpx
    from app.auth.seed import seed_demo_users
    from app.db.database import SessionLocal, init_db
    from app.main import app

    init_db()
    db = SessionLocal()
    try:
        seed_demo_users(db)
    finally:
        db.close()

    async def _run() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            tok = (
                await client.post("/api/auth/login", json={"username": "fin_mgr", "password": "FinanceMgr123!"})
            ).json()["access_token"]
            return await client.post(
                "/api/query/ask",
                headers={"Authorization": f"Bearer {tok}"},
                json={"query": "What is the current enterprise refund policy?", "disable_llm": True},
            )

    resp = asyncio.run(_run())
    assert resp.status_code == 200
    data = resp.json()
    assert data["provider"] == "disabled"
    assert len(data["node_trace"]) == 7
    assert len(data["citations"]) > 0
