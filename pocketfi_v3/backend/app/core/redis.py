"""Centralized Redis access — Upstash REST (preferred) with redis:// fallback."""

from __future__ import annotations

import logging
import time
from typing import Any, Optional

from app.core.config import settings
from app.core.observability import metrics_registry

logger = logging.getLogger("pocketfi.redis")

_upstash_client: Any = None
_url_client: Any = None
_redis_init_attempted = False


def cache_key(*parts: str) -> str:
    prefix = (settings.REDIS_KEY_PREFIX or "pocketfi:v3").strip(":")
    cleaned = [p.strip(":") for p in parts if p]
    return f"{prefix}:" + ":".join(cleaned)


def _init_clients() -> None:
    global _upstash_client, _url_client, _redis_init_attempted
    if _redis_init_attempted:
        return
    _redis_init_attempted = True

    if not settings.REDIS_ENABLED:
        return

    if settings.UPSTASH_REDIS_REST_URL and settings.UPSTASH_REDIS_REST_TOKEN:
        try:
            from upstash_redis import Redis as UpstashRedis

            _upstash_client = UpstashRedis(
                url=settings.UPSTASH_REDIS_REST_URL,
                token=settings.UPSTASH_REDIS_REST_TOKEN,
            )
            _upstash_client.ping()
            logger.info("Upstash Redis REST client initialized")
            return
        except Exception as exc:
            logger.warning("Upstash Redis unavailable: %s", exc)
            metrics_registry.inc_counter("redis_errors_total", labels={"operation": "init", "provider": "upstash"})

    if settings.REDIS_URL:
        try:
            import redis

            _url_client = redis.Redis.from_url(settings.REDIS_URL, socket_connect_timeout=2.0)
            _url_client.ping()
            logger.info("redis:// client initialized")
        except Exception as exc:
            logger.warning("redis:// client unavailable: %s", exc)
            metrics_registry.inc_counter("redis_errors_total", labels={"operation": "init", "provider": "redis_url"})


def get_redis_client() -> Any:
    """Sync client for caches, locks, and job queue coordination."""
    _init_clients()
    return _upstash_client or _url_client


def redis_provider() -> str:
    _init_clients()
    if _upstash_client:
        return "upstash"
    if _url_client:
        return "redis_url"
    return "none"


def redis_health_status() -> str:
    if not settings.REDIS_ENABLED:
        return "disabled"
    client = get_redis_client()
    if not client:
        return "degraded"
    try:
        start = time.time()
        client.ping()
        metrics_registry.observe_histogram(
            "redis_latency_ms",
            value=(time.time() - start) * 1000,
            labels={"operation": "ping"},
        )
        metrics_registry.inc_counter("redis_requests_total", labels={"operation": "ping", "status": "ok"})
        return "ok"
    except Exception:
        metrics_registry.inc_counter("redis_requests_total", labels={"operation": "ping", "status": "error"})
        metrics_registry.inc_counter("redis_errors_total", labels={"operation": "ping", "provider": redis_provider()})
        return "degraded"


def redis_set_nx(key: str, value: str, ttl_seconds: int) -> bool:
    client = get_redis_client()
    if not client:
        return True
    try:
        if hasattr(client, "set"):
            # Upstash + redis-py both support nx/ex kwargs in set()
            result = client.set(key, value, nx=True, ex=ttl_seconds)
            metrics_registry.inc_counter("redis_requests_total", labels={"operation": "set_nx", "status": "ok"})
            return bool(result)
    except Exception as exc:
        logger.debug("redis_set_nx failed: %s", exc)
        metrics_registry.inc_counter("redis_errors_total", labels={"operation": "set_nx", "provider": redis_provider()})
    return True
