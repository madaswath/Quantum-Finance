"""Razorpay Standard Checkout — create order + verify signature."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import payments_enabled, settings
from app.core.database import get_db
from app.core.security import get_current_user
from app.services.billing_service import fulfill_payment, get_payment_for_razorpay_order, get_plan_by_id
from app.services.razorpay_service import (
    MIN_AMOUNT_PAISE,
    RazorpayAuthError,
    RazorpayNotConfiguredError,
    RazorpayOrderError,
    create_order_paise,
    fetch_payment,
    serialize_razorpay_payload,
    verify_payment_signature,
    payment_is_settled,
)

router = APIRouter(prefix="/payments", tags=["Razorpay Payments"])


class CreateOrderRequest(BaseModel):
    amount: int = Field(..., description="Amount in paise (minimum 100)")
    currency: str = "INR"
    receipt: str | None = None


class VerifyPaymentRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


@router.get("/status")
def payments_status(current_user: dict = Depends(get_current_user)):
    """Check Razorpay config without exposing secrets."""
    key_id = settings.RAZORPAY_KEY_ID or ""
    return {
        "payments_enabled": payments_enabled(),
        "mode": settings.RAZORPAY_MODE,
        "key_id_prefix": key_id[:12] if key_id else None,
        "key_id_suffix": key_id[-4:] if len(key_id) > 4 else None,
        "user_id": current_user["user_id"],
    }


@router.post("/create-order")
def payments_create_order(
    payload: CreateOrderRequest,
    current_user: dict = Depends(get_current_user),
):
    if not payments_enabled():
        raise HTTPException(
            status_code=503,
            detail="Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.",
        )
    if payload.amount < MIN_AMOUNT_PAISE:
        raise HTTPException(status_code=400, detail=f"amount must be at least {MIN_AMOUNT_PAISE} paise")
    if payload.currency.upper() != "INR":
        raise HTTPException(status_code=400, detail="Only INR is supported.")

    receipt = (payload.receipt or f"pocketfi_{uuid.uuid4().hex[:16]}")[:40]
    try:
        order = create_order_paise(
            amount_paise=payload.amount,
            currency="INR",
            receipt=receipt,
            notes={"user_id": current_user["user_id"]},
        )
    except RazorpayNotConfiguredError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except RazorpayAuthError as exc:
        raise HTTPException(status_code=503, detail="Razorpay authentication failed. Check API keys in .env.") from exc
    except RazorpayOrderError as exc:
        raise HTTPException(status_code=500, detail=f"Could not create Razorpay order: {exc}") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return {
        "order_id": order["id"],
        "amount": int(order["amount"]),
        "currency": order.get("currency", "INR"),
        "key_id": settings.RAZORPAY_KEY_ID,
        "receipt": receipt,
    }


@router.post("/verify-payment")
def payments_verify_payment(
    payload: VerifyPaymentRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.razorpay_order_id or not payload.razorpay_payment_id or not payload.razorpay_signature:
        raise HTTPException(status_code=400, detail="Missing payment verification fields.")

    if not payments_enabled():
        raise HTTPException(status_code=503, detail="Razorpay is not configured.")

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

    payment = get_payment_for_razorpay_order(
        db,
        payload.razorpay_order_id,
        user_id=current_user["user_id"],
        lock=True,
    )

    if payment and payment.status not in {"captured", "success"}:
        payment_method = None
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
                raise HTTPException(
                    status_code=502,
                    detail=f"Could not confirm payment with Razorpay: {exc}",
                ) from exc

        fulfill_payment(
            db,
            payment,
            provider_payment_id=payload.razorpay_payment_id,
            payment_method=payment_method,
            raw_reference=serialize_razorpay_payload(payload.model_dump()),
            status="success",
        )

    return {
        "success": True,
        "verified": True,
        "order_id": payload.razorpay_order_id,
        "payment_id": payload.razorpay_payment_id,
        "subscription_activated": bool(payment and get_plan_by_id(payment.plan_id)),
    }
