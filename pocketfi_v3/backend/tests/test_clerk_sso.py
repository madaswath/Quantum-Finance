import pytest
import jwt
from unittest.mock import patch, MagicMock
from fastapi.testclient import TestClient
from main import app
from app.core.config import settings
from app.core.security import (
    _resolve_clerk_jwks_url,
    _allowed_clerk_issuers,
    _frontend_api_host_from_publishable_key,
    extract_clerk_jwt_email,
    fetch_clerk_user_email,
)

import base64

client = TestClient(app)

_DUMMY_FAPI = base64.b64encode(b"clerk.pocketfi.in$").decode("ascii")
_TEST_CLERK_PUB_KEY = f"pk_test_{_DUMMY_FAPI}"


class TestClerkSSOConfiguration:
    """Test suite for Clerk SSO development and production configuration verification."""

    @pytest.fixture(autouse=True)
    def setup_clerk_settings(self, monkeypatch):
        if not settings.CLERK_PUBLISHABLE_KEY:
            monkeypatch.setattr(settings, "CLERK_PUBLISHABLE_KEY", _TEST_CLERK_PUB_KEY)
        if not settings.CLERK_SECRET_KEY:
            monkeypatch.setattr(settings, "CLERK_SECRET_KEY", "sk_test_ci_placeholder")
        if not settings.CLERK_ISSUER:
            monkeypatch.setattr(settings, "CLERK_ISSUER", "https://clerk.pocketfi.in")

    def test_clerk_keys_are_configured(self):
        """Verify that Clerk Publishable and Secret keys are configured."""
        assert settings.CLERK_PUBLISHABLE_KEY, "CLERK_PUBLISHABLE_KEY must be set"
        assert settings.CLERK_SECRET_KEY, "CLERK_SECRET_KEY must be set"
        assert settings.CLERK_ISSUER, "CLERK_ISSUER must be set"

    def test_clerk_jwks_url_resolution(self):
        """Verify JWKS URL correctly resolves from the issuer or publishable key."""
        jwks_url = _resolve_clerk_jwks_url()
        assert jwks_url is not None
        assert jwks_url.endswith("/.well-known/jwks.json")
        assert "clerk" in jwks_url

    def test_allowed_issuers_includes_configured_issuer(self):
        """Verify allowed issuers list includes the configured CLERK_ISSUER."""
        issuers = _allowed_clerk_issuers()
        assert settings.CLERK_ISSUER.rstrip("/") in issuers

    def test_publishable_key_fapi_host_decoding(self):
        """Verify FAPI host is correctly decoded from publishable key."""
        fapi_host = _frontend_api_host_from_publishable_key()
        assert fapi_host is not None
        assert "clerk" in fapi_host


class TestClerkJWTEmailExtraction:
    """Test extracting email from various Clerk JWT claim formats."""

    def test_extract_direct_email(self):
        claims = {"email": "test@pocketfi.in", "sub": "user_123"}
        assert extract_clerk_jwt_email(claims) == "test@pocketfi.in"

    def test_extract_primary_email_dict(self):
        claims = {
            "primary_email_address": {"email_address": "user@example.com"},
            "sub": "user_123",
        }
        assert extract_clerk_jwt_email(claims) == "user@example.com"

    def test_extract_email_addresses_list(self):
        claims = {
            "email_addresses": [{"email_address": "first@example.com"}],
            "sub": "user_123",
        }
        assert extract_clerk_jwt_email(claims) == "first@example.com"


from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)

class TestSSOLoginEndpoint:
    """Test the POST /api/v1/auth/sso-login endpoint."""

    def test_sso_login_missing_token_returns_401(self):
        """SSO login without a token must return 401 Unauthorized."""
        res = client.post("/api/v1/auth/sso-login", json={})
        assert res.status_code == 401
        assert "SSO requires an authenticated provider token" in res.json()["detail"]

    def test_sso_login_invalid_token_returns_401(self):
        """SSO login with a forged/garbage token must be rejected."""
        res = client.post(
            "/api/v1/auth/sso-login",
            json={"clerk_token": "invalid.jwt.token", "email": "test@example.com"},
        )
        assert res.status_code == 401

    @requires_postgres
    @patch("app.api.v1.auth.verify_clerk_token")
    def test_sso_login_successful_flow(self, mock_verify):
        """SSO login with a valid verified Clerk token returns 200 and auth session."""
        mock_verify.return_value = {
            "sub": "user_test_clerk_12345",
            "email": "test_sso_automated@pocketfi.in",
            "email_verified": True,
            "iss": settings.CLERK_ISSUER.rstrip("/"),
            "name": "Automated SSO Tester",
        }

        res = client.post(
            "/api/v1/auth/sso-login",
            json={
                "clerk_token": "valid.mocked.clerk.jwt",
                "email": "test_sso_automated@pocketfi.in",
                "name": "Automated SSO Tester",
                "provider": "clerk",
            },
        )
        assert res.status_code == 200
        data = res.json()
        assert settings.SESSION_COOKIE_NAME in res.cookies
        assert "profile" in data
        assert data["profile"]["email"] == "test_sso_automated@pocketfi.in"


class TestClerkBackendEmailVerification:
    def test_unverified_backend_address_is_rejected(self, monkeypatch):
        monkeypatch.setattr(settings, "CLERK_SECRET_KEY", "sk_test_ci_placeholder")
        payload = {
            "primary_email_address_id": "idn_1",
            "email_addresses": [
                {
                    "id": "idn_1",
                    "email_address": "unverified@pocketfi.test",
                    "verification": {"status": "unverified"},
                }
            ],
        }

        class Response:
            status_code = 200

            def json(self):
                return payload

        with patch("httpx.get", return_value=Response()):
            assert fetch_clerk_user_email("user_unverified") is None

    def test_verified_backend_address_is_accepted(self, monkeypatch):
        monkeypatch.setattr(settings, "CLERK_SECRET_KEY", "sk_test_ci_placeholder")
        payload = {
            "primary_email_address_id": "idn_1",
            "email_addresses": [
                {
                    "id": "idn_1",
                    "email_address": "verified@pocketfi.test",
                    "verification": {"status": "verified"},
                }
            ],
        }

        class Response:
            status_code = 200

            def json(self):
                return payload

        with patch("httpx.get", return_value=Response()):
            assert fetch_clerk_user_email("user_verified") == "verified@pocketfi.test"
