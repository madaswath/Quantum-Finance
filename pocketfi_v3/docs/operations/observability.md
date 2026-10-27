# PocketFi v3 — Observability, Health & Telemetry Runbook

## 1. Overview
PocketFi v3 includes an in-memory, zero-external-dependency observability subsystem that provides:
- **Liveness & Readiness Probes**: Microsecond health checks with clean dependency isolation and degraded state classification.
- **Request Correlation (`X-Request-ID`)**: End-to-end request tracing across middleware, application logic, and error handlers.
- **Structured JSON Logging**: Standardized operational logs with privacy redacting.
- **Prometheus Metrics**: High-resolution latency histograms, request counters, active request gauges, and error categorization.
- **Throttled Dependency Alerting**: State-transition logging for Redis and database failures to avoid log storms during infrastructure degradation.

---

## 2. Health & Readiness Probes

| Endpoint | Method | Purpose | Dependencies | Success Status | Unready Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/health/live` (or `/health`) | `GET` | Process Liveness | None (FastAPI event loop only) | `200 OK` | N/A (process down) |
| `/health/ready` (or `/ready`) | `GET` | Traffic Readiness | PostgreSQL (`SELECT 1`), Redis (`ping`) | `200 OK` (ready or degraded) | `503 Service Unavailable` |

### A. Checking Liveness
```bash
curl -i https://api.pocketfi.in/health/live
```
**Response (200 OK):**
```json
{
  "status": "live",
  "version": "3.0.0",
  "service": "pocketfi-backend"
}
```

### B. Checking Readiness
```bash
curl -i https://api.pocketfi.in/health/ready
```

**Normal Ready Response (200 OK):**
```json
{
  "status": "ready",
  "database": "ok",
  "redis": "ok",
  "version": "3.0.0"
}
```

**Degraded Redis Response (200 OK — Core Traffic Active):**
```json
{
  "status": "degraded",
  "database": "ok",
  "redis": "degraded",
  "version": "3.0.0",
  "detail": "Operating with in-memory fallback for rate limiting and jobs"
}
```

**Database Outage Response (503 Service Unavailable):**
```json
{
  "status": "unready",
  "database": "unreachable",
  "redis": "ok",
  "version": "3.0.0"
}
```
*Note: PocketFi health probes NEVER leak database hostnames, passwords, connection strings, or internal Python stack traces.*

---

## 3. Request Correlation & Tracing API Failures

Every incoming request is assigned or validated with an `X-Request-ID`:
- **Client Header Validation**: Validates client-supplied `X-Request-ID` against `^[a-zA-Z0-9_-]{1,64}$`.
- **Auto-Generation**: If absent, invalid, or oversized (>64 chars), the server generates a UUIDv4.
- **Propagation**: Returned in the response header `X-Request-ID` and attached to all structured log records.

### Tracing a 500 Error in Production Logs:
1. Extract `X-Request-ID` from user report or API response: `X-Request-ID: e1b85292-9112-4eb6-a5ce-f4e9a1170d74`
2. Search Cloud Logging or stdout:
```bash
# GCP Cloud Logging query:
jsonPayload.request_id="e1b85292-9112-4eb6-a5ce-f4e9a1170d74"
```
3. The log record will contain exact endpoint, duration, and sanitized error context without logging passwords or financial numbers.

---

## 4. Identifying Infrastructure Outages

### A. Database Outage
- **Symptoms**: Readiness probe returns HTTP 503 (`database: unreachable`). API endpoints return 500 with `error_category: "DATABASE"`.
- **Diagnostic Action**:
  1. Inspect PostgreSQL/Supabase connectivity and connection pool metrics.
  2. Verify credentials in Cloud Secret Manager.
  3. Ensure network egress and firewall rules allow port 5432 / 6543.

### B. Redis Outage / Fallback Mode
- **Symptoms**: Readiness probe returns HTTP 200 with `status: "degraded"` and `redis: "degraded"`.
- **Behavior**: PocketFi continues serving requests seamlessly by falling back to thread-safe in-memory sliding windows.
- **Log Signature**: Single throttled warning: `[REDIS] Redis rate limit check failed, falling back to in-memory: ...` (throttled to 1 warning per 60 seconds).
- **Metric**: `redis_operations_total{status="fallback"}` increments.

### C. Arthur AI / Groq Outage
- **Symptoms**: `/api/v1/ai/arthur-chat` returns HTTP 502/503. Core ledger and dashboard functionality remain 100% operational.
- **Log Signature**: Error categorized as `AI_PROVIDER`.
- **Metric**: `arthur_requests_total{provider="groq", status="timeout"|"error"|"429"}` increments.

---

## 5. Prometheus Metrics Scraping (`/metrics`)

### Production Security Policy:
- In development/testing environments, `/metrics` is open for scraping.
- In production, `/metrics` requires bearer authentication via `METRICS_SECRET_TOKEN`:
```bash
curl -H "Authorization: Bearer <METRICS_SECRET_TOKEN>" https://api.pocketfi.in/metrics
```
- If no token is configured in production, `/metrics` returns `403 Forbidden` to prevent public telemetry leakage.

### Available Metrics:
- `http_requests_total{method="...", route="...", status="..."}`: Total request counter.
- `http_request_duration_seconds_bucket{le="...", method="...", route="..."}`: Latency histogram.
- `http_active_requests`: In-flight concurrency gauge.
- `http_exceptions_total{category="..."}`: Categorized exception counter.
- `arthur_requests_total{provider="...", model="...", status="..."}`: LLM call counter.
- `arthur_request_duration_seconds{...}`: LLM latency histogram.
- `arthur_tokens_total{type="prompt|completion"}`: Token usage counter.
- `db_operations_total{status="ok|error"}`: Database operation counter.
- `redis_operations_total{status="ok|error|fallback"}`: Redis operation counter.
- `security_events_total{event_type="rate_limit|csrf_rejected"}`: Edge security event counter.

---

## 6. Privacy & Data Protection Rules

The following fields must **NEVER** be logged or included in metrics labels:
- **Authorization Headers & JWT Tokens**
- **Passwords, PINs, OTPs, API Keys, Secrets**
- **Bank Account Numbers, CVVs, Card Numbers**
- **Full Financial Ledger Amounts or Transaction Details**
- **Raw Arthur Prompts or Generated Recommendations**
- **User IDs or Account IDs as metric label values** (prevents cardinality explosions and user leakage)
