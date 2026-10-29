import secrets
from fastapi import APIRouter, Depends, HTTPException, status, Body, Request, Response
from pydantic import BaseModel
from typing import Dict, Any, Literal
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    clerk_email_is_verified,
    extract_clerk_jwt_email,
    fetch_clerk_user_email,
    get_current_user,
    verify_clerk_token,
)
from app.core.password import hash_password, verify_password, is_legacy_plaintext
from app.models.user import Profile, OTPVerification, DeletedEmail
from app.services.auth_security_service import (
    issue_access_token_for_profile,
    issue_fresh_access_token_for_profile,
    revoke_profile_sessions,
    set_session_cookie,
    clear_session_cookie,
    assert_login_not_locked,
    record_failed_login,
    clear_login_lockout,
    get_client_ip,
    rotate_otp_code,
    validate_otp_submission,
    consume_otp,
    assert_otp_resend_allowed,
)
from app.schemas.user import ProfileResponse, ProfileUpdate, OnboardingStateUpdate
from app.services.erasure_service import erase_user_data
from app.services.email import send_email
from app.services.billing_pricing_service import ensure_login_upgrade_notification, start_wealth_trial
from app.services.onboarding_service import get_onboarding_state, update_onboarding_state
from app.services.privacy_service import (
    default_preferences,
    dump_preferences,
    public_policy,
    read_preferences,
)

router = APIRouter(prefix="/auth", tags=["Authentication & User Sync"])


def _post_login_billing_hooks(db: Session, user_id: str, *, is_new_user: bool = False) -> None:
    if is_new_user:
        try:
            start_wealth_trial(db, user_id)
        except ValueError:
            pass
    try:
        ensure_login_upgrade_notification(db, user_id)
    except Exception:
        pass
    try:
        from app.services.ingestion.recategorize_stored import recategorize_stored_transactions

        recategorize_stored_transactions(db, user_id)
    except Exception:
        db.rollback()

def is_admin_email(email: str) -> bool:
    return normalize_email(email) in settings.admin_emails_set


def normalize_email(email: str) -> str:
    return email.lower().strip()


def is_email_deleted(db: Session, email: str) -> bool:
    from app.services.privacy_service import email_hash

    normalized = normalize_email(email)
    return (
        db.query(DeletedEmail)
        .filter(DeletedEmail.email.in_([normalized, email_hash(normalized)]))
        .first()
        is not None
    )


def clear_deleted_email(db: Session, email: str) -> None:
    from app.services.privacy_service import email_hash

    normalized = normalize_email(email)
    db.query(DeletedEmail).filter(DeletedEmail.email.in_([normalized, email_hash(normalized)])).delete(
        synchronize_session=False
    )


def _upsert_otp_record(
    db: Session,
    *,
    email: str,
    username: str,
    password_hash: str,
    purpose: str,
) -> tuple[OTPVerification, str]:
    otp_record = db.query(OTPVerification).filter(OTPVerification.email == email).first()
    if not otp_record:
        otp_record = OTPVerification(
            email=email,
            username=username,
            password_hash=password_hash,
            otp_code="000000",
            is_verified=False,
        )
        db.add(otp_record)
        db.flush()
    else:
        otp_record.username = username
        otp_record.password_hash = password_hash
    if purpose == "signup":
        otp_record.privacy_policy_accepted = True
        otp_record.data_sharing_accepted = True
    otp_code = rotate_otp_code(otp_record, purpose=purpose)
    return otp_record, otp_code


def verify_user_password(db: Session, clean_email: str, password: str, profile: Profile) -> bool:
    if profile.password_hash:
        if verify_password(password, profile.password_hash):
            return True
        if is_legacy_plaintext(profile.password_hash, password):
            profile.password_hash = hash_password(password)
            db.commit()
            return True

    otp_record = db.query(OTPVerification).filter(
        OTPVerification.email == clean_email,
        OTPVerification.is_verified == True,
    ).first()
    if otp_record and otp_record.password_hash:
        if verify_password(password, otp_record.password_hash):
            profile.password_hash = otp_record.password_hash
            db.commit()
            return True
        if is_legacy_plaintext(otp_record.password_hash, password):
            hashed = hash_password(password)
            otp_record.password_hash = hashed
            profile.password_hash = hashed
            db.commit()
            return True
    return False


class SignupRequest(BaseModel):
    username: str
    email: str
    password: str
    confirm_password: str
    accept_privacy_policy: bool = False
    accept_data_sharing: bool = False


class LoginRequest(BaseModel):
    email: str
    password: str


class VerifyOTPRequest(BaseModel):
    email: str
    otp_code: str


class ForgotPasswordRequest(BaseModel):
    email: str


class ResetPasswordRequest(BaseModel):
    email: str
    otp_code: str
    password: str
    confirm_password: str


class ResendOTPRequest(BaseModel):
    email: str
    purpose: Literal["signup", "reset", "reactivate"] = "signup"


@router.post("/signup")
def signup_user(payload: SignupRequest, db: Session = Depends(get_db)):
    if not payload.accept_privacy_policy or not payload.accept_data_sharing:
        raise HTTPException(
            status_code=400,
            detail="Accept the privacy policy and the data-sharing statement to create an account.",
        )
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match! Please verify password and re-enter password.")

    clean_email = normalize_email(payload.email)

    existing_profile = db.query(Profile).filter(Profile.email == clean_email).first()
    if existing_profile:
        raise HTTPException(status_code=400, detail="User with this email address already exists! Please sign in.")

    if is_email_deleted(db, clean_email):
        clear_deleted_email(db, clean_email)

    password_hashed = hash_password(payload.password)
    _, otp_code = _upsert_otp_record(
        db,
        email=clean_email,
        username=payload.username,
        password_hash=password_hashed,
        purpose="signup",
    )

    db.commit()

    email_subject = f"Your PocketFi Verification Code: {otp_code}"
    email_body = (
        f"Hi {payload.username},\n\n"
        f"Thank you for registering with PocketFi!\n\n"
        f"Your 6-Digit Email Verification OTP Code is:\n"
        f"=========================================\n"
        f"               {otp_code}\n"
        f"=========================================\n\n"
        f"Please enter this code in the app to complete your account setup.\n\n"
        f"Best regards,\n"
        f"PocketFi Support Team (support@pocketfi.in)"
    )
    send_email(to_email=clean_email, subject=email_subject, body_text=email_body)

    return {
        "status": "otp_sent",
        "email": clean_email,
        "message": f"Verification OTP code sent to {clean_email} from support@pocketfi.in!",
    }


def extract_clerk_jwt_email(decoded: Dict[str, Any]) -> str | None:
    direct = decoded.get("email") or decoded.get("primary_email")
    if direct:
        return normalize_email(str(direct))

    primary = decoded.get("primary_email_address")
    if isinstance(primary, str) and "@" in primary:
        return normalize_email(primary)
    if isinstance(primary, dict) and primary.get("email_address"):
        return normalize_email(str(primary["email_address"]))

    email_addresses = decoded.get("email_addresses")
    if isinstance(email_addresses, list) and email_addresses:
        first = email_addresses[0]
        if isinstance(first, dict) and first.get("email_address"):
            return normalize_email(str(first["email_address"]))
        if isinstance(first, str):
            return normalize_email(first)

    for key, value in decoded.items():
        if "email" in str(key).lower() and value and isinstance(value, str) and "@" in value:
            return normalize_email(value)
    return None


@router.post("/sso-login")
def sso_login_user(response: Response, payload: Dict[str, Any] = Body(...), db: Session = Depends(get_db)):
    clerk_token = payload.get("clerk_token") or payload.get("token")
    if not clerk_token:
        raise HTTPException(
            status_code=401,
            detail="SSO requires an authenticated provider token. Please complete OAuth or use email/password login.",
        )

    # 1. Cryptographically verify the Clerk token signature, issuer, and expiration
    decoded = verify_clerk_token(clerk_token)
    clerk_user_id = decoded.get("sub")
    if not clerk_user_id:
        raise HTTPException(status_code=401, detail="Invalid SSO token: missing subject (sub) claim.")

    # 2. Extract verified email strictly from token claims or Clerk Backend API
    token_email = extract_clerk_jwt_email(decoded)
    if token_email:
        if not clerk_email_is_verified(decoded):
            raise HTTPException(status_code=401, detail="The SSO email address is not verified.")
        clean_email = token_email
    else:
        clean_email = fetch_clerk_user_email(clerk_user_id)

    if not clean_email or "@" not in clean_email:
        raise HTTPException(
            status_code=401,
            detail="Could not verify an authenticated email address from the SSO provider.",
        )

    clean_email = normalize_email(clean_email)

    if is_email_deleted(db, clean_email):
        raise HTTPException(
            status_code=403,
            detail="This account was deleted. Please sign up again with email and password.",
        )

    token_name = decoded.get("name")
    user_name = token_name.strip() if isinstance(token_name, str) and token_name.strip() else None
    try:
        profile = db.query(Profile).filter(Profile.email == clean_email).first()
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to reach the profile database. Check DATABASE_URL and try again.",
        ) from exc

    if profile and profile.status == "suspended":
        _, otp_code = _upsert_otp_record(
            db,
            email=clean_email,
            username=profile.name,
            password_hash=profile.password_hash or hash_password("placeholder"),
            purpose="reactivate",
        )
        db.commit()

        reactivate_subject = f"PocketFi Account Reactivation Code: {otp_code}"
        reactivate_body = (
            f"Hi {profile.name},\n\n"
            f"Your PocketFi account is currently SUSPENDED.\n\n"
            f"To reactivate your account and log in, please enter the 6-digit Activation OTP code:\n"
            f"=========================================\n"
            f"               {otp_code}\n"
            f"=========================================\n\n"
            f"Best regards,\n"
            f"PocketFi Support Team (support@pocketfi.in)"
        )
        send_email(to_email=clean_email, subject=reactivate_subject, body_text=reactivate_body)

        return {
            "status": "suspended_otp_required",
            "email": clean_email,
            "message": "Account is suspended. A 6-digit reactivation OTP has been sent to your email from support@pocketfi.in.",
        }

    if not profile:
        user_id = f"user_{secrets.randbelow(90000000) + 10000000}"
        profile = Profile(
            user_id=user_id,
            email=clean_email,
            name=user_name or clean_email.split("@")[0],
            type="personal",
            currency="INR",
            is_admin=is_admin_email(clean_email),
            status="active",
            monthly_take_home=None,
            password_hash=hash_password(secrets.token_urlsafe(32)),
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)

    if user_name:
        profile.name = user_name
    profile.is_admin = is_admin_email(clean_email)
    db.commit()
    db.refresh(profile)

    _post_login_billing_hooks(db, profile.user_id)

    token = issue_fresh_access_token_for_profile(db, profile)
    set_session_cookie(response, token)
    return {
        "status": "success",
        "message": "SSO Authentication successful",
        "profile": profile,
    }


@router.post("/login")
def login_user(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    clean_email = normalize_email(payload.email)
    client_ip = get_client_ip(request)

    assert_login_not_locked(db, clean_email)

    if is_email_deleted(db, clean_email):
        raise HTTPException(
            status_code=401,
            detail="This account was deleted. Please sign up again to create a new account.",
        )

    profile = db.query(Profile).filter(Profile.email == clean_email).first()
    if not profile:
        record_failed_login(db, clean_email, ip_address=client_ip)
        raise HTTPException(
            status_code=401,
            detail="Invalid email address or password. Please try again.",
        )

    profile.is_admin = is_admin_email(clean_email)

    if profile.status == "suspended":
        _, otp_code = _upsert_otp_record(
            db,
            email=clean_email,
            username=profile.name,
            password_hash=profile.password_hash or hash_password(payload.password),
            purpose="reactivate",
        )
        db.commit()

        reactivate_subject = f"PocketFi Account Reactivation Code: {otp_code}"
        reactivate_body = (
            f"Hi {profile.name},\n\n"
            f"Your PocketFi account is currently SUSPENDED.\n\n"
            f"To reactivate your account and log in, please enter the 6-digit Activation OTP code:\n"
            f"=========================================\n"
            f"               {otp_code}\n"
            f"=========================================\n\n"
            f"Best regards,\n"
            f"PocketFi Support Team (support@pocketfi.in)"
        )
        send_email(to_email=clean_email, subject=reactivate_subject, body_text=reactivate_body)

        return {
            "status": "suspended_otp_required",
            "email": clean_email,
            "message": "Account is suspended. A 6-digit reactivation OTP has been sent to your email from support@pocketfi.in.",
        }

    if not verify_user_password(db, clean_email, payload.password, profile):
        record_failed_login(db, clean_email, ip_address=client_ip)
        raise HTTPException(status_code=401, detail="Invalid email address or password. Please try again.")

    clear_login_lockout(db, clean_email)
    db.commit()

    _post_login_billing_hooks(db, profile.user_id)

    token = issue_fresh_access_token_for_profile(db, profile)
    set_session_cookie(response, token)
    return {
        "status": "active",
        "message": "Login successful!",
        "profile": profile,
    }


@router.post("/session/refresh")
def refresh_session(
    response: Response,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Issue a new JWT with the current token_version (extends session without bumping tv)."""
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if not profile:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User account not found.")
    token = issue_fresh_access_token_for_profile(db, profile)
    set_session_cookie(response, token)
    return {"status": "refreshed"}


@router.post("/logout")
def logout_user(
    response: Response,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if profile:
        revoke_profile_sessions(db, profile, reason="logout")
    clear_session_cookie(response)
    return {"status": "logged_out", "message": "Signed out successfully."}


class PrivacyUpdate(BaseModel):
    store_bank_sms: bool | None = None
    store_full_loan_numbers: bool | None = None
    arthur_ledger_context: bool | None = None
    personalized_insights: bool | None = None


@router.get("/privacy")
def read_privacy(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if not profile:
        raise HTTPException(status_code=404, detail="User profile not found.")
    return {"preferences": read_preferences(profile.privacy_preferences), "policy": public_policy()}


@router.patch("/privacy")
def update_privacy(
    payload: PrivacyUpdate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if not profile:
        raise HTTPException(status_code=404, detail="User profile not found.")
    prefs = read_preferences(profile.privacy_preferences)
    for field in ("store_bank_sms", "store_full_loan_numbers", "arthur_ledger_context", "personalized_insights"):
        value = getattr(payload, field)
        if value is not None:
            prefs[field] = value
    if not prefs.get("store_bank_sms"):
        from app.models.finance import Transaction

        db.query(Transaction).filter(Transaction.user_id == profile.user_id, Transaction.raw_sms.isnot(None)).update(
            {Transaction.raw_sms: None},
            synchronize_session=False,
        )
    if not prefs.get("store_full_loan_numbers"):
        from app.models.finance import Liability
        from app.services.privacy_service import mask_loan_account

        for row in db.query(Liability).filter(Liability.user_id == profile.user_id).all():
            row.loan_account_no = mask_loan_account(row.loan_account_no, store_full=False)
    profile.privacy_preferences = dump_preferences(prefs)
    db.commit()
    return {"preferences": read_preferences(profile.privacy_preferences), "policy": public_policy()}


@router.post("/verify-otp")
def verify_otp(payload: VerifyOTPRequest, response: Response, db: Session = Depends(get_db)):
    clean_email = normalize_email(payload.email)
    otp_record = db.query(OTPVerification).filter(OTPVerification.email == clean_email).first()
    validate_otp_submission(db, otp_record, payload.otp_code)
    consume_otp(otp_record)

    profile = db.query(Profile).filter(Profile.email == clean_email).first()
    is_new_user = profile is None
    if not profile:
        user_id = f"user_{secrets.randbelow(90000000) + 10000000}"
        profile = Profile(
            user_id=user_id,
            email=clean_email,
            name=otp_record.username,
            type="personal",
            currency="INR",
            is_admin=is_admin_email(clean_email),
            status="active",
            monthly_take_home=None,
            password_hash=otp_record.password_hash,
            privacy_preferences=dump_preferences(
                default_preferences(
                    accepted=bool(otp_record.privacy_policy_accepted and otp_record.data_sharing_accepted)
                )
            ),
        )
        db.add(profile)
    else:
        profile.status = "active"
        profile.is_admin = is_admin_email(clean_email)
        profile.password_hash = otp_record.password_hash

    clear_deleted_email(db, clean_email)
    db.commit()
    db.refresh(profile)

    _post_login_billing_hooks(db, profile.user_id, is_new_user=is_new_user)

    welcome_subject = "Welcome to PocketFi — Your Fiduciary Financial Operating System!"
    welcome_body = (
        f"Welcome {profile.name} to PocketFi!\n\n"
        f"Your account has been successfully verified and activated.\n\n"
        f"Best regards,\n"
        f"PocketFi Support Team\n"
        f"support@pocketfi.in"
    )
    send_email(to_email=clean_email, subject=welcome_subject, body_text=welcome_body)

    token = issue_fresh_access_token_for_profile(db, profile)
    set_session_cookie(response, token)
    return {
        "status": "success",
        "message": "Account successfully verified! Welcome email sent.",
        "profile": profile,
    }


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    clean_email = normalize_email(payload.email)

    if is_email_deleted(db, clean_email):
        raise HTTPException(
            status_code=404,
            detail="No account found for this email. Please sign up first.",
        )

    profile = db.query(Profile).filter(Profile.email == clean_email).first()
    if not profile:
        raise HTTPException(
            status_code=404,
            detail="No account found for this email. Please sign up first.",
        )

    otp_record = db.query(OTPVerification).filter(OTPVerification.email == clean_email).first()
    if not otp_record:
        otp_record = OTPVerification(
            email=clean_email,
            username=profile.name,
            password_hash=profile.password_hash or hash_password("placeholder"),
            otp_code="000000",
            is_verified=False,
        )
        db.add(otp_record)
        db.flush()
    else:
        otp_record.username = profile.name
    otp_code = rotate_otp_code(otp_record, purpose="reset")

    db.commit()

    email_subject = f"PocketFi Password Reset Code: {otp_code}"
    email_body = (
        f"Hi {profile.name},\n\n"
        f"You requested a password reset for your PocketFi account.\n\n"
        f"Your 6-Digit Password Reset OTP Code is:\n"
        f"=========================================\n"
        f"               {otp_code}\n"
        f"=========================================\n\n"
        f"If you did not request this, please ignore this email.\n\n"
        f"Best regards,\n"
        f"PocketFi Support Team (support@pocketfi.in)"
    )
    send_email(to_email=clean_email, subject=email_subject, body_text=email_body)

    return {
        "status": "otp_sent",
        "email": clean_email,
        "message": f"Password reset OTP sent to {clean_email} from support@pocketfi.in.",
    }


@router.post("/resend-otp")
def resend_otp(payload: ResendOTPRequest, db: Session = Depends(get_db)):
    clean_email = normalize_email(payload.email)
    purpose = payload.purpose

    if purpose == "signup":
        existing_profile = db.query(Profile).filter(Profile.email == clean_email).first()
        if existing_profile:
            raise HTTPException(status_code=400, detail="User with this email address already exists! Please sign in.")
        otp_record = db.query(OTPVerification).filter(OTPVerification.email == clean_email).first()
        if not otp_record:
            raise HTTPException(status_code=404, detail="No pending signup found for this email. Please sign up again.")
        assert_otp_resend_allowed(otp_record)
        otp_code = rotate_otp_code(otp_record, purpose="signup")
        db.commit()
        email_subject = f"Your PocketFi Verification Code: {otp_code}"
        email_body = (
            f"Hi {otp_record.username},\n\n"
            f"Your new 6-Digit Email Verification OTP Code is:\n"
            f"=========================================\n"
            f"               {otp_code}\n"
            f"=========================================\n\n"
            f"Best regards,\n"
            f"PocketFi Support Team (support@pocketfi.in)"
        )
        send_email(to_email=clean_email, subject=email_subject, body_text=email_body)
        return {
            "status": "otp_sent",
            "email": clean_email,
            "message": f"Verification OTP code resent to {clean_email}.",
            "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
        }

    profile = db.query(Profile).filter(Profile.email == clean_email).first()
    if not profile:
        raise HTTPException(status_code=404, detail="No account found for this email.")

    if purpose == "reactivate":
        if profile.status != "suspended":
            raise HTTPException(status_code=400, detail="Account is not suspended.")
        otp_record = db.query(OTPVerification).filter(OTPVerification.email == clean_email).first()
        if not otp_record:
            otp_record = OTPVerification(
                email=clean_email,
                username=profile.name,
                password_hash=profile.password_hash or hash_password("placeholder"),
                otp_code="000000",
                is_verified=False,
            )
            db.add(otp_record)
            db.flush()
        assert_otp_resend_allowed(otp_record)
        otp_code = rotate_otp_code(
            otp_record,
            purpose="reactivate",
        )
        db.commit()
        email_subject = f"PocketFi Account Reactivation Code: {otp_code}"
        email_body = (
            f"Hi {profile.name},\n\n"
            f"Your new 6-digit Activation OTP code is:\n"
            f"=========================================\n"
            f"               {otp_code}\n"
            f"=========================================\n\n"
            f"Best regards,\n"
            f"PocketFi Support Team (support@pocketfi.in)"
        )
        send_email(to_email=clean_email, subject=email_subject, body_text=email_body)
        return {
            "status": "otp_sent",
            "email": clean_email,
            "message": "Reactivation code resent to your email.",
            "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
        }

    if purpose == "reset":
        otp_record = db.query(OTPVerification).filter(OTPVerification.email == clean_email).first()
        if not otp_record:
            otp_record = OTPVerification(
                email=clean_email,
                username=profile.name,
                password_hash=profile.password_hash or hash_password("placeholder"),
                otp_code="000000",
                is_verified=False,
            )
            db.add(otp_record)
            db.flush()
        assert_otp_resend_allowed(otp_record)
        otp_code = rotate_otp_code(otp_record, purpose="reset")
        db.commit()
        email_subject = f"PocketFi Password Reset Code: {otp_code}"
        email_body = (
            f"Hi {profile.name},\n\n"
            f"Your new 6-Digit Password Reset OTP Code is:\n"
            f"=========================================\n"
            f"               {otp_code}\n"
            f"=========================================\n\n"
            f"Best regards,\n"
            f"PocketFi Support Team (support@pocketfi.in)"
        )
        send_email(to_email=clean_email, subject=email_subject, body_text=email_body)
        return {
            "status": "otp_sent",
            "email": clean_email,
            "message": f"Password reset OTP resent to {clean_email}.",
            "resend_cooldown_seconds": settings.OTP_RESEND_COOLDOWN_SECONDS,
        }

    raise HTTPException(status_code=400, detail="Invalid OTP resend purpose.")


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, response: Response, db: Session = Depends(get_db)):
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match! Please verify and re-enter.")

    clean_email = normalize_email(payload.email)
    otp_record = db.query(OTPVerification).filter(OTPVerification.email == clean_email).first()
    validate_otp_submission(db, otp_record, payload.otp_code)

    profile = db.query(Profile).filter(Profile.email == clean_email).first()
    if not profile:
        raise HTTPException(status_code=404, detail="No account found for this email.")

    password_hashed = hash_password(payload.password)
    profile.password_hash = password_hashed
    profile.status = "active"
    profile.is_admin = is_admin_email(clean_email)
    otp_record.password_hash = password_hashed
    consume_otp(otp_record)
    revoke_profile_sessions(db, profile, reason="password_reset")
    db.refresh(profile)

    token = issue_fresh_access_token_for_profile(db, profile)
    set_session_cookie(response, token)
    return {
        "status": "success",
        "message": "Password reset successful! You can now sign in with your new password.",
        "profile": profile,
    }


@router.post("/suspend-account")
def suspend_current_user(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if profile:
        profile.status = "suspended"
        revoke_profile_sessions(db, profile, reason="suspend")
        db.commit()
    return {
        "status": "suspended",
        "message": "Your account has been suspended. You will be required to verify via OTP on your next login to reactivate.",
    }


@router.delete("/delete-account")
def delete_current_user_account(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")

    clean_email = normalize_email(profile.email)
    erase_user_data(db, user_id, clean_email)
    db.commit()

    return {
        "status": "deleted",
        "message": "Your account and all associated financial data have been deleted successfully.",
    }


@router.post("/sync-profile", response_model=ProfileResponse)
def sync_user_profile(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    email = normalize_email(current_user["email"])
    name = current_user["name"]

    if is_email_deleted(db, email):
        raise HTTPException(status_code=403, detail="Account deleted.")

    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        profile = Profile(
            user_id=user_id,
            email=email,
            name=name,
            type="personal",
            currency="INR",
            is_admin=is_admin_email(email),
            status="active",
            monthly_take_home=None,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    else:
        profile.is_admin = is_admin_email(email)
        db.commit()

    return profile


@router.get("/me", response_model=ProfileResponse)
def get_current_profile(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found. Please sign in again.")
    profile.is_admin = is_admin_email(profile.email)
    db.commit()
    return profile


@router.put("/profile", response_model=ProfileResponse)
def update_user_profile(
    payload: ProfileUpdate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found.")

    if payload.name is not None:
        profile.name = payload.name
    if payload.dob is not None:
        profile.dob = payload.dob
    if payload.place is not None:
        profile.place = payload.place
    if payload.occupation is not None:
        profile.occupation = payload.occupation
    if payload.organisation is not None:
        profile.organisation = payload.organisation
    if "monthly_take_home" in payload.model_fields_set:
        profile.monthly_take_home = None if payload.monthly_take_home is None else float(payload.monthly_take_home)
    if payload.planned_retirement_age is not None:
        profile.planned_retirement_age = float(payload.planned_retirement_age)
    if payload.onboarding_completed is not None:
        profile.onboarding_completed = payload.onboarding_completed
        if payload.onboarding_completed and not profile.onboarding_completed_at:
            from datetime import datetime, timezone

            profile.onboarding_completed_at = datetime.now(timezone.utc)
            state = update_onboarding_state(
                profile,
                {
                    "current_step": 4,
                    "steps_completed": {
                        "profile": True,
                        "accounts": True,
                        "snapshot": True,
                        "tour": True,
                    },
                },
            )
            _ = state

    profile.is_admin = is_admin_email(profile.email)
    db.commit()
    db.refresh(profile)
    return profile


@router.get("/onboarding-state")
def read_onboarding_state(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found.")
    return get_onboarding_state(profile)


@router.patch("/onboarding-state")
def patch_onboarding_state(
    payload: OnboardingStateUpdate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = db.query(Profile).filter(Profile.user_id == current_user["user_id"]).first()
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found.")

    patch = payload.model_dump(exclude_unset=True)
    state = update_onboarding_state(profile, patch)
    if state["completion_percentage"] >= 100 and not profile.onboarding_completed:
        from datetime import datetime, timezone

        profile.onboarding_completed = True
        profile.onboarding_completed_at = datetime.now(timezone.utc)

    db.commit()
    db.refresh(profile)
    return get_onboarding_state(profile)
