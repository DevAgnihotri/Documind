"""Security tests for Phase 4 authentication, RBAC, and ABAC policy evaluation."""

import asyncio

import httpx

from app.auth.policy import UserContext, evaluate_document_access
from app.auth.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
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
    hashed2 = hash_password("Secret123!")
    assert hashed != hashed2  # unique random salt
    assert "Secret123!" not in hashed
    assert verify_password("Secret123!", hashed)
    assert not verify_password("Wrong!", hashed)

    # Expired & tampered token checks
    expired = create_access_token({"sub": "fin_emp"}, expires_in_seconds=-10)
    assert decode_access_token(expired) is None
    valid = create_access_token({"sub": "fin_emp"}, expires_in_seconds=60)
    tampered = valid[:-4] + ("aaaa" if not valid.endswith("aaaa") else "bbbb")
    assert decode_access_token(tampered) is None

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

    # Status restriction
    superseded_doc = {**us_doc, "region": "GLOBAL", "department": "Engineering", "status": "superseded"}
    allowed, reason = evaluate_document_access(eng_emp, superseded_doc, include_non_approved=False)
    assert not allowed and "status_restricted" in reason
    allowed, _ = evaluate_document_access(eng_emp, superseded_doc, include_non_approved=True)
    assert allowed


def test_user_listing_rbac() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_demo_users(db)
    finally:
        db.close()

    async def _run() -> tuple[int, int, int]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            r_unauth = await client.get("/api/auth/users")
            emp_tok = (
                await client.post("/api/auth/login", json={"username": "fin_emp", "password": "Finance123!"})
            ).json()["access_token"]
            r_emp = await client.get("/api/auth/users", headers={"Authorization": f"Bearer {emp_tok}"})
            adm_tok = (
                await client.post("/api/auth/login", json={"username": "admin", "password": "Admin123!"})
            ).json()["access_token"]
            r_adm = await client.get("/api/auth/users", headers={"Authorization": f"Bearer {adm_tok}"})
            return r_unauth.status_code, r_emp.status_code, r_adm.status_code

    s_unauth, s_emp, s_adm = asyncio.run(_run())
    assert s_unauth == 401
    assert s_emp == 403
    assert s_adm == 200


def test_ingestion_endpoint_auth_guards() -> None:
    init_db()
    db = SessionLocal()
    try:
        seed_demo_users(db)
    finally:
        db.close()

    async def _run() -> tuple[int, int, int, int]:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            r_job_unauth = await client.get("/api/ingestion/jobs/nonexistent")
            r_run_unauth = await client.post("/api/ingestion/run", json={"source_dir": "./nonexistent"})
            emp_tok = (
                await client.post("/api/auth/login", json={"username": "fin_emp", "password": "Finance123!"})
            ).json()["access_token"]
            r_run_emp = await client.post(
                "/api/ingestion/run",
                headers={"Authorization": f"Bearer {emp_tok}"},
                json={"source_dir": "./nonexistent"},
            )
            adm_tok = (
                await client.post("/api/auth/login", json={"username": "admin", "password": "Admin123!"})
            ).json()["access_token"]
            r_run_adm = await client.post(
                "/api/ingestion/run",
                headers={"Authorization": f"Bearer {adm_tok}"},
                json={"source_dir": "./nonexistent"},
            )
            return (
                r_job_unauth.status_code,
                r_run_unauth.status_code,
                r_run_emp.status_code,
                r_run_adm.status_code,
            )

    s_job_unauth, s_run_unauth, s_run_emp, s_run_adm = asyncio.run(_run())
    assert s_job_unauth == 401
    assert s_run_unauth == 401
    assert s_run_emp == 403
    assert s_run_adm == 404  # passes auth & admin guard, fails on missing directory
