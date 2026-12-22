"""Tests for the health check endpoint."""

import asyncio

import httpx

from app.main import app


def test_health_endpoint_returns_real_component_status() -> None:
    async def _run() -> httpx.Response:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            return await client.get("/api/health")

    response = asyncio.run(_run())
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["app"] == "DocuMind"
    assert data["components"]["backend"]["status"] == "healthy"
    assert data["components"]["sqlite"]["status"] == "healthy"
    assert data["components"]["qdrant"]["status"] == "healthy"
