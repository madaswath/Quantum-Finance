"""OTP generation and verification (hashed at rest)."""

from __future__ import annotations

from unittest.mock import MagicMock

from app.models.user import OTPVerification
from app.services.auth_security_service import rotate_otp_code, validate_otp_submission


def test_otp_stored_hashed_not_plaintext():
    record = OTPVerification(
        email="otp@test.pocketfi",
        username="Tester",
        password_hash="hash",
        otp_code="",
        is_verified=False,
    )
    code = rotate_otp_code(record, purpose="signup")
    assert len(code) == 6
    assert record.otp_code != code
    assert record.otp_code.startswith("sha256:")
    validate_otp_submission(MagicMock(), record, code)
