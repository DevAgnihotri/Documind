"""Isolated temporary SQLite, FTS5, and Qdrant fixtures for pytest."""

from pathlib import Path

import pytest
from qdrant_client import QdrantClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import app.api.auth as auth_api_mod
import app.context.engineering as ctx_mod
import app.db.database as db_mod
import app.ingestion.pipeline as pipe_mod
import app.monitoring.service as mon_mod
import app.retrieval.hybrid as ret_mod
import app.vectorstore.qdrant_client as qdrant_mod
from app.auth.seed import seed_demo_users
from app.core.config import get_settings
from app.ingestion.pipeline import run_ingestion_job


@pytest.fixture(scope="session", autouse=True)
def isolated_test_storage(tmp_path_factory: pytest.TempPathFactory):
    """Isolate all tests from persistent documind.db and qdrant_storage."""
    tmp_dir = tmp_path_factory.mktemp("documind_test_env")
    tmp_db = (tmp_dir / "test_documind.db").resolve()
    tmp_qdrant = (tmp_dir / "test_qdrant").resolve()
    tmp_qdrant.mkdir(parents=True, exist_ok=True)

    # Override settings paths
    settings = get_settings()
    orig_db_path = settings.sqlite_db_path
    orig_qdrant_path = settings.qdrant_path
    settings.sqlite_db_path = str(tmp_db)
    settings.qdrant_path = str(tmp_qdrant)

    # Override SQLAlchemy engine & SessionLocal
    test_engine = create_engine(
        f"sqlite:///{tmp_db.as_posix()}",
        connect_args={"check_same_thread": False},
    )
    test_session_local = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)

    orig_engine = db_mod.engine
    orig_session_local = db_mod.SessionLocal
    db_mod.engine = test_engine
    db_mod.SessionLocal = test_session_local
    pipe_mod.SessionLocal = test_session_local
    ret_mod.SessionLocal = test_session_local
    ctx_mod.SessionLocal = test_session_local
    auth_api_mod.SessionLocal = test_session_local
    mon_mod.SessionLocal = test_session_local

    # Override Qdrant singleton
    orig_qdrant_client = qdrant_mod._qdrant_client
    qdrant_mod._qdrant_client = QdrantClient(path=str(tmp_qdrant))

    # Initialize schema, seed demo users, and ingest synthetic dataset into temp storage
    db_mod.init_db()
    db = test_session_local()
    try:
        seed_demo_users(db)
    finally:
        db.close()

    synthetic_dir = Path("./data/synthetic")
    if synthetic_dir.exists():
        run_ingestion_job(synthetic_dir)

    yield

    # Teardown
    if qdrant_mod._qdrant_client is not None:
        qdrant_mod._qdrant_client.close()
    qdrant_mod._qdrant_client = orig_qdrant_client
    db_mod.engine = orig_engine
    db_mod.SessionLocal = orig_session_local
    pipe_mod.SessionLocal = orig_session_local
    ret_mod.SessionLocal = orig_session_local
    ctx_mod.SessionLocal = orig_session_local
    auth_api_mod.SessionLocal = orig_session_local
    mon_mod.SessionLocal = orig_session_local
    settings.sqlite_db_path = orig_db_path
    settings.qdrant_path = orig_qdrant_path
