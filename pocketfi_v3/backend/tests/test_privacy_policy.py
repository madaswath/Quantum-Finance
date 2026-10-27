"""Privacy minimization helpers. No database required."""

from app.services.privacy_service import (
    allow_raw_sms,
    email_hash,
    mask_loan_account,
    minimize_payment_payload,
    read_preferences,
)


def test_loan_numbers_keep_only_the_last_four_by_default():
    assert mask_loan_account("123456789012", store_full=False) == "XXXXXXXX9012"
    assert mask_loan_account("123456789012", store_full=True) == "123456789012"


def test_bank_sms_is_dropped_unless_the_user_opts_in():
    assert allow_raw_sms({"store_bank_sms": False}, "Rs 10 debited") is None
    assert allow_raw_sms({"store_bank_sms": True}, "Rs 10 debited") == "Rs 10 debited"


def test_payment_payload_drops_contact_fields():
    minimized = minimize_payment_payload('{"email":"a@b.in","amount":99,"vpa":"name@upi"}')
    assert minimized is not None
    assert "a@b.in" not in minimized
    assert "name@upi" not in minimized
    assert "99" in minimized


def test_missing_preferences_use_the_restrictive_defaults():
    prefs = read_preferences(None)
    assert prefs["store_bank_sms"] is False
    assert prefs["store_full_loan_numbers"] is False
    assert prefs["arthur_ledger_context"] is True
    assert len(email_hash("A@PocketFi.in")) == 64
