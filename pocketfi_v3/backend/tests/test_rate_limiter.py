"""
PocketFi v3 — Tiered Rate Limiting Verification Suite
Comprehensive automated test coverage for multi-tier rate limiting, Redis distributed
state, in-memory sliding window fallback, structured 429 errors, and identity isolation.
"""

import time
from unittest.mock import MagicMock, patch
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import settings
from app.core.database import Base, get_db
from app.core.rate_limiter import (
    RateLimitTier,
    check_rate_limit,
    classify_request_tier,
    get_tier_limit,
    reset_rate_limits,
)
from app.core.security import create_access_token
from app.models.user import Profile
from main import app


@pytest.fixture(autouse=True)
def clean_rate_limits():
    """Reset rate limiter state before and after each test."""
    reset_rate_limits()
    yield
    reset_rate_limits()


@pytest.fixture
def auth_test_db():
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


def test_tier_classification_mapping():
    assert classify_request_tier("/api/v1/auth/login", is_authenticated=False) == RateLimitTier.AUTH
    assert classify_request_tier("/api/v1/auth/verify-otp", is_authenticated=False) == RateLimitTier.AUTH
    assert classify_request_tier("/api/v1/auth/sso-login", is_authenticated=False) == RateLimitTier.AUTH
    assert classify_request_tier("/api/v1/ai/chat", is_authenticated=True) == RateLimitTier.EXPENSIVE
    assert classify_request_tier("/api/v1/fire/monte-carlo", is_authenticated=True) == RateLimitTier.EXPENSIVE
    assert classify_request_tier("/api/v1/parser/csv-preview", is_authenticated=True) == RateLimitTier.EXPENSIVE
    assert classify_request_tier("/api/v1/account-data/export", is_authenticated=True) == RateLimitTier.EXPENSIVE
    assert classify_request_tier("/api/v1/admin/users", is_authenticated=True) == RateLimitTier.ADMIN
    assert classify_request_tier("/api/v1/portfolio/summary", is_authenticated=True) == RateLimitTier.AUTHENTICATED
    assert classify_request_tier("/api/v1/portfolio/summary", is_authenticated=False) == RateLimitTier.ANONYMOUS


def test_anonymous_auth_login_rate_limiting(monkeypatch, auth_test_db):
    # Set tight limit for testing
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_PER_MINUTE", 3)
    client = TestClient(app)

    # First 3 requests hit the route (and return 401 because invalid credentials)
    for _ in range(3):
        resp = client.post("/api/v1/auth/login", json={"email": "bad@example.com", "password": "wrong"})
        assert resp.status_code in (401, 400, 429)

    # 4th request MUST be blocked by Tiered Rate Limiter with 429
    resp = client.post("/api/v1/auth/login", json={"email": "bad@example.com", "password": "wrong"})
    assert resp.status_code == 429
    assert resp.headers.get("Retry-After") is not None
    data = resp.json()
    assert "Rate limit exceeded" in data["detail"]
    assert data["category"] == "auth"
    assert data["retry_after"] > 0


def test_otp_request_abuse_rate_limited(monkeypatch):
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_PER_MINUTE", 2)
    client = TestClient(app)

    # Post 2 times
    client.post("/api/v1/auth/resend-otp", json={"email": "victim@example.com"})
    client.post("/api/v1/auth/resend-otp", json={"email": "victim@example.com"})

    # 3rd time must trigger 429 rate limit
    resp = client.post("/api/v1/auth/resend-otp", json={"email": "victim@example.com"})
    assert resp.status_code == 429
    assert resp.json()["category"] == "auth"


def test_authenticated_general_api_rate_limiting(monkeypatch, auth_test_db):
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_USER_PER_MINUTE", 4)
    
    # Create user
    user = Profile(
        user_id="rate_user_01",
        email="rate01@pocketfi.in",
        name="Rate User 1",
        type="personal",
        token_version=1,
    )
    auth_test_db.add(user)
    auth_test_db.commit()

    token = create_access_token({"sub": user.user_id, "email": user.email, "tv": 1})

    def override_get_db():
        try:
            yield auth_test_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        headers = {"Authorization": f"Bearer {token}"}
        # 4 requests under limit
        for _ in range(4):
            resp = client.get("/api/v1/auth/me", headers=headers)
            assert resp.status_code == 200

        # 5th request blocked with 429
        resp = client.get("/api/v1/auth/me", headers=headers)
        assert resp.status_code == 429
        data = resp.json()
        assert data["category"] == "authenticated"
    finally:
        app.dependency_overrides.clear()


def test_expensive_operations_dedicated_rate_limit(monkeypatch, auth_test_db):
    monkeypatch.setattr(settings, "RATE_LIMIT_EXPENSIVE_PER_MINUTE", 2)
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_USER_PER_MINUTE", 100)

    user = Profile(
        user_id="rate_user_expensive",
        email="expensive@pocketfi.in",
        name="Expensive User",
        type="personal",
        plan_tier="wealth",
        token_version=1,
    )
    auth_test_db.add(user)
    auth_test_db.commit()

    token = create_access_token({"sub": user.user_id, "email": user.email, "tv": 1})

    def override_get_db():
        try:
            yield auth_test_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        headers = {"Authorization": f"Bearer {token}"}
        
        # 2 requests to expensive route (/api/v1/fire/monte-carlo)
        req_body = {
            "current_age": 30,
            "target_age": 45,
            "current_savings": 5000000,
            "monthly_savings": 100000,
            "monthly_expenses": 150000,
            "num_simulations": 100,
        }
        client.post("/api/v1/fire/monte-carlo", json=req_body, headers=headers)
        client.post("/api/v1/fire/monte-carlo", json=req_body, headers=headers)

        # 3rd request to expensive route is rate limited
        resp = client.post("/api/v1/fire/monte-carlo", json=req_body, headers=headers)
        assert resp.status_code == 429
        assert resp.json()["category"] == "expensive"

        # Meanwhile, general authenticated API (/api/v1/auth/me) continues to work because general tier quota is separate
        general_resp = client.get("/api/v1/auth/me", headers=headers)
        assert general_resp.status_code == 200
    finally:
        app.dependency_overrides.clear()


def test_identity_isolation_between_users(monkeypatch, auth_test_db):
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_USER_PER_MINUTE", 2)

    user_a = Profile(user_id="user_iso_a", email="a@iso.com", name="User A", token_version=1)
    user_b = Profile(user_id="user_iso_b", email="b@iso.com", name="User B", token_version=1)
    auth_test_db.add_all([user_a, user_b])
    auth_test_db.commit()

    token_a = create_access_token({"sub": user_a.user_id, "email": user_a.email, "tv": 1})
    token_b = create_access_token({"sub": user_b.user_id, "email": user_b.email, "tv": 1})

    def override_get_db():
        try:
            yield auth_test_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        # User A exhausts their limit
        client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"})
        client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"})
        resp_a = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_a}"})
        assert resp_a.status_code == 429

        # User B should NOT be rate limited
        resp_b = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token_b}"})
        assert resp_b.status_code == 200
    finally:
        app.dependency_overrides.clear()


def test_anonymous_spoofed_user_id_header_cannot_bypass_limit(monkeypatch):
    monkeypatch.setattr(settings, "RATE_LIMIT_ANONYMOUS_PER_MINUTE", 2)
    client = TestClient(app)

    # Make requests with fake/spoofed headers
    client.get("/api/v1/feedback", headers={"X-User-Id": "victim_user_123"})
    client.get("/api/v1/feedback", headers={"X-User-Id": "victim_user_456"})

    # 3rd request should be blocked under ANONYMOUS tier based on network IP
    resp = client.get("/api/v1/feedback", headers={"X-User-Id": "random_fake_header"})
    assert resp.status_code == 429
    assert resp.json()["category"] == "anonymous"


def test_redis_backed_rate_limiter(monkeypatch):
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_PER_MINUTE", 2)

    # Create mock Redis client
    mock_redis = MagicMock()
    counts = {}

    def mock_incr(key):
        counts[key] = counts.get(key, 0) + 1
        return counts[key]

    mock_redis.incr.side_effect = mock_incr
    mock_redis.ttl.return_value = 45

    with patch("app.core.rate_limiter._get_redis_client", return_value=mock_redis):
        client = TestClient(app)
        client.post("/api/v1/auth/login", json={"email": "test@redis.com", "password": "123"})
        client.post("/api/v1/auth/login", json={"email": "test@redis.com", "password": "123"})
        resp = client.post("/api/v1/auth/login", json={"email": "test@redis.com", "password": "123"})

        assert resp.status_code == 429
        assert resp.json()["category"] == "auth"
        assert resp.json()["retry_after"] == 45
        assert mock_redis.incr.called


def test_in_memory_fallback_on_redis_error(monkeypatch):
    monkeypatch.setattr(settings, "RATE_LIMIT_AUTH_PER_MINUTE", 2)

    # Mock Redis that throws exceptions
    mock_redis = MagicMock()
    mock_redis.incr.side_effect = Exception("Redis connection refused")

    with patch("app.core.rate_limiter._get_redis_client", return_value=mock_redis):
        client = TestClient(app)
        client.post("/api/v1/auth/login", json={"email": "test@fallback.com", "password": "123"})
        client.post("/api/v1/auth/login", json={"email": "test@fallback.com", "password": "123"})
        
        # 3rd request should cleanly fall back to in-memory sliding window and return 429
        resp = client.post("/api/v1/auth/login", json={"email": "test@fallback.com", "password": "123"})
        assert resp.status_code == 429
        assert resp.json()["category"] == "auth"
