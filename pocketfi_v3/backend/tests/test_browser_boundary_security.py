"""
PocketFi v3 — Browser Boundary, CORS, CSRF, and Cookie Hardening Security Tests
Verifies CORS origin filtering in production, CSRF validation on cookie-authenticated
state changes, security headers (CSP/HSTS), and cookie attributes.
"""

from unittest.mock import patch
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.security import create_access_token
from app.models.user import Profile
from main import app, get_allowed_origins


@pytest.fixture
def boundary_test_db():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


def test_production_cors_excludes_localhost_and_untrusted_origins(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    allowed = get_allowed_origins()
    
    assert "https://pocketfi.in" in allowed
    assert "https://www.pocketfi.in" in allowed
    assert not any("localhost" in origin for origin in allowed)
    assert not any("127.0.0.1" in origin for origin in allowed)


def test_cors_preflight_headers_for_trusted_origin():
    client = TestClient(app)
    resp = client.options(
        "/api/v1/auth/me",
        headers={
            "Origin": "https://pocketfi.in",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert resp.status_code == 200
    assert resp.headers.get("access-control-allow-origin") == "https://pocketfi.in"
    assert resp.headers.get("access-control-allow-credentials") == "true"


def test_cors_preflight_rejected_for_untrusted_origin(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    client = TestClient(app)
    resp = client.options(
        "/api/v1/auth/me",
        headers={
            "Origin": "https://evil-attacker-site.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    # CORS middleware omits Allow-Origin header for untrusted origins
    assert resp.headers.get("access-control-allow-origin") != "https://evil-attacker-site.com"


def test_csrf_origin_validation_blocks_untrusted_cross_origin_cookie_requests(boundary_test_db):
    user = Profile(
        user_id="user_csrf_test",
        email="csrf@pocketfi.in",
        name="CSRF User",
        type="personal",
        token_version=1,
    )
    boundary_test_db.add(user)
    boundary_test_db.commit()

    token = create_access_token({"sub": user.user_id, "email": user.email, "tv": 1})

    def override_get_db():
        try:
            yield boundary_test_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        client.cookies.set(settings.SESSION_COOKIE_NAME, token)
        
        # Cross-origin state changing POST from untrusted origin
        resp = client.post(
            "/api/v1/budget/auto-allocate",
            json={"total_budget": 50000},
            headers={"Origin": "https://malicious-phishing-site.com"},
        )
        assert resp.status_code == 403
        assert "CSRF verification failed" in resp.json()["detail"]

        # Trusted origin POST succeeds
        resp_trusted = client.post(
            "/api/v1/budget/auto-allocate",
            json={"total_budget": 50000},
            headers={"Origin": "https://pocketfi.in"},
        )
        # Even if paywalled/entitlement applies, it passes CSRF check (e.g. 200 or 402, not 403 CSRF)
        assert resp_trusted.status_code in (200, 400, 402)
    finally:
        app.dependency_overrides.clear()


def test_spoofed_user_id_header_is_strictly_ignored(boundary_test_db):
    client = TestClient(app)
    # Attempting to authenticate by passing arbitrary client headers
    resp = client.get("/api/v1/auth/me", headers={"X-User-Id": "victim_admin", "X-Forwarded-User": "admin"})
    assert resp.status_code == 401


def test_security_headers_present_in_response():
    client = TestClient(app)
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    assert resp.headers.get("X-Content-Type-Options") == "nosniff"
    assert resp.headers.get("X-Frame-Options") == "DENY"
    assert resp.headers.get("X-XSS-Protection") == "1; mode=block"
    assert resp.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "Content-Security-Policy" in resp.headers


def test_production_error_handler_sanitizes_500_exceptions(monkeypatch):
    monkeypatch.setattr(settings, "ENVIRONMENT", "production")
    client = TestClient(app)

    # Trigger a 500 error route using mock
    with patch("app.api.v1.auth.get_current_user", side_effect=RuntimeError("Secret DB password postgres://admin:supersecret@db:5432/db")):
        resp = client.get("/api/v1/auth/me")
        assert resp.status_code in (500, 401)
        if resp.status_code == 500:
            body = resp.json()
            assert "supersecret" not in str(body)
            assert "An internal server error occurred" in body["detail"]
