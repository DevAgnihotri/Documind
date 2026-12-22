"""Health check API endpoint."""

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.db.database import check_sqlite_health
from app.vectorstore.qdrant_client import check_qdrant_health

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
def health_check() -> JSONResponse:
    """Report actual status of backend, SQLite, and Qdrant."""
    settings = get_settings()
    sqlite_status = check_sqlite_health()
    qdrant_status = check_qdrant_health()

    overall_healthy = (
        sqlite_status.get("status") == "healthy"
        and qdrant_status.get("status") == "healthy"
    )
    payload = {
        "status": "healthy" if overall_healthy else "degraded",
        "app": settings.app_name,
        "environment": settings.app_env,
        "components": {
            "backend": {"status": "healthy"},
            "sqlite": sqlite_status,
            "qdrant": qdrant_status,
        },
    }
    status_code = 200 if overall_healthy else 503
    return JSONResponse(content=payload, status_code=status_code)
