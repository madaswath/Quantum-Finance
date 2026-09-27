import json
import logging
import time
import uuid
from contextlib import asynccontextmanager
from typing import Dict, List
from urllib.parse import urlparse

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from sqlalchemy.orm import Session
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.routing import Match
from sqlalchemy import text

from app.core.config import settings
from app.core.database import engine, get_db
from app.core.observability import (
    ErrorCategory,
    ctx_request_id,
    ctx_route,
    metrics_registry,
    setup_logging,
    validate_request_id,
)
from app.core.rate_limiter import check_rate_limit
from app.api.v1 import (
    auth, admin, ledger, parser, accounts, portfolio, goals, fire,
    ai_advisor, budget, notifications, feedback, dashboard, billing, payments,
    account_data, analytics, jobs, engagement, learning, account_aggregator, operations,
    public_calculators, commands, public_learn, sync, user_settings,
)

_logger = logging.getLogger("pocketfi.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """FastAPI application lifespan: initializes logging & validation, cleanly disposes pools on shutdown."""
    # 1. Startup
    setup_logging(
        log_level=getattr(settings, "LOG_LEVEL", "INFO"),
        log_format=getattr(settings, "LOG_FORMAT", "text"),
        environment=settings.ENVIRONMENT,
    )
    settings.validate_production_security()

    if settings.SENTRY_DSN:
        try:
            import sentry_sdk
            from sentry_sdk.integrations.fastapi import FastApiIntegration
            from sentry_sdk.integrations.logging import LoggingIntegration

            sentry_sdk.init(
                dsn=settings.SENTRY_DSN,
                environment=settings.ENVIRONMENT,
                release=settings.VERSION,
                integrations=[
                    FastApiIntegration(),
                    LoggingIntegration(level=logging.INFO, event_level=logging.ERROR),
                ],
                traces_sample_rate=0.05 if settings.is_production else 0.0,
                send_default_pii=False,
            )
            _logger.info("Sentry error reporting enabled")
        except Exception as exc:
            _logger.warning("Sentry init skipped: %s", exc)

    if not settings.SESSION_UNTIL_SIGN_OUT:
        minutes = int(settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        if minutes < 60 and not settings.is_production:
            _logger.warning(
                "ACCESS_TOKEN_EXPIRE_MINUTES=%s — JWT sessions expire in %s minute(s). "
                "Enable SESSION_UNTIL_SIGN_OUT=true (default) or set ACCESS_TOKEN_EXPIRE_MINUTES=10080.",
                minutes,
                minutes,
            )

    _logger.info(
        "PocketFi v3 backend initialized",
        extra={"extra_fields": {"version": settings.VERSION, "environment": settings.ENVIRONMENT}},
    )

    yield

    # 2. Graceful Shutdown
    _logger.info("PocketFi v3 backend shutting down gracefully...")
    try:
        engine.dispose()
    except Exception as e:
        _logger.warning("Error disposing database engine on shutdown: %s", e)
    _logger.info("PocketFi v3 backend shutdown complete.")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    lifespan=lifespan,
    openapi_url=None if settings.is_production else f"{settings.API_V1_STR}/openapi.json",
    docs_url=None if settings.is_production else "/docs",
    redoc_url=None if settings.is_production else "/redoc",
)


def get_allowed_origins() -> List[str]:
    """Resolve trusted origins with strict production separation."""
    if settings.is_production:
        origins = {
            "https://pocketfi.in",
            "https://www.pocketfi.in",
        }
        if settings.FRONTEND_URL:
            origins.add(settings.FRONTEND_URL.rstrip("/"))
        return sorted(origins)

    origins = {
        "http://localhost:3000",
        "https://localhost:3000",
        "http://localhost:5173",
        "https://localhost:5173",
        "http://127.0.0.1:3000",
        "https://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "https://127.0.0.1:5173",
        "http://127.0.0.1:4173",
        "http://localhost:4173",
        "https://pocketfi.in",
        "https://www.pocketfi.in",
    }
    if settings.FRONTEND_URL:
        _fe = settings.FRONTEND_URL.rstrip("/")
        origins.add(_fe)
        if _fe.startswith("https://"):
            origins.add(_fe.replace("https://", "http://", 1))
    return sorted(origins)


def _resolve_normalized_route(request: Request) -> str:
    """Extract route path template to prevent high-cardinality metric label explosions."""
    for r in request.app.routes:
        match, _ = r.matches(request.scope)
        if match == Match.FULL and hasattr(r, "path"):
            return r.path
    return request.url.path


# Request ID, Security Headers, Max Body Size, CSRF, Rate Limiting & Telemetry Middleware
@app.middleware("http")
async def security_and_tracing_middleware(request: Request, call_next):
    start_time = time.time()

    # 1. Request ID Validation & Correlation
    raw_req_id = request.headers.get("X-Request-ID")
    request_id = validate_request_id(raw_req_id) or str(uuid.uuid4())
    ctx_request_id.set(request_id)
    request.state.request_id = request_id

    # 2. Enforce Max Request Body Size
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > settings.MAX_REQUEST_BODY_BYTES:
                metrics_registry.inc_counter(
                    "http_requests_total",
                    labels={"method": request.method, "route": request.url.path, "status": "413"},
                )
                return Response(
                    content='{"detail":"Request payload exceeds maximum allowed size (10 MB)."}',
                    status_code=413,
                    media_type="application/json",
                    headers={"X-Request-ID": request_id},
                )
        except ValueError:
            pass

    # 3. CSRF Origin Validation for State-Changing Cookie Requests
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        has_session_cookie = bool(request.cookies.get(settings.SESSION_COOKIE_NAME))
        if has_session_cookie:
            origin_header = request.headers.get("origin")
            referer_header = request.headers.get("referer")
            req_origin = None
            if origin_header:
                req_origin = origin_header.rstrip("/")
            elif referer_header:
                parsed = urlparse(referer_header)
                req_origin = f"{parsed.scheme}://{parsed.netloc}" if parsed.scheme and parsed.netloc else None

            if req_origin:
                allowed = get_allowed_origins()
                if req_origin not in allowed:
                    metrics_registry.inc_counter(
                        "security_events_total",
                        labels={"event_type": "csrf_rejected"},
                    )
                    metrics_registry.inc_counter(
                        "http_requests_total",
                        labels={"method": request.method, "route": request.url.path, "status": "403"},
                    )
                    return JSONResponse(
                        status_code=403,
                        content={"detail": "CSRF verification failed: cross-origin request rejected."},
                        headers={"X-Request-ID": request_id},
                    )

    # 4. Tiered Rate Limiting for API routes
    if request.url.path.startswith(settings.API_V1_STR):
        is_exceeded, tier, limit, retry_after = check_rate_limit(request)
        if is_exceeded:
            metrics_registry.inc_counter(
                "http_requests_total",
                labels={"method": request.method, "route": request.url.path, "status": "429"},
            )
            return Response(
                content=json.dumps({
                    "detail": f"Rate limit exceeded for {tier} tier. Please wait before making more requests.",
                    "category": tier,
                    "retry_after": retry_after,
                }),
                status_code=429,
                media_type="application/json",
                headers={"Retry-After": str(retry_after), "X-Request-ID": request_id},
            )

    metrics_registry.inc_gauge("http_active_requests")
    try:
        response: Response = await call_next(request)
    except Exception as exc:
        response = await global_exception_handler(request, exc)
    finally:
        metrics_registry.dec_gauge("http_active_requests")

    duration_sec = time.time() - start_time
    duration_ms = round(duration_sec * 1000, 2)
    normalized_route = _resolve_normalized_route(request)
    ctx_route.set(normalized_route)

    # Record telemetry metrics
    metrics_registry.inc_counter(
        "http_requests_total",
        labels={"method": request.method, "route": normalized_route, "status": str(response.status_code)},
    )
    metrics_registry.observe_histogram(
        "http_request_duration_seconds",
        value=duration_sec,
        labels={"method": request.method, "route": normalized_route},
    )

    # Attach Security Headers & Request Correlation
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        "script-src 'self' 'unsafe-inline' https://*.clerk.accounts.dev https://challenges.cloudflare.com https://checkout.razorpay.com; "
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
        "font-src 'self' https://fonts.gstatic.com data:; "
        "img-src 'self' data: blob: https://*.clerk.com https://img.clerk.com; "
        "connect-src 'self' https://pocketfi.in https://api.pocketfi.in "
        "https://*.clerk.accounts.dev https://clerk.pocketfi.in https://api.clerk.com https://api.razorpay.com; "
        "frame-src https://challenges.cloudflare.com https://api.razorpay.com; "
        "frame-ancestors 'none';"
    )
    if settings.is_production:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"

    return response


# Global Exception Handler for Sanitized 500 Responses
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    request_id = getattr(request.state, "request_id", None) or request.headers.get("X-Request-ID") or "unknown"
    _logger.exception(
        "Unhandled internal server exception: %s",
        exc,
        extra={"error_category": ErrorCategory.INTERNAL.value, "request_id": request_id},
    )
    metrics_registry.inc_counter("http_exceptions_total", labels={"category": ErrorCategory.INTERNAL.value})

    if settings.is_production:
        return JSONResponse(
            status_code=500,
            content={
                "detail": "An internal server error occurred. Please contact support@pocketfi.in if the problem persists.",
                "request_id": request_id,
            },
            headers={"X-Request-ID": request_id},
        )
    return JSONResponse(
        status_code=500,
        content={"detail": str(exc), "request_id": request_id},
        headers={"X-Request-ID": request_id},
    )


# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=get_allowed_origins(),
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID"],
)

# Router Registrations
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(ledger.router, prefix=settings.API_V1_STR)
app.include_router(parser.router, prefix=settings.API_V1_STR)
app.include_router(accounts.router, prefix=settings.API_V1_STR)
app.include_router(portfolio.router, prefix=settings.API_V1_STR)
app.include_router(goals.router, prefix=settings.API_V1_STR)
app.include_router(fire.router, prefix=settings.API_V1_STR)
app.include_router(ai_advisor.router, prefix=settings.API_V1_STR)
app.include_router(budget.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(user_settings.router, prefix=settings.API_V1_STR)
app.include_router(feedback.router, prefix=settings.API_V1_STR)
app.include_router(billing.router, prefix=settings.API_V1_STR)
app.include_router(payments.router, prefix=settings.API_V1_STR)
app.include_router(account_data.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(jobs.router, prefix=settings.API_V1_STR)
app.include_router(engagement.router, prefix=settings.API_V1_STR)
app.include_router(learning.router, prefix=settings.API_V1_STR)
app.include_router(account_aggregator.router, prefix=settings.API_V1_STR)
app.include_router(operations.router, prefix=settings.API_V1_STR)
app.include_router(public_calculators.router, prefix=settings.API_V1_STR)
app.include_router(commands.router, prefix=settings.API_V1_STR)
app.include_router(public_learn.router, prefix=settings.API_V1_STR)
app.include_router(sync.router, prefix=settings.API_V1_STR)


@app.get("/", tags=["System"])
def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "status": "OPERATIONAL",
        "docs": "/docs" if not settings.is_production else None,
    }


# ---------------------------------------------------------------------------
# Health & Diagnostics Endpoints
# ---------------------------------------------------------------------------
@app.get("/health/live", tags=["Health & Diagnostics"])
@app.get("/health", tags=["Health & Diagnostics"])
@app.get(f"{settings.API_V1_STR}/health", tags=["Health & Diagnostics"])
def liveness_check():
    """Liveness probe: verifies process is alive (zero DB/Redis dependency)."""
    return {
        "status": "live",
        "version": settings.VERSION,
        "service": "pocketfi-backend",
    }


@app.get("/health/ready", tags=["Health & Diagnostics"])
@app.get("/ready", tags=["Health & Diagnostics"])
def readiness_check():
    """Readiness probe: checks database and Redis connectivity with sanitized responses."""
    db_status = "ok"
    redis_status = "disabled"
    is_ready = True
    is_degraded = False

    # 1. Check Database Connectivity
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        metrics_registry.inc_counter("db_operations_total", labels={"status": "ok"})
    except Exception:
        db_status = "unreachable"
        is_ready = False
        metrics_registry.inc_counter("db_operations_total", labels={"status": "error"})
        metrics_registry.inc_counter("http_exceptions_total", labels={"category": ErrorCategory.DATABASE.value})

    # 2. Redis / Upstash — non-critical; degraded when unavailable
    from app.core.redis import redis_health_status, redis_provider

    if settings.REDIS_ENABLED or settings.REDIS_URL:
        redis_status = redis_health_status()
        if redis_status == "degraded":
            is_degraded = True
        if redis_status == "disabled" and settings.REDIS_ENABLED:
            redis_status = "degraded"
            is_degraded = True
    else:
        redis_status = "disabled"

    if not is_ready:
        return JSONResponse(
            status_code=503,
            content={
                "status": "unready",
                "database": db_status,
                "redis": redis_status,
                "version": settings.VERSION,
            },
        )

    status_str = "degraded" if is_degraded else "ready"
    payload = {
        "status": status_str,
        "database": db_status,
        "redis": redis_status,
        "redis_provider": redis_provider() if (settings.REDIS_ENABLED or settings.REDIS_URL) else "none",
        "version": settings.VERSION,
    }
    if is_degraded:
        payload["detail"] = "Operating with in-memory fallback for rate limiting and jobs"

    return JSONResponse(status_code=200, content=payload)


def _require_metrics_token(request: Request) -> None:
    if not settings.is_production:
        return
    token = getattr(settings, "METRICS_SECRET_TOKEN", "")
    if token:
        auth_header = request.headers.get("Authorization", "")
        metrics_header = request.headers.get("X-Metrics-Token", "")
        if auth_header != f"Bearer {token}" and metrics_header != token:
            raise HTTPException(status_code=403, detail="Forbidden: Invalid or missing metrics authentication token.")
    else:
        raise HTTPException(status_code=403, detail="Forbidden: Metrics endpoint is not publicly exposed.")


# ---------------------------------------------------------------------------
# Prometheus Metrics Endpoint
# ---------------------------------------------------------------------------
@app.get("/health/ops", tags=["Health & Diagnostics"])
def operational_health(request: Request, db: Session = Depends(get_db)):
    """Queue depths and dead-letter counts for on-call dashboards (same auth as /metrics in prod)."""
    _require_metrics_token(request)
    from app.services.ops_health_service import refresh_operational_gauges

    try:
        queues = refresh_operational_gauges(db)
    except Exception:
        return JSONResponse(
            status_code=503,
            content={"status": "unavailable", "detail": "Could not read queue depths"},
        )
    alerts: list[str] = []
    if queues.get("domain_outbox_dead", 0) > 0:
        alerts.append("domain_outbox_dead_events")
    if queues.get("email_outbox_dead", 0) > 0:
        alerts.append("email_outbox_dead")
    if queues.get("background_jobs_dead_letter", 0) > 0:
        alerts.append("background_jobs_dead_letter")
    if queues.get("background_jobs_queued", 0) > 500:
        alerts.append("background_jobs_queue_depth_high")
    status = "degraded" if alerts else "ok"
    return {"status": status, "alerts": alerts, "queues": queues}


@app.get("/metrics", tags=["Health & Diagnostics"])
def prometheus_metrics(request: Request, db: Session = Depends(get_db)):
    """Prometheus metrics exposition endpoint."""
    if not getattr(settings, "METRICS_ENABLED", True):
        raise HTTPException(status_code=404, detail="Metrics endpoint is disabled.")

    _require_metrics_token(request)

    try:
        from app.services.ops_health_service import refresh_operational_gauges

        refresh_operational_gauges(db)
    except Exception:
        pass

    return Response(
        content=metrics_registry.generate_prometheus_exposition(),
        media_type="text/plain; version=0.0.4; charset=utf-8",
    )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
