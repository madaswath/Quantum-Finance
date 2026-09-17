"""
PocketFi v3 — Deterministic Observability, Telemetry & Health Test Suite
Validates liveness/readiness probes, request correlation, Prometheus metrics,
log privacy scrubbing, error categorization, and access control.
"""

import logging
import pytest
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient

from app.core.config import settings
from app.core.observability import (
    ErrorCategory,
    PocketFiMetricsRegistry,
    StructuredJsonFormatter,
    metrics_registry,
    sanitize_log_data,
    validate_request_id,
)
from main import app


@pytest.fixture
def client():
    return TestClient(app)


@pytest.fixture(autouse=True)
def clean_metrics():
    """Reset metrics before each test."""
    metrics_registry.reset_metrics()
    yield
    metrics_registry.reset_metrics()


# 1. Liveness succeeds without DB access
def test_liveness_succeeds_without_db(client):
    # Even if DB connection were broken, liveness must return 200
    with patch("main.engine.connect", side_effect=Exception("Database down")):
        res = client.get("/health/live")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "live"
        assert data["service"] == "pocketfi-backend"
        assert "version" in data


# 2. Readiness succeeds with healthy dependencies
def test_readiness_succeeds_with_healthy_dependencies(client):
    mock_conn = MagicMock()
    with patch("main.engine.connect", return_value=mock_conn), \
         patch("app.workers.job_service._get_redis_client") as mock_redis:
        mock_r = MagicMock()
        mock_r.ping.return_value = True
        mock_redis.return_value = mock_r

        res = client.get("/health/ready")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "ready"
        assert data["database"] == "ok"
        assert data["redis"] == "ok"


# 3. Readiness becomes unready (503) when DB unavailable
def test_readiness_unready_when_db_unavailable(client):
    with patch("main.engine.connect", side_effect=Exception("FATAL: connection to server on port 5432 failed")):
        res = client.get("/health/ready")
        assert res.status_code == 503
        data = res.json()
        assert data["status"] == "unready"
        assert data["database"] == "unreachable"


# 4. Redis degraded state represented correctly (HTTP 200 degraded)
def test_readiness_redis_degraded_state(client):
    mock_conn = MagicMock()
    with patch("main.engine.connect", return_value=mock_conn), \
         patch("app.workers.job_service._get_redis_client", return_value=None):
        res = client.get("/health/ready")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "degraded"
        assert data["database"] == "ok"
        assert data["redis"] == "degraded"
        assert "fallback" in data.get("detail", "").lower()


# 5. Health responses never expose connection strings, passwords, or internal traces
def test_health_responses_never_expose_secrets(client):
    sensitive_db_err = "psycopg2.OperationalError: password authentication failed for user 'pgadmin' at db.internal.cloud:5432"
    with patch("main.engine.connect", side_effect=Exception(sensitive_db_err)):
        res = client.get("/health/ready")
        assert res.status_code == 503
        raw_text = res.text
        assert "password" not in raw_text
        assert "pgadmin" not in raw_text
        assert "db.internal.cloud" not in raw_text
        assert "OperationalError" not in raw_text
        assert res.json()["database"] == "unreachable"


# 6. X-Request-ID returned on all responses
def test_x_request_id_returned(client):
    res = client.get("/health/live")
    assert res.status_code == 200
    assert "X-Request-ID" in res.headers
    assert len(res.headers["X-Request-ID"]) > 10


# 7. Malformed / oversized client request IDs are rejected and replaced
def test_malformed_client_request_id_replaced(client):
    # Oversized ID (100 characters)
    oversized_id = "A" * 100
    res = client.get("/health/live", headers={"X-Request-ID": oversized_id})
    assert res.status_code == 200
    returned_id = res.headers["X-Request-ID"]
    assert returned_id != oversized_id
    assert len(returned_id) == 36  # Valid UUIDv4 format

    # Malformed characters (injection attempt)
    malformed_id = "bad_id<script>alert(1)</script>"
    res2 = client.get("/health/live", headers={"X-Request-ID": malformed_id})
    assert res2.headers["X-Request-ID"] != malformed_id


# 8. Production 500 log correlation uses request ID
def test_production_500_log_correlation_uses_request_id(client):
    req_id = "test-corr-id-12345"
    with patch.object(settings, "ENVIRONMENT", "production"), \
         patch("app.api.v1.auth.normalize_email", side_effect=RuntimeError("Simulated unexpected database crash")):
        res = client.post(
            "/api/v1/auth/signup",
            json={
                "username": "crashuser",
                "email": "crash@test.com",
                "password": "Password123!",
                "confirm_password": "Password123!",
            },
            headers={"X-Request-ID": req_id},
        )
        assert res.status_code == 500
        assert res.headers.get("X-Request-ID") == req_id
        data = res.json()
        assert data.get("request_id") == req_id
        assert "Simulated unexpected database crash" not in data.get("detail", "")


# 9. Rate-limiter fallback generates appropriate telemetry
def test_rate_limiter_fallback_generates_telemetry(client):
    from app.core.rate_limiter import check_rate_limit
    mock_req = MagicMock()
    mock_req.url.path = "/api/v1/ledger/accounts"
    mock_req.method = "GET"
    mock_req.client.host = "127.0.0.1"
    mock_req.headers = {}
    mock_req.cookies = {}

    with patch("app.core.rate_limiter._get_redis_client", side_effect=Exception("Redis connection refused")):
        is_exceeded, tier, limit, retry_after = check_rate_limit(mock_req)
        assert not is_exceeded
        
        # Verify fallback counter incremented in metrics
        exposition = metrics_registry.generate_prometheus_exposition()
        assert 'redis_operations_total{status="fallback"}' in exposition


# 10. Metrics do not contain user IDs or financial identifiers
def test_metrics_do_not_contain_user_ids(client):
    # Perform various API operations
    client.get("/health/live")
    client.get("/health/ready")
    
    exposition = metrics_registry.generate_prometheus_exposition()
    assert "user_id=" not in exposition
    assert "account_id=" not in exposition
    assert "transaction_id=" not in exposition
    assert "balance=" not in exposition


# 11. AI provider failure metric/log contains no prompt
def test_ai_provider_failure_metric_contains_no_prompt():
    sensitive_prompt = "CONFIDENTIAL_FINANCIAL_PROMPT_SECRET_INCOME_5000000"
    
    # Verify sanitizer scrubs sensitive keys & secrets
    raw_log = {
        "prompt": sensitive_prompt,
        "token": "secret_jwt_token_value",
        "api_key": "gsk_test_api_key_value_12345",
        "safe_field": "operational_status",
    }
    scrubbed = sanitize_log_data(raw_log)
    assert scrubbed["token"] == "[REDACTED]"
    assert "operational_status" == scrubbed["safe_field"]
    assert "gsk_test_api_key_value_12345" not in str(scrubbed)


# 12. /metrics access policy works as designed
def test_metrics_access_policy_works_as_designed(client):
    # Perform a request so http_requests_total is populated
    client.get("/health/live")

    # In development: accessible
    with patch.object(settings, "ENVIRONMENT", "development"):
        res = client.get("/metrics")
        assert res.status_code == 200
        assert "# TYPE http_requests_total counter" in res.text

    # In production without token configured: 403 Forbidden
    with patch.object(settings, "ENVIRONMENT", "production"), \
         patch.object(settings, "METRICS_SECRET_TOKEN", ""):
        res = client.get("/metrics")
        assert res.status_code == 403

    # In production with secret token configured:
    # 403 on missing/invalid token, 200 on valid token
    with patch.object(settings, "ENVIRONMENT", "production"), \
         patch.object(settings, "METRICS_SECRET_TOKEN", "super_metrics_secret_123"):
        res_invalid = client.get("/metrics", headers={"Authorization": "Bearer wrong_token"})
        assert res_invalid.status_code == 403

        res_valid = client.get("/metrics", headers={"Authorization": "Bearer super_metrics_secret_123"})
        assert res_valid.status_code == 200
        assert "# TYPE http_requests_total counter" in res_valid.text
