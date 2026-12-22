"""Deterministic retrieval and answer-quality evaluation metrics."""

import math
from typing import Iterable, List, Optional, Sequence


def precision_at_k(retrieved_ids: Sequence[str], relevant_ids: Iterable[str], k: int) -> Optional[float]:
    """Compute Precision@K. Returns None if relevant_ids is empty (not evaluable)."""
    rel = set(relevant_ids)
    if not rel or k <= 0:
        return None
    top_k = list(retrieved_ids)[:k]
    if not top_k:
        return 0.0
    hits = sum(1 for doc_id in top_k if doc_id in rel)
    return hits / len(top_k)


def recall_at_k(retrieved_ids: Sequence[str], relevant_ids: Iterable[str], k: int) -> Optional[float]:
    """Compute Recall@K. Returns None if relevant_ids is empty."""
    rel = set(relevant_ids)
    if not rel or k <= 0:
        return None
    top_k = list(retrieved_ids)[:k]
    hits = len(set(top_k) & rel)
    return hits / len(rel)


def mean_reciprocal_rank(retrieved_ids: Sequence[str], relevant_ids: Iterable[str]) -> Optional[float]:
    """Compute Reciprocal Rank for a single query. Returns None if relevant_ids is empty."""
    rel = set(relevant_ids)
    if not rel:
        return None
    for idx, doc_id in enumerate(retrieved_ids, start=1):
        if doc_id in rel:
            return 1.0 / idx
    return 0.0


def ndcg_at_k(retrieved_ids: Sequence[str], relevant_ids: Iterable[str], k: int) -> Optional[float]:
    """Compute binary-relevance NDCG@K. Returns None if relevant_ids is empty."""
    rel = set(relevant_ids)
    if not rel or k <= 0:
        return None
    top_k = list(retrieved_ids)[:k]
    dcg = sum(
        (1.0 / math.log2(idx + 1)) for idx, doc_id in enumerate(top_k, start=1) if doc_id in rel
    )
    ideal_hits = min(len(rel), k)
    idcg = sum(1.0 / math.log2(idx + 1) for idx in range(1, ideal_hits + 1))
    return dcg / idcg if idcg > 0 else 0.0


def evaluate_fact_coverage(answer: str, expected_facts: List[str]) -> Optional[float]:
    """Deterministic fraction of expected facts present in the answer."""
    if not expected_facts:
        return None
    ans_lower = answer.lower()
    hits = sum(1 for fact in expected_facts if fact.lower() in ans_lower)
    return hits / len(expected_facts)
