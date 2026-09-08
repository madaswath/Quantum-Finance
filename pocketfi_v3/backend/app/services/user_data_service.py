from __future__ import annotations

import uuid

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.finance import (
    Account,
    Asset,
    Budget,
    BudgetRule,
    CustomCategory,
    TaxonomyOverride,
    Goal,
    Liability,
    Notification,
    RecurringEntry,
    Transaction,
)
from app.models.user import Profile


def resolve_profile_by_identifier(db: Session, identifier: str) -> Profile:
    """Resolve a profile by auth user_id or profile UUID primary key."""
    if not identifier or not str(identifier).strip():
        raise HTTPException(status_code=400, detail="User identifier is required")

    token = str(identifier).strip()
    profile = db.query(Profile).filter(Profile.user_id == token).first()
    if profile:
        return profile

    try:
        profile_uuid = uuid.UUID(token)
    except ValueError:
        profile_uuid = None

    if profile_uuid:
        profile = db.query(Profile).filter(Profile.id == profile_uuid).first()
        if profile:
            return profile

    raise HTTPException(status_code=404, detail=f"User not found for identifier '{token}'")


def purge_user_financial_data(db: Session, user_id: str) -> dict[str, int]:
    """Delete all financial records for a user. Returns deleted row counts."""
    counts = {}

    counts["notifications"] = (
        db.query(Notification).filter(Notification.user_id == user_id).delete(synchronize_session=False)
    )
    counts["transactions"] = (
        db.query(Transaction).filter(Transaction.user_id == user_id).delete(synchronize_session=False)
    )
    counts["recurring_entries"] = (
        db.query(RecurringEntry).filter(RecurringEntry.user_id == user_id).delete(synchronize_session=False)
    )
    counts["budget_rules"] = (
        db.query(BudgetRule).filter(BudgetRule.user_id == user_id).delete(synchronize_session=False)
    )
    counts["custom_categories"] = (
        db.query(CustomCategory).filter(CustomCategory.user_id == user_id).delete(synchronize_session=False)
    )
    counts["taxonomy_overrides"] = (
        db.query(TaxonomyOverride).filter(TaxonomyOverride.user_id == user_id).delete(synchronize_session=False)
    )
    counts["budgets"] = (
        db.query(Budget).filter(Budget.user_id == user_id).delete(synchronize_session=False)
    )
    counts["assets"] = (
        db.query(Asset).filter(Asset.user_id == user_id).delete(synchronize_session=False)
    )
    counts["liabilities"] = (
        db.query(Liability).filter(Liability.user_id == user_id).delete(synchronize_session=False)
    )
    counts["goals"] = (
        db.query(Goal).filter(Goal.user_id == user_id).delete(synchronize_session=False)
    )
    counts["accounts"] = (
        db.query(Account).filter(Account.user_id == user_id).delete(synchronize_session=False)
    )

    return counts


def reset_user_profile_fields(profile: Profile) -> None:
    """Reset onboarding and profile preferences while keeping login identity."""
    profile.onboarding_completed = False
    profile.monthly_take_home = 350000.0
    profile.planned_retirement_age = 60.0
    profile.dob = None
    profile.place = None
    profile.occupation = None
    profile.organisation = None
    profile.status = "active"


def reset_user_data(db: Session, identifier: str) -> dict:
    profile = resolve_profile_by_identifier(db, identifier)
    user_id = profile.user_id

    deleted = purge_user_financial_data(db, user_id)
    reset_user_profile_fields(profile)

    db.commit()
    db.refresh(profile)

    return {
        "status": "success",
        "target_user_id": user_id,
        "target_email": profile.email,
        "target_name": profile.name,
        "deleted": deleted,
        "message": (
            f"Reset complete for {profile.name} ({profile.email}): "
            f"removed {deleted.get('transactions', 0)} transactions, "
            f"{deleted.get('accounts', 0)} accounts, and cleared profile onboarding data."
        ),
    }
