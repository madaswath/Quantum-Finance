import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.models.user import Profile

security = HTTPBearer(auto_error=False)


def _profile_to_user(profile: Profile) -> dict:
    return {
        "user_id": profile.user_id,
        "email": profile.email,
        "name": profile.name,
        "is_admin": profile.is_admin,
    }


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> dict:
    """
    Resolve the authenticated PocketFi user from the Bearer token.
    Token must be a known profile user_id (e.g. user_12345678).
  """
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated. Please sign in.",
        )

    token = credentials.credentials.strip()
    if not token or token == "dev_token_pocketfi":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated. Please sign in.",
        )

    if token.startswith("user_"):
        profile = db.query(Profile).filter(Profile.user_id == token).first()
        if not profile:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired session. Please sign in again.",
            )
        return _profile_to_user(profile)

    if "@" in token:
        profile = db.query(Profile).filter(Profile.email == token.lower().strip()).first()
        if not profile:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired session. Please sign in again.",
            )
        return _profile_to_user(profile)

    if token.count(".") == 2:
        try:
            payload = jwt.decode(token, options={"verify_signature": False})
            email = (
                payload.get("email")
                or payload.get("primary_email")
                or (payload.get("email_addresses") or [{}])[0].get("email_address")
            )
            user_id = payload.get("sub")
            profile = None
            if email:
                profile = db.query(Profile).filter(Profile.email == str(email).lower().strip()).first()
            if not profile and user_id:
                profile = db.query(Profile).filter(Profile.user_id == user_id).first()
            if profile:
                return _profile_to_user(profile)
        except Exception:
            pass

    raise HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired session. Please sign in again.",
    )
