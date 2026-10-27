"""Subscription quotes, proration, payment fulfillment, and plan-change helpers."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta
from typing import Any

from app.services.privacy_service import minimize_payment_payload
from fastapi import HTTPException
from sqlalchemy import or_
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.models.billing import Payment, ProcessedWebhookEvent, UserEntitlement
from app.models.user import Profile, UserSubscription

CYCLE_ORDER = ["monthly", "quarterly", "semiannual", "annual"]

CYCLE_DAYS = {
    "monthly": 30,
    "quarterly": 90,
    "semiannual": 180,
    "annual": 365,
    "lifetime": None,
}

PRICING_PLANS = [
    {"id": "free", "name": "PocketFi Free", "price_inr": 0, "cycle": None},
    {"id": "pro_monthly", "name": "PocketFi Pro", "price_inr": 69, "cycle": "monthly"},
    {"id": "pro_quarterly", "name": "PocketFi Pro", "price_inr": 149, "cycle": "quarterly"},
    {"id": "pro_semiannual", "name": "PocketFi Pro", "price_inr": 299, "cycle": "semiannual"},
    {
        "id": "pro_annual",
        "name": "PocketFi Pro",
        "price_inr": 499,
        "cycle": "annual",
        "badge": "Best value",
    },
    {"id": "founder_annual", "name": "Founding Member", "price_inr": 1499, "cycle": "annual", "limited": True},
    {"id": "founder_lifetime", "name": "Founder's Lifetime Access", "price_inr": 6999, "cycle": "lifetime", "limited": True},
]

# Earlier wealth_* prices stay resolvable for subscriptions already purchased.
# They are not offered at checkout.
LEGACY_WEALTH_PLANS = [
    {"id": "wealth_monthly", "name": "PocketFi Pro", "price_inr": 99, "cycle": "monthly"},
    {"id": "wealth_quarterly", "name": "PocketFi Pro", "price_inr": 299, "cycle": "quarterly"},
    {"id": "wealth_semiannual", "name": "PocketFi Pro", "price_inr": 499, "cycle": "semiannual"},
    {"id": "wealth_annual", "name": "PocketFi Pro", "price_inr": 899, "cycle": "annual"},
]

WEALTH_PLANS = LEGACY_WEALTH_PLANS
PRO_PLANS = [plan for plan in PRICING_PLANS if plan["id"].startswith("pro_")]

FOUNDER_CODES = {"FOUNDER500", "POCKETFI-FOUNDER"}
# Public promo strings must not grant paid plans. Add codes only through a
# reviewed, server-side campaign — never a hardcoded public bypass.
PROMO_CODES: dict[str, dict[str, Any]] = {}


def plan_list_price_inr(plan: dict[str, Any]) -> float:
    return float(plan.get("list_price_inr") or plan["price_inr"])


def _utc_now() -> datetime:
    return datetime.utcnow()


def _as_naive_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is not None:
        return value.replace(tzinfo=None)
    return value


def cycle_rank(cycle: str | None) -> int:
    if not cycle:
        return -1
    try:
        return CYCLE_ORDER.index(cycle)
    except ValueError:
        return -1


def get_wealth_plan_by_cycle(cycle: str | None) -> dict[str, Any] | None:
    if not cycle:
        return None
    return next((plan for plan in WEALTH_PLANS if plan["cycle"] == cycle), None)


def get_wealth_plan_by_id(plan_id: str) -> dict[str, Any] | None:
    return next((plan for plan in WEALTH_PLANS if plan["id"] == plan_id), None)


def period_end_from(now: datetime, billing_cycle: str) -> datetime | None:
    days = CYCLE_DAYS.get(billing_cycle)
    if days is None:
        return None
    return now + timedelta(days=days)


def subscription_period_days(sub: UserSubscription) -> int:
    start = _as_naive_utc(sub.current_period_start)
    end = _as_naive_utc(sub.current_period_end)
    if start and end:
        return max(1, (end - start).days)
    cycle = sub.billing_cycle or "monthly"
    return CYCLE_DAYS.get(cycle, 30) or 30


def remaining_days(sub: UserSubscription, now: datetime | None = None) -> int:
    now = _as_naive_utc(now or _utc_now())
    end = _as_naive_utc(sub.current_period_end)
    if not end:
        return 0
    return max(0, (end - now).days)


def prorated_credit_inr(sub: UserSubscription, current_plan: dict[str, Any], now: datetime | None = None) -> float:
    remaining = remaining_days(sub, now)
    if remaining <= 0:
        return 0.0
    total_days = subscription_period_days(sub)
    price = float(current_plan["price_inr"])
    return round((remaining / total_days) * price, 2)


def quote_plan_change(
    sub: UserSubscription | None,
    target_plan: dict[str, Any],
    *,
    now: datetime | None = None,
) -> dict[str, Any]:
    now = _as_naive_utc(now or _utc_now())
    list_price = float(target_plan["price_inr"])
    credit = 0.0
    remaining = 0

    if sub and sub.plan_tier == "wealth" and sub.billing_cycle:
        current_plan = get_wealth_plan_by_cycle(sub.billing_cycle)
        if current_plan and sub.status in {"active", "trialing", "cancelled"}:
            remaining = remaining_days(sub, now)
            credit = prorated_credit_inr(sub, current_plan, now)

    amount_due = max(0.0, round(list_price - credit, 2))
    target_cycle = target_plan["cycle"]
    new_period_end = period_end_from(now, target_cycle)

    return {
        "plan_id": target_plan["id"],
        "name": target_plan["name"],
        "cycle": target_cycle,
        "list_price_inr": list_price,
        "credit_inr": credit,
        "amount_due_inr": amount_due,
        "remaining_days": remaining,
        "new_period_start": now.isoformat(),
        "new_period_end": new_period_end.isoformat() if new_period_end else None,
    }


def build_manage_options(sub: UserSubscription | None) -> dict[str, Any]:
    now = _utc_now()
    if not sub or sub.plan_tier != "wealth" or sub.billing_cycle in {None, "lifetime"}:
        return {
            "can_manage": False,
            "subscription": None,
            "current_plan": None,
            "credit_inr": 0.0,
            "upgrade_options": [],
            "can_cancel": False,
        }

    current_plan = get_wealth_plan_by_cycle(sub.billing_cycle)
    current_rank = cycle_rank(sub.billing_cycle)
    credit = prorated_credit_inr(sub, current_plan, now) if current_plan else 0.0
    remaining = remaining_days(sub, now)
    cancelled_at_period_end = sub.status == "cancelled" and remaining > 0

    upgrade_options: list[dict[str, Any]] = []
    for target_plan in WEALTH_PLANS:
        if cycle_rank(target_plan["cycle"]) <= current_rank:
            continue
        quote = quote_plan_change(sub, target_plan, now=now)
        upgrade_options.append(quote)

    return {
        "can_manage": True,
        "subscription": {
            "plan_tier": sub.plan_tier,
            "billing_cycle": sub.billing_cycle,
            "status": sub.status,
            "current_period_start": sub.current_period_start.isoformat() if sub.current_period_start else None,
            "current_period_end": sub.current_period_end.isoformat() if sub.current_period_end else None,
            "remaining_days": remaining,
            "cancelled_at_period_end": cancelled_at_period_end,
        },
        "current_plan": current_plan,
        "credit_inr": credit,
        "upgrade_options": upgrade_options,
        "can_cancel": sub.status in {"active", "trialing", "cancelled"} and not cancelled_at_period_end,
        "can_reactivate": cancelled_at_period_end,
    }


def get_plan_by_id(plan_id: str) -> dict[str, Any] | None:
    return next((plan for plan in (*PRICING_PLANS, *LEGACY_WEALTH_PLANS) if plan["id"] == plan_id), None)


def resolve_checkout_amount(db: Session, user_id: str, plan_id: str) -> dict[str, Any]:
    from app.services.billing_pricing_service import get_effective_plan_price

    plan = get_plan_by_id(plan_id)
    if not plan or plan["id"] == "free" or str(plan["id"]).startswith("wealth_"):
        raise HTTPException(status_code=400, detail="Choose a PocketFi Pro plan.")

    priced_plan = dict(plan)
    priced_plan["price_inr"] = get_effective_plan_price(db, user_id, plan_id)

    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    if plan["id"].startswith("wealth_"):
        quote = quote_plan_change(sub, priced_plan)
        return {
            "plan": priced_plan,
            "list_price_inr": quote["list_price_inr"],
            "credit_inr": quote["credit_inr"],
            "amount_due_inr": quote["amount_due_inr"],
            "catalog_price_inr": float(plan["price_inr"]),
        }

    return {
        "plan": priced_plan,
        "list_price_inr": plan_list_price_inr(plan),
        "credit_inr": 0.0,
        "amount_due_inr": float(priced_plan["price_inr"]),
        "catalog_price_inr": float(plan["price_inr"]),
    }


def _sync_entitlement(
    db: Session,
    user_id: str,
    plan: dict[str, Any],
    period_end: datetime | None,
    *,
    founder: bool = False,
) -> UserEntitlement:
    row = db.query(UserEntitlement).filter(UserEntitlement.user_id == user_id).first()
    if not row:
        row = UserEntitlement(user_id=user_id)
        db.add(row)

    cycle = plan.get("cycle")
    row.premium = True
    row.plan_code = plan["id"]
    row.billing_cycle = cycle
    row.lifetime = cycle == "lifetime"
    row.premium_until = None if cycle == "lifetime" else period_end
    row.updated_at = datetime.utcnow()
    return row


def activate_subscription_from_plan(
    db: Session,
    user_id: str,
    plan: dict[str, Any],
    *,
    founder: bool = False,
    provider: str = "razorpay",
    provider_payment_id: str | None = None,
) -> UserSubscription:
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    now = datetime.utcnow()
    cycle = plan.get("cycle") or "monthly"
    period_end = period_end_from(now, cycle)

    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    if not sub:
        sub = UserSubscription(user_id=user_id)
        db.add(sub)

    sub.plan_tier = "pro" if str(plan.get("id", "")).startswith("pro_") else "wealth"
    sub.billing_cycle = cycle
    sub.status = "active"
    sub.current_period_start = now
    sub.current_period_end = period_end
    sub.provider = provider
    if provider_payment_id:
        sub.provider_subscription_id = provider_payment_id

    profile.plan_tier = sub.plan_tier
    if founder or plan["id"].startswith("founder_"):
        profile.founder_member = True

    _sync_entitlement(db, user_id, plan, period_end, founder=founder)
    db.commit()
    db.refresh(sub)

    if profile.email:
        try:
            from app.services.email import send_subscription_activated_email
            send_subscription_activated_email(
                to_email=profile.email,
                name=profile.name or "PocketFi Member",
                plan_name=plan.get("name") or "PocketFi Pro",
                billing_cycle=cycle,
                period_end_date=period_end,
            )
        except Exception:
            pass

    return sub


def create_pending_payment(
    db: Session,
    user_id: str,
    plan_id: str,
    amount_inr: float,
    credit_inr: float,
) -> Payment:
    payment = Payment(
        user_id=user_id,
        plan_id=plan_id,
        provider="razorpay",
        provider_txn_id=f"PF{uuid.uuid4().hex[:12].upper()}",
        amount_inr=amount_inr,
        credit_inr=credit_inr,
        status="pending",
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return payment


def _record_gateway_id(payment: Payment, gateway_id: str | None) -> None:
    """Store Razorpay order and payment ids separately. Never replace an order id with a pay_ id."""
    if not gateway_id:
        return
    gid = str(gateway_id)
    if gid.startswith("order_"):
        payment.razorpay_order_id = gid
        payment.provider_payment_id = gid
        return
    payment.razorpay_payment_id = gid
    if not (payment.provider_payment_id or "").startswith("order_"):
        payment.provider_payment_id = payment.provider_payment_id or gid


def get_payment_for_razorpay_order(
    db: Session,
    order_id: str,
    *,
    user_id: str | None = None,
    lock: bool = False,
) -> Payment | None:
    query = db.query(Payment).filter(
        or_(
            Payment.razorpay_order_id == order_id,
            Payment.provider_payment_id == order_id,
        )
    )
    if user_id:
        query = query.filter(Payment.user_id == user_id)
    if lock:
        query = query.with_for_update()
    return query.first()


def claim_webhook_event(
    db: Session,
    *,
    event_id: str,
    event_type: str,
    payload: str,
) -> bool:
    """Insert the event id once. False means a concurrent or earlier delivery already claimed it."""
    payload = minimize_payment_payload(payload) or ""
    stmt = (
        pg_insert(ProcessedWebhookEvent)
        .values(
            event_id=event_id,
            provider="razorpay",
            event_type=event_type,
            status="processed",
            payload=payload[:4000],
        )
        .on_conflict_do_nothing(index_elements=["event_id"])
        .returning(ProcessedWebhookEvent.event_id)
    )
    return db.execute(stmt).first() is not None


def fulfill_payment(
    db: Session,
    payment: Payment,
    *,
    provider_payment_id: str | None,
    payment_method: str | None,
    raw_reference: str | None,
    status: str,
) -> dict[str, Any]:
    if payment.status in {"captured", "success"}:
        sub = db.query(UserSubscription).filter(UserSubscription.user_id == payment.user_id).first()
        entitlement = db.query(UserEntitlement).filter(UserEntitlement.user_id == payment.user_id).first()
        return {
            "already_processed": True,
            "payment_status": payment.status,
            "subscription": sub,
            "entitlement": entitlement,
        }

    if status.lower() != "success":
        payment.status = "failed"
        payment.raw_reference = minimize_payment_payload(raw_reference)
        db.commit()
        raise HTTPException(status_code=400, detail="Payment was not successful.")

    plan = get_plan_by_id(payment.plan_id)
    if not plan:
        raise HTTPException(status_code=400, detail="Plan linked to payment no longer exists.")

    payment.status = "captured"
    _record_gateway_id(payment, provider_payment_id)
    payment.payment_method = payment_method
    payment.paid_at = datetime.utcnow()
    payment.raw_reference = minimize_payment_payload(raw_reference)
    db.commit()

    sub = activate_subscription_from_plan(
        db,
        payment.user_id,
        plan,
        founder=plan["id"].startswith("founder_"),
        provider="razorpay",
        provider_payment_id=provider_payment_id,
    )
    entitlement = db.query(UserEntitlement).filter(UserEntitlement.user_id == payment.user_id).first()
    return {
        "already_processed": False,
        "payment_status": payment.status,
        "subscription": sub,
        "entitlement": entitlement,
        "plan": plan,
    }

