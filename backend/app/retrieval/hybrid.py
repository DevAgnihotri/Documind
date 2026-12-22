"""Hybrid retrieval: Qdrant semantic search + SQLite FTS5 BM25 + RRF + RBAC/ABAC."""

import json
import re
import time
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field
from qdrant_client.models import FieldCondition, Filter, MatchAny, MatchValue
from sqlalchemy import text

from app.auth.policy import UserContext, evaluate_document_access
from app.core.config import get_settings
from app.db.database import SessionLocal
from app.ingestion.embeddings import embed_texts
from app.vectorstore.qdrant_client import get_qdrant_client

_reranker_instance = None


class RetrievalCandidate(BaseModel):
    chunk_uid: str
    parent_chunk_uid: Optional[str] = None
    doc_id: str
    policy_id: Optional[str] = None
    title: str
    department: str
    doc_type: str
    classification: str
    region: str
    status: str
    year: Optional[int] = None
    version: Optional[str] = None
    page_number: Optional[int] = None
    section_heading: Optional[str] = None
    text: str
    semantic_rank: Optional[int] = None
    semantic_score: Optional[float] = None
    keyword_rank: Optional[int] = None
    keyword_score: Optional[float] = None
    rrf_score: float = 0.0
    rrf_rank: Optional[int] = None
    rerank_score: Optional[float] = None


class RetrievalResult(BaseModel):
    query: str
    final_chunks: List[RetrievalCandidate] = Field(default_factory=list)
    semantic_candidates: List[RetrievalCandidate] = Field(default_factory=list)
    keyword_candidates: List[RetrievalCandidate] = Field(default_factory=list)
    rrf_rankings: List[RetrievalCandidate] = Field(default_factory=list)
    latencies_ms: Dict[str, float] = Field(default_factory=dict)
    filter_decisions: Dict[str, Any] = Field(default_factory=dict)
    insufficient_evidence: bool = False
    warnings: List[str] = Field(default_factory=list)


def _sanitize_fts_query(raw_query: str) -> str:
    """Convert raw user query into a safe FTS5 OR query, stripping special syntax."""
    tokens = re.findall(r"[A-Za-z0-9_-]+", raw_query)
    if not tokens:
        return ""
    # Quote each token so hyphens/colons (e.g. POL-FIN-REF-2025) are treated as literals
    return " OR ".join(f'"{t}"' for t in tokens[:16])


def _matches_metadata_filters(
    meta: Dict[str, Any],
    filters: Optional[Dict[str, Any]],
) -> bool:
    """Check whether a candidate's metadata satisfies optional user/query filters."""
    if not filters:
        return True
    if filters.get("departments") and meta.get("department") not in filters["departments"]:
        return False
    if filters.get("years") and meta.get("year") not in filters["years"]:
        return False
    if filters.get("doc_types") and meta.get("doc_type") not in filters["doc_types"]:
        return False
    if filters.get("status") and meta.get("status") != filters["status"]:
        return False
    if filters.get("region") and meta.get("region") not in (filters["region"], "GLOBAL"):
        return False
    return True


def semantic_search(
    query: str,
    user: UserContext,
    filters: Optional[Dict[str, Any]] = None,
    top_k: int = 30,
    include_non_approved: bool = False,
) -> tuple[List[RetrievalCandidate], List[str]]:
    """Run local FastEmbed + Qdrant search with pre-return RBAC/ABAC enforcement."""
    settings = get_settings()
    warnings: List[str] = []
    if not query.strip():
        return [], warnings

    try:
        q_vec = embed_texts([query])[0]
        client = get_qdrant_client()
        existing = {c.name for c in client.get_collections().collections}
        if settings.qdrant_collection_name not in existing:
            warnings.append("Qdrant collection does not exist yet.")
            return [], warnings

        must_conditions = []
        if filters:
            if filters.get("departments"):
                must_conditions.append(
                    FieldCondition(key="department", match=MatchAny(any=filters["departments"]))
                )
            if filters.get("years"):
                must_conditions.append(
                    FieldCondition(key="year", match=MatchAny(any=filters["years"]))
                )
            if filters.get("doc_types"):
                must_conditions.append(
                    FieldCondition(key="doc_type", match=MatchAny(any=filters["doc_types"]))
                )
            if filters.get("status"):
                must_conditions.append(
                    FieldCondition(key="status", match=MatchValue(value=filters["status"]))
                )

        q_filter = Filter(must=must_conditions) if must_conditions else None
        resp = client.query_points(
            collection_name=settings.qdrant_collection_name,
            query=q_vec,
            query_filter=q_filter,
            limit=top_k * 2,  # over-fetch slightly to account for RBAC/ABAC filtering
            with_payload=True,
        )

        results: List[RetrievalCandidate] = []
        rank = 1
        for pt in resp.points:
            p = pt.payload or {}
            allowed, _ = evaluate_document_access(user, p, include_non_approved=include_non_approved)
            if not allowed:
                continue
            if not _matches_metadata_filters(p, filters):
                continue
            results.append(
                RetrievalCandidate(
                    chunk_uid=p["chunk_uid"],
                    parent_chunk_uid=p.get("parent_chunk_uid"),
                    doc_id=p["doc_id"],
                    policy_id=p.get("policy_id"),
                    title=p["title"],
                    department=p["department"],
                    doc_type=p["doc_type"],
                    classification=p["classification"],
                    region=p["region"],
                    status=p["status"],
                    year=p.get("year"),
                    version=p.get("version"),
                    page_number=p.get("page_number"),
                    section_heading=p.get("section_heading"),
                    text=p["text"],
                    semantic_rank=rank,
                    semantic_score=float(pt.score),
                )
            )
            rank += 1
            if len(results) >= top_k:
                break
        return results, warnings
    except Exception as exc:
        warnings.append(f"Semantic search unavailable: {exc}")
        return [], warnings


def keyword_search(
    query: str,
    user: UserContext,
    filters: Optional[Dict[str, Any]] = None,
    top_k: int = 30,
    include_non_approved: bool = False,
) -> tuple[List[RetrievalCandidate], List[str]]:
    """Run SQLite FTS5 BM25 search with pre-return RBAC/ABAC enforcement."""
    warnings: List[str] = []
    fts_q = _sanitize_fts_query(query)
    if not fts_q:
        return [], warnings

    db = SessionLocal()
    try:
        sql = text(
            """
            SELECT
                f.chunk_uid,
                c.parent_chunk_uid,
                d.doc_id,
                d.policy_id,
                d.title,
                d.department,
                d.doc_type,
                d.classification,
                d.region,
                d.allowed_departments,
                dv.status,
                dv.year,
                dv.version,
                c.page_number,
                c.section_heading,
                c.text,
                bm25(chunks_fts) AS bm25_score
            FROM chunks_fts f
            JOIN chunks c ON c.chunk_uid = f.chunk_uid
            JOIN document_versions dv ON dv.id = c.document_version_id
            JOIN documents d ON d.id = dv.document_id
            WHERE chunks_fts MATCH :q
            ORDER BY bm25_score ASC
            LIMIT :lim
            """
        )
        rows = db.execute(sql, {"q": fts_q, "lim": top_k * 3}).mappings().all()
        results: List[RetrievalCandidate] = []
        rank = 1
        for r in rows:
            meta = dict(r)
            allowed, _ = evaluate_document_access(user, meta, include_non_approved=include_non_approved)
            if not allowed:
                continue
            if not _matches_metadata_filters(meta, filters):
                continue
            results.append(
                RetrievalCandidate(
                    chunk_uid=r["chunk_uid"],
                    parent_chunk_uid=r["parent_chunk_uid"],
                    doc_id=r["doc_id"],
                    policy_id=r["policy_id"],
                    title=r["title"],
                    department=r["department"],
                    doc_type=r["doc_type"],
                    classification=r["classification"],
                    region=r["region"],
                    status=r["status"],
                    year=r["year"],
                    version=r["version"],
                    page_number=r["page_number"],
                    section_heading=r["section_heading"],
                    text=r["text"],
                    keyword_rank=rank,
                    keyword_score=float(-r["bm25_score"]),  # negate so higher is better
                )
            )
            rank += 1
            if len(results) >= top_k:
                break
        return results, warnings
    except Exception as exc:
        warnings.append(f"Keyword search error: {exc}")
        return [], warnings
    finally:
        db.close()


def reciprocal_rank_fusion(
    semantic_hits: List[RetrievalCandidate],
    keyword_hits: List[RetrievalCandidate],
    rrf_k: int = 60,
) -> List[RetrievalCandidate]:
    """Combine semantic and keyword rankings using RRF(d) = sum(1 / (k + rank(d)))."""
    merged: Dict[str, RetrievalCandidate] = {}

    for hit in semantic_hits:
        c = hit.model_copy()
        c.rrf_score += 1.0 / (rrf_k + (hit.semantic_rank or 1))
        merged[c.chunk_uid] = c

    for hit in keyword_hits:
        if hit.chunk_uid in merged:
            existing = merged[hit.chunk_uid]
            existing.keyword_rank = hit.keyword_rank
            existing.keyword_score = hit.keyword_score
            existing.rrf_score += 1.0 / (rrf_k + (hit.keyword_rank or 1))
        else:
            c = hit.model_copy()
            c.rrf_score += 1.0 / (rrf_k + (hit.keyword_rank or 1))
            merged[c.chunk_uid] = c

    ranked = sorted(merged.values(), key=lambda x: x.rrf_score, reverse=True)
    for idx, item in enumerate(ranked, start=1):
        item.rrf_rank = idx
    return ranked


def hybrid_retrieve(
    query: str,
    user: UserContext,
    filters: Optional[Dict[str, Any]] = None,
    initial_top_k: Optional[int] = None,
    final_top_k: Optional[int] = None,
    rrf_k: Optional[int] = None,
    similarity_threshold: Optional[float] = None,
    include_non_approved: bool = False,
    mode: str = "hybrid",  # hybrid, semantic, keyword
) -> RetrievalResult:
    """Execute end-to-end authorized hybrid retrieval with diagnostics."""
    settings = get_settings()
    k_init = initial_top_k or settings.initial_top_k
    k_final = final_top_k or settings.final_top_k
    k_rrf = rrf_k or settings.rrf_k
    thresh = similarity_threshold if similarity_threshold is not None else settings.similarity_threshold

    t0 = time.perf_counter()
    warnings: List[str] = []

    sem_hits: List[RetrievalCandidate] = []
    kw_hits: List[RetrievalCandidate] = []

    t_sem0 = time.perf_counter()
    if mode in {"hybrid", "semantic"}:
        sem_hits, sem_w = semantic_search(
            query, user, filters=filters, top_k=k_init, include_non_approved=include_non_approved
        )
        warnings.extend(sem_w)
    t_sem_ms = round((time.perf_counter() - t_sem0) * 1000, 2)

    t_kw0 = time.perf_counter()
    if mode in {"hybrid", "keyword"}:
        kw_hits, kw_w = keyword_search(
            query, user, filters=filters, top_k=k_init, include_non_approved=include_non_approved
        )
        warnings.extend(kw_w)
    t_kw_ms = round((time.perf_counter() - t_kw0) * 1000, 2)

    t_rrf0 = time.perf_counter()
    fused = reciprocal_rank_fusion(sem_hits, kw_hits, rrf_k=k_rrf)
    t_rrf_ms = round((time.perf_counter() - t_rrf0) * 1000, 2)

    # Optional ranking threshold (not a calibrated probability)
    if thresh > 0.0:
        filtered_fused = [
            c for c in fused if (c.semantic_score is None or c.semantic_score >= thresh)
        ]
    else:
        filtered_fused = fused

    final_chunks = filtered_fused[:k_final]
    total_ms = round((time.perf_counter() - t0) * 1000, 2)

    return RetrievalResult(
        query=query,
        final_chunks=final_chunks,
        semantic_candidates=sem_hits,
        keyword_candidates=kw_hits,
        rrf_rankings=fused,
        latencies_ms={
            "semantic_ms": t_sem_ms,
            "keyword_ms": t_kw_ms,
            "rrf_ms": t_rrf_ms,
            "total_ms": total_ms,
        },
        filter_decisions={
            "mode": mode,
            "include_non_approved": include_non_approved,
            "filters": filters or {},
            "similarity_threshold": thresh,
            "user_role": user.role,
            "user_department": user.department,
        },
        insufficient_evidence=len(final_chunks) == 0,
        warnings=warnings,
    )
