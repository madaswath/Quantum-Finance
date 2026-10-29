"""Ownership checks shared by commands, offline sync, and portfolio links."""

from __future__ import annotations

import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.finance import Account


def require_owned_account(db: Session, user_id: str, account_id) -> uuid.UUID:
    """Reject a missing or another user's account before a write."""
    if account_id in (None, "", "null"):
        raise HTTPException(status_code=400, detail="Account is required")
    try:
        parsed = uuid.UUID(str(account_id))
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(status_code=400, detail="Invalid account id")
    acc = db.query(Account).filter(Account.id == parsed, Account.user_id == user_id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    return acc.id
