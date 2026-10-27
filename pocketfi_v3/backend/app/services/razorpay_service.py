"""Razorpay payment gateway helpers — orders, signature verification, webhooks."""

from __future__ import annotations

import hashlib
import hmac
import json
from typing import Any

import razorpay

from app.core.config import settings

MIN_AMOUNT_PAISE = 100


class RazorpayNotConfiguredError(Exception):
    """RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET missing."""


class RazorpayAuthError(Exception):
    """Invalid Razorpay API credentials."""


class RazorpayOrderError(Exception):
    """Razorpay order API failed."""


def get_razorpay_client() -> razorpay.Client:
    if not settings.RAZORPAY_KEY_ID or not settings.RAZORPAY_KEY_SECRET:
        raise RazorpayNotConfiguredError("Razorpay is not configured.")
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def amount_to_paise(amount_inr: float) -> int:
    return int(round(float(amount_inr) * 100))


def compute_payment_signature(order_id: str, payment_id: str) -> str:
    """HMAC-SHA256(order_id|payment_id, KEY_SECRET) — Razorpay Standard Checkout."""
    message = f"{order_id}|{payment_id}"
    return hmac.new(
        settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
        message.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def create_order_paise(
    *,
    amount_paise: int,
    currency: str = "INR",
    receipt: str,
    notes: dict[str, str] | None = None,
) -> dict[str, Any]:
    if amount_paise < MIN_AMOUNT_PAISE:
        raise ValueError(f"amount must be at least {MIN_AMOUNT_PAISE} paise")
    client = get_razorpay_client()
    try:
        return client.order.create(
            {
                "amount": amount_paise,
                "currency": currency,
                "receipt": receipt[:40],
                "notes": notes or {},
            }
        )
    except RazorpayNotConfiguredError:
        raise
    except Exception as exc:
        message = str(exc).lower()
        if "authentication" in message or "unauthorized" in message or "401" in message:
            raise RazorpayAuthError(str(exc)) from exc
        raise RazorpayOrderError(str(exc)) from exc


def create_order(
    *,
    amount_inr: float,
    receipt: str,
    notes: dict[str, str],
) -> dict[str, Any]:
    amount_paise = amount_to_paise(amount_inr)
    if amount_paise < MIN_AMOUNT_PAISE:
        raise ValueError(f"amount must be at least {MIN_AMOUNT_PAISE} paise")
    return create_order_paise(
        amount_paise=amount_paise,
        currency="INR",
        receipt=receipt,
        notes=notes,
    )


def build_checkout_payload(
    *,
    order: dict[str, Any],
    amount_inr: float,
    description: str,
    customer_name: str,
    customer_email: str,
) -> dict[str, Any]:
    return {
        "key_id": settings.RAZORPAY_KEY_ID,
        "order_id": order["id"],
        "amount_paise": int(order["amount"]),
        "amount_inr": amount_inr,
        "currency": order.get("currency", "INR"),
        "name": "PocketFi",
        "description": description,
        "prefill": {
            "name": customer_name,
            "email": customer_email,
        },
        "theme": {"color": "#22d3ee"},
    }


def verify_payment_signature(
    *,
    order_id: str,
    payment_id: str,
    signature: str,
) -> None:
    if not order_id or not payment_id or not signature:
        raise ValueError("razorpay_order_id, razorpay_payment_id, and razorpay_signature are required")
    expected = compute_payment_signature(order_id, payment_id)
    if not hmac.compare_digest(expected, signature):
        raise ValueError("Invalid Razorpay signature")
    client = get_razorpay_client()
    client.utility.verify_payment_signature(
        {
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": signature,
        }
    )


def verify_webhook_signature(body: bytes, signature: str) -> bool:
    secret = settings.RAZORPAY_WEBHOOK_SECRET
    if not secret:
        return False
    digest = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(digest, signature)


def fetch_payment(payment_id: str) -> dict[str, Any]:
    client = get_razorpay_client()
    return client.payment.fetch(payment_id)


def serialize_razorpay_payload(payload: dict[str, Any]) -> str:
    return json.dumps(payload, default=str, separators=(",", ":"))


def payment_is_settled(remote_status: str | None) -> bool:
    """True when Razorpay reports the payment can be fulfilled."""
    if remote_status == "captured":
        return True
    if settings.RAZORPAY_MODE == "test" and remote_status in {"authorized", "captured"}:
        return True
    return False
