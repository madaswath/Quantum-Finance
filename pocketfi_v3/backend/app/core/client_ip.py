"""Resolve client IP for rate limiting and audit logs (proxy-aware)."""

from __future__ import annotations

from typing import Optional

from starlette.requests import Request

from app.core.config import settings


def resolve_client_ip(request: Optional[Request]) -> str:
    if request is None:
        return "unknown"
    peer = request.client.host if request.client and request.client.host else "unknown"
    if not settings.TRUST_PROXY_HEADERS:
        return peer
    forwarded = request.headers.get("X-Forwarded-For") or request.headers.get("X-Real-IP")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return peer
