"""P0-2: ADMIN_EMAILS must not ship with a production default."""

from __future__ import annotations

import pytest
from pydantic_settings import SettingsConfigDict

from app.core import config as config_mod
from app.core.config import Settings

_LEGACY_ADMIN_EMAILS_DEFAULT = "support@pocketfi.in,madaswath@gmail.com"


def _prod_settings(monkeypatch, **overrides) -> Settings:
    """Build Settings for production checks; env vars would otherwise override kwargs."""

    class Isolated(Settings):
        model_config = SettingsConfigDict(
            env_file=None,
            env_file_encoding="utf-8",
            case_sensitive=True,
            extra="ignore",
        )

    base = {
        "ENVIRONMENT": "production",
        "SECRET_KEY": "unit_test_secret_key_at_least_32_chars_long",
        "JWT_SECRET_KEY": "",
        "DATABASE_URL": "postgresql://postgres:postgres@localhost:5432/pocketfi_test",
        "ADMIN_EMAILS": "ops@example.com",
        "CLERK_PUBLISHABLE_KEY": "",
        "CLERK_SECRET_KEY": "",
        "CLERK_ISSUER": "",
        "RAZORPAY_KEY_ID": "",
        "RAZORPAY_KEY_SECRET": "",
        "RAZORPAY_WEBHOOK_SECRET": "",
    }
    base.update(overrides)
    for key, value in base.items():
        monkeypatch.setenv(key, value)
    # Drop unrelated env that could confuse validation
    return Isolated()


def test_admin_emails_field_default_is_empty():
    assert Settings.model_fields["ADMIN_EMAILS"].default == ""


def test_legacy_constant_matches_historical_default():
    assert config_mod.LEGACY_ADMIN_EMAILS_DEFAULT == _LEGACY_ADMIN_EMAILS_DEFAULT


def test_production_rejects_empty_admin_emails(monkeypatch):
    s = _prod_settings(monkeypatch, ADMIN_EMAILS="")
    assert s.is_production
    assert s.ADMIN_EMAILS == ""
    with pytest.raises(RuntimeError, match="ADMIN_EMAILS"):
        s.validate_production_security()


def test_production_rejects_legacy_default_admin_emails(monkeypatch):
    s = _prod_settings(monkeypatch, ADMIN_EMAILS=_LEGACY_ADMIN_EMAILS_DEFAULT)
    with pytest.raises(RuntimeError, match="ADMIN_EMAILS"):
        s.validate_production_security()


def test_production_accepts_explicit_admin_emails(monkeypatch):
    s = _prod_settings(monkeypatch, ADMIN_EMAILS="ops@example.com")
    s.validate_production_security()
    assert "ops@example.com" in s.admin_emails_set
