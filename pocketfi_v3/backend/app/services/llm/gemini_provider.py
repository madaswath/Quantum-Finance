from __future__ import annotations

import time

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.core.observability import metrics_registry
from app.services.llm.llm_provider import LLMProvider
from app.services.llm_service import _sanitize_error_message


class GeminiProvider(LLMProvider):
    name = "gemini"

    async def complete(self, *, system: str, user: str, temperature: float = 0.6, max_tokens: int = 1024) -> dict:
        if not settings.GEMINI_API_KEY:
            raise HTTPException(status_code=503, detail="Gemini provider is not configured.")

        model = "gemini-2.0-flash"
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
            f"?key={settings.GEMINI_API_KEY}"
        )
        payload = {
            "systemInstruction": {"parts": [{"text": system}]},
            "contents": [{"role": "user", "parts": [{"text": user}]}],
            "generationConfig": {"temperature": temperature, "maxOutputTokens": max_tokens},
        }
        start = time.time()
        async with httpx.AsyncClient(timeout=45.0) as client:
            res = await client.post(url, json=payload)
            if res.status_code != 200:
                raise HTTPException(status_code=502, detail=f"Gemini provider failed: {_sanitize_error_message(res.text)}")
            data = res.json()
            parts = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [])
            )
            content = " ".join(p.get("text", "") for p in parts).strip()
            if not content:
                raise HTTPException(status_code=502, detail="Gemini returned an empty response.")
            usage_meta = data.get("usageMetadata") or {}
            duration = time.time() - start
            metrics_registry.observe_histogram(
                "arthur_request_duration_seconds", value=duration, labels={"provider": "gemini", "model": model}
            )
            prompt_tokens = int(usage_meta.get("promptTokenCount") or 0)
            completion_tokens = int(usage_meta.get("candidatesTokenCount") or 0)
            return {
                "content": content,
                "model": model,
                "usage": {
                    "prompt_tokens": prompt_tokens,
                    "completion_tokens": completion_tokens,
                    "total_tokens": prompt_tokens + completion_tokens,
                },
            }
