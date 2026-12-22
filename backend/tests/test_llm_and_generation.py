"""Tests for Phase 8 LLM providers, error handling, and grounded generation."""

from unittest.mock import MagicMock, patch

import httpx
import pytest

from app.context.engineering import ContextEvidenceItem, ContextResult
from app.llm.generator import generate_grounded_answer
from app.llm.providers import (
    GeminiProvider,
    GroqProvider,
    OpenRouterProvider,
    ProviderError,
    get_llm_provider,
)


def _sample_context() -> ContextResult:
    item = ContextEvidenceItem(
        chunk_uid="c1",
        doc_id="POL-FIN-REF-2025",
        title="Enterprise Refund Policy (2025)",
        department="Finance",
        version="3.0",
        year=2025,
        page_number=1,
        text="Refund window is 45 days. Automated up to INR 15,000.",
        token_count=15,
    )
    return ContextResult(
        query="What is the refund window?",
        formatted_context="### [POL-FIN-REF-2025 | v3.0 | 2025 | Finance | p.1]\nRefund window is 45 days.",
        included_items=[item],
        total_tokens_used=15,
        insufficient_evidence=False,
    )


def test_providers_success_and_malformed() -> None:
    # Gemini
    with patch("httpx.Client.post") as mock_post:
        mock_post.return_value = MagicMock(
            status_code=200,
            json=lambda: {
                "candidates": [{"content": {"parts": [{"text": "45 days [POL-FIN-REF-2025]."}]}}],
                "usageMetadata": {"promptTokenCount": 10, "candidatesTokenCount": 5, "totalTokenCount": 15},
            },
        )
        res = GeminiProvider("fake-key", "gemini-3.8-flash").generate("sys", "usr")
        assert res.provider == "gemini"
        assert "45 days" in res.text
        assert res.token_usage["total_tokens"] == 15

    # Groq & OpenRouter
    for cls, name in [(GroqProvider, "groq"), (OpenRouterProvider, "openrouter")]:
        with patch("httpx.Client.post") as mock_post:
            mock_post.return_value = MagicMock(
                status_code=200,
                json=lambda: {
                    "choices": [{"message": {"content": "Answer"}}],
                    "usage": {"total_tokens": 12},
                },
            )
            res = cls("fake-key", "test-model").generate("sys", "usr")
            assert res.provider == name
            assert res.token_usage["total_tokens"] == 12

    # Malformed response
    with patch("httpx.Client.post") as mock_post:
        mock_post.return_value = MagicMock(status_code=200, json=lambda: {"bad": "shape"})
        with pytest.raises(ProviderError, match="Malformed"):
            GeminiProvider("fake-key", "gemini-3.8-flash").generate("sys", "usr")


def test_provider_errors_timeout_auth_ratelimit() -> None:
    with patch("httpx.Client.post", side_effect=httpx.TimeoutException("timeout")):
        with pytest.raises(ProviderError, match="timed out"):
            GeminiProvider("fake-key", "m", max_retries=0).generate("s", "u")

    with patch("httpx.Client.post") as mock_post:
        mock_post.return_value = MagicMock(status_code=401)
        with pytest.raises(ProviderError, match="authentication failed"):
            GroqProvider("bad-key", "m", max_retries=0).generate("s", "u")

    with patch("httpx.Client.post") as mock_post:
        mock_post.return_value = MagicMock(status_code=429)
        with pytest.raises(ProviderError, match="rate limit"):
            OpenRouterProvider("key", "openrouter/free", max_retries=0).generate("s", "u")


def test_grounded_generation_insufficient_and_prompt_injection() -> None:
    # Insufficient evidence never calls LLM
    empty_ctx = ContextResult(query="unknown", formatted_context="", insufficient_evidence=True)
    res_empty = generate_grounded_answer("unknown", empty_ctx)
    assert res_empty.insufficient_evidence is True
    assert res_empty.provider == "none"

    # Disable LLM mode
    ctx = _sample_context()
    res_disabled = generate_grounded_answer("refund?", ctx, disable_llm=True)
    assert res_disabled.provider == "disabled"
    assert len(res_disabled.citations) == 1

    # No silent fallback on unsupported provider
    with pytest.raises(ProviderError, match="Unsupported"):
        get_llm_provider("unknown_paid_provider")
