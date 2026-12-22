"""Evaluation runner for retrieval, access control, and performance benchmarking."""

import statistics
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

from app.auth.policy import UserContext
from app.evaluation.dataset import build_eval_dataset
from app.evaluation.metrics import (
    mean_reciprocal_rank,
    ndcg_at_k,
    precision_at_k,
    recall_at_k,
)
from app.retrieval.hybrid import hybrid_retrieve


def run_evaluation(
    synthetic_dir: Path = Path("./data/synthetic"),
    k: int = 6,
    max_cases: int = 45,
) -> Dict[str, Any]:
    """Run retrieval & access-control evaluation across semantic, keyword, and hybrid modes."""
    cases = build_eval_dataset(synthetic_dir)[:max_cases]
    mode_results: Dict[str, Dict[str, Any]] = {}

    for mode in ("semantic", "keyword", "hybrid"):
        precisions: List[float] = []
        recalls: List[float] = []
        mrrs: List[float] = []
        ndcgs: List[float] = []
        latencies: List[float] = []
        security_failures: List[Dict[str, str]] = []
        failed_cases: List[Dict[str, Any]] = []

        for c in cases:
            user = UserContext(
                username=f"eval_{c['user_role']}",
                role=c["user_role"],
                department=c["department"],
                region="GLOBAL",
            )
            t0 = time.perf_counter()
            res = hybrid_retrieve(
                query=c["question"],
                user=user,
                final_top_k=k,
                include_non_approved=c.get("include_non_approved", False),
                mode=mode,
            )
            latencies.append((time.perf_counter() - t0) * 1000)

            retrieved_ids = [ch.doc_id for ch in res.final_chunks]

            # Security check: forbidden_doc_ids must never appear
            for f_id in c.get("forbidden_doc_ids", []):
                if f_id in retrieved_ids:
                    security_failures.append({"case_id": c["id"], "leaked_doc_id": f_id})

            rel_ids = c.get("relevant_doc_ids", [])
            if rel_ids:
                p = precision_at_k(retrieved_ids, rel_ids, k)
                r = recall_at_k(retrieved_ids, rel_ids, k)
                m = mean_reciprocal_rank(retrieved_ids, rel_ids)
                n = ndcg_at_k(retrieved_ids, rel_ids, k)
                if p is not None:
                    precisions.append(p)
                if r is not None:
                    recalls.append(r)
                if m is not None:
                    mrrs.append(m)
                if n is not None:
                    ndcgs.append(n)
                if r == 0.0:
                    failed_cases.append({"case_id": c["id"], "question": c["question"], "retrieved": retrieved_ids})

        lat_sorted = sorted(latencies)
        p95_idx = min(len(lat_sorted) - 1, int(0.95 * len(lat_sorted))) if lat_sorted else 0
        mode_results[mode] = {
            f"precision_at_{k}": round(statistics.mean(precisions), 4) if precisions else None,
            f"recall_at_{k}": round(statistics.mean(recalls), 4) if recalls else None,
            "mrr": round(statistics.mean(mrrs), 4) if mrrs else None,
            f"ndcg_at_{k}": round(statistics.mean(ndcgs), 4) if ndcgs else None,
            "avg_latency_ms": round(statistics.mean(latencies), 2) if latencies else 0.0,
            "median_latency_ms": round(statistics.median(latencies), 2) if latencies else 0.0,
            "p95_latency_ms": round(lat_sorted[p95_idx], 2) if lat_sorted else 0.0,
            "security_failures": security_failures,
            "failed_cases_count": len(failed_cases),
            "failed_cases": failed_cases[:5],
        }

    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "total_cases": len(cases),
        "k": k,
        "modes": mode_results,
    }
