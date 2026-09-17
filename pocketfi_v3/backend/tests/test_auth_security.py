"""Unit tests for auth security helpers (token version, OTP validation, HttpOnly session cookies)."""

from datetime import datetime, timedelta, timezone
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.security import _assert_token_version_matches, create_access_token, decode_access_token
from app.models.user import OTPVerification, Profile
from app.services.auth_security_service import (
    assert_otp_active,
    issue_access_token_for_profile,
    set_session_cookie,
    clear_session_cookie,
    revoke_profile_sessions,
)
from app.core.config import settings
from app.core.database import Base, get_db
from app.core.password import hash_password
from main import app


def test_token_version_mismatch_rejected():
    profile = Profile(user_id="u1", email="a@b.c", name="T", type="personal", token_version=2)
    payload = {"tv": 1}
    with pytest.raises(HTTPException) as exc:
        _assert_token_version_matches(profile, payload)
    assert exc.value.status_code == 401


def test_token_version_match_ok():
    profile = Profile(user_id="u1", email="a@b.c", name="T", type="personal", token_version=3)
    _assert_token_version_matches(profile, {"tv": 3})


def test_expired_otp_rejected():
    record = OTPVerification(
        email="x@y.z",
        username="x",
        password_hash="h",
        otp_code="123456",
        last_sent_at=datetime.now(timezone.utc) - timedelta(minutes=30),
    )
    with pytest.raises(HTTPException) as exc:
        assert_otp_active(record)
    assert exc.value.status_code == 400
    assert "expired" in exc.value.detail.lower()


def test_used_otp_rejected():
    record = OTPVerification(
        email="x@y.z",
        username="x",
        password_hash="h",
        otp_code="123456",
        otp_used_at=datetime.now(timezone.utc),
        last_sent_at=datetime.now(timezone.utc),
    )
    with pytest.raises(HTTPException) as exc:
        assert_otp_active(record)
    assert "already used" in exc.value.detail.lower()


def test_jwt_includes_tv_when_issued_via_helper():
    profile = Profile(
        user_id="u1",
        email="a@b.c",
        name="T",
        type="personal",
        token_version=5,
        is_admin=False,
    )
    token = issue_access_token_for_profile(profile)
    payload = decode_access_token(token)
    assert payload["tv"] == 5


@pytest.fixture
def isolated_auth_db():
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


def test_login_sets_httponly_session_cookie(isolated_auth_db):
    # Seed user profile
    hashed = hash_password("ValidPassword123!")
    user_p = Profile(
        user_id="user_cookie_test_01",
        email="cookie_test@pocketfi.in",
        name="Cookie User",
        type="personal",
        currency="INR",
        status="active",
        password_hash=hashed,
        token_version=1,
    )
    isolated_auth_db.add(user_p)
    isolated_auth_db.commit()

    def override_get_db():
        try:
            yield isolated_auth_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "cookie_test@pocketfi.in", "password": "ValidPassword123!"},
        )
        assert resp.status_code == 200
        data = resp.json()
        assert "access_token" in data
        
        # Verify Set-Cookie header contains pocketfi_session
        cookie_header = resp.headers.get("set-cookie", "")
        assert "pocketfi_session=" in cookie_header
        assert "HttpOnly" in cookie_header or "httponly" in cookie_header.lower()
        assert "samesite=lax" in cookie_header.lower()
    finally:
        app.dependency_overrides.clear()


def test_protected_endpoint_authorized_via_cookie_only(isolated_auth_db):
    user_p = Profile(
        user_id="user_cookie_test_02",
        email="cookie_auth@pocketfi.in",
        name="Cookie Protected User",
        type="personal",
        currency="INR",
        status="active",
        token_version=1,
    )
    isolated_auth_db.add(user_p)
    isolated_auth_db.commit()

    token = issue_access_token_for_profile(user_p)

    def override_get_db():
        try:
            yield isolated_auth_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        # Request WITHOUT Authorization header, but WITH pocketfi_session cookie
        client.cookies.set("pocketfi_session", token)
        resp = client.get("/api/v1/auth/me")
        assert resp.status_code == 200
        body = resp.json()
        assert body["email"] == "cookie_auth@pocketfi.in"
        assert body["user_id"] == "user_cookie_test_02"
    finally:
        app.dependency_overrides.clear()


def test_logout_clears_cookie_and_revokes_token_version(isolated_auth_db):
    user_p = Profile(
        user_id="user_cookie_test_03",
        email="logout_test@pocketfi.in",
        name="Logout User",
        type="personal",
        currency="INR",
        status="active",
        token_version=1,
    )
    isolated_auth_db.add(user_p)
    isolated_auth_db.commit()

    token = issue_access_token_for_profile(user_p)

    def override_get_db():
        try:
            yield isolated_auth_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        # 1. Access with cookie succeeds
        client.cookies.set("pocketfi_session", token)
        me_resp = client.get("/api/v1/auth/me")
        assert me_resp.status_code == 200

        # 2. Call logout
        logout_resp = client.post("/api/v1/auth/logout")
        assert logout_resp.status_code == 200
        set_cookie = logout_resp.headers.get("set-cookie", "")
        assert "pocketfi_session=\"\"" in set_cookie or "pocketfi_session=;" in set_cookie or "Max-Age=0" in set_cookie

        # 3. Old token should now be rejected due to token_version bump on server
        client.cookies.set("pocketfi_session", token)
        me_after = client.get("/api/v1/auth/me")
        assert me_after.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_tampered_or_invalid_cookie_rejected(isolated_auth_db):
    def override_get_db():
        try:
            yield isolated_auth_db
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    client = TestClient(app)

    try:
        client.cookies.set("pocketfi_session", "invalid.jwt.signature")
        resp = client.get("/api/v1/auth/me")
        assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()
