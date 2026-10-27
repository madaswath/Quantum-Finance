import pytest
from tests.conftest import _postgres_reachable, auth_headers_for, create_test_profile

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")


def test_admin_support_tickets_forbidden_for_regular_user(api_client, db):
    profile = create_test_profile(db)
    headers = auth_headers_for(db, profile)
    res = api_client.get("/api/v1/admin/support/tickets", headers=headers)
    assert res.status_code == 403
    assert res.json().get("detail") == "Admin privileges required"


def test_admin_support_tickets_allowed_for_admin(api_client, db):
    profile = create_test_profile(db)
    profile.is_admin = True
    db.commit()
    db.refresh(profile)
    headers = auth_headers_for(db, profile)
    res = api_client.get("/api/v1/admin/support/tickets", headers=headers)
    assert res.status_code == 200
    body = res.json()
    assert "tickets" in body


def test_admin_support_reply_forbidden_for_regular_user(api_client, db):
    profile = create_test_profile(db)
    headers = auth_headers_for(db, profile)
    res = api_client.post(
        "/api/v1/admin/support/tickets/nonexistent/reply",
        headers=headers,
        json={"reply_message": "Hello"},
    )
    assert res.status_code == 403
