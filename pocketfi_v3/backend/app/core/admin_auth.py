from fastapi import HTTPException
from app.core.config import settings


def check_admin(user: dict) -> None:
    email = user.get("email", "").lower().strip()
    is_admin = user.get("is_admin", False) or email in settings.admin_emails_set
    if not is_admin:
        raise HTTPException(status_code=403, detail="Admin privileges required")
