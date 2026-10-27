"""Integration test fixtures — PostgreSQL required (see Schema Contract CI service)."""

from __future__ import annotations

import os
import uuid

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

import base64

# Configure test environment before app imports
os.environ.setdefault("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/pocketfi_test")
os.environ["REDIS_ENABLED"] = "false"
os.environ["ENVIRONMENT"] = "test"
_dummy_fapi = base64.b64encode(b"clerk.pocketfi.in$").decode("ascii")
os.environ.setdefault("CLERK_PUBLISHABLE_KEY", f"pk_test_{_dummy_fapi}")
os.environ.setdefault("CLERK_SECRET_KEY", "sk_test_ci_placeholder")
os.environ.setdefault("CLERK_ISSUER", "https://clerk.pocketfi.in")
# The auth sweep calls every route from one address. Keep production limits, and
# lift them only for this process so 429 does not hide 401 assertions.
for _rate_key in (
    "RATE_LIMIT_AUTH_PER_MINUTE",
    "RATE_LIMIT_EXPENSIVE_PER_MINUTE",
    "RATE_LIMIT_AUTH_USER_PER_MINUTE",
    "RATE_LIMIT_ANONYMOUS_PER_MINUTE",
    "RATE_LIMIT_ADMIN_PER_MINUTE",
    "RATE_LIMIT_REQUESTS_PER_MINUTE",
    "RATE_LIMIT_ARTHUR_FREE_PER_MINUTE",
    "RATE_LIMIT_ARTHUR_PREMIUM_PER_MINUTE",
    "RATE_LIMIT_ARTHUR_PRO_PER_MINUTE",
):
    os.environ[_rate_key] = "100000"

from app.core.database import SessionLocal, engine  # noqa: E402
from app.core.security import create_access_token  # noqa: E402
from app.models.user import Profile  # noqa: E402
from main import app  # noqa: E402


def _postgres_reachable() -> bool:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception:
        return False


pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")


@pytest.fixture(scope="session")
def db_engine():
    return engine


@pytest.fixture
def db() -> Session:
    if not _postgres_reachable():
        pytest.skip("PostgreSQL not reachable for integration tests")
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def api_client(db: Session):
    from app.core.database import get_db

    def _override():
        try:
            yield db
        finally:
            pass

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()


def create_test_profile(db: Session, *, user_id: str | None = None, email: str | None = None) -> Profile:
    uid = user_id or f"test_{uuid.uuid4().hex[:12]}"
    em = email or f"{uid}@pocketfi.test"
    profile = Profile(
        user_id=uid,
        email=em,
        name="Test User",
        type="personal",
        onboarding_completed=True,
        token_version=1,
    )
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@pytest.fixture
def seed_profile(db: Session) -> Profile:
    return create_test_profile(db)


@pytest.fixture
def auth_headers(db: Session):
    profile = create_test_profile(db)
    token = create_access_token(
        data={"sub": profile.user_id, "email": profile.email, "is_admin": False, "tv": 1},
    )
    return {"Authorization": f"Bearer {token}"}, profile


def auth_headers_for(db: Session, profile: Profile) -> dict[str, str]:
    token = create_access_token(
        data={
            "sub": profile.user_id,
            "email": profile.email,
            "is_admin": profile.is_admin,
            "tv": int(profile.token_version or 1),
        },
    )
    return {"Authorization": f"Bearer {token}"}
