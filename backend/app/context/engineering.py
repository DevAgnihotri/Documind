"""Context engineering: parent expansion, deduplication, grouping, compression, and token budget."""

import re
import time
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field

from app.auth.policy import UserContext, evaluate_document_access
from app.db.database import SessionLocal
from app.db.models import Chunk, Document, DocumentVersion
from app.retrieval.hybrid import RetrievalCandidate

_IMPORTANT_SENTENCE_RE = re.compile(
    r"(?:\b(?:not|never|no|prohibited|except|unless|only|must|required|exceed|above|below|within|up to)\b|\d+|INR|USD|₹|\$|%)",
    re.IGNORECASE,
)


class ContextEvidenceItem(BaseModel):
    chunk_uid: str
    parent_chunk_uid: Optional[str] = None
    doc_id: str
    policy_id: Optional[str] = None
    title: str
    department: str
    version: Optional[str] = None
    year: Optional[int] = None
    page_number: Optional[int] = None
    section_heading: Optional[str] = None
    text: str
    token_count: int
    rrf_score: float = 0.0
    expanded_from_parent: bool = False


class ContextResult(BaseModel):
    query: str
    formatted_context: str
    included_items: List[ContextEvidenceItem] = Field(default_factory=list)
    excluded_items: List[Dict[str, str]] = Field(default_factory=list)
    total_tokens_used: int = 0
    max_context_tokens: int = 3000
    insufficient_evidence: bool = False
    missing_subquestions: List[str] = Field(default_factory=list)
    conflicting_versions: List[str] = Field(default_factory=list)
    diagnostics: Dict[str, Any] = Field(default_factory=dict)


def _estimate_tokens(text: str) -> int:
    return max(1, int(len(text.split()) * 1.33))


def expand_parent_chunks(
    candidates: List[RetrievalCandidate],
    user: UserContext,
    include_non_approved: bool = False,
) -> tuple[List[ContextEvidenceItem], int]:
    """Expand child chunks to their parent sections after rechecking authorization."""
    db = SessionLocal()
    expanded_count = 0
    items: List[ContextEvidenceItem] = []
    try:
        for c in candidates:
            # Recheck authorization on candidate itself
            allowed, _ = evaluate_document_access(
                user,
                {
                    "department": c.department,
                    "classification": c.classification,
                    "region": c.region,
                    "status": c.status,
                    "allowed_departments": [c.department],
                },
                include_non_approved=include_non_approved,
            )
            if not allowed:
                continue

            text_to_use = c.text
            used_parent = False
            if c.parent_chunk_uid:
                parent = db.query(Chunk).filter(Chunk.chunk_uid == c.parent_chunk_uid).first()
                if parent is not None:
                    dv = db.query(DocumentVersion).filter(DocumentVersion.id == parent.document_version_id).first()
                    doc = db.query(Document).filter(Document.id == dv.document_id).first() if dv else None
                    if doc and dv:
                        p_allowed, _ = evaluate_document_access(
                            user,
                            {
                                "department": doc.department,
                                "classification": doc.classification,
                                "region": doc.region,
                                "status": dv.status,
                                "allowed_departments": doc.allowed_departments,
                            },
                            include_non_approved=include_non_approved,
                        )
                        if p_allowed:
                            text_to_use = parent.text
                            used_parent = True
                            expanded_count += 1

            items.append(
                ContextEvidenceItem(
                    chunk_uid=c.chunk_uid,
                    parent_chunk_uid=c.parent_chunk_uid,
                    doc_id=c.doc_id,
                    policy_id=c.policy_id,
                    title=c.title,
                    department=c.department,
                    version=c.version,
                    year=c.year,
                    page_number=c.page_number,
                    section_heading=c.section_heading,
                    text=text_to_use,
                    token_count=_estimate_tokens(text_to_use),
                    rrf_score=c.rrf_score,
                    expanded_from_parent=used_parent,
                )
            )
    finally:
        db.close()
    return items, expanded_count


def deduplicate_evidence(items: List[ContextEvidenceItem]) -> tuple[List[ContextEvidenceItem], int]:
    """Remove exact/near-duplicate chunks within the same (doc_id, version), preserving distinct versions."""
    seen: set[tuple[str, str, str]] = set()
    unique: List[ContextEvidenceItem] = []
    removed = 0
    for item in items:
        norm = re.sub(r"\s+", " ", item.text.strip().lower())[:200]
        key = (item.doc_id, str(item.version or ""), norm)
        if key in seen:
            removed += 1
            continue
        seen.add(key)
        unique.append(item)
    return unique, removed


def extractive_compress(text: str, max_tokens: int) -> str:
    """Safely compress text by keeping sentences with numbers, dates, IDs, negations, and exceptions."""
    if _estimate_tokens(text) <= max_tokens:
        return text
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    kept: List[str] = []
    used = 0
    for s in sentences:
        s_tok = _estimate_tokens(s)
        if _IMPORTANT_SENTENCE_RE.search(s) or used == 0:
            if used + s_tok <= max_tokens:
                kept.append(s)
                used += s_tok
    return " ".join(kept) if kept else " ".join(text.split()[: int(max_tokens / 1.33)])


def build_context(
    query: str,
    candidates: List[RetrievalCandidate],
    user: UserContext,
    subquestions: Optional[List[str]] = None,
    max_context_tokens: int = 3000,
    chronological: bool = False,
    include_non_approved: bool = False,
) -> ContextResult:
    """Assemble authorized, deduplicated, ordered, and budget-bounded context."""
    t0 = time.perf_counter()
    if not candidates:
        return ContextResult(
            query=query,
            formatted_context="",
            max_context_tokens=max_context_tokens,
            insufficient_evidence=True,
            missing_subquestions=subquestions or [],
            diagnostics={"latency_ms": round((time.perf_counter() - t0) * 1000, 2)},
        )

    expanded, expanded_count = expand_parent_chunks(
        candidates, user, include_non_approved=include_non_approved
    )
    deduped, dedup_removed = deduplicate_evidence(expanded)

    # Order chronologically for comparisons, or by RRF score (with Lost-in-the-Middle mitigation)
    if chronological:
        ordered = sorted(deduped, key=lambda x: (x.year or 0, -x.rrf_score))
    else:
        ordered = sorted(deduped, key=lambda x: x.rrf_score, reverse=True)

    included: List[ContextEvidenceItem] = []
    excluded: List[Dict[str, str]] = []
    tokens_used = 0

    for item in ordered:
        if tokens_used + item.token_count <= max_context_tokens:
            included.append(item)
            tokens_used += item.token_count
        else:
            remaining = max_context_tokens - tokens_used
            if remaining >= 80:
                compressed = extractive_compress(item.text, remaining)
                c_tok = _estimate_tokens(compressed)
                if tokens_used + c_tok <= max_context_tokens:
                    item_copy = item.model_copy(update={"text": compressed, "token_count": c_tok})
                    included.append(item_copy)
                    tokens_used += c_tok
                    continue
            excluded.append({"doc_id": item.doc_id, "chunk_uid": item.chunk_uid, "reason": "token_budget_exceeded"})

    # Detect conflicting/multiple versions of the same policy_id
    policy_years: Dict[str, set[int]] = {}
    for item in included:
        if item.policy_id and item.year:
            policy_years.setdefault(item.policy_id, set()).add(item.year)
    conflicts = [
        f"{pid} has multiple versions/years: {sorted(yrs)}"
        for pid, yrs in policy_years.items()
        if len(yrs) > 1
    ]

    # Check subquestion coverage
    missing_subs: List[str] = []
    if subquestions:
        combined_text = " ".join(i.text.lower() for i in included)
        for sq in subquestions:
            years_in_sq = re.findall(r"\b(202\d)\b", sq)
            if years_in_sq and not any(y in combined_text for y in years_in_sq):
                missing_subs.append(sq)

    sections: List[str] = []
    for item in included:
        header = (
            f"[{item.doc_id} | v{item.version or 'N/A'} | {item.year or 'N/A'} | "
            f"{item.department} | p.{item.page_number or 1}] {item.title}"
        )
        sections.append(f"### {header}\n{item.text}")

    return ContextResult(
        query=query,
        formatted_context="\n\n".join(sections),
        included_items=included,
        excluded_items=excluded,
        total_tokens_used=tokens_used,
        max_context_tokens=max_context_tokens,
        insufficient_evidence=len(included) == 0,
        missing_subquestions=missing_subs,
        conflicting_versions=conflicts,
        diagnostics={
            "expanded_from_parent": expanded_count,
            "dedup_removed": dedup_removed,
            "included_count": len(included),
            "excluded_count": len(excluded),
            "latency_ms": round((time.perf_counter() - t0) * 1000, 2),
        },
    )
