"""Tests for Phase 3 ingestion, deduplication, versioning, and indexing."""

import uuid
from pathlib import Path

from sqlalchemy import text

import app.db.database as db_mod
from app.db.database import init_db
from app.db.models import Chunk, Document, DocumentVersion
from app.ingestion.pipeline import run_ingestion_job
from data_gen.writers import write_csv, write_docx, write_pdf, write_txt


def test_ingestion_all_formats_dedup_and_versioning(tmp_path: Path) -> None:
    init_db()
    meta = {
        "doc_id": "TEST-001",
        "policy_id": "POL-T1",
        "department": "Finance",
        "version": "1.0",
        "status": "approved",
        "effective_date": "2025-01-01",
        "classification": "internal",
    }
    secs = [{"heading": "Section 1", "body": "Refund limit is INR 50,000 for 2025."}]

    prefix = uuid.uuid4().hex[:8]
    write_txt(tmp_path / f"{prefix}_txt.txt", "Test TXT", meta, secs)
    write_docx(tmp_path / f"{prefix}_docx.docx", "Test DOCX", meta, secs)
    write_pdf(tmp_path / f"{prefix}_pdf.pdf", "Test PDF", meta, secs)
    write_csv(tmp_path / f"{prefix}_csv.csv", [{"invoice_id": "INV-1", "amount": 1000}])

    # 1. First ingestion
    res1 = run_ingestion_job(tmp_path)
    assert res1["status"] == "completed"
    assert res1["total_files"] == 4
    assert res1["processed_files"] == 4
    assert res1["failed_files"] == 0
    assert res1["chunks_created"] >= 8  # at least 1 parent + 1 child per file

    # Verify parent-child relationship & FTS5
    db = db_mod.SessionLocal()
    try:
        children = db.query(Chunk).filter(Chunk.is_parent == 0).all()
        assert len(children) >= 4
        assert all(c.parent_chunk_uid is not None for c in children)
        fts_count = db.execute(text("SELECT COUNT(*) FROM chunks_fts")).scalar()
        assert fts_count >= 4
    finally:
        db.close()

    # 2. Second ingestion (unchanged -> all skipped)
    res2 = run_ingestion_job(tmp_path)
    assert res2["processed_files"] == 0
    assert res2["skipped_duplicates"] == 4

    # 3. Modify one file -> only 1 reprocessed, history preserved
    write_txt(
        tmp_path / f"{prefix}_txt.txt",
        "Test TXT",
        meta,
        [{"heading": "Section 1", "body": "Updated refund limit is INR 75,000."}],
    )
    res3 = run_ingestion_job(tmp_path)
    assert res3["processed_files"] == 1
    assert res3["skipped_duplicates"] == 3

    db = db_mod.SessionLocal()
    try:
        doc = db.query(Document).filter(Document.doc_id == f"{prefix}_txt").first()
        assert doc is not None
        vers = db.query(DocumentVersion).filter(DocumentVersion.document_id == doc.id).all()
        assert len(vers) == 2
        assert sum(v.is_current for v in vers) == 1
    finally:
        db.close()
