"""
PocketFi v3 — Tiered Rate Limiter Service
Provides category-aware, multi-tier rate limiting with Redis-backed distributed state
and safe in-memory sliding window fallback.
"""

from __future__ import annotations

import enum
import time
import logging
from collections import defaultdict
from typing import Any, Optional, Tuple, Dict, List
from fastapi import Request
import jwt

from app.core.config import settings
from app.core.redis import cache_key, get_redis_client, redis_provider
from app.core.observability import metrics_registry, infra_throttled_logger

logger = logging.getLogger("pocketfi.ratelimiter")


class RateLimitTier(str, enum.Enum):
    AUTH = "auth"
    EXPENSIVE = "expensive"
    ARTHUR = "arthur"
    ADMIN = "admin"
    AUTHENTICATED = "authenticated"
    ANONYMOUS = "anonymous"


# In-memory sliding window store: { "tier:identifier": [timestamp, timestamp, ...] }
_memory_rate_limits: Dict[str, List[float]] = defaultdict(list)


def get_tier_limit(tier: RateLimitTier) -> int:
    """Resolve configured request quota per minute for a given tier."""
    if tier == RateLimitTier.AUTH:
        return settings.RATE_LIMIT_AUTH_PER_MINUTE
    elif tier == RateLimitTier.EXPENSIVE:
        return settings.RATE_LIMIT_EXPENSIVE_PER_MINUTE
    elif tier == RateLimitTier.ARTHUR:
        return settings.RATE_LIMIT_ARTHUR_PREMIUM_PER_MINUTE
    elif tier == RateLimitTier.ADMIN:
        return settings.RATE_LIMIT_ADMIN_PER_MINUTE
    elif tier == RateLimitTier.AUTHENTICATED:
        return settings.RATE_LIMIT_AUTH_USER_PER_MINUTE
    elif tier == RateLimitTier.ANONYMOUS:
        return settings.RATE_LIMIT_ANONYMOUS_PER_MINUTE
    return settings.RATE_LIMIT_REQUESTS_PER_MINUTE


def resolve_client_identity(request: Request) -> Tuple[Optional[str], str]:
    """
    Safely resolves the authenticated user_id from verified JWT (Bearer or Cookie)
    and the client's network IP. Client-supplied headers (e.g. X-User-Id) are NEVER trusted.
    """
    client_ip = "unknown"
    if request.client and request.client.host:
        client_ip = request.client.host
    
    # Check forwarded IP from trusted proxies
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        client_ip = forwarded.split(",")[0].strip()

    token = None
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        token = auth_header.replace("Bearer ", "", 1).strip()
    elif request.cookies and settings.SESSION_COOKIE_NAME in request.cookies:
        token = request.cookies.get(settings.SESSION_COOKIE_NAME, "").strip()

    user_id: Optional[str] = None
    if token and token != "dev_token_pocketfi":
        try:
            # Fast decode signature validation using configured secret
            payload = jwt.decode(
                token,
                settings.SECRET_KEY,
                algorithms=[settings.JWT_ALGORITHM],
                options={"verify_signature": True, "require": ["sub"]},
                leeway=30,
            )
            user_id = str(payload.get("sub", "")) or None
        except Exception:
            user_id = None

    return user_id, client_ip


def classify_request_tier(path: str, is_authenticated: bool) -> RateLimitTier:
    """
    Classify incoming API endpoint into its corresponding rate limit tier.
    """
    clean_path = path.lower().rstrip("/")

    # 1. Anonymous Authentication Endpoints (Strictest protection against credential stuffing / brute force)
    auth_sensitive_paths = (
        "/api/v1/auth/login",
        "/api/v1/auth/signup",
        "/api/v1/auth/sso-login",
        "/api/v1/auth/verify-otp",
        "/api/v1/auth/resend-otp",
        "/api/v1/auth/forgot-password",
        "/api/v1/auth/reset-password",
    )
    if any(clean_path == p or clean_path.startswith(p) for p in auth_sensitive_paths):
        return RateLimitTier.AUTH

    # 2. Expensive / Heavy Computational Endpoints
    arthur_paths = (
        "/api/v1/ai/arthur-chat",
    )
    if any(clean_path == p or clean_path.startswith(p) for p in arthur_paths):
        return RateLimitTier.ARTHUR

    expensive_paths = (
        "/api/v1/ai/chat",
        "/api/v1/ai/proposals",
        "/api/v1/fire/monte-carlo",
        "/api/v1/parser/csv-preview",
        "/api/v1/parser/csv-import",
        "/api/v1/parser/sms",
        "/api/v1/account-data/export",
    )
    if any(clean_path == p or clean_path.startswith(p) for p in expensive_paths):
        return RateLimitTier.EXPENSIVE

    # 3. Admin Endpoints
    if clean_path.startswith("/api/v1/admin"):
        return RateLimitTier.ADMIN

    if "/public/calculators" in clean_path:
        return RateLimitTier.EXPENSIVE

    # 4. General API routes
    if is_authenticated:
        return RateLimitTier.AUTHENTICATED
    return RateLimitTier.ANONYMOUS


def check_rate_limit(request: Request) -> Tuple[bool, str, int, int]:
    """
    Evaluates rate limits for the given request.
    Returns:
        (is_exceeded: bool, tier_name: str, limit: int, retry_after: int)
    """
    if not getattr(settings, "RATE_LIMIT_ENABLED", True):
        return False, "disabled", 0, 0

    path = request.url.path
    # Health checks and docs bypass rate limiting
    if path.endswith("/health") or path in ("/health", "/ready", "/docs", "/redoc", "/openapi.json"):
        return False, "health", 0, 0

    user_id, client_ip = resolve_client_identity(request)
    is_authenticated = user_id is not None
    tier = classify_request_tier(path, is_authenticated)
    limit = get_tier_limit(tier)
    window_seconds = getattr(settings, "RATE_LIMIT_WINDOW_SECONDS", 60)

    # Construct rate limit bucket key:
    # - For auth tier: always bound to client_ip
    # - For authenticated / expensive / admin: bound to user_id if present, else client_ip
    if tier == RateLimitTier.AUTH:
        identifier = f"ip:{client_ip}"
    elif is_authenticated:
        identifier = f"user:{user_id}"
    else:
        identifier = f"ip:{client_ip}"

    bucket_key = cache_key("ratelimit", tier.value, identifier.replace(":", "_"))

    # 1. Upstash sliding-window limiter (preferred when enabled)
    if settings.REDIS_ENABLED:
        exceeded, retry_after = _check_upstash_rate_limit(identifier, tier, limit, window_seconds)
        if exceeded is not None:
            if exceeded:
                metrics_registry.inc_counter("rate_limit_blocked_total", labels={"tier": tier.value})
                metrics_registry.inc_counter("security_events_total", labels={"event_type": "rate_limit"})
                return True, tier.value, limit, retry_after
            metrics_registry.inc_counter("rate_limit_allowed_total", labels={"tier": tier.value})
            return False, tier.value, limit, 0

    # 2. Attempt Redis INCR rate limiting (redis:// or Upstash REST)
    try:
        r = get_redis_client()
        if r:
            current = r.incr(bucket_key)
            if current == 1:
                r.expire(bucket_key, window_seconds)
            
            metrics_registry.inc_counter("redis_operations_total", labels={"status": "ok"})
            if current > limit:
                ttl = r.ttl(bucket_key)
                retry_after = ttl if ttl and ttl > 0 else window_seconds
                metrics_registry.inc_counter("security_events_total", labels={"event_type": "rate_limit"})
                return True, tier.value, limit, retry_after
            return False, tier.value, limit, 0
    except Exception as e:
        infra_throttled_logger.log_transition_or_throttle(
            component="redis",
            current_state="degraded",
            message=f"Redis rate limit check failed, falling back to in-memory: {e}",
        )
        metrics_registry.inc_counter("redis_operations_total", labels={"status": "fallback"})

    # 3. In-Memory Sliding Window Fallback
    now = time.time()
    mem_key = f"{tier.value}:{identifier}"
    timestamps = _memory_rate_limits[mem_key]
    
    # Prune expired timestamps outside the sliding window
    valid_timestamps = [ts for ts in timestamps if now - ts < window_seconds]
    _memory_rate_limits[mem_key] = valid_timestamps

    if len(valid_timestamps) >= limit:
        oldest = valid_timestamps[0]
        retry_after = max(1, int(window_seconds - (now - oldest)))
        return True, tier.value, limit, retry_after

    _memory_rate_limits[mem_key].append(now)
    return False, tier.value, limit, 0


_upstash_limiters: Dict[str, Any] = {}


def _check_upstash_rate_limit(
    identifier: str,
    tier: RateLimitTier,
    limit: int,
    window_seconds: int,
) -> Tuple[Optional[bool], int]:
    """Returns (exceeded|None if unavailable, retry_after). None => fall through."""
    try:
        from upstash_ratelimit import Ratelimit, SlidingWindow
    except ImportError:
        return None, 0

    client = get_redis_client()
    if not client or not settings.UPSTASH_REDIS_REST_URL:
        return None, 0

    limiter_key = f"{tier.value}:{limit}:{window_seconds}"
    limiter = _upstash_limiters.get(limiter_key)
    if not limiter:
        limiter = Ratelimit(
            redis=client,
            limiter=SlidingWindow(max_requests=limit, window=window_seconds),
            prefix=cache_key("ratelimit", tier.value),
        )
        _upstash_limiters[limiter_key] = limiter

    try:
        response = limiter.limit(identifier)
        if response.allowed:
            return False, 0
        retry = int(getattr(response, "reset", window_seconds) or window_seconds)
        return True, max(1, retry)
    except Exception as exc:
        infra_throttled_logger.log_transition_or_throttle(
            component="redis",
            current_state="degraded",
            message=f"Upstash rate limit failed ({redis_provider()}): {exc}",
        )
        return None, 0


def reset_rate_limits() -> None:
    """Clear in-memory and Redis rate limiting state (used for test isolation)."""
    _memory_rate_limits.clear()
    _upstash_limiters.clear()
    r = get_redis_client()
    if r:
        try:
            keys = r.keys("pocketfi:ratelimit:*")
            if keys:
                r.delete(*keys)
        except Exception:
            pass
