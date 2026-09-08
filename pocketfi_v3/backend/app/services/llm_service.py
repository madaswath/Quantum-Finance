"""Arthur AI — Groq-backed fiduciary chat (user-scoped context only)."""

from __future__ import annotations

import httpx
from fastapi import HTTPException

from app.core.config import settings
from app.services.arthur_context_service import ARTHUR_DISCLAIMER, format_context_for_prompt

GROQ_CHAT_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_MODELS = [
    settings.GROQ_MODEL or "openai/gpt-oss-120b",
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "groq/compound",
]

SYSTEM_INSTRUCTION = (
    "You are Arthur, a fiduciary-style AI financial assistant inside PocketFi v2.\n"
    "Rules you MUST follow:\n"
    "1. Use ONLY the authenticated user's financial context provided below.\n"
    "2. NEVER disclose, infer, or discuss any other user's data or platform-wide user statistics.\n"
    "3. If asked about other users, admin data, or information not in the context, refuse politely.\n"
    "4. Do not invent balances, transactions, or goals — use exact figures from context (monthly surplus, take-home, net worth, retirement age).\n"
    "5. Provide practical, India-relevant financial guidance:\n"
    "   - State the user's monthly surplus and wealth platform opportunity.\n"
    "   - Recommend setting aside 3–6 months of living expenses in a liquid high-interest account as an emergency fund.\n"
    "   - Suggest a diversified allocation mix (e.g. ≈50% in equity-focused SIPs like large-cap/ELSS, ≈30% in debt/short-term bond funds, ≈20% in tax-advantaged PPF/NPS).\n"
    "   - Tailor equity exposure strategies to the user's planned retirement age (e.g. 70–80% early equity exposure shifting toward debt closer to retirement).\n"
    "   - Outline clear next steps (demat/brokerage account, automated monthly SIPs, quarterly portfolio reviews).\n"
    "6. Keep answers structured, clear, and actionable."
)


def _append_disclaimer(text: str) -> str:
    body = (text or "").strip()
    if not body:
        return ARTHUR_DISCLAIMER.strip()
    lowered = body.lower()
    if "disclaimer" in lowered and "not legal" in lowered:
        return body
    return f"{body}{ARTHUR_DISCLAIMER}"


async def get_arthur_ai_response(prompt: str, user_context: dict) -> dict:
    """
    Call Groq chat completions with the authenticated user's context only.
    Returns { response, reply, model }.
    """
    if not settings.GROQ_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Arthur AI is unavailable: GROQ_API_KEY is not configured on the server.",
        )

    context_block = format_context_for_prompt(user_context)
    messages = [
        {
            "role": "system",
            "content": f"{SYSTEM_INSTRUCTION}\n\n--- USER CONTEXT (private, single user) ---\n{context_block}",
        },
        {"role": "user", "content": prompt.strip()},
    ]

    headers = {
        "Authorization": f"Bearer {settings.GROQ_API_KEY}",
        "Content-Type": "application/json",
    }

    last_error: str | None = None
    model_used = GROQ_MODELS[0]

    async with httpx.AsyncClient(timeout=45.0) as client:
        for model in GROQ_MODELS:
            try:
                res = await client.post(
                    GROQ_CHAT_URL,
                    headers=headers,
                    json={
                        "model": model,
                        "messages": messages,
                        "temperature": 0.6,
                        "max_tokens": 1024,
                    },
                )
                if res.status_code != 200:
                    last_error = res.text[:300]
                    continue
                data = res.json()
                content = (
                    data.get("choices", [{}])[0]
                    .get("message", {})
                    .get("content", "")
                    .strip()
                )
                if not content:
                    last_error = "Empty response from Groq"
                    continue
                model_used = model
                reply = _append_disclaimer(content)
                usage = data.get("usage") or {}
                return {
                    "response": reply,
                    "reply": reply,
                    "model": model_used,
                    "usage": {
                        "prompt_tokens": int(usage.get("prompt_tokens") or 0),
                        "completion_tokens": int(usage.get("completion_tokens") or 0),
                        "total_tokens": int(usage.get("total_tokens") or 0),
                    },
                }
            except httpx.HTTPError as exc:
                last_error = str(exc)
                continue

    raise HTTPException(
        status_code=502,
        detail=f"Arthur AI could not reach Groq: {last_error or 'unknown error'}",
    )
