import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import HTTPException, status, Response
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.client_ip import resolve_client_ip
from app.core.security import create_access_token
from app.models.user import AuthLoginLockout, OTPVerification, Profile, SystemLog


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def set_session_cookie(response: Response, token: str) -> None:
    """Attach secure HttpOnly session cookie to the response."""
    if settings.SESSION_UNTIL_SIGN_OUT:
        max_age = settings.SESSION_COOKIE_MAX_AGE if settings.SESSION_COOKIE_MAX_AGE > 0 else None
    else:
        max_age = settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60
    response.set_cookie(
        key=settings.SESSION_COOKIE_NAME,
        value=token,
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE or settings.is_production,
        samesite=settings.SESSION_COOKIE_SAMESITE,
        path=settings.SESSION_COOKIE_PATH,
        max_age=max_age,
    )


def clear_session_cookie(response: Response) -> None:
    """Clear and expire session cookie."""
    response.delete_cookie(
        key=settings.SESSION_COOKIE_NAME,
        path=settings.SESSION_COOKIE_PATH,
        httponly=True,
        secure=settings.SESSION_COOKIE_SECURE or settings.is_production,
        samesite=settings.SESSION_COOKIE_SAMESITE,
    )



def issue_access_token_for_profile(profile: Profile) -> str:
    tv = int(getattr(profile, "token_version", 1) or 1)
    return create_access_token(
        data={
            "sub": profile.user_id,
            "email": profile.email,
            "is_admin": profile.is_admin,
            "tv": tv,
        }
    )


def issue_fresh_access_token_for_profile(db: Session, profile: Profile) -> str:
    """Re-read token_version from DB so JWT `tv` always matches the profile row."""
    db.refresh(profile)
    return issue_access_token_for_profile(profile)


def revoke_profile_sessions(db: Session, profile: Profile, *, reason: str = "logout") -> int:
    profile.token_version = int(getattr(profile, "token_version", 1) or 1) + 1
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile.token_version


def assert_token_version_matches(profile: Profile, payload: dict) -> None:
    expected = int(getattr(profile, "token_version", 1) or 1)
    token_tv = int(payload.get("tv", 1))
    if token_tv != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been signed out. Please sign in again.",
        )


def get_client_ip(request) -> Optional[str]:
    if request is None:
        return None
    ip = resolve_client_ip(request)
    return None if ip == "unknown" else ip


def _otp_hmac_key() -> bytes:
    material = (settings.JWT_SECRET_KEY or settings.SECRET_KEY or "").encode("utf-8")
    return material


def _hash_otp_code(code: str) -> str:
    digest = hmac.new(_otp_hmac_key(), code.strip().encode("utf-8"), hashlib.sha256).hexdigest()
    return f"sha256:{digest}"


def _otp_submission_matches(stored: str, submitted: str) -> bool:
    submitted = submitted.strip()
    if not stored or not submitted:
        return False
    if stored.startswith("sha256:"):
        return hmac.compare_digest(stored, _hash_otp_code(submitted))
    return hmac.compare_digest(stored, submitted)


def assert_login_not_locked(db: Session, email: str) -> None:
    row = db.query(AuthLoginLockout).filter(AuthLoginLockout.email == email).first()
    if not row or not row.locked_until:
        return
    locked_until = row.locked_until
    if locked_until.tzinfo is None:
        locked_until = locked_until.replace(tzinfo=timezone.utc)
    if locked_until <= _utcnow():
        row.failed_attempts = 0
        row.locked_until = None
        db.commit()
        return
    remaining = int((locked_until - _utcnow()).total_seconds())
    minutes = max(1, (remaining + 59) // 60)
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=f"Too many failed sign-in attempts. Try again in about {minutes} minute(s).",
    )


def record_failed_login(db: Session, email: str, *, ip_address: Optional[str] = None) -> None:
    row = db.query(AuthLoginLockout).filter(AuthLoginLockout.email == email).first()
    if not row:
        row = AuthLoginLockout(email=email, failed_attempts=0)
        db.add(row)
    row.failed_attempts = int(row.failed_attempts or 0) + 1
    row.updated_at = _utcnow()
    if row.failed_attempts >= settings.LOGIN_MAX_FAILED_ATTEMPTS:
        row.locked_until = _utcnow() + timedelta(minutes=settings.LOGIN_LOCKOUT_MINUTES)
        db.add(
            SystemLog(
                user_id=None,
                action="login_lockout",
                details=f"email={email} attempts={row.failed_attempts}",
                ip_address=ip_address,
            )
        )
    db.commit()


def clear_login_lockout(db: Session, email: str) -> None:
    row = db.query(AuthLoginLockout).filter(AuthLoginLockout.email == email).first()
    if not row:
        return
    row.failed_attempts = 0
    row.locked_until = None
    row.updated_at = _utcnow()
    db.commit()


def _otp_sent_at(record: OTPVerification) -> datetime:
    ts = record.last_sent_at or record.created_at
    if ts is None:
        return _utcnow()
    if ts.tzinfo is None:
        return ts.replace(tzinfo=timezone.utc)
    return ts


def assert_otp_active(record: OTPVerification) -> None:
    if record.otp_used_at is not None:
        raise HTTPException(status_code=400, detail="This verification code was already used. Request a new code.")
    sent_at = _otp_sent_at(record)
    expires = sent_at + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    if _utcnow() > expires:
        raise HTTPException(
            status_code=400,
            detail="Verification code has expired. Please request a new code.",
        )


def assert_otp_resend_allowed(record: OTPVerification) -> None:
    sent_at = _otp_sent_at(record)
    cooldown = timedelta(seconds=settings.OTP_RESEND_COOLDOWN_SECONDS)
    if _utcnow() < sent_at + cooldown:
        wait = int((sent_at + cooldown - _utcnow()).total_seconds())
        raise HTTPException(
            status_code=429,
            detail=f"Please wait {max(1, wait)} seconds before requesting another code.",
        )


def rotate_otp_code(
    record: OTPVerification,
    *,
    purpose: str,
    otp_code: Optional[str] = None,
) -> str:
    code = otp_code or f"{secrets.randbelow(900000) + 100000:06d}"
    record.otp_code = _hash_otp_code(code)
    record.otp_purpose = purpose
    record.is_verified = False
    record.otp_used_at = None
    record.verify_fail_count = 0
    record.last_sent_at = _utcnow()
    return code


def record_otp_verify_failure(db: Session, record: OTPVerification) -> None:
    record.verify_fail_count = int(record.verify_fail_count or 0) + 1
    db.commit()
    if record.verify_fail_count >= settings.OTP_MAX_VERIFY_ATTEMPTS:
        record.otp_code = ""
        db.commit()
        raise HTTPException(
            status_code=429,
            detail="Too many incorrect codes. Request a new verification code.",
        )


def consume_otp(record: OTPVerification) -> None:
    record.otp_used_at = _utcnow()
    record.is_verified = True
    record.otp_code = ""


def validate_otp_submission(db: Session, record: Optional[OTPVerification], submitted: str) -> OTPVerification:
    if not record or not record.otp_code:
        raise HTTPException(status_code=400, detail="Invalid or expired OTP code! Please check your email.")
    assert_otp_active(record)
    if not _otp_submission_matches(record.otp_code, submitted):
        record_otp_verify_failure(db, record)
        raise HTTPException(status_code=400, detail="Invalid or expired OTP code! Please check your email.")
    return record
