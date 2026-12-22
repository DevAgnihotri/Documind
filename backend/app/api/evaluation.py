"""Admin-protected evaluation API endpoint."""

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from app.api.auth import get_current_user
from app.auth.policy import UserContext
from app.evaluation.runner import run_evaluation

router = APIRouter(prefix="/api/evaluation", tags=["evaluation"])


@router.post("/run")
def run_eval_endpoint(
    k: int = 6,
    max_cases: int = 45,
    user: UserContext = Depends(get_current_user),
) -> Dict[str, Any]:
    """Run retrieval & access-control evaluation (admin only)."""
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")
    return run_evaluation(k=k, max_cases=max_cases)
