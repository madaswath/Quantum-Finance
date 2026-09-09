import pytest
import jwt
from fastapi import HTTPException
from app.core.config import Settings
from app.core.security import (
    create_access_token,
    decode_access_token,
    verify_clerk_token,
)


def test_production_secret_key_validation():
    # Weak/default secret in production must fail
    insecure_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="pocketfi_v3_jwt_signing_secret_key_change_in_production",
        JWT_SECRET_KEY="",
        _env_file=None,
    )
    with pytest.raises(RuntimeError, match="FATAL SECURITY CONFIGURATION ERROR"):
        insecure_settings.validate_production_security()

    # Strong secret in production must succeed
    secure_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="a_very_strong_random_production_secret_key_32_chars_long_minimum",
        JWT_SECRET_KEY="",
        _env_file=None,
    )
    secure_settings.validate_production_security()


def test_signed_jwt_generation_and_verification():
    payload = {"sub": "usr_998877", "email": "test@pocketfi.in"}
    token = create_access_token(payload)

    decoded = decode_access_token(token)
    assert decoded["sub"] == "usr_998877"
    assert "exp" in decoded

    # Tampered token must fail
    with pytest.raises(jwt.PyJWTError):
        decode_access_token(token + "tampered")


def test_unverified_clerk_token_rejection():
    # Forged or unconfigured Clerk token must fail
    fake_token = jwt.encode({"sub": "user_fake", "email": "hacker@evil.com"}, "fake_key", algorithm="HS256")
    with pytest.raises(HTTPException) as exc_info:
        verify_clerk_token(fake_token)
    assert exc_info.value.status_code == 401
