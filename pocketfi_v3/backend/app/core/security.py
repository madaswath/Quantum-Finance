from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
from urllib.parse import urlparse
import jwt
from fastapi import Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.user import Profile

security = HTTPBearer(auto_error=False)


def create_access_token(
    data: Dict[str, Any],
    expires_delta: Optional[timedelta] = None,
    *,
    session_until_logout: Optional[bool] = None,
) -> str:
    """Create a signed PocketFi JWT. Default: no `exp` until sign-out (revoked via token_version)."""
    to_encode = data.copy()
    now_utc = datetime.now(timezone.utc)
    to_encode["iat"] = now_utc
    until_logout = (
        settings.SESSION_UNTIL_SIGN_OUT if session_until_logout is None else session_until_logout
    )
    if not until_logout:
        expire = now_utc + (
            expires_delta if expires_delta else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        )
        to_encode["exp"] = expire
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.JWT_ALGORITHM)


def decode_access_token(token: str) -> Dict[str, Any]:
    """Decode and verify a signed PocketFi JWT token."""
    until_logout = settings.SESSION_UNTIL_SIGN_OUT
    options: Dict[str, Any] = {"verify_signature": True, "require": ["sub"]}
    if not until_logout:
        options["require"].append("exp")
    return jwt.decode(
        token,
        settings.SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
        options=options,
        verify_exp=True,
        leeway=30,
    )


def _profile_to_user(profile: Profile) -> dict:
    is_admin = profile.is_admin or profile.email.lower().strip() in settings.admin_emails_set
    return {
        "user_id": profile.user_id,
        "email": profile.email,
        "name": profile.name,
        "is_admin": is_admin,
    }


def _frontend_api_host_from_publishable_key() -> Optional[str]:
    """Clerk pk_live_/pk_test_ embeds the Frontend API hostname (e.g. clerk.pocketfi.in)."""
    if not settings.CLERK_PUBLISHABLE_KEY or "_" not in settings.CLERK_PUBLISHABLE_KEY:
        return None
    import base64

    try:
        parts = settings.CLERK_PUBLISHABLE_KEY.split("_")
        if len(parts) < 3:
            return None
        raw = parts[2]
        padded = raw + "=" * (-len(raw) % 4)
        return base64.b64decode(padded).decode("utf-8").rstrip("$")
    except Exception:
        return None


def _resolve_clerk_jwks_url() -> Optional[str]:
    """Derive JWKS URL from explicit config, publishable key (FAPI), or issuer."""
    if settings.CLERK_JWKS_URL:
        return settings.CLERK_JWKS_URL
    fapi_host = _frontend_api_host_from_publishable_key()
    if fapi_host:
        return f"https://{fapi_host}/.well-known/jwks.json"
    if settings.CLERK_ISSUER:
        return f"{settings.CLERK_ISSUER.rstrip('/')}/.well-known/jwks.json"
    return None


def _allowed_clerk_issuers() -> list[str]:
    """JWT iss may be custom FAPI (clerk.pocketfi.in) or *.clerk.accounts.dev — allow both."""
    issuers: list[str] = []
    if settings.CLERK_ISSUER:
        issuers.append(settings.CLERK_ISSUER.rstrip("/"))
    fapi_host = _frontend_api_host_from_publishable_key()
    if fapi_host:
        issuers.append(f"https://{fapi_host}")
    # de-dupe preserving order
    seen: set[str] = set()
    out: list[str] = []
    for iss in issuers:
        if iss not in seen:
            seen.add(iss)
            out.append(iss)
    return out


def verify_clerk_token(token: str) -> Dict[str, Any]:
    """
    Verify Clerk session token against Clerk JWKS with cryptographic signature,
    issuer validation, audience validation, and expiration checks.
    """
    jwks_url = _resolve_clerk_jwks_url()
    if not jwks_url:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Clerk SSO verification is unconfigured. Set CLERK_JWKS_URL or CLERK_PUBLISHABLE_KEY.",
        )

    try:
        jwks_client = jwt.PyJWKClient(jwks_url)
        signing_key = jwks_client.get_signing_key_from_jwt(token)
        decode_kwargs: Dict[str, Any] = {
            "algorithms": ["RS256"],
            "options": {
                "verify_signature": True,
                "verify_iss": False,
                "require": ["sub", "exp"],
            },
        }
        if settings.CLERK_AUDIENCE:
            decode_kwargs["audience"] = settings.CLERK_AUDIENCE

        decoded = jwt.decode(token, signing_key.key, **decode_kwargs)
        token_iss = (decoded.get("iss") or "").rstrip("/")
        allowed = _allowed_clerk_issuers()
        if allowed and token_iss not in allowed:
            jwks_origin = ""
            try:
                parsed = urlparse(jwks_url)
                if parsed.scheme and parsed.netloc:
                    jwks_origin = f"{parsed.scheme}://{parsed.netloc}".rstrip("/")
            except Exception:
                jwks_origin = ""
            if not jwks_origin or token_iss != jwks_origin:
                raise jwt.InvalidIssuerError(
                    f"Token issuer {token_iss!r} not in allowed issuers (check CLERK_ISSUER vs custom FAPI domain)."
                )
        return decoded
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="SSO session token has expired. Please sign in again.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid or unverified SSO session token: {str(exc)}",
        )


def _clerk_email_verification_is_verified(email_entry: Dict[str, Any]) -> bool:
    """True when Clerk Backend API marks the email address as verified."""
    verification = email_entry.get("verification") or {}
    if not isinstance(verification, dict):
        return False
    status_value = str(verification.get("status") or "").strip().lower()
    return status_value == "verified"


def fetch_clerk_user_email(clerk_user_id: str) -> Optional[str]:
    """Fetch primary email from Clerk Backend API (may be unverified)."""
    if not settings.CLERK_SECRET_KEY:
        return None
    import httpx
    try:
        url = f"https://api.clerk.com/v1/users/{clerk_user_id}"
        resp = httpx.get(
            url,
            headers={"Authorization": f"Bearer {settings.CLERK_SECRET_KEY}"},
            timeout=10.0,
        )
        if resp.status_code == 200:
            user_data = resp.json()
            primary_id = user_data.get("primary_email_address_id")
            for em in user_data.get("email_addresses", []):
                if em.get("id") == primary_id or not primary_id:
                    return em.get("email_address", "").lower().strip()
    except Exception:
        pass
    return None


def fetch_clerk_user_verified_email(clerk_user_id: str) -> Optional[str]:
    """Fetch primary email from Clerk Backend API only if verification.status == verified."""
    if not settings.CLERK_SECRET_KEY:
        return None
    import httpx
    try:
        url = f"https://api.clerk.com/v1/users/{clerk_user_id}"
        resp = httpx.get(
            url,
            headers={"Authorization": f"Bearer {settings.CLERK_SECRET_KEY}"},
            timeout=10.0,
        )
        if resp.status_code == 200:
            user_data = resp.json()
            primary_id = user_data.get("primary_email_address_id")
            for em in user_data.get("email_addresses", []):
                if em.get("id") == primary_id or not primary_id:
                    if not _clerk_email_verification_is_verified(em):
                        return None
                    email = (em.get("email_address") or "").lower().strip()
                    return email or None
    except Exception:
        pass
    return None


def clerk_jwt_email_is_verified(decoded: Dict[str, Any]) -> bool:
    """True when the Clerk JWT asserts the email is verified."""
    claim = decoded.get("email_verified")
    if claim is True:
        return True
    if isinstance(claim, str) and claim.strip().lower() in {"true", "1", "yes"}:
        return True
    return False


def extract_clerk_jwt_email(decoded: Dict[str, Any]) -> Optional[str]:
    """Extract authenticated email from verified Clerk JWT claims."""
    direct = decoded.get("email") or decoded.get("primary_email")
    if direct:
        return str(direct).lower().strip()

    primary = decoded.get("primary_email_address")
    if isinstance(primary, str) and "@" in primary:
        return primary.lower().strip()
    if isinstance(primary, dict) and primary.get("email_address"):
        return str(primary["email_address"]).lower().strip()

    email_addresses = decoded.get("email_addresses")
    if isinstance(email_addresses, list) and email_addresses:
        first = email_addresses[0]
        if isinstance(first, dict) and first.get("email_address"):
            return str(first["email_address"]).lower().strip()
        if isinstance(first, str):
            return first.lower().strip()

    for key, value in decoded.items():
        if "email" in str(key).lower() and value and isinstance(value, str) and "@" in value:
            return value.lower().strip()
    return None


def _assert_token_version_matches(profile: Profile, payload: Dict[str, Any]) -> None:
    expected = int(getattr(profile, "token_version", 1) or 1)
    token_tv = int(payload.get("tv", 1))
    if token_tv != expected:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been signed out. Please sign in again.",
        )


def get_current_user(
    request: Request = None,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: Session = Depends(get_db),
) -> dict:
    """
    Resolve the authenticated PocketFi user strictly from a verified JWT.
    Supports either Authorization: Bearer header OR HttpOnly session cookie.
    Raw emails, raw user_ids, and unsigned tokens are strictly rejected.
    """
    token = None
    if credentials and credentials.credentials:
        token = credentials.credentials.strip()
    elif request and request.cookies:
        token = request.cookies.get(settings.SESSION_COOKIE_NAME)
        if token:
            token = token.strip()

    if not token or token == "dev_token_pocketfi":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated. Please sign in.",
        )

    profile = None
    pocketfi_payload: Optional[Dict[str, Any]] = None

    # 1. Verify standard PocketFi signed JWT
    try:
        pocketfi_payload = decode_access_token(token)
        sub = pocketfi_payload.get("sub")
        email = pocketfi_payload.get("email")
        if sub:
            profile = db.query(Profile).filter(Profile.user_id == sub).first()
        if not profile and email:
            profile = db.query(Profile).filter(Profile.email == str(email).lower().strip()).first()
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired. Please sign in again.",
        )
    except jwt.PyJWTError:
        # Clerk session JWTs are accepted only by POST /auth/sso-login, which
        # exchanges them for a PocketFi JWT carrying token_version. Accepting
        # them here bypassed logout and session revocation.
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid session token. PocketFi JWT expected; SSO tokens must use /auth/sso-login.",
        )

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or session revoked. Please sign in again.",
        )

    if pocketfi_payload is not None:
        _assert_token_version_matches(profile, pocketfi_payload)

    if profile.status == "suspended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Account is currently suspended. Please complete OTP reactivation.",
        )

    return _profile_to_user(profile)
