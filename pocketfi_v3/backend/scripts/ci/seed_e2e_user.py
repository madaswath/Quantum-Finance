#!/usr/bin/env python3
"""Ensure the CI E2E test user exists in PostgreSQL with the configured password."""

from __future__ import annotations

import os
import sys
import uuid

from app.core.database import SessionLocal
from app.core.password import hash_password
from app.models.user import Profile


def main() -> int:
    email = (os.getenv("E2E_CLERK_TEST_EMAIL") or "").strip().lower()
    password = os.getenv("E2E_CLERK_TEST_PASSWORD") or ""
    if not email or not password:
        print("E2E_CLERK_TEST_EMAIL and E2E_CLERK_TEST_PASSWORD required", file=sys.stderr)
        return 1

    db = SessionLocal()
    try:
        profile = db.query(Profile).filter(Profile.email == email).first()
        hashed = hash_password(password)
        if profile is None:
            profile = Profile(
                user_id=f"e2e_{uuid.uuid4().hex[:12]}",
                email=email,
                name="E2E User",
                type="personal",
                onboarding_completed=True,
                password_hash=hashed,
                token_version=1,
            )
            db.add(profile)
        else:
            profile.password_hash = hashed
            profile.onboarding_completed = True
        db.commit()
        print(f"E2E user ready: {email} ({profile.user_id})")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
