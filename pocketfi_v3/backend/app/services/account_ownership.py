"""Shared account ownership checks for tenant-scoped writes."""

from __future__ import annotations

import uuid
from typing import Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.finance import Account


def require_owned_account(db: Session, user_id: str, account_id: Optional[str]):
    """Return the account UUID when it belongs to this user. Reject cross-tenant ids.

    Missing / null account ids are allowed (return None). Foreign or unknown ids
    raise HTTP 404 so callers cannot probe or link another tenant's account.
    """
    if account_id in (None, "", "null"):
        return None
    try:
        parsed = uuid.UUID(str(account_id))
    except (ValueError, TypeError, AttributeError):
        raise HTTPException(status_code=400, detail="Invalid account id")
    acc = db.query(Account).filter(Account.id == parsed, Account.user_id == user_id).first()
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found or access denied")
    return acc.id
