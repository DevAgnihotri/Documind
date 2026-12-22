"""Security tests for Phase 4 authentication, RBAC, and ABAC policy evaluation."""

import asyncio

import httpx

from app.auth.policy import UserContext, evaluate_document_access
from app.auth.security import hash_password, verify_password
from app.auth.seed import seed_demo_users
from app.db.database import SessionLocal, init_db
from app.main import app


def test_password_hashing_and_login_flow() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_demo_users(db)
    finally:
        db.close()
    hashed = hash_password("Secret123!")
    assert "Secret123!" not in hashed
    assert verify_password("Secret123!", hashed)
    assert not verify_password("Wrong!", hashed)

    async def _run() -> tuple[httpx.Response, httpx.Response]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            r_login = await client.post(
                "/api/auth/login", json={"username": "fin_emp", "password": "Finance123!"}
            )
            token = r_login.json()["access_token"]
            r_me = await client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
            return r_login, r_me

    r_login, r_me = asyncio.run(_run())
    assert r_login.status_code == 200
    assert r_me.status_code == 200
    assert r_me.json()["department"] == "Finance"
    assert r_me.json()["role"] == "employee"


def test_rbac_abac_policy_enforcement() -> None:
    fin_emp = UserContext("fin_emp", "employee", "Finance", "GLOBAL")
    fin_mgr = UserContext("fin_mgr", "manager", "Finance", "GLOBAL")
    eng_emp = UserContext("eng_emp", "employee", "Engineering", "IN-BLR")
    admin = UserContext("admin", "admin", "Operations", "GLOBAL")

    fin_conf_doc = {
        "doc_id": "POL-FIN-XC123-2025",
        "department": "Finance",
        "allowed_departments": ["Finance", "Operations"],
        "classification": "confidential",
        "region": "GLOBAL",
        "status": "approved",
    }
    restricted_doc = {
        "doc_id": "DOC-SEC-001",
        "department": "Operations",
        "allowed_departments": ["Operations"],
        "classification": "restricted",
        "region": "GLOBAL",
        "status": "approved",
    }
    us_doc = {
        "doc_id": "DOC-SALES-US",
        "department": "Sales",
        "allowed_departments": ["Sales", "Engineering"],
        "classification": "internal",
        "region": "US-WEST",
        "status": "approved",
    }

    # Cross-department denial
    allowed, reason = evaluate_document_access(eng_emp, fin_conf_doc)
    assert not allowed and "department_denied" in reason

    # Confidential denied for employee, allowed for manager
    allowed, _ = evaluate_document_access(fin_emp, fin_conf_doc)
    assert not allowed
    allowed, _ = evaluate_document_access(fin_mgr, fin_conf_doc)
    assert allowed

    # Restricted denied for manager, allowed for admin
    allowed, _ = evaluate_document_access(fin_mgr, restricted_doc)
    assert not allowed
    allowed, _ = evaluate_document_access(admin, restricted_doc)
    assert allowed

    # Region restriction
    allowed, reason = evaluate_document_access(eng_emp, us_doc)
    assert not allowed and "region_mismatch" in reason
