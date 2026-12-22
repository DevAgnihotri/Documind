"""Monitoring summary and secret redaction utilities."""

import re
from typing import Any, Dict, List

from app.db.database import SessionLocal
from app.db.models import AuditEvent, Chunk, Document, IngestionJob

_SECRET_RE = re.compile(
    r"(?i)(api[_-]?key|authorization|bearer|password|secret)\s*[:=]\s*[^\s,;\"']+"
)


def redact_secrets(text: str) -> str:
    """Redact API keys, Bearer tokens, and passwords from log/monitoring strings."""
    return _SECRET_RE.sub(r"\1=[REDACTED]", text)


def get_monitoring_summary() -> Dict[str, Any]:
    """Return actual system counts from SQLite (no fabricated metrics)."""
    db = SessionLocal()
    try:
        docs_count = db.query(Document).count()
        chunks_count = db.query(Chunk).count()
        jobs = db.query(IngestionJob).order_by(IngestionJob.id.desc()).limit(10).all()
        audits = db.query(AuditEvent).order_by(AuditEvent.id.desc()).limit(20).all()
        return {
            "documents_count": docs_count,
            "chunks_count": chunks_count,
            "recent_ingestion_jobs": [
                {
                    "job_uid": j.job_uid,
                    "status": j.status,
                    "total_files": j.total_files,
                    "processed_files": j.processed_files,
                    "failed_files": j.failed_files,
                    "chunks_created": j.chunks_created,
                }
                for j in jobs
            ],
            "recent_audit_events": [
                {
                    "username": a.username,
                    "action": a.action,
                    "decision": a.decision,
                    "reason": redact_secrets(a.reason),
                }
                for a in audits
            ],
        }
    finally:
        db.close()
