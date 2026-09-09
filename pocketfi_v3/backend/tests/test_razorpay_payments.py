"""Razorpay Standard Checkout helpers."""

import pytest

from app.core.config import settings
from app.services import razorpay_service


def test_compute_payment_signature_format(monkeypatch):
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "test_secret")
    sig = razorpay_service.compute_payment_signature("order_abc", "pay_xyz")
    assert len(sig) == 64


def test_verify_payment_signature_rejects_bad_signature(monkeypatch):
    monkeypatch.setattr(settings, "RAZORPAY_KEY_SECRET", "test_secret")
    monkeypatch.setattr(settings, "RAZORPAY_KEY_ID", "rzp_test_x")

    def fake_client():
        class Utility:
            def verify_payment_signature(self, _payload):
                return None

        class Client:
            utility = Utility()

        return Client()

    monkeypatch.setattr(razorpay_service, "get_razorpay_client", fake_client)

    with pytest.raises(ValueError, match="Invalid Razorpay signature"):
        razorpay_service.verify_payment_signature(
            order_id="order_abc",
            payment_id="pay_xyz",
            signature="bad_signature",
        )


def test_create_order_paise_minimum():
    with pytest.raises(ValueError, match="at least 100"):
        razorpay_service.create_order_paise(amount_paise=50, receipt="rcpt")
