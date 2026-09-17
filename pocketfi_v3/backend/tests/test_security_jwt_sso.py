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
    token = create_access_token(payload, session_until_logout=False)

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


def test_openapi_and_docs_available_in_development_or_test():
    """In development/test, /docs and /openapi.json are accessible."""
    from fastapi.testclient import TestClient
    from app.core.config import Settings
    from fastapi import FastAPI

    dev_settings = Settings(
        ENVIRONMENT="development",
        SECRET_KEY="a_very_strong_random_development_secret_key_32_chars_long_minimum",
        _env_file=None,
    )

    dev_app = FastAPI(
        title=dev_settings.PROJECT_NAME,
        version=dev_settings.VERSION,
        openapi_url=None if dev_settings.is_production else f"{dev_settings.API_V1_STR}/openapi.json",
        docs_url=None if dev_settings.is_production else "/docs",
        redoc_url=None if dev_settings.is_production else "/redoc",
    )

    dev_client = TestClient(dev_app)
    res_docs = dev_client.get("/docs")
    assert res_docs.status_code == 200

    res_openapi = dev_client.get("/api/v1/openapi.json")
    assert res_openapi.status_code == 200


def test_openapi_and_docs_disabled_in_production():
    """In production, /docs, /redoc, and /openapi.json must be 404 Not Found."""
    from fastapi.testclient import TestClient
    from app.core.config import Settings
    from fastapi import FastAPI

    prod_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="a_very_strong_random_production_secret_key_32_chars_long_minimum",
        _env_file=None,
    )

    prod_app = FastAPI(
        title=prod_settings.PROJECT_NAME,
        version=prod_settings.VERSION,
        openapi_url=None if prod_settings.is_production else f"{prod_settings.API_V1_STR}/openapi.json",
        docs_url=None if prod_settings.is_production else "/docs",
        redoc_url=None if prod_settings.is_production else "/redoc",
    )

    prod_client = TestClient(prod_app)
    assert prod_client.get("/docs").status_code == 404
    assert prod_client.get("/redoc").status_code == 404
    assert prod_client.get("/openapi.json").status_code == 404
    assert prod_client.get("/api/v1/openapi.json").status_code == 404
