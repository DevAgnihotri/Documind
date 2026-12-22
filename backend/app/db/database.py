"""SQLite database engine, session management, and health check."""

from pathlib import Path
from typing import Dict

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import get_settings


class Base(DeclarativeBase):
    """Base class for SQLAlchemy ORM models."""


settings = get_settings()
db_path = Path(settings.sqlite_db_path).resolve()
SQLALCHEMY_DATABASE_URL = f"sqlite:///{db_path.as_posix()}"

engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db() -> None:
    """Create database tables and FTS5 virtual table if they do not exist."""
    import app.db.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    with engine.begin() as conn:
        conn.execute(
            text(
                """
                CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
                    chunk_uid UNINDEXED,
                    doc_id UNINDEXED,
                    policy_id,
                    title,
                    section_heading,
                    text
                )
                """
            )
        )


def check_sqlite_health() -> Dict[str, str]:
    """Verify SQLite connectivity by executing a lightweight query."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "healthy", "path": str(db_path)}
    except Exception as exc:
        return {"status": "unhealthy", "error": str(exc)}
