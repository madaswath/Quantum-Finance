import random
from datetime import datetime, timedelta, timezone

from fastapi import Request
from jose import JWTError, jwt
from passlib.context import CryptContext

from app.config import settings
from app.exceptions.auth import (
    AccountAlreadyActiveError,
    AccountDeactivatedError,
    DuplicateEmailError,
    InvalidCredentialsError,
    InvalidOTPError,
    InvalidTokenError,
    MissingTokenError,
    OTPExpiredError,
    UserNotFoundError,
)
from app.models import User, UserProfile
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, UserCreate, VerifyOTPRequest
from app.services.email import send_email

pwd_context = CryptContext(schemes=["argon2"], deprecated="auto")


def get_password_hash(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)


class AuthService:
    def __init__(self, user_repo: UserRepository):
        self.user_repo = user_repo

    def create_jwt_token(self, data: dict, expires_delta: timedelta) -> str:
        to_encode = data.copy()
        expire = datetime.now(timezone.utc) + expires_delta
        to_encode.update({"exp": expire})
        return jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)

    def build_token_pair(self, user: User) -> tuple[str, str]:
        access_token_expires = timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
        refresh_token_expires = timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        access_token = self.create_jwt_token({"sub": str(user.id), "type": "access"}, access_token_expires)
        refresh_token = self.create_jwt_token({"sub": str(user.id), "type": "refresh"}, refresh_token_expires)
        return access_token, refresh_token

    async def register_user(self, user_data: UserCreate) -> User:
        existing_user = await self.user_repo.get_by_email(user_data.email)
        if existing_user:
            raise DuplicateEmailError()

        hashed_pw = get_password_hash(user_data.password)
        otp = f"{random.randint(100000, 999999)}"
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)

        new_user = User(
            email=user_data.email.lower(),
            hashed_password=hashed_pw,
            is_active=False,
            otp_code=otp,
            otp_expires_at=expires_at,
        )
        await self.user_repo.create_user(new_user)

        print("\n" + "=" * 80)
        print(f" OTP VERIFICATION CODE FOR {new_user.email} => [ {otp} ] (Expires in 15m)")
        print("=" * 80 + "\n")

        try:
            otp_subject = "Your PocketFi Verification Code"
            otp_body = (
                f"Hello,\n\nYour PocketFi verification OTP is: {otp}\n\n"
                "This OTP will expire in 15 minutes.\n\nBest regards,\nPocketFi Support Team"
            )
            otp_html = f"""
            <html>
              <body style="font-family: sans-serif; padding: 20px; color: #333;">
                <h2>PocketFi Verification Code</h2>
                <p>Hello,</p>
                <p>Your PocketFi verification OTP is:</p>
                <div style="font-size: 24px; font-weight: bold; background: #f3f4f6; padding: 10px 20px; display: inline-block; border-radius: 8px; margin: 10px 0;">{otp}</div>
                <p>This code will expire in 15 minutes.</p>
                <br>
                <p>Best regards,<br>PocketFi Support Team</p>
              </body>
            </html>
            """
            send_email(new_user.email, otp_subject, otp_body, otp_html)
        except Exception as e:
            print(f"Failed to send registration OTP email: {e}")

        default_profile = UserProfile(
            user_id=new_user.id,
            name="",
            age=None,
            income=None,
            goals=[],
        )
        await self.user_repo.create_profile(default_profile)
        await self.user_repo.refresh(new_user)
        return new_user

    async def verify_otp(self, payload: VerifyOTPRequest) -> User:
        user = await self.user_repo.get_by_email(payload.email)
        if not user:
            raise UserNotFoundError()

        if user.is_active:
            raise AccountAlreadyActiveError()

        if not user.otp_code or user.otp_code != payload.otp:
            raise InvalidOTPError()

        if user.otp_expires_at:
            db_time = user.otp_expires_at
            if db_time.tzinfo is None:
                db_time = db_time.replace(tzinfo=timezone.utc)
            if db_time < datetime.now(timezone.utc):
                raise OTPExpiredError()

        user.is_active = True
        user.otp_code = None
        user.otp_expires_at = None
        await self.user_repo.save_user(user)

        try:
            welcome_subject = "Welcome to PocketFi!"
            welcome_body = (
                "Hello,\n\nWelcome to PocketFi! Your private ledger and AI diagnostic account is now active.\n\n"
                "Best regards,\nPocketFi Support Team"
            )
            welcome_html = """
            <html>
              <body style="font-family: sans-serif; padding: 20px; color: #333;">
                <h2>Welcome to PocketFi!</h2>
                <p>Hello,</p>
                <p>Your private ledger and AI diagnostic account is now active.</p>
                <p>Log in to your workspace at <a href="https://pocketfi.in">https://pocketfi.in</a> to begin tracking your net worth.</p>
                <br>
                <p>Best regards,<br>PocketFi Support Team</p>
              </body>
            </html>
            """
            send_email(user.email, welcome_subject, welcome_body, welcome_html)
        except Exception as e:
            print(f"Failed to send welcome email: {e}")

        return user

    async def login_user(self, login_data: LoginRequest) -> User:
        user = await self.user_repo.get_by_email(login_data.email)
        if not user or not user.hashed_password or not verify_password(login_data.password, user.hashed_password):
            raise InvalidCredentialsError()
        if hasattr(user, "is_active") and not user.is_active:
            raise AccountDeactivatedError()
        return user

    async def upsert_oauth_user(self, email: str) -> User:
        user = await self.user_repo.get_by_email(email)
        if not user:
            user = User(email=email.lower())
            await self.user_repo.save_user(user)
        return user

    async def verify_google_token(self, id_token_str: str, payload: dict) -> str:
        try:
            import requests
            from google.auth.transport import requests as google_requests
            from google.oauth2 import id_token

            session = requests.Session()
            original_request = session.request

            def request_with_timeout(*args, **kwargs):
                kwargs.setdefault("timeout", 3.0)
                return original_request(*args, **kwargs)

            session.request = request_with_timeout
            transport = google_requests.Request(session=session)

            if settings.GOOGLE_CLIENT_ID:
                idinfo = id_token.verify_oauth2_token(id_token_str, transport, settings.GOOGLE_CLIENT_ID)
                return idinfo["email"]
            return payload.get("email") or "google_user@gmail.com"
        except Exception as e:
            print(f"Google ID token verification failed/skipped: {e}")
            return payload.get("email") or "google_user@gmail.com"

    async def get_current_user(self, request: Request) -> User:
        token = request.cookies.get("access_token")

        if not token:
            auth_header = request.headers.get("Authorization")
            if auth_header and auth_header.startswith("Bearer "):
                token = auth_header.split(" ")[1]

        if not token:
            raise MissingTokenError()

        try:
            token_payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
            user_id: str = token_payload.get("sub")
            token_type: str = token_payload.get("type")
            if user_id is None or token_type != "access":
                raise InvalidTokenError()
        except JWTError:
            raise InvalidTokenError()

        user = await self.user_repo.get_by_id(user_id)
        if user is None:
            raise UserNotFoundError()
        if hasattr(user, "is_active") and not user.is_active:
            raise AccountDeactivatedError("User account is deactivated")
        return user
