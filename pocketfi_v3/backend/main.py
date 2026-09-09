import uuid
from typing import Dict, List
from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import settings
from app.core.database import engine
from app.api.v1 import (
    auth, admin, ledger, parser, accounts, portfolio, goals, fire,
    ai_advisor, budget, notifications, feedback, dashboard, billing, payments,
    account_data, analytics, jobs, engagement, learning, account_aggregator, operations,
)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc",
)

# Shared Redis or In-memory sliding window rate limiter state
import time
from collections import defaultdict
from app.workers.job_service import _get_redis_client

_rate_limits: Dict[str, list[float]] = defaultdict(list)


def _check_rate_limit_exceeded(client_ip: str) -> bool:
    """Check rate limit using Redis when available, with in-memory fallback."""
    r = _get_redis_client()
    if r:
        try:
            key = f"pocketfi:ratelimit:{client_ip}"
            current = r.incr(key)
            if current == 1:
                r.expire(key, 60)
            return current > settings.RATE_LIMIT_REQUESTS_PER_MINUTE
        except Exception:
            pass

    # In-memory sliding window fallback
    now = time.time()
    window = _rate_limits[client_ip]
    _rate_limits[client_ip] = [ts for ts in window if now - ts < 60.0]
    if len(_rate_limits[client_ip]) >= settings.RATE_LIMIT_REQUESTS_PER_MINUTE:
        return True
    _rate_limits[client_ip].append(now)
    return False


# Request ID, Security Headers, Max Body Size & Rate Limiting Middleware
@app.middleware("http")
async def security_and_tracing_middleware(request: Request, call_next):
    # 1. Enforce Max Request Body Size
    content_length = request.headers.get("content-length")
    if content_length:
        try:
            if int(content_length) > settings.MAX_REQUEST_BODY_BYTES:
                return Response(
                    content='{"detail":"Request payload exceeds maximum allowed size (10 MB)."}',
                    status_code=413,
                    media_type="application/json",
                )
        except ValueError:
            pass

    # 2. Rate Limiting for API routes
    client_ip = request.client.host if request.client else "unknown"
    if request.url.path.startswith(settings.API_V1_STR) and not request.url.path.endswith("/health"):
        if _check_rate_limit_exceeded(client_ip):
            return Response(
                content='{"detail":"Rate limit exceeded. Please wait before making more requests."}',
                status_code=429,
                media_type="application/json",
                headers={"Retry-After": "60"},
            )

    request_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
    response: Response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    if settings.is_production:
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response


# CORS Configuration
_origins = {
    "http://localhost:3000",
    "https://localhost:3000",
    "http://localhost:5173",
    "https://localhost:5173",
    "http://127.0.0.1:3000",
    "https://127.0.0.1:3000",
    "http://127.0.0.1:5173",
    "https://127.0.0.1:5173",
    "https://pocketfi.in",
    "https://www.pocketfi.in",
}
if settings.FRONTEND_URL:
    _fe = settings.FRONTEND_URL.rstrip("/")
    _origins.add(_fe)
    if _fe.startswith("https://") and not settings.is_production:
        _origins.add(_fe.replace("https://", "http://", 1))

app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(_origins),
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


@app.get("/")
def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "status": "OPERATIONAL",
        "docs": "/docs",
    }


@app.get("/health")
def health_check():
    """Liveness probe."""
    return {"status": "healthy", "version": settings.VERSION}


@app.get(f"{settings.API_V1_STR}/health")
def api_health_check():
    """Liveness probe (ops convention under /api/v1)."""
    return health_check()


@app.get("/ready")
def readiness_check():
    """Readiness probe checking database connectivity."""
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return {"status": "ready", "database": "connected"}
    except Exception as e:
        return Response(
            content=f'{{"status":"unready","error":"{str(e)}"}}',
            status_code=503,
            media_type="application/json",
        )


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
