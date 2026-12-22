"""Provider-independent LLM interface for Gemini, Groq, and OpenRouter."""

import time
from abc import ABC, abstractmethod
from typing import Any, Dict, Optional

import httpx
from pydantic import BaseModel, Field

from app.core.config import get_settings


class ProviderError(RuntimeError):
    """Structured error raised by LLM providers without leaking secrets."""


class LLMResponse(BaseModel):
    text: str
    provider: str
    model: str
    token_usage: Dict[str, int] = Field(default_factory=dict)
    latency_ms: float = 0.0


class BaseLLMProvider(ABC):
    """Common interface for all LLM providers."""

    def __init__(self, api_key: str, model: str, timeout_s: float = 30.0, max_retries: int = 2):
        self.api_key = api_key
        self.model = model
        self.timeout_s = timeout_s
        self.max_retries = max_retries

    @property
    @abstractmethod
    def provider_name(self) -> str:
        """Return provider identifier."""

    def _post_with_retry(self, url: str, headers: Dict[str, str], payload: Dict[str, Any]) -> Dict[str, Any]:
        if not self.api_key:
            raise ProviderError(f"{self.provider_name} API key is not configured.")
        if not self.model:
            raise ProviderError(f"{self.provider_name} model ID is not configured.")

        last_exc: Optional[Exception] = None
        for attempt in range(self.max_retries + 1):
            try:
                with httpx.Client(timeout=self.timeout_s) as client:
                    resp = client.post(url, headers=headers, json=payload)
                if resp.status_code in (401, 403):
                    raise ProviderError(f"{self.provider_name} authentication failed (HTTP {resp.status_code}).")
                if resp.status_code == 429:
                    if attempt < self.max_retries:
                        time.sleep(0.5 * (2**attempt))
                        continue
                    raise ProviderError(f"{self.provider_name} rate limit exceeded (HTTP 429).")
                if resp.status_code >= 500:
                    if attempt < self.max_retries:
                        time.sleep(0.5 * (2**attempt))
                        continue
                    raise ProviderError(f"{self.provider_name} server error (HTTP {resp.status_code}).")
                resp.raise_for_status()
                return resp.json()
            except ProviderError:
                raise
            except httpx.TimeoutException as exc:
                last_exc = exc
                if attempt < self.max_retries:
                    time.sleep(0.5 * (2**attempt))
                    continue
                raise ProviderError(f"{self.provider_name} request timed out.") from exc
            except Exception as exc:
                raise ProviderError(f"{self.provider_name} request failed: {type(exc).__name__}") from exc
        raise ProviderError(f"{self.provider_name} failed after retries: {last_exc}")

    @abstractmethod
    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        """Generate a completion from system and user prompts."""


class GeminiProvider(BaseLLMProvider):
    @property
    def provider_name(self) -> str:
        return "gemini"

    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        t0 = time.perf_counter()
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent"
        headers = {"Content-Type": "application/json", "x-goog-api-key": self.api_key}
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {"temperature": 0.1},
        }
        data = self._post_with_retry(url, headers, payload)
        try:
            text = data["candidates"][0]["content"]["parts"][0]["text"]
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderError("Malformed Gemini response payload.") from exc
        usage_meta = data.get("usageMetadata", {})
        usage = {
            "prompt_tokens": int(usage_meta.get("promptTokenCount", 0)),
            "completion_tokens": int(usage_meta.get("candidatesTokenCount", 0)),
            "total_tokens": int(usage_meta.get("totalTokenCount", 0)),
        }
        return LLMResponse(
            text=text,
            provider=self.provider_name,
            model=self.model,
            token_usage=usage,
            latency_ms=round((time.perf_counter() - t0) * 1000, 2),
        )


class _OpenAICompatibleProvider(BaseLLMProvider):
    base_url: str = ""

    def generate(self, system_prompt: str, user_prompt: str) -> LLMResponse:
        t0 = time.perf_counter()
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }
        payload = {
            "model": self.model,
            "temperature": 0.1,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        data = self._post_with_retry(self.base_url, headers, payload)
        try:
            text = data["choices"][0]["message"]["content"]
        except (KeyError, IndexError, TypeError) as exc:
            raise ProviderError(f"Malformed {self.provider_name} response payload.") from exc
        u = data.get("usage", {})
        usage = {
            "prompt_tokens": int(u.get("prompt_tokens", 0)),
            "completion_tokens": int(u.get("completion_tokens", 0)),
            "total_tokens": int(u.get("total_tokens", 0)),
        }
        return LLMResponse(
            text=text,
            provider=self.provider_name,
            model=self.model,
            token_usage=usage,
            latency_ms=round((time.perf_counter() - t0) * 1000, 2),
        )


class GroqProvider(_OpenAICompatibleProvider):
    base_url = "https://api.groq.com/openai/v1/chat/completions"

    @property
    def provider_name(self) -> str:
        return "groq"


class OpenRouterProvider(_OpenAICompatibleProvider):
    base_url = "https://openrouter.ai/api/v1/chat/completions"

    @property
    def provider_name(self) -> str:
        return "openrouter"


def get_llm_provider(
    provider_name: Optional[str] = None,
    model_id: Optional[str] = None,
) -> BaseLLMProvider:
    """Instantiate the explicitly configured LLM provider without silent paid fallback."""
    settings = get_settings()
    name = (provider_name or settings.llm_provider).lower()
    if name == "gemini":
        return GeminiProvider(settings.gemini_api_key, model_id or settings.gemini_model)
    if name == "groq":
        return GroqProvider(settings.groq_api_key, model_id or settings.groq_model)
    if name == "openrouter":
        return OpenRouterProvider(settings.openrouter_api_key, model_id or settings.openrouter_model)
    raise ProviderError(f"Unsupported LLM provider: {name}")
