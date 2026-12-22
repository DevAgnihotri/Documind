"""FastAPI application entrypoint."""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.auth import router as auth_router
from app.api.evaluation import router as evaluation_router
from app.api.health import router as health_router
from app.api.ingestion import router as ingestion_router
from app.api.monitoring import router as monitoring_router
from app.api.query import router as query_router
from app.api.retrieval import router as retrieval_router
from app.api.settings import router as settings_router
from app.auth.seed import seed_demo_users
from app.core.config import get_settings
from app.core.logging import setup_logging
from app.db.database import SessionLocal, init_db
from app.vectorstore.qdrant_client import get_qdrant_client

settings = get_settings()
setup_logging(settings.log_level)
logger = logging.getLogger("documind.main")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize local storage on startup."""
    logger.info("Starting DocuMind backend")
    init_db()
    db = SessionLocal()
    try:
        seed_demo_users(db)
    finally:
        db.close()
    get_qdrant_client()
    yield
    logger.info("Shutting down DocuMind backend")


app = FastAPI(
    title="DocuMind API",
    description="Enterprise Knowledge Intelligence for Nexora Technologies Pvt. Ltd.",
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    """Return structured JSON error without leaking internals."""
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error"},
    )


app.include_router(health_router)
app.include_router(auth_router)
app.include_router(ingestion_router)
app.include_router(query_router)
app.include_router(retrieval_router)
app.include_router(settings_router)
app.include_router(evaluation_router)
app.include_router(monitoring_router)
