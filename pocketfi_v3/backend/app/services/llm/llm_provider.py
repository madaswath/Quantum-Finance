"""LLM provider abstraction for Arthur — routing by task, cost, and availability."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class LLMProvider(ABC):
    name: str

    @abstractmethod
    async def complete(self, *, system: str, user: str, temperature: float = 0.6, max_tokens: int = 1024) -> dict[str, Any]:
        """Returns {content, model, usage: {prompt_tokens, completion_tokens, total_tokens}}."""


def select_provider(task: str = "financial_chat") -> str:
    """Return provider key: groq | gemini."""
    from app.core.config import settings

    if task in {"categorization", "quick"} and settings.GROQ_API_KEY:
        return "groq"
    if task in {"financial_chat", "complex_explanation"} and settings.GEMINI_API_KEY:
        return "gemini"
    if settings.GROQ_API_KEY:
        return "groq"
    if settings.GEMINI_API_KEY:
        return "gemini"
    return "groq"


async def complete_with_router(
    *,
    system: str,
    user: str,
    task: str = "financial_chat",
    temperature: float = 0.6,
    max_tokens: int = 1024,
) -> dict[str, Any]:
    from app.services.llm.gemini_provider import GeminiProvider
    from app.services.llm.groq_provider import GroqProvider

    primary = select_provider(task)
    order = [primary] + [p for p in ("groq", "gemini") if p != primary]
    last_error: Exception | None = None

    for idx, provider_key in enumerate(order):
        provider: LLMProvider = GeminiProvider() if provider_key == "gemini" else GroqProvider()
        try:
            result = await provider.complete(
                system=system,
                user=user,
                temperature=temperature,
                max_tokens=max_tokens,
            )
            result["provider"] = provider_key
            result["fallback_used"] = idx > 0
            return result
        except Exception as exc:
            last_error = exc
            continue

    if last_error:
        raise last_error
    raise RuntimeError("No LLM provider available")
