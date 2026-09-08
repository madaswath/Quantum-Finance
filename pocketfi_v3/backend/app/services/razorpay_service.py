"""Razorpay payment gateway helpers — orders, signature verification, webhooks."""

from __future__ import annotations

import hashlib
import hmac
import json
from typing import Any

import razorpay

from app.core.config import settings


def get_razorpay_client() -> razorpay.Client:
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def amount_to_paise(amount_inr: float) -> int:
    return int(round(float(amount_inr) * 100))


def create_order(
    *,
    amount_inr: float,
    receipt: str,
    notes: dict[str, str],
) -> dict[str, Any]:
    client = get_razorpay_client()
    order = client.order.create(
        {
            "amount": amount_to_paise(amount_inr),
            "currency": "INR",
            "receipt": receipt[:40],
            "notes": notes,
        }
    )
    return order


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
