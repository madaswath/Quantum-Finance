"""Admin billing analytics, user plan controls, and AI cost tracking."""

from __future__ import annotations

from datetime import datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.entitlements import get_plan_tier, get_plan_limits
from app.models.billing import AIUsageLog, Payment, UserEntitlement, UserPricingOverride
from app.models.finance import UsageCounter
from app.models.user import Profile, UserSubscription, SystemLog
from app.services.billing_service import (
    PRICING_PLANS,
    activate_subscription_from_plan,
    get_plan_by_id,
)
from app.services.billing_pricing_service import start_wealth_trial, user_pricing_payload

PAYU_FEE_RATE = 0.02
GROQ_COST_PER_1M_TOKENS_INR = 35.0


def estimate_token_cost_inr(total_tokens: int) -> float:
    return round((total_tokens / 1_000_000) * GROQ_COST_PER_1M_TOKENS_INR, 4)


def log_ai_usage(
    db: Session,
    *,
    user_id: str | None,
    scope: str,
    model: str | None,
    prompt_tokens: int,
    completion_tokens: int,
) -> AIUsageLog:
    total = prompt_tokens + completion_tokens
    row = AIUsageLog(
        user_id=user_id,
        scope=scope,
        model=model,
        prompt_tokens=prompt_tokens,
        completion_tokens=completion_tokens,
        total_tokens=total,
        estimated_cost_inr=estimate_token_cost_inr(total),
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def _month_start() -> datetime:
    now = datetime.utcnow()
    return datetime(now.year, now.month, 1)


def _float(value: Any) -> float:
    if value is None:
        return 0.0
    return float(value)


def build_company_overview(db: Session) -> dict[str, Any]:
    month_start = _month_start()

    captured = db.query(Payment).filter(Payment.status == "captured").all()
    total_revenue = sum(_float(p.amount_inr) for p in captured)
    revenue_this_month = sum(
        _float(p.amount_inr) for p in captured if p.paid_at and p.paid_at.replace(tzinfo=None) >= month_start
    )

    plan_revenue: dict[str, float] = {}
    for payment in captured:
        plan_revenue[payment.plan_id] = plan_revenue.get(payment.plan_id, 0.0) + _float(payment.amount_inr)

    premium_users = db.query(UserEntitlement).filter(UserEntitlement.premium == True).count()  # noqa: E712
    wealth_profiles = db.query(Profile).filter(Profile.plan_tier == "wealth").count()
    free_users = db.query(Profile).filter(Profile.plan_tier != "wealth").count()
    founder_members = db.query(Profile).filter(Profile.founder_member == True).count()  # noqa: E712
    active_subs = db.query(UserSubscription).filter(UserSubscription.status == "active", UserSubscription.plan_tier == "wealth").count()

    mrr_estimate = 0.0
    for sub in db.query(UserSubscription).filter(UserSubscription.status == "active", UserSubscription.plan_tier == "wealth").all():
        plan = get_plan_by_id(f"wealth_{sub.billing_cycle}") if sub.billing_cycle and not str(sub.billing_cycle).startswith("founder") else None
        if not plan and sub.billing_cycle == "annual":
            plan = get_plan_by_id("wealth_annual")
        if not plan and sub.billing_cycle == "monthly":
            plan = get_plan_by_id("wealth_monthly")
        if plan and plan.get("cycle") == "monthly":
            mrr_estimate += float(plan["price_inr"])
        elif plan and plan.get("cycle") == "quarterly":
            mrr_estimate += float(plan["price_inr"]) / 3
        elif plan and plan.get("cycle") == "semiannual":
            mrr_estimate += float(plan["price_inr"]) / 6
        elif plan and plan.get("cycle") == "annual":
            mrr_estimate += float(plan["price_inr"]) / 12
        elif sub.billing_cycle == "lifetime":
            mrr_estimate += 0

    ai_logs = db.query(AIUsageLog).all()
    total_tokens = sum(int(row.total_tokens or 0) for row in ai_logs)
    ai_cost_total = sum(_float(row.estimated_cost_inr) for row in ai_logs)
    ai_cost_month = sum(
        _float(row.estimated_cost_inr)
        for row in ai_logs
        if row.created_at and row.created_at.replace(tzinfo=None) >= month_start
    )

    arthur_messages_month = (
        db.query(func.coalesce(func.sum(UsageCounter.used_count), 0))
        .filter(UsageCounter.metric == "arthur_messages_per_month", UsageCounter.period_key.like(f"{month_start.year:04d}-{month_start.month:02d}"))
        .scalar()
    )

    payu_fees = total_revenue * PAYU_FEE_RATE
    payu_fees_month = revenue_this_month * PAYU_FEE_RATE
    gross_profit = total_revenue - ai_cost_total - payu_fees
    gross_profit_month = revenue_this_month - ai_cost_month - payu_fees_month

    failed_payments = db.query(Payment).filter(Payment.status == "failed").count()
    pending_payments = db.query(Payment).filter(Payment.status == "pending").count()

    return {
        "generated_at": datetime.utcnow().isoformat(),
        "revenue": {
            "total_inr": round(total_revenue, 2),
            "this_month_inr": round(revenue_this_month, 2),
            "mrr_estimate_inr": round(mrr_estimate, 2),
            "arr_estimate_inr": round(mrr_estimate * 12, 2),
            "by_plan": plan_revenue,
            "payment_count": len(captured),
            "failed_payments": failed_payments,
            "pending_payments": pending_payments,
        },
        "users": {
            "total": db.query(Profile).count(),
            "premium": max(premium_users, wealth_profiles),
            "free": free_users,
            "founder_members": founder_members,
            "active_subscriptions": active_subs,
        },
        "costs": {
            "ai_tokens_total": total_tokens,
            "ai_cost_total_inr": round(ai_cost_total, 2),
            "ai_cost_this_month_inr": round(ai_cost_month, 2),
            "arthur_messages_this_month": int(arthur_messages_month or 0),
            "payu_fees_total_inr": round(payu_fees, 2),
            "payu_fees_this_month_inr": round(payu_fees_month, 2),
            "token_cost_per_1m_inr": GROQ_COST_PER_1M_TOKENS_INR,
        },
        "profit": {
            "gross_profit_total_inr": round(gross_profit, 2),
            "gross_profit_this_month_inr": round(gross_profit_month, 2),
            "margin_pct": round((gross_profit / total_revenue * 100) if total_revenue else 0, 1),
        },
    }


def list_admin_payments(db: Session, limit: int = 100) -> list[dict[str, Any]]:
    rows = db.query(Payment).order_by(Payment.created_at.desc()).limit(limit).all()
    profiles = {p.user_id: p for p in db.query(Profile).all()}
    result = []
    for row in rows:
        profile = profiles.get(row.user_id)
        result.append(
            {
                "id": str(row.id),
                "user_id": row.user_id,
                "user_name": profile.name if profile else "Unknown",
                "user_email": profile.email if profile else "",
                "plan_id": row.plan_id,
                "amount_inr": _float(row.amount_inr),
                "credit_inr": _float(row.credit_inr),
                "status": row.status,
                "provider": row.provider,
                "provider_payment_id": row.provider_payment_id,
                "provider_txn_id": row.provider_txn_id,
                "payment_method": row.payment_method,
                "paid_at": row.paid_at.isoformat() if row.paid_at else None,
                "created_at": row.created_at.isoformat() if row.created_at else None,
            }
        )
    return result


def list_admin_user_billing(db: Session) -> list[dict[str, Any]]:
    profiles = db.query(Profile).order_by(Profile.created_at.desc()).all()
    subs = {s.user_id: s for s in db.query(UserSubscription).all()}
    entitlements = {e.user_id: e for e in db.query(UserEntitlement).all()}
    overrides = {row.user_id: row for row in db.query(UserPricingOverride).all()}

    paid_totals = dict(
        db.query(Payment.user_id, func.coalesce(func.sum(Payment.amount_inr), 0))
        .filter(Payment.status == "captured")
        .group_by(Payment.user_id)
        .all()
    )

    result = []
    for profile in profiles:
        sub = subs.get(profile.user_id)
        ent = entitlements.get(profile.user_id)
        tier = get_plan_tier(db, profile.user_id)
        result.append(
            {
                "user_id": profile.user_id,
                "name": profile.name,
                "email": profile.email,
                "plan_tier": tier,
                "founder_member": bool(profile.founder_member),
                "subscription": {
                    "status": sub.status if sub else "none",
                    "billing_cycle": sub.billing_cycle if sub else None,
                    "provider": sub.provider if sub else None,
                    "current_period_end": sub.current_period_end.isoformat() if sub and sub.current_period_end else None,
                },
                "entitlement": {
                    "premium": bool(ent.premium) if ent else tier == "wealth",
                    "plan_code": ent.plan_code if ent else None,
                    "premium_until": ent.premium_until.isoformat() if ent and ent.premium_until else None,
                    "lifetime": bool(ent.lifetime) if ent else False,
                },
                "total_paid_inr": _float(paid_totals.get(profile.user_id, 0)),
                "limits": get_plan_limits(tier),
                "pricing_override": user_pricing_payload(overrides.get(profile.user_id)),
            }
        )
    return result


def admin_update_user_plan(
    db: Session,
    *,
    target_user_id: str,
    action: str,
    plan_id: str | None = None,
    admin_user_id: str,
    note: str | None = None,
) -> dict[str, Any]:
    profile = db.query(Profile).filter(Profile.user_id == target_user_id).first()
    if not profile:
        raise ValueError("User not found")

    if action == "revoke_wealth" or action == "set_free":
        sub = db.query(UserSubscription).filter(UserSubscription.user_id == target_user_id).first()
        ent = db.query(UserEntitlement).filter(UserEntitlement.user_id == target_user_id).first()
        profile.plan_tier = "free"
        profile.founder_member = False
        if sub:
            sub.plan_tier = "free"
            sub.status = "cancelled"
            sub.billing_cycle = None
            sub.current_period_end = datetime.utcnow()
            sub.provider = "admin"
        if ent:
            ent.premium = False
            ent.premium_until = datetime.utcnow()
            ent.lifetime = False
            ent.plan_code = "free"
        message = "User moved to Free plan."
    elif action == "grant_wealth":
        plan = get_plan_by_id(plan_id or "wealth_annual")
        if not plan:
            raise ValueError("Unknown plan")
        activate_subscription_from_plan(db, target_user_id, plan, founder=plan["id"].startswith("founder_"), provider="admin")
        message = f"Granted {plan['name']} ({plan.get('cycle') or 'custom'})."
    elif action == "grant_trial":
        start_wealth_trial(db, target_user_id)
        message = "Granted 7-day Wealth trial."
    else:
        raise ValueError("Unsupported action")

    db.add(
        SystemLog(
            user_id=admin_user_id,
            action="ADMIN_PLAN_UPDATE",
            details=f"target={target_user_id} action={action} plan_id={plan_id} note={note or ''}",
        )
    )
    db.commit()
    return {
        "status": "ok",
        "message": message,
        "plan_tier": get_plan_tier(db, target_user_id),
    }
