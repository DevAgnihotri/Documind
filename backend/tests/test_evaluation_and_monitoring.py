"""Tests for Phase 10 evaluation metrics, secret redaction, and admin monitoring APIs."""

import asyncio

import httpx

from app.auth.seed import seed_demo_users
from app.db.database import SessionLocal, init_db
from app.evaluation.dataset import build_eval_dataset
from app.evaluation.metrics import (
    evaluate_fact_coverage,
    mean_reciprocal_rank,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
)
from app.main import app
from app.monitoring.service import redact_secrets


def test_retrieval_and_fact_metrics() -> None:
    retrieved = ["D2", "D1", "D3", "D4"]
    relevant = ["D1", "D3"]

    assert precision_at_k(retrieved, relevant, 2) == 0.5
    assert recall_at_k(retrieved, relevant, 3) == 1.0
    assert mean_reciprocal_rank(retrieved, relevant) == 0.5
    assert 0.0 < ndcg_at_k(retrieved, relevant, 4) <= 1.0

    # Missing ground truth returns None
    assert precision_at_k(retrieved, [], 5) is None
    assert recall_at_k(retrieved, [], 5) is None
    assert mean_reciprocal_rank(retrieved, []) is None
    assert ndcg_at_k(retrieved, [], 5) is None

    assert evaluate_fact_coverage("Refund window is 45 days and INR 15,000.", ["45 days", "15,000"]) == 1.0
    assert evaluate_fact_coverage("Anything", []) is None


def test_secret_redaction_and_eval_dataset() -> None:
    raw = "api_key=secret123 authorization=Bearer_tok password=mypwd"
    redacted = redact_secrets(raw)
    assert "secret123" not in redacted
    assert "Bearer_tok" not in redacted
    assert "mypwd" not in redacted
    assert "[REDACTED]" in redacted

    cases = build_eval_dataset()
    assert len(cases) == 25


def test_admin_only_monitoring_and_eval_endpoints() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_demo_users(db)
    finally:
        db.close()

    async def _run() -> tuple[int, int, int]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            r_unauth = await client.get("/api/monitoring/summary")
            emp_tok = (
                await client.post("/api/auth/login", json={"username": "fin_emp", "password": "Finance123!"})
            ).json()["access_token"]
            r_emp = await client.get("/api/monitoring/summary", headers={"Authorization": f"Bearer {emp_tok}"})
            adm_tok = (
                await client.post("/api/auth/login", json={"username": "admin", "password": "Admin123!"})
            ).json()["access_token"]
            r_adm = await client.get("/api/monitoring/summary", headers={"Authorization": f"Bearer {adm_tok}"})
            return r_unauth.status_code, r_emp.status_code, r_adm.status_code

    s_unauth, s_emp, s_adm = asyncio.run(_run())
    assert s_unauth == 401
    assert s_emp == 403
    assert s_adm == 200
