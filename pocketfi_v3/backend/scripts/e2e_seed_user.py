#!/usr/bin/env python3
"""Seed E2E user, accounts, and JWT for Playwright import tests."""

from __future__ import annotations

import json
import os
import sys
import uuid

# Ensure backend package imports
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

os.environ.setdefault("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/pocketfi_test")
os.environ.setdefault("REDIS_ENABLED", "false")
os.environ.setdefault("ENVIRONMENT", "test")
os.environ.setdefault("SECRET_KEY", "ci-e2e-import-secret-key-change-me")

from app.core.database import SessionLocal  # noqa: E402
from app.core.security import create_access_token  # noqa: E402
from app.models.finance import Account  # noqa: E402
from app.models.user import Profile  # noqa: E402


def main() -> None:
    email = "e2e-import@pocketfi.test"
    user_id = "e2e_import_user"
    db = SessionLocal()
    try:
        profile = db.query(Profile).filter(Profile.email == email).first()
        if not profile:
            profile = Profile(
                user_id=user_id,
                email=email,
                name="E2E Import",
                type="personal",
                onboarding_completed=True,
                token_version=1,
            )
            db.add(profile)
            db.commit()
            db.refresh(profile)
        user_id = profile.user_id

        for name, acc_type in (("E2E HDFC", "bank"), ("E2E SBI", "bank")):
            existing = (
                db.query(Account)
                .filter(Account.user_id == user_id, Account.name == name)
                .first()
            )
            if not existing:
                db.add(Account(user_id=user_id, name=name, type=acc_type, balance=0))
        db.commit()

        token = create_access_token(
            data={"sub": user_id, "email": email, "is_admin": False, "tv": int(profile.token_version or 1)},
        )
        print(
            json.dumps(
                {
                    "user_id": user_id,
                    "email": email,
                    "token": token,
                    "profile": {
                        "user_id": user_id,
                        "email": email,
                        "name": profile.name,
                        "onboarding_completed": True,
                    },
                }
            )
        )
    finally:
        db.close()


if __name__ == "__main__":
    main()
