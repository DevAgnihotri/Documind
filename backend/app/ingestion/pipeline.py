"""End-to-end modular ingestion pipeline with incremental SHA-256 deduplication."""

import json
import logging
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from qdrant_client.models import Distance, PointStruct, VectorParams
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.database import SessionLocal
from app.db.models import Chunk, Document, DocumentVersion, IngestionJob, IngestionJobItem
from app.ingestion.chunker import build_parent_child_chunks
from app.ingestion.embeddings import embed_texts
from app.ingestion.parsers import SUPPORTED_EXTENSIONS, compute_sha256, parse_document
from app.vectorstore.qdrant_client import get_qdrant_client

logger = logging.getLogger("documind.ingestion")


def _ensure_qdrant_collection(vector_size: int = 384) -> None:
    """Create Qdrant collection if it does not exist."""
    settings = get_settings()
    client = get_qdrant_client()
    existing = {c.name for c in client.get_collections().collections}
    if settings.qdrant_collection_name not in existing:
        client.create_collection(
            collection_name=settings.qdrant_collection_name,
            vectors_config=VectorParams(size=vector_size, distance=Distance.COSINE),
        )


def _discover_entries(source_dir: Path) -> List[Dict[str, Any]]:
    """Discover files from manifest.json if present, otherwise scan directory."""
    manifest_path = source_dir / "manifest.json"
    if manifest_path.exists():
        entries = json.loads(manifest_path.read_text(encoding="utf-8"))
        for e in entries:
            e["_abs_path"] = str((source_dir / e["file_path"]).resolve())
        return entries

    discovered: List[Dict[str, Any]] = []
    for fp in sorted(source_dir.rglob("*")):
        if fp.is_file() and fp.suffix.lower() in SUPPORTED_EXTENSIONS:
            discovered.append(
                {
                    "doc_id": fp.stem,
                    "policy_id": None,
                    "title": fp.stem.replace("_", " "),
                    "file_path": str(fp.relative_to(source_dir)),
                    "_abs_path": str(fp.resolve()),
                    "format": fp.suffix.lower().lstrip("."),
                    "department": "General",
                    "doc_type": "document",
                    "version": "1.0",
                    "year": None,
                    "effective_date": None,
                    "status": "approved",
                    "classification": "internal",
                    "region": "GLOBAL",
                    "allowed_departments": ["General"],
                }
            )
    return discovered


def ingest_single_entry(db: Session, entry: Dict[str, Any], job_uid: str) -> str:
    """Ingest one document entry. Returns 'ingested', 'skipped', or 'failed'."""
    settings = get_settings()
    abs_path = Path(entry["_abs_path"])
    doc_id = entry["doc_id"]

    # 1. Validation
    if not abs_path.exists() or not abs_path.is_file():
        db.add(
            IngestionJobItem(
                job_uid=job_uid,
                doc_id=doc_id,
                file_path=str(abs_path),
                status="failed",
                error_message="File does not exist",
            )
        )
        return "failed"

    size_bytes = abs_path.stat().st_size
    if size_bytes == 0 or size_bytes > settings.max_file_size_mb * 1024 * 1024:
        db.add(
            IngestionJobItem(
                job_uid=job_uid,
                doc_id=doc_id,
                file_path=str(abs_path),
                status="failed",
                error_message=f"Invalid file size: {size_bytes} bytes",
            )
        )
        return "failed"

    if abs_path.suffix.lower() not in SUPPORTED_EXTENSIONS:
        db.add(
            IngestionJobItem(
                job_uid=job_uid,
                doc_id=doc_id,
                file_path=str(abs_path),
                status="failed",
                error_message=f"Unsupported extension: {abs_path.suffix}",
            )
        )
        return "failed"

    # 2. SHA-256 duplicate / incremental check
    sha256 = compute_sha256(abs_path)
    doc_row = db.query(Document).filter(Document.doc_id == doc_id).first()
    if doc_row is not None:
        existing_ver = (
            db.query(DocumentVersion)
            .filter(
                DocumentVersion.document_id == doc_row.id,
                DocumentVersion.sha256 == sha256,
            )
            .first()
        )
        if existing_ver is not None:
            db.add(
                IngestionJobItem(
                    job_uid=job_uid,
                    doc_id=doc_id,
                    file_path=str(abs_path),
                    status="skipped",
                    chunks_count=0,
                )
            )
            return "skipped"

    # 3. Parse & chunk
    try:
        sections = parse_document(abs_path)
        if not sections:
            raise ValueError("No extractable text found in document")
    except Exception as exc:
        db.add(
            IngestionJobItem(
                job_uid=job_uid,
                doc_id=doc_id,
                file_path=str(abs_path),
                status="failed",
                error_message=str(exc),
            )
        )
        return "failed"

    version_str = str(entry.get("version", "1.0"))
    if doc_row is None:
        doc_row = Document(
            doc_id=doc_id,
            policy_id=entry.get("policy_id"),
            title=entry.get("title", doc_id),
            file_path=entry.get("file_path", str(abs_path)),
            file_format=entry.get("format", abs_path.suffix.lower().lstrip(".")),
            department=entry.get("department", "General"),
            doc_type=entry.get("doc_type", "document"),
            classification=entry.get("classification", "internal"),
            region=entry.get("region", "GLOBAL"),
            allowed_departments=json.dumps(entry.get("allowed_departments", [])),
            current_version=version_str,
            status=entry.get("status", "approved"),
        )
        db.add(doc_row)
        db.flush()
    else:
        # Mark previous versions as non-current while preserving history
        db.query(DocumentVersion).filter(DocumentVersion.document_id == doc_row.id).update(
            {"is_current": 0}
        )
        doc_row.current_version = version_str
        doc_row.status = entry.get("status", doc_row.status)

    ver_row = DocumentVersion(
        document_id=doc_row.id,
        version=version_str,
        year=entry.get("year"),
        effective_date=entry.get("effective_date"),
        status=entry.get("status", "approved"),
        sha256=sha256,
        file_size_bytes=size_bytes,
        is_current=1,
    )
    db.add(ver_row)
    db.flush()

    chunks = build_parent_child_chunks(
        doc_id=doc_id,
        version=f"{version_str}-{ver_row.id}",
        sections=sections,
        child_tokens=settings.chunk_size_tokens,
        overlap_tokens=settings.chunk_overlap_tokens,
        parent_tokens=settings.parent_chunk_size_tokens,
    )

    child_chunks = [c for c in chunks if not c.is_parent]
    vectors = embed_texts([c.text for c in child_chunks])

    # 4. Persist chunks in SQLite + FTS5
    for c in chunks:
        db.add(
            Chunk(
                chunk_uid=c.chunk_uid,
                document_version_id=ver_row.id,
                parent_chunk_uid=c.parent_chunk_uid,
                is_parent=1 if c.is_parent else 0,
                chunk_index=c.chunk_index,
                page_number=c.page_number,
                section_heading=c.section_heading,
                token_count=c.token_count,
                text=c.text,
            )
        )
        if not c.is_parent:
            db.execute(
                text(
                    """
                    INSERT INTO chunks_fts (chunk_uid, doc_id, policy_id, title, section_heading, text)
                    VALUES (:chunk_uid, :doc_id, :policy_id, :title, :section_heading, :text)
                    """
                ),
                {
                    "chunk_uid": c.chunk_uid,
                    "doc_id": doc_id,
                    "policy_id": entry.get("policy_id") or "",
                    "title": doc_row.title,
                    "section_heading": c.section_heading or "",
                    "text": c.text,
                },
            )

    # 5. Index child chunks in Qdrant
    if child_chunks and vectors:
        _ensure_qdrant_collection(vector_size=len(vectors[0]))
        client = get_qdrant_client()
        points = [
            PointStruct(
                id=str(uuid.uuid5(uuid.NAMESPACE_DNS, c.chunk_uid)),
                vector=vec,
                payload={
                    "chunk_uid": c.chunk_uid,
                    "parent_chunk_uid": c.parent_chunk_uid,
                    "doc_id": doc_id,
                    "policy_id": entry.get("policy_id"),
                    "title": doc_row.title,
                    "department": doc_row.department,
                    "doc_type": doc_row.doc_type,
                    "classification": doc_row.classification,
                    "region": doc_row.region,
                    "status": ver_row.status,
                    "year": ver_row.year,
                    "version": ver_row.version,
                    "allowed_departments": entry.get("allowed_departments", []),
                    "page_number": c.page_number,
                    "section_heading": c.section_heading,
                    "text": c.text,
                },
            )
            for c, vec in zip(child_chunks, vectors)
        ]
        client.upsert(collection_name=settings.qdrant_collection_name, points=points)

    db.add(
        IngestionJobItem(
            job_uid=job_uid,
            doc_id=doc_id,
            file_path=str(abs_path),
            status="ingested",
            chunks_count=len(chunks),
        )
    )
    return "ingested"


def run_ingestion_job(source_dir: Path, job_uid: Optional[str] = None) -> Dict[str, Any]:
    """Run a full ingestion job synchronously (can be invoked in a background task)."""
    uid = job_uid or str(uuid.uuid4())
    db = SessionLocal()
    try:
        entries = _discover_entries(source_dir)
        job = db.query(IngestionJob).filter(IngestionJob.job_uid == uid).first()
        if job is None:
            job = IngestionJob(job_uid=uid, source_dir=str(source_dir), status="running")
            db.add(job)
        else:
            job.status = "running"
        job.total_files = len(entries)
        db.commit()

        for entry in entries:
            outcome = ingest_single_entry(db, entry, uid)
            if outcome == "ingested":
                job.processed_files += 1
            elif outcome == "skipped":
                job.skipped_duplicates += 1
            else:
                job.failed_files += 1
            db.commit()

        total_chunks = (
            db.query(IngestionJobItem)
            .filter(IngestionJobItem.job_uid == uid, IngestionJobItem.status == "ingested")
            .all()
        )
        job.chunks_created = sum(item.chunks_count for item in total_chunks)
        job.status = "completed"
        job.finished_at = datetime.now(timezone.utc)
        db.commit()

        return {
            "job_uid": uid,
            "status": job.status,
            "total_files": job.total_files,
            "processed_files": job.processed_files,
            "skipped_duplicates": job.skipped_duplicates,
            "failed_files": job.failed_files,
            "chunks_created": job.chunks_created,
        }
    except Exception as exc:
        logger.exception("Ingestion job %s failed: %s", uid, exc)
        if "job" in locals() and job is not None:
            job.status = "failed"
            job.error_summary = str(exc)
            job.finished_at = datetime.now(timezone.utc)
            db.commit()
        raise
    finally:
        db.close()
