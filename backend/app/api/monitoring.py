"""Admin-protected monitoring API endpoints."""

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from app.api.auth import get_current_user
from app.auth.policy import UserContext
from app.monitoring.service import get_monitoring_summary

router = APIRouter(prefix="/api/monitoring", tags=["monitoring"])


@router.get("/summary")
def monitoring_summary(user: UserContext = Depends(get_current_user)) -> Dict[str, Any]:
    """Return real local monitoring summary (admin only)."""
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin role required")
    return get_monitoring_summary()
