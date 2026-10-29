"""P0-3: SSO requires verified Clerk email; body name/email must not drive identity."""

from __future__ import annotations

from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from main import app
from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)


def _client() -> TestClient:
    return TestClient(app)


def _issuer() -> str:
    return (settings.CLERK_ISSUER or "https://clerk.pocketfi.in").rstrip("/")


@requires_postgres
@patch("app.api.v1.auth.fetch_clerk_user_verified_email", return_value=None)
@patch("app.api.v1.auth.verify_clerk_token")
def test_sso_unverified_email_claim_returns_401(mock_verify, _mock_fetch):
    mock_verify.return_value = {
        "sub": "user_unverified_1",
        "email": "unverified@pocketfi.test",
        "email_verified": False,
        "iss": _issuer(),
        "name": "Unverified User",
    }
    res = _client().post(
        "/api/v1/auth/sso-login",
        json={"clerk_token": "mocked.jwt", "email": "attacker@evil.test", "name": "ATTACKER"},
    )
    assert res.status_code == 401, res.text
    assert "verif" in res.json()["detail"].lower()


@requires_postgres
@patch("app.api.v1.auth.verify_clerk_token")
def test_sso_body_name_ignored_uses_clerk_name(mock_verify):
    mock_verify.return_value = {
        "sub": "user_name_source_1",
        "email": "name_source@pocketfi.test",
        "email_verified": True,
        "iss": _issuer(),
        "name": "Clerk Canonical Name",
    }
    res = _client().post(
        "/api/v1/auth/sso-login",
        json={
            "clerk_token": "mocked.jwt",
            "email": "ignored_body@evil.test",
            "name": "BODY_INJECTED_NAME",
        },
    )
    assert res.status_code == 200, res.text
    profile = res.json()["profile"]
    assert profile["email"] == "name_source@pocketfi.test"
    assert profile["name"] == "Clerk Canonical Name"
    assert "BODY_INJECTED" not in profile["name"]
    assert "ignored_body" not in profile["email"]


@requires_postgres
@patch("app.api.v1.auth.verify_clerk_token")
def test_sso_body_email_still_ignored(mock_verify):
    mock_verify.return_value = {
        "sub": "user_email_ignore_1",
        "email": "real@pocketfi.test",
        "email_verified": True,
        "iss": _issuer(),
        "name": "Real User",
    }
    res = _client().post(
        "/api/v1/auth/sso-login",
        json={"clerk_token": "mocked.jwt", "email": "takeover@victim.test", "name": "X"},
    )
    assert res.status_code == 200, res.text
    assert res.json()["profile"]["email"] == "real@pocketfi.test"


@requires_postgres
@patch("app.api.v1.auth.fetch_clerk_user_verified_email", return_value=None)
@patch("app.api.v1.auth.verify_clerk_token")
def test_sso_backend_api_unverified_primary_returns_401(mock_verify, _mock_fetch):
    mock_verify.return_value = {
        "sub": "user_api_unverified",
        "iss": _issuer(),
    }
    res = _client().post("/api/v1/auth/sso-login", json={"clerk_token": "mocked.jwt", "email": "x@y.z"})
    assert res.status_code == 401, res.text
