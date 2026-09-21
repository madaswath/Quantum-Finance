"""PocketFi cache abstraction — derived reads only, PostgreSQL remains source of truth."""

from __future__ import annotations

import json
import logging
from typing import Any, Optional

from app.core.config import settings
from app.core.observability import metrics_registry
from app.core.redis import cache_key, get_redis_client, redis_provider

logger = logging.getLogger("pocketfi.cache")


def _ttl(default: int | None = None) -> int:
    return int(default or settings.REDIS_DEFAULT_TTL or 300)


def get_json(key: str) -> Optional[Any]:
    client = get_redis_client()
    if not client or not settings.REDIS_ENABLED:
        metrics_registry.inc_counter("cache_misses_total", labels={"reason": "redis_disabled"})
        return None
    try:
        raw = client.get(key)
        metrics_registry.inc_counter("redis_requests_total", labels={"operation": "get", "status": "ok"})
        if raw is None:
            metrics_registry.inc_counter("cache_misses_total", labels={"reason": "miss"})
            return None
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        metrics_registry.inc_counter("cache_hits_total", labels={"key_family": key.split(":")[2] if key.count(":") >= 2 else "other"})
        return json.loads(raw)
    except Exception as exc:
        logger.debug("cache get failed: %s", exc)
        metrics_registry.inc_counter("cache_misses_total", labels={"reason": "error"})
        metrics_registry.inc_counter("redis_errors_total", labels={"operation": "get", "provider": redis_provider()})
        return None


def set_json(key: str, value: Any, ttl_seconds: int | None = None) -> None:
    client = get_redis_client()
    if not client or not settings.REDIS_ENABLED:
        return
    try:
        client.set(key, json.dumps(value, default=str), ex=_ttl(ttl_seconds))
        metrics_registry.inc_counter("redis_requests_total", labels={"operation": "set", "status": "ok"})
    except Exception as exc:
        logger.debug("cache set failed: %s", exc)
        metrics_registry.inc_counter("redis_errors_total", labels={"operation": "set", "provider": redis_provider()})


def delete_keys(*keys: str) -> bool:
    client = get_redis_client()
    if not client or not keys:
        return True
    try:
        client.delete(*keys)
        metrics_registry.inc_counter("redis_requests_total", labels={"operation": "delete", "status": "ok"})
        return True
    except Exception as exc:
        logger.warning("cache delete failed: %s", exc)
        metrics_registry.inc_counter("redis_errors_total", labels={"operation": "delete", "provider": redis_provider()})
        metrics_registry.inc_counter("cache_invalidation_failures_total", labels={"provider": redis_provider()})
        return False


def dashboard_cache_key(user_id: str, range_key: str) -> str:
    return cache_key("cache", "dashboard", user_id, range_key)


def invalidate_user_caches(user_id: str) -> bool:
    """Invalidate derived caches after financial mutations. Returns False if Redis delete failed."""
    families = ("dashboard", "portfolio", "health", "fire", "intelligence")
    ranges = ("default", "ytd", "this_month", "3m", "6m", "12m", "last_month")
    keys: list[str] = []
    for fam in families:
        for rng in ranges:
            keys.append(cache_key("cache", fam, user_id, rng))
    return delete_keys(*keys)


def invalidate_dashboard(user_id: str, range_key: str | None = None) -> None:
    if range_key:
        delete_keys(dashboard_cache_key(user_id, range_key))
    else:
        invalidate_user_caches(user_id)


def intelligence_cache_key(user_id: str) -> str:
    return cache_key("cache", "intelligence", user_id, "default")
