"""Ingestion and document library API endpoints."""

import uuid
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, BackgroundTasks, HTTPException
from pydantic import BaseModel

from app.db.database import SessionLocal
from app.db.models import Document, IngestionJob, IngestionJobItem
from app.ingestion.pipeline import run_ingestion_job

router = APIRouter(prefix="/api", tags=["ingestion"])


class IngestionRunRequest(BaseModel):
    source_dir: str = "./data/synthetic"


@router.post("/ingestion/run")
def start_ingestion(req: IngestionRunRequest, background_tasks: BackgroundTasks) -> Dict[str, Any]:
    """Start a background ingestion job for a directory."""
    src = Path(req.source_dir)
    if not src.exists():
        raise HTTPException(status_code=404, detail=f"Source directory not found: {src}")

    job_uid = str(uuid.uuid4())
    db = SessionLocal()
    try:
        db.add(IngestionJob(job_uid=job_uid, source_dir=str(src), status="queued"))
        db.commit()
    finally:
        db.close()

    background_tasks.add_task(run_ingestion_job, src, job_uid)
    return {"job_uid": job_uid, "status": "queued"}


@router.get("/ingestion/jobs/{job_uid}")
def get_ingestion_job(job_uid: str) -> Dict[str, Any]:
    """Return progress and per-file errors for an ingestion job."""
    db = SessionLocal()
    try:
        job = db.query(IngestionJob).filter(IngestionJob.job_uid == job_uid).first()
        if job is None:
            raise HTTPException(status_code=404, detail="Ingestion job not found")
        failed_items = (
            db.query(IngestionJobItem)
            .filter(IngestionJobItem.job_uid == job_uid, IngestionJobItem.status == "failed")
            .all()
        )
        return {
            "job_uid": job.job_uid,
            "status": job.status,
            "total_files": job.total_files,
            "processed_files": job.processed_files,
            "skipped_duplicates": job.skipped_duplicates,
            "failed_files": job.failed_files,
            "chunks_created": job.chunks_created,
            "errors": [
                {"doc_id": i.doc_id, "file_path": i.file_path, "error": i.error_message}
                for i in failed_items
            ],
        }
    finally:
        db.close()


@router.get("/documents")
def list_documents(limit: int = 50, offset: int = 0) -> List[Dict[str, Any]]:
    """List ingested documents."""
    db = SessionLocal()
    try:
        docs = db.query(Document).offset(offset).limit(limit).all()
        return [
            {
                "doc_id": d.doc_id,
                "policy_id": d.policy_id,
                "title": d.title,
                "department": d.department,
                "doc_type": d.doc_type,
                "format": d.file_format,
                "version": d.current_version,
                "status": d.status,
                "classification": d.classification,
            }
            for d in docs
        ]
    finally:
        db.close()
