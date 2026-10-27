"""Razorpay verify and webhook must resolve the same order and must not double-activate."""

from __future__ import annotations

import hashlib
import hmac
import json
import uuid

from app.core.config import settings
from app.models.billing import Payment
from app.services.billing_service import create_pending_payment, fulfill_payment
from tests.conftest import create_test_profile

_WEBHOOK_SECRET = "test-razorpay-webhook-secret"


def _signed_webhook(body: bytes) -> tuple[bytes, dict[str, str]]:
    settings.RAZORPAY_WEBHOOK_SECRET = _WEBHOOK_SECRET
    signature = hmac.new(_WEBHOOK_SECRET.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return body, {"content-type": "application/json", "X-Razorpay-Signature": signature}


def _capture_body(*, order_id: str, payment_id: str, event_id: str, amount_paise: int = 9900) -> bytes:
    return json.dumps(
        {
            "event": "payment.captured",
            "event_id": event_id,
            "payload": {
                "payment": {
                    "entity": {
                        "id": payment_id,
                        "order_id": order_id,
                        "amount": amount_paise,
                        "currency": "INR",
                        "method": "upi",
                    }
                }
            },
        }
    ).encode()


def test_verify_then_webhook_keeps_order_id(db, api_client):
    profile = create_test_profile(db)
    order_id = f"order_{uuid.uuid4().hex[:12]}"
    payment_id = f"pay_{uuid.uuid4().hex[:12]}"
    payment = create_pending_payment(db, profile.user_id, "wealth_monthly", 99, 0)
    payment.provider_payment_id = order_id
    payment.razorpay_order_id = order_id
    db.commit()

    fulfill_payment(
        db,
        payment,
        provider_payment_id=payment_id,
        payment_method="upi",
        raw_reference="{}",
        status="success",
    )
    db.refresh(payment)
    assert payment.status == "captured"
    assert payment.razorpay_order_id == order_id
    assert payment.razorpay_payment_id == payment_id
    assert payment.provider_payment_id == order_id

    body, headers = _signed_webhook(
        _capture_body(order_id=order_id, payment_id=payment_id, event_id=f"evt_{uuid.uuid4().hex[:10]}")
    )
    response = api_client.post(
        "/api/v1/billing/webhook/razorpay",
        content=body,
        headers=headers,
    )
    assert response.status_code == 200, response.text
    assert response.json()["status"] == "already_processed"
    db.refresh(payment)
    assert payment.razorpay_order_id == order_id
    assert payment.status == "captured"


def test_webhook_before_verify_does_not_404(db, api_client):
    profile = create_test_profile(db)
    order_id = f"order_{uuid.uuid4().hex[:12]}"
    payment_id = f"pay_{uuid.uuid4().hex[:12]}"
    event_id = f"evt_{uuid.uuid4().hex[:10]}"
    payment = create_pending_payment(db, profile.user_id, "wealth_monthly", 99, 0)
    payment.provider_payment_id = order_id
    payment.razorpay_order_id = order_id
    db.commit()

    body, headers = _signed_webhook(
        _capture_body(order_id=order_id, payment_id=payment_id, event_id=event_id)
    )
    first = api_client.post(
        "/api/v1/billing/webhook/razorpay",
        content=body,
        headers=headers,
    )
    assert first.status_code == 200, first.text
    assert first.json()["status"] == "ok"
    db.refresh(payment)
    assert payment.status == "captured"
    assert payment.razorpay_order_id == order_id
    assert payment.razorpay_payment_id == payment_id

    second = api_client.post(
        "/api/v1/billing/webhook/razorpay",
        content=body,
        headers=headers,
    )
    assert second.status_code == 200, second.text
    assert second.json()["status"] == "already_processed"

    again = fulfill_payment(
        db,
        payment,
        provider_payment_id=payment_id,
        payment_method="upi",
        raw_reference="{}",
        status="success",
    )
    assert again["already_processed"] is True
    rows = db.query(Payment).filter(Payment.razorpay_order_id == order_id).all()
    assert len(rows) == 1
    assert rows[0].status == "captured"
