"""Production exception handler must return a generic body (no raw exception text)."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.core.config import settings
from main import app, global_exception_handler
from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)


@requires_postgres
def test_production_exception_handler_returns_generic_body(monkeypatch):
    monkeypatch.setenv("ENVIRONMENT", "production")
    settings.ENVIRONMENT = "production"
    assert settings.is_production

    @app.get("/__test_force_500")
    def _force_500():
        raise RuntimeError("SECRET_SQL ForeignKeyViolation fk_tx_account_owner leaked")

    try:
        client = TestClient(app, raise_server_exceptions=False)
        res = client.get("/__test_force_500")
        assert res.status_code == 500
        body = res.json()
        detail = str(body.get("detail", ""))
        assert "ForeignKeyViolation" not in detail
        assert "fk_tx_account_owner" not in detail
        assert "SECRET_SQL" not in detail
        assert "internal server error" in detail.lower()
        assert "request_id" in body
    finally:
        # Remove the ephemeral route so other tests are unaffected.
        app.router.routes = [r for r in app.router.routes if getattr(r, "path", None) != "/__test_force_500"]
        settings.ENVIRONMENT = "test"
        monkeypatch.setenv("ENVIRONMENT", "test")
