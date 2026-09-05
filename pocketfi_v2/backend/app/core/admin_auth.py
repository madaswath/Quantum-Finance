from fastapi import HTTPException

ADMIN_EMAILS = {"support@pocketfi.in", "madaswath@gmail.com"}


def check_admin(user: dict) -> None:
    email = user.get("email", "").lower().strip()
    is_admin = user.get("is_admin", False) or email in ADMIN_EMAILS
    if not is_admin:
        raise HTTPException(status_code=403, detail="Admin privileges required")
