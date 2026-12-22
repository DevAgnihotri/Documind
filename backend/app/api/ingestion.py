"""Ingestion and document library API endpoints."""

import uuid
from pathlib import Path
from typing import Any, Dict, List

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel

from app.api.auth import get_current_user
from app.auth.policy import UserContext, evaluate_document_access
from app.db.database import SessionLocal
from app.db.models import Document, IngestionJob, IngestionJobItem
from app.ingestion.pipeline import run_ingestion_job

router = APIRouter(prefix="/api", tags=["ingestion"])


class IngestionRunRequest(BaseModel):
    source_dir: str = "./data/synthetic"


@router.post("/ingestion/run")
def start_ingestion(
    req: IngestionRunRequest,
    background_tasks: BackgroundTasks,
    user: UserContext = Depends(get_current_user),
) -> Dict[str, Any]:
    """Start a background ingestion job for a directory (admin only)."""
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin role required to start ingestion")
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
def get_ingestion_job(
    job_uid: str,
    user: UserContext = Depends(get_current_user),
) -> Dict[str, Any]:
    """Return progress and per-file errors for an ingestion job (authenticated)."""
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


@router.get("/ingestion/jobs")
def list_ingestion_jobs(
    limit: int = 20,
    user: UserContext = Depends(get_current_user),
) -> List[Dict[str, Any]]:
    """List recent ingestion jobs (authenticated users)."""
    db = SessionLocal()
    try:
        jobs = db.query(IngestionJob).order_by(IngestionJob.id.desc()).limit(limit).all()
        return [
            {
                "job_uid": j.job_uid,
                "source_dir": j.source_dir,
                "status": j.status,
                "total_files": j.total_files,
                "processed_files": j.processed_files,
                "skipped_duplicates": j.skipped_duplicates,
                "failed_files": j.failed_files,
                "chunks_created": j.chunks_created,
                "started_at": j.started_at.isoformat() if j.started_at else None,
                "finished_at": j.finished_at.isoformat() if j.finished_at else None,
                "error_summary": j.error_summary,
            }
            for j in jobs
        ]
    finally:
        db.close()


@router.get("/documents")
def list_documents(
    limit: int = 150,
    offset: int = 0,
    department: str = "",
    doc_type: str = "",
    include_non_approved: bool = False,
    user: UserContext = Depends(get_current_user),
) -> List[Dict[str, Any]]:
    """List ingested documents filtered through backend RBAC/ABAC policy."""
    db = SessionLocal()
    try:
        query = db.query(Document)
        if department:
            query = query.filter(Document.department == department)
        if doc_type:
            query = query.filter(Document.doc_type == doc_type)
        docs = query.order_by(Document.doc_id.asc()).all()
        authorized: List[Dict[str, Any]] = []
        for d in docs:
            allowed, _ = evaluate_document_access(
                user,
                {
                    "department": d.department,
                    "classification": d.classification,
                    "region": d.region,
                    "status": d.status,
                    "allowed_departments": d.allowed_departments,
                },
                include_non_approved=include_non_approved,
            )
            if not allowed:
                continue
            authorized.append(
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
                    "region": d.region,
                }
            )
        return authorized[offset : offset + limit]
    finally:
        db.close()
