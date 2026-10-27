from __future__ import annotations

import time

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.core.observability import metrics_registry
from app.services.llm.llm_provider import LLMProvider
from app.services.llm_service import GROQ_CHAT_URL, GROQ_MODELS, _sanitize_error_message

class GroqProvider(LLMProvider):
    name = "groq"

    async def complete(self, *, system: str, user: str, temperature: float = 0.6, max_tokens: int = 1024) -> dict:
        if not settings.GROQ_API_KEY:
            raise HTTPException(status_code=503, detail="Groq provider is not configured.")

        headers = {"Authorization": f"Bearer {settings.GROQ_API_KEY}", "Content-Type": "application/json"}
        messages = [{"role": "system", "content": system}, {"role": "user", "content": user}]
        last_error = "unknown"
        start = time.time()

        async with httpx.AsyncClient(timeout=45.0) as client:
            for model in GROQ_MODELS:
                res = await client.post(
                    GROQ_CHAT_URL,
                    headers=headers,
                    json={"model": model, "messages": messages, "temperature": temperature, "max_tokens": max_tokens},
                )
                if res.status_code != 200:
                    last_error = _sanitize_error_message(res.text)
                    continue
                data = res.json()
                content = data.get("choices", [{}])[0].get("message", {}).get("content", "").strip()
                if not content:
                    continue
                usage = data.get("usage") or {}
                duration = time.time() - start
                metrics_registry.observe_histogram(
                    "arthur_request_duration_seconds", value=duration, labels={"provider": "groq", "model": model}
                )
                return {
                    "content": content,
                    "model": model,
                    "usage": {
                        "prompt_tokens": int(usage.get("prompt_tokens") or 0),
                        "completion_tokens": int(usage.get("completion_tokens") or 0),
                        "total_tokens": int(usage.get("total_tokens") or 0),
                    },
                }

        raise HTTPException(status_code=502, detail=f"Groq provider failed: {last_error}")
