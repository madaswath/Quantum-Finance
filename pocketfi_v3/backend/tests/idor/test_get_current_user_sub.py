"""get_current_user: email fallback only for legacy tokens with no sub."""

from __future__ import annotations

import uuid

import pytest

from app.core.security import create_access_token
from app.models.user import Profile
from tests.conftest import _postgres_reachable, auth_headers_for

pytestmark = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)


def test_get_current_user_prefers_sub_over_email(api_client, db, rich_tenants):
    t = rich_tenants
    token = create_access_token(
        data={"sub": t["a"].user_id, "email": t["b"].email, "is_admin": False, "tv": 1},
    )
    res = api_client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    assert res.json()["user_id"] == t["a"].user_id


def test_get_current_user_email_fallback_when_sub_missing_profile(api_client, db, rich_tenants):
    """If sub is present but unknown, return 401 — never resolve via email claim."""
    t = rich_tenants
    token = create_access_token(
        data={"sub": f"missing_{uuid.uuid4().hex}", "email": t["a"].email, "is_admin": False, "tv": 1},
    )
    res = api_client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 401, res.text
    assert res.json().get("user_id") != t["a"].user_id


def test_legacy_token_without_sub_may_resolve_by_email(api_client, db, rich_tenants):
    t = rich_tenants
    import jwt
    from datetime import datetime, timedelta, timezone

    from app.core.config import settings

    payload = {
        "email": t["a"].email,
        "is_admin": False,
        "tv": int(getattr(t["a"], "token_version", 1) or 1),
        "iat": datetime.now(timezone.utc),
    }
    if not settings.SESSION_UNTIL_SIGN_OUT:
        payload["exp"] = datetime.now(timezone.utc) + timedelta(minutes=30)
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    res = api_client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200, res.text
    assert res.json()["user_id"] == t["a"].user_id


def test_email_change_does_not_transfer_session_via_sub(api_client, db, rich_tenants):
    t = rich_tenants
    headers = auth_headers_for(db, t["b"])
    new_email = f"renamed_{uuid.uuid4().hex[:8]}@idor.test"
    profile = db.query(Profile).filter(Profile.user_id == t["b"].user_id).one()
    profile.email = new_email
    db.commit()
    res = api_client.get("/api/v1/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["user_id"] == t["b"].user_id
