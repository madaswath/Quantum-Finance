"""Phase A security regressions. Synthetic users only."""

from __future__ import annotations

import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.security import create_access_token
from app.models.finance import Account
from main import app, global_exception_handler
from tests.conftest import _postgres_reachable, auth_headers_for, create_test_profile

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")

client = TestClient(app)


def test_admin_emails_have_no_code_default():
    default = Settings.model_fields["ADMIN_EMAILS"].default
    assert default == ""


def test_production_boot_requires_an_admin_allowlist():
    settings = Settings(
        ENVIRONMENT="production",
        ADMIN_EMAILS="",
        SECRET_KEY="x" * 40,
        JWT_SECRET_KEY="y" * 40,
        DATABASE_URL="postgresql://db.example/pocketfi",
        CLERK_PUBLISHABLE_KEY="",
        RAZORPAY_KEY_ID="",
        RAZORPAY_KEY_SECRET="",
        RAZORPAY_WEBHOOK_SECRET="",
    )
    with pytest.raises(RuntimeError, match="ADMIN_EMAILS"):
        settings.validate_production_security()


def test_unhandled_errors_hide_sql_text():
    import asyncio

    scope = {"type": "http", "method": "GET", "path": "/boom", "headers": [], "query_string": b""}
    request = __import__("starlette.requests", fromlist=["Request"]).Request(scope)
    response = asyncio.run(global_exception_handler(request, RuntimeError("insert violates FOREIGN KEY constraint")))
    body = response.body.decode()
    assert "FOREIGN KEY" not in body
    assert "sqlalchemy" not in body.lower()
    assert response.status_code == 500


def test_sso_ignores_body_name_when_email_is_unverified():
    from unittest.mock import patch

    with patch("app.api.v1.auth.verify_clerk_token") as mock_verify:
        mock_verify.return_value = {
            "sub": "user_unverified",
            "email": "unverified@pocketfi.test",
            "email_verified": False,
            "name": "Token Name",
        }
        response = client.post(
            "/api/v1/auth/sso-login",
            json={"clerk_token": "mocked", "name": "Body Name"},
        )
    assert response.status_code == 401
    assert "not verified" in response.json()["detail"]
    response = client.post("/api/v1/parser/sms", json={"sms_text": "Rs 500 debited at a store"})
    assert response.status_code == 401


def test_metrics_require_a_token(api_client):
    response = api_client.get("/metrics")
    assert response.status_code == 403


def test_subject_token_does_not_fall_back_to_email(api_client, db):
    profile = create_test_profile(db)
    token = create_access_token(data={"sub": "user_missing_subject", "email": profile.email, "tv": 1})
    response = api_client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 401


def test_legacy_token_without_subject_uses_email(api_client, db):
    profile = create_test_profile(db)
    token = create_access_token(data={"email": profile.email, "tv": 1})
    response = api_client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert response.status_code == 200
    assert response.json()["email"] == profile.email


def test_portfolio_rejects_another_users_account(api_client, db):
    owner = create_test_profile(db)
    other = create_test_profile(db)
    account = Account(user_id=owner.user_id, name="Owner bank", type="bank", balance=10)
    db.add(account)
    db.commit()
    response = api_client.post(
        "/api/v1/portfolio/assets",
        headers=auth_headers_for(db, other),
        json={
            "name": f"Fund {uuid.uuid4().hex[:8]}",
            "asset_class": "equity",
            "current_value": 10,
            "held_in_account_id": str(account.id),
        },
    )
    assert response.status_code == 404


def test_command_rejects_another_users_account(api_client, db):
    owner = create_test_profile(db)
    other = create_test_profile(db)
    account = Account(user_id=owner.user_id, name="Owner bank", type="bank", balance=10)
    db.add(account)
    db.commit()
    response = api_client.post(
        "/api/v1/commands/execute",
        headers=auth_headers_for(db, other),
        json={
            "command_type": "create_transaction",
            "payload": {
                "amount": "12.00",
                "type": "expense",
                "account_id": str(account.id),
                "transaction_date": "2026-01-02",
            },
        },
    )
    assert response.status_code == 404


def test_offline_sync_rejects_another_users_account(api_client, db):
    owner = create_test_profile(db)
    other = create_test_profile(db)
    account = Account(user_id=owner.user_id, name="Owner bank", type="bank", balance=10)
    db.add(account)
    db.commit()
    response = api_client.post(
        "/api/v1/sync/offline-mutations",
        headers=auth_headers_for(db, other),
        json={
            "mutations": [
                {
                    "local_id": "local-1",
                    "idempotency_key": f"offline-{uuid.uuid4().hex}",
                    "operation": "create_transaction",
                    "payload": {
                        "amount": "12.00",
                        "type": "expense",
                        "account_id": str(account.id),
                        "transaction_date": "2026-01-02",
                    },
                }
            ]
        },
    )
    assert response.status_code == 200
    assert response.json()["results"][0]["status"] in {"rejected", "error"}
    assert "foreign key" not in str(response.json()).lower()


RESOURCE_ROUTES = {
    "/api/v1/accounts/{id}",
    "/api/v1/admin/billing/users/{target_user_id}/plan",
    "/api/v1/admin/billing/users/{target_user_id}/pricing",
    "/api/v1/admin/support/tickets/{ticket_id}/reply",
    "/api/v1/admin/users/{target_user_id}",
    "/api/v1/admin/users/{target_user_id}/reset-data",
    "/api/v1/billing/payment-status/{txnid}",
    "/api/v1/budget/custom-categories/{id}",
    "/api/v1/budget/recurring/{id}",
    "/api/v1/budget/taxonomy-overrides/{id}",
    "/api/v1/budget/{id}",
    "/api/v1/engagement/daily-quest/{id}/complete",
    "/api/v1/engagement/profile-tasks/{task_id}/claim",
    "/api/v1/engagement/weekly-recap/{id}/review",
    "/api/v1/goals/{id}",
    "/api/v1/jobs/{id}",
    "/api/v1/jobs/{id}/cancel",
    "/api/v1/jobs/{id}/retry",
    "/api/v1/learning/lessons/{slug}",
    "/api/v1/learning/lessons/{slug}/submit",
    "/api/v1/ledger/proposals/{proposal_id}",
    "/api/v1/ledger/proposals/{proposal_id}/apply",
    "/api/v1/ledger/transactions/{id}",
    "/api/v1/notifications/{id}/resolve",
    "/api/v1/operations/{operation_id}",
    "/api/v1/operations/{operation_id}/revert",
    "/api/v1/parser/import-categorization-rules/{rule_id}",
    "/api/v1/portfolio/assets/{id}",
    "/api/v1/portfolio/liabilities/{id}",
    "/api/v1/public/learn/lessons/{slug}",
}


def test_resource_routes_stay_inside_the_known_set():
    """A new path parameter must be added here with a cross-tenant test or a reason."""
    from fastapi.routing import APIRoute

    found = set()
    for route in app.routes:
        if isinstance(route, APIRoute) and "{" in route.path:
            found.add(route.path)
        if type(route).__name__ == "_IncludedRouter":
            prefix = getattr(route.include_context, "prefix", "") or ""
            for child in route.include_context.included_router.routes:
                if isinstance(child, APIRoute) and "{" in f"{prefix}{child.path}":
                    found.add(f"{prefix}{child.path}")
    assert found == RESOURCE_ROUTES
