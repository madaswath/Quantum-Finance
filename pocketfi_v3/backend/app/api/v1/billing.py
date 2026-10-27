from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.config import payments_enabled, settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.entitlements import get_entitlements_summary, get_plan_tier, get_plan_limits
from app.models.billing import Payment, UserEntitlement
from app.models.finance import Account, Goal
from app.models.user import Profile, UserSubscription
from app.services.billing_service import (
    FOUNDER_CODES,
    PRICING_PLANS,
    PROMO_CODES,
    activate_subscription_from_plan,
    build_manage_options,
    create_pending_payment,
    claim_webhook_event,
    fulfill_payment,
    get_payment_for_razorpay_order,
    get_plan_by_id,
    get_wealth_plan_by_id,
    quote_plan_change,
    resolve_checkout_amount,
)
from app.services.billing_pricing_service import plans_with_effective_prices
from app.services.razorpay_service import (
    RazorpayAuthError,
    RazorpayNotConfiguredError,
    RazorpayOrderError,
    build_checkout_payload,
    create_order,
    fetch_payment,
    serialize_razorpay_payload,
    verify_payment_signature,
    verify_webhook_signature,
    payment_is_settled,
)

router = APIRouter(prefix="/billing", tags=["Billing & Subscriptions"])


class UpgradeRequest(BaseModel):
    plan_id: str
    founder_code: str | None = None
    promo_code: str | None = None


class PromoRedeemRequest(BaseModel):
    promo_code: str


class ChangePlanRequest(BaseModel):
    plan_id: str


class CancelSubscriptionRequest(BaseModel):
    immediate: bool = False


class CheckoutRequest(BaseModel):
    plan_id: str
    founder_code: str | None = None


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


def _activate_wealth(db: Session, user_id: str, billing_cycle: str, founder: bool = False) -> UserSubscription:
    plan = next((p for p in PRICING_PLANS if p.get("cycle") == billing_cycle and not p["id"].startswith("founder_")), None)
    if founder:
        plan = get_plan_by_id("founder_annual") or get_plan_by_id("founder_lifetime")
    if not plan:
        plan = {"id": f"pro_{billing_cycle}", "name": "PocketFi Pro", "price_inr": 0, "cycle": billing_cycle}
    return activate_subscription_from_plan(db, user_id, plan, founder=founder, provider="manual")


def _apply_plan_change(db: Session, user_id: str, target_plan: dict) -> tuple[UserSubscription, dict]:
    quote = quote_plan_change(
        db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first(),
        target_plan,
    )
    sub = activate_subscription_from_plan(db, user_id, target_plan, provider="manual")
    return sub, quote


def _subscription_payload(sub: UserSubscription | None, entitlement: UserEntitlement | None = None) -> dict:
    if not sub:
        return {
            "billing_cycle": None,
            "status": "none",
            "current_period_start": None,
            "current_period_end": None,
            "provider": None,
        }
    payload = {
        "billing_cycle": sub.billing_cycle,
        "status": sub.status,
        "current_period_start": sub.current_period_start.isoformat() if sub.current_period_start else None,
        "current_period_end": sub.current_period_end.isoformat() if sub.current_period_end else None,
        "provider": sub.provider,
        "cancel_at_period_end": bool(sub.cancel_at_period_end),
    }
    if entitlement:
        payload["premium"] = entitlement.premium
        payload["premium_until"] = entitlement.premium_until.isoformat() if entitlement.premium_until else None
        payload["lifetime"] = entitlement.lifetime
        payload["plan_code"] = entitlement.plan_code
    return payload


def _entitlements_payload(db: Session, user_id: str) -> dict:
    summary = get_entitlements_summary(db, user_id)
    limits = summary["limits"]
    accounts = db.query(Account).filter(Account.user_id == user_id).all()
    goals_count = db.query(Goal).filter(Goal.user_id == user_id).count()
    summary["resources"] = {
        "accounts": {
            "feature": "accounts",
            "used": len(accounts),
            "limit": limits.get("accounts"),
            "unlimited": limits.get("accounts") is None,
        },
        "goals": {
            "feature": "goals",
            "used": goals_count,
            "limit": limits.get("goals"),
            "unlimited": limits.get("goals") is None,
        },
    }
    summary["meters"]["accounts"] = summary["resources"]["accounts"]
    summary["meters"]["goals"] = summary["resources"]["goals"]
    return summary


def _billing_me(db: Session, user_id: str) -> dict:
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    entitlement = db.query(UserEntitlement).filter(UserEntitlement.user_id == user_id).first()
    manage = build_manage_options(sub)
    return {
        "plan_tier": get_plan_tier(db, user_id),
        "plan": entitlement.plan_code if entitlement else (sub.billing_cycle if sub else "free"),
        "status": sub.status if sub else "none",
        "premium": get_plan_tier(db, user_id) in {"wealth", "pro"},
        "premium_until": entitlement.premium_until.isoformat() if entitlement and entitlement.premium_until else None,
        "founder_member": bool(profile and profile.founder_member),
        "subscription": _subscription_payload(sub, entitlement),
        "manage": manage,
        "entitlements": _entitlements_payload(db, user_id),
        "payment_provider": "razorpay" if payments_enabled() else "manual_beta",
        "payments_enabled": payments_enabled(),
    }


@router.get("/plans")
def list_plans(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    all_plans = plans_with_effective_prices(db, current_user["user_id"])
    # Product surface: Pro tiers only (legacy wealth_* kept server-side for existing subs).
    sellable = [p for p in all_plans if p.get("id") == "free" or str(p.get("id", "")).startswith("pro_")]
    return {"plans": sellable}


@router.get("/entitlements")
def billing_entitlements(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _entitlements_payload(db, current_user["user_id"])


@router.get("/me")
def billing_me(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return _billing_me(db, current_user["user_id"])


@router.get("/status")
def billing_status(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payload = _billing_me(db, current_user["user_id"])
    payload["note"] = (
        "Secure Razorpay checkout is enabled."
        if payments_enabled()
        else "Configure RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable checkout."
    )
    return payload


@router.get("/manage")
def billing_manage(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == current_user["user_id"]).first()
    return build_manage_options(sub)


@router.post("/checkout")
def create_checkout(
    payload: CheckoutRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payments_enabled():
        raise HTTPException(
            status_code=503,
            detail="Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
        )

    plan = get_plan_by_id(payload.plan_id)
    if not plan or plan["id"] == "free":
        raise HTTPException(status_code=400, detail="Unknown plan.")

    founder = plan["id"].startswith("founder_")
    if founder and payload.founder_code not in FOUNDER_CODES:
        raise HTTPException(status_code=403, detail="Valid founder code required for founder pricing.")

    user_id = current_user["user_id"]
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found.")

    quote = resolve_checkout_amount(db, user_id, payload.plan_id)
    amount_due = float(quote["amount_due_inr"])
    if amount_due <= 0:
        raise HTTPException(status_code=400, detail="Nothing due for this plan change.")

    payment = create_pending_payment(
        db,
        user_id,
        payload.plan_id,
        amount_due,
        float(quote["credit_inr"]),
    )

    try:
        order = create_order(
            amount_inr=amount_due,
            receipt=payment.provider_txn_id,
            notes={
                "user_id": user_id,
                "plan_id": payload.plan_id,
                "payment_id": str(payment.id),
            },
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RazorpayNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except RazorpayAuthError as exc:
        raise HTTPException(status_code=503, detail="Razorpay authentication failed. Check test API keys in .env.") from exc
    except RazorpayOrderError as exc:
        raise HTTPException(status_code=500, detail=f"Could not create Razorpay order: {exc}") from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not create Razorpay order: {exc}") from exc

    payment.provider_payment_id = order["id"]
    payment.razorpay_order_id = order["id"]
    payment.raw_reference = serialize_razorpay_payload({"order": order})
    db.commit()
    db.refresh(payment)

    checkout = build_checkout_payload(
        order=order,
        amount_inr=amount_due,
        description=f"PocketFi {plan['name']}",
        customer_name=(profile.name or "PocketFi User")[:60],
        customer_email=profile.email,
    )

    return {
        "checkout_mode": "razorpay",
        "payment_id": str(payment.id),
        "txnid": payment.provider_txn_id,
        "amount_inr": amount_due,
        "list_price_inr": quote["list_price_inr"],
        "credit_inr": quote["credit_inr"],
        "plan_id": payload.plan_id,
        "plan_name": plan["name"],
        "razorpay": checkout,
    }


@router.post("/verify")
def verify_payment(
    payload: VerifyPaymentRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment = get_payment_for_razorpay_order(
        db,
        payload.razorpay_order_id,
        user_id=current_user["user_id"],
        lock=True,
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found.")

    try:
        verify_payment_signature(
            order_id=payload.razorpay_order_id,
            payment_id=payload.razorpay_payment_id,
            signature=payload.razorpay_signature,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RazorpayNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Razorpay signature verification failed: {exc}") from exc

    payment_method = None
    if payments_enabled():
        try:
            remote = fetch_payment(payload.razorpay_payment_id)
            if not payment_is_settled(remote.get("status")):
                raise HTTPException(
                    status_code=400,
                    detail=f"Payment not settled yet (status: {remote.get('status') or 'unknown'}).",
                )
            payment_method = remote.get("method")
        except HTTPException:
            raise
        except Exception as exc:
            if settings.RAZORPAY_MODE != "test":
                raise HTTPException(status_code=502, detail=f"Could not confirm payment with Razorpay: {exc}") from exc

    callback_params = payload.model_dump()
    result = fulfill_payment(
        db,
        payment,
        provider_payment_id=payload.razorpay_payment_id,
        payment_method=payment_method,
        raw_reference=serialize_razorpay_payload(callback_params),
        status="success",
    )
    sub = result["subscription"]
    entitlement = result["entitlement"]
    plan = result.get("plan") or get_plan_by_id(payment.plan_id)

    return {
        "status": "captured" if payment.status == "captured" else payment.status,
        "already_processed": result["already_processed"],
        "message": "Payment verified. PocketFi Pro is now active.",
        "txnid": payment.provider_txn_id,
        "plan": plan["id"] if plan else payment.plan_id,
        "plan_tier": sub.plan_tier if sub else "wealth",
        "billing_cycle": sub.billing_cycle if sub else None,
        "premium_until": entitlement.premium_until.isoformat() if entitlement and entitlement.premium_until else None,
        "lifetime": bool(entitlement and entitlement.lifetime),
    }


@router.get("/payment-status/{txnid}")
def payment_status(
    txnid: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment = (
        db.query(Payment)
        .filter(Payment.provider_txn_id == txnid, Payment.user_id == current_user["user_id"])
        .first()
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found.")

    db.refresh(payment)
    entitlement = db.query(UserEntitlement).filter(UserEntitlement.user_id == payment.user_id).first()
    normalized_status = payment.status
    if normalized_status in {"created", "pending"}:
        normalized_status = "pending"
    elif normalized_status == "captured":
        normalized_status = "captured"
    return {
        "txnid": payment.provider_txn_id,
        "status": normalized_status,
        "raw_status": payment.status,
        "amount_inr": float(payment.amount_inr),
        "plan_id": payment.plan_id,
        "premium": get_plan_tier(db, payment.user_id) in {"wealth", "pro"},
        "premium_until": entitlement.premium_until.isoformat() if entitlement and entitlement.premium_until else None,
    }


@router.post("/webhook/razorpay")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)):
    body = await request.body()
    signature = request.headers.get("X-Razorpay-Signature", "")

    if not settings.RAZORPAY_WEBHOOK_SECRET:
        raise HTTPException(status_code=503, detail="Webhook signing secret is not configured on the server.")
    if not signature or not verify_webhook_signature(body, signature):
        raise HTTPException(status_code=400, detail="Invalid webhook signature.")

    import json

    try:
        payload = json.loads(body.decode("utf-8"))
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid JSON payload.")

    event_type = payload.get("event", "")
    entity = payload.get("payload", {}).get("payment", {}).get("entity", {})
    if event_type != "payment.captured" or not entity:
        return {"status": "ignored"}

    order_id = entity.get("order_id")
    payment_id = entity.get("id")
    event_id = str(payload.get("event_id") or payload.get("id") or f"rzp_{payment_id}_{event_type}")
    raw_payload = body.decode("utf-8")

    payment = get_payment_for_razorpay_order(db, str(order_id or ""), lock=True)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment order reference not found.")

    amount_paise = entity.get("amount")
    if amount_paise is not None and int(amount_paise) != int(round(float(payment.amount_inr) * 100)):
        raise HTTPException(status_code=400, detail="Webhook amount does not match the order.")
    currency = entity.get("currency")
    if currency and str(currency).upper() != "INR":
        raise HTTPException(status_code=400, detail="Unexpected webhook currency.")

    if payment.status in {"captured", "success"}:
        claim_webhook_event(db, event_id=event_id, event_type=event_type, payload=raw_payload)
        db.commit()
        return {"status": "already_processed", "payment_id": str(payment.id), "event_id": event_id}

    if not claim_webhook_event(db, event_id=event_id, event_type=event_type, payload=raw_payload):
        db.commit()
        return {"status": "already_processed", "event_id": event_id}

    fulfill_payment(
        db,
        payment,
        provider_payment_id=str(payment_id or ""),
        payment_method=str(entity.get("method") or ""),
        raw_reference=serialize_razorpay_payload(payload),
        status="success",
    )
    return {"status": "ok", "payment_id": str(payment.id), "event_id": event_id}


def _redeem_promo_code(db: Session, user_id: str, raw_code: str) -> UserSubscription:
    code = raw_code.strip().lower()
    promo = PROMO_CODES.get(code)
    if not promo:
        raise HTTPException(status_code=403, detail="Invalid promo code.")
    plan = get_plan_by_id(f"pro_{promo['billing_cycle']}") or {
        "id": "pro_annual",
        "name": "PocketFi Pro",
        "price_inr": 0,
        "cycle": promo["billing_cycle"],
    }
    return activate_subscription_from_plan(
        db,
        user_id,
        plan,
        founder=promo.get("founder", False),
        provider="promo",
    )


@router.post("/redeem-promo")
def redeem_promo(
    payload: PromoRedeemRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sub = _redeem_promo_code(db, current_user["user_id"], payload.promo_code)
    promo = PROMO_CODES[payload.promo_code.strip().lower()]
    return {
        "status": "activated",
        "message": f"{promo['label']} applied — PocketFi Pro is now active.",
        "plan_tier": sub.plan_tier,
        "billing_cycle": sub.billing_cycle,
    }


@router.post("/upgrade")
def upgrade_plan(
    payload: UpgradeRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if settings.is_production and not payments_enabled():
        raise HTTPException(
            status_code=503,
            detail="Paid upgrades are unavailable until Razorpay checkout is configured.",
        )
    if payments_enabled() and not payload.promo_code:
        raise HTTPException(
            status_code=400,
            detail="Paid upgrades must use POST /billing/checkout with Razorpay.",
        )

    if payload.promo_code:
        sub = _redeem_promo_code(db, current_user["user_id"], payload.promo_code)
        promo = PROMO_CODES[payload.promo_code.strip().lower()]
        return {
            "status": "activated",
            "message": f"{promo['label']} applied — PocketFi Pro is now active.",
            "plan_tier": sub.plan_tier,
            "billing_cycle": sub.billing_cycle,
        }

    plan = get_plan_by_id(payload.plan_id)
    if not plan:
        raise HTTPException(status_code=400, detail="Unknown plan")

    if plan["id"] == "free":
        raise HTTPException(status_code=400, detail="Cannot downgrade via this endpoint yet.")

    founder = plan["id"].startswith("founder_")
    if founder and payload.founder_code not in FOUNDER_CODES:
        raise HTTPException(status_code=403, detail="Valid founder code required for founder pricing.")

    sub = activate_subscription_from_plan(
        db,
        current_user["user_id"],
        plan,
        founder=founder,
        provider="manual",
    )
    return {
        "status": "activated",
        "message": f"{plan['name']} activated for beta testing.",
        "plan_tier": sub.plan_tier,
        "billing_cycle": sub.billing_cycle,
    }


@router.post("/change-plan")
def change_plan(
    payload: ChangePlanRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if settings.is_production and not payments_enabled():
        raise HTTPException(
            status_code=503,
            detail="Plan changes require Razorpay checkout.",
        )
    if payments_enabled():
        quote = resolve_checkout_amount(db, current_user["user_id"], payload.plan_id)
        from app.core.entitlements import build_paywall_error

        raise HTTPException(
            status_code=402,
            detail=build_paywall_error(
                code="FEATURE_REQUIRES_PLAN",
                message=f"Complete checkout via Razorpay to pay ₹{quote['amount_due_inr']:.0f}.",
                feature="subscription",
                plan=get_plan_tier(db, current_user["user_id"]),
                limit=None,
                usage=None,
            ),
        )

    target_plan = get_wealth_plan_by_id(payload.plan_id)
    if not target_plan:
        raise HTTPException(status_code=400, detail="Unknown wealth plan.")

    user_id = current_user["user_id"]
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    manage = build_manage_options(sub)

    if not manage["can_manage"]:
        raise HTTPException(status_code=400, detail="No active subscription to change.")

    allowed_ids = {option["plan_id"] for option in manage["upgrade_options"]}
    if payload.plan_id not in allowed_ids:
        raise HTTPException(status_code=400, detail="This plan change is not available for your current subscription.")

    sub, quote = _apply_plan_change(db, user_id, target_plan)
    return {
        "status": "changed",
        "message": (
            f"Upgraded to {target_plan['cycle']} plan. "
            f"Credit applied: ₹{quote['credit_inr']:.0f}. Amount due (beta): ₹{quote['amount_due_inr']:.0f}."
        ),
        "plan_tier": sub.plan_tier,
        "billing_cycle": sub.billing_cycle,
        "quote": quote,
    }


@router.post("/cancel")
def cancel_subscription(
    payload: CancelSubscriptionRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    entitlement = db.query(UserEntitlement).filter(UserEntitlement.user_id == user_id).first()

    if not sub or sub.plan_tier != "wealth":
        raise HTTPException(status_code=400, detail="No active paid subscription to cancel.")

    if sub.billing_cycle == "lifetime":
        raise HTTPException(status_code=400, detail="Lifetime plans cannot be cancelled online.")

    if payload.immediate:
        sub.status = "cancelled"
        sub.cancel_at_period_end = False
        sub.current_period_end = datetime.utcnow()
        if profile:
            profile.plan_tier = "free"
        if entitlement:
            entitlement.premium = False
            entitlement.premium_until = datetime.utcnow()
        db.commit()
        return {
            "status": "cancelled",
            "message": "Subscription cancelled immediately. PocketFi Pro access has ended.",
            "effective_end": sub.current_period_end.isoformat(),
        }

    sub.status = "cancelled"
    sub.cancel_at_period_end = True
    db.commit()
    end = sub.current_period_end.isoformat() if sub.current_period_end else None
    return {
        "status": "cancelled",
        "message": "Subscription cancelled. You keep PocketFi Pro until the end of your billing period.",
        "effective_end": end,
    }


@router.post("/reactivate")
def reactivate_subscription(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    manage = build_manage_options(sub)

    if not manage.get("can_reactivate"):
        raise HTTPException(status_code=400, detail="No cancelled subscription to reactivate.")

    sub.status = "active"
    sub.cancel_at_period_end = False
    db.commit()
    return {
        "status": "reactivated",
        "message": "Subscription reactivated. Your plan will renew on the original end date.",
    }
