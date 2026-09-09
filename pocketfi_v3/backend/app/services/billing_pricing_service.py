"""Custom pricing, trials, and upgrade notification helpers."""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy.orm import Session

from app.core.entitlements import get_plan_tier
from app.models.billing import BillingPricingConfig, UserPricingOverride
from app.models.finance import Notification
from app.models.user import Profile, UserSubscription
from app.services.billing_service import PRICING_PLANS, get_plan_by_id, plan_list_price_inr

TRIAL_DAYS = 7

PLAN_PRICE_FIELDS: dict[str, str] = {
    "wealth_monthly": "wealth_monthly_inr",
    "wealth_annual": "wealth_annual_inr",
    "founder_annual": "founder_annual_inr",
    "founder_lifetime": "founder_lifetime_inr",
}


def _float(value: Any) -> float | None:
    if value is None:
        return None
    return float(value)


def get_or_create_pricing_config(db: Session) -> BillingPricingConfig:
    row = db.query(BillingPricingConfig).order_by(BillingPricingConfig.updated_at.desc()).first()
    if row:
        return row
    row = BillingPricingConfig()
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def pricing_config_payload(row: BillingPricingConfig | None) -> dict[str, Any]:
    if not row:
        return {
            "wealth_monthly_inr": None,
            "wealth_annual_inr": None,
            "founder_annual_inr": None,
            "founder_lifetime_inr": None,
        }
    return {
        "wealth_monthly_inr": _float(row.wealth_monthly_inr),
        "wealth_annual_inr": _float(row.wealth_annual_inr),
        "founder_annual_inr": _float(row.founder_annual_inr),
        "founder_lifetime_inr": _float(row.founder_lifetime_inr),
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
        "updated_by": row.updated_by,
    }


def user_pricing_payload(row: UserPricingOverride | None) -> dict[str, Any]:
    if not row:
        return {
            "wealth_monthly_inr": None,
            "wealth_annual_inr": None,
            "founder_annual_inr": None,
            "founder_lifetime_inr": None,
            "note": None,
        }
    return {
        "wealth_monthly_inr": _float(row.wealth_monthly_inr),
        "wealth_annual_inr": _float(row.wealth_annual_inr),
        "founder_annual_inr": _float(row.founder_annual_inr),
        "founder_lifetime_inr": _float(row.founder_lifetime_inr),
        "note": row.note,
        "updated_at": row.updated_at.isoformat() if row.updated_at else None,
    }


def get_effective_plan_price(db: Session, user_id: str | None, plan_id: str) -> float:
    plan = get_plan_by_id(plan_id)
    if not plan:
        raise ValueError("Unknown plan")
    base_price = float(plan["price_inr"])
    field = PLAN_PRICE_FIELDS.get(plan_id)
    if not field:
        return base_price

    if user_id:
        override = db.query(UserPricingOverride).filter(UserPricingOverride.user_id == user_id).first()
        if override is not None:
            custom = _float(getattr(override, field))
            if custom is not None:
                return max(0.0, custom)

    config = db.query(BillingPricingConfig).order_by(BillingPricingConfig.updated_at.desc()).first()
    if config is not None:
        custom = _float(getattr(config, field))
        if custom is not None:
            return max(0.0, custom)

    return base_price


def plans_with_effective_prices(db: Session, user_id: str | None = None) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for plan in PRICING_PLANS:
        item = dict(plan)
        plan_id = plan["id"]
        if plan_id == "free":
            rows.append(item)
            continue
        if plan_id in PLAN_PRICE_FIELDS:
            effective = get_effective_plan_price(db, user_id, plan_id)
            list_price = float(plan["price_inr"])
            item["list_price_inr"] = list_price
            item["price_inr"] = effective
            item["has_custom_price"] = effective != list_price
        else:
            list_price = plan_list_price_inr(plan)
            effective = float(plan["price_inr"])
            item["list_price_inr"] = list_price
            item["price_inr"] = effective
            item["has_custom_price"] = list_price != effective
        rows.append(item)
    return rows


def update_pricing_config(
    db: Session,
    *,
    admin_user_id: str,
    wealth_monthly_inr: float | None = None,
    wealth_annual_inr: float | None = None,
    founder_annual_inr: float | None = None,
    founder_lifetime_inr: float | None = None,
) -> BillingPricingConfig:
    row = get_or_create_pricing_config(db)
    row.wealth_monthly_inr = wealth_monthly_inr
    row.wealth_annual_inr = wealth_annual_inr
    row.founder_annual_inr = founder_annual_inr
    row.founder_lifetime_inr = founder_lifetime_inr
    row.updated_by = admin_user_id
    row.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(row)
    return row


def update_user_pricing_override(
    db: Session,
    *,
    target_user_id: str,
    admin_user_id: str,
    wealth_monthly_inr: float | None = None,
    wealth_annual_inr: float | None = None,
    founder_annual_inr: float | None = None,
    founder_lifetime_inr: float | None = None,
    note: str | None = None,
) -> UserPricingOverride:
    profile = db.query(Profile).filter(Profile.user_id == target_user_id).first()
    if not profile:
        raise ValueError("User not found")

    row = db.query(UserPricingOverride).filter(UserPricingOverride.user_id == target_user_id).first()
    if not row:
        row = UserPricingOverride(user_id=target_user_id)
        db.add(row)

    row.wealth_monthly_inr = wealth_monthly_inr
    row.wealth_annual_inr = wealth_annual_inr
    row.founder_annual_inr = founder_annual_inr
    row.founder_lifetime_inr = founder_lifetime_inr
    row.note = note
    row.updated_by = admin_user_id
    row.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(row)
    return row


def start_wealth_trial(db: Session, user_id: str, *, days: int = TRIAL_DAYS) -> UserSubscription:
    from app.models.billing import UserEntitlement

    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise ValueError("User not found")

    existing = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    if existing and existing.plan_tier == "wealth" and existing.status in {"active", "trialing"}:
        return existing

    now = datetime.utcnow()
    end = now + timedelta(days=days)

    sub = existing or UserSubscription(user_id=user_id)
    if not existing:
        db.add(sub)

    sub.plan_tier = "wealth"
    sub.billing_cycle = "trial"
    sub.status = "trialing"
    sub.provider = "trial"
    sub.current_period_start = now
    sub.current_period_end = end

    ent = db.query(UserEntitlement).filter(UserEntitlement.user_id == user_id).first()
    if not ent:
        ent = UserEntitlement(user_id=user_id)
        db.add(ent)
    ent.premium = True
    ent.plan_code = "wealth_trial"
    ent.billing_cycle = "trial"
    ent.lifetime = False
    ent.premium_until = end
    ent.updated_at = now

    profile.plan_tier = "wealth"
    db.commit()
    db.refresh(sub)

    if profile.email:
        try:
            from app.services.email import send_trial_started_email
            send_trial_started_email(
                to_email=profile.email,
                name=profile.name or "PocketFi Member",
                end_date=end,
            )
        except Exception:
            pass

    return sub


def ensure_login_upgrade_notification(db: Session, user_id: str) -> None:
    if get_plan_tier(db, user_id) == "wealth":
        return

    today_key = date.today().isoformat()
    marker = f"upgrade_prompt|{today_key}"
    existing = (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.type == "upgrade_prompt",
            Notification.message.like(f"{marker}|%"),
        )
        .first()
    )
    if existing:
        return

    db.add(
        Notification(
            user_id=user_id,
            title="Upgrade to PocketFi Wealth",
            message=(
                f"{marker}|Unlock Monte Carlo FIRE, unlimited accounts, Arthur AI credits, "
                "and advanced portfolio intelligence with PocketFi Wealth."
            ),
            type="upgrade_prompt",
            status="pending",
        )
    )
    db.commit()
