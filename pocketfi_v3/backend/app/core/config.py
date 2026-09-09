from pathlib import Path
from typing import Set
from pydantic_settings import BaseSettings, SettingsConfigDict

# pocketfi_v3 root directory
_POCKETFI_V3_ROOT = Path(__file__).resolve().parents[3]


def _resolve_env_file() -> str | None:
    for candidate in (
        _POCKETFI_V3_ROOT / ".env",
        Path.cwd() / ".env",
        Path.cwd().parent / ".env",
    ):
        if candidate.is_file():
            return str(candidate)
    return None


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_resolve_env_file(),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    PROJECT_NAME: str = "PocketFi API"
    VERSION: str = "3.0.0"
    API_V1_STR: str = "/api/v1"
    ENVIRONMENT: str = "development"

    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/postgres"
    REDIS_URL: str = "redis://localhost:6379/0"

    SECRET_KEY: str = "pocketfi_v3_jwt_signing_secret_key_change_in_production"
    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    CLERK_PUBLISHABLE_KEY: str = ""
    CLERK_SECRET_KEY: str = ""
    CLERK_JWKS_URL: str = ""
    CLERK_ISSUER: str = ""
    CLERK_AUDIENCE: str = ""

    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "openai/gpt-oss-120b"

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    RAZORPAY_MODE: str = "test"
    FRONTEND_URL: str = "http://localhost:3000"
    API_PUBLIC_URL: str = "http://localhost:8000/api/v1"

    ADMIN_EMAILS: str = "support@pocketfi.in,madaswath@gmail.com"

    # Edge Security & Limits
    MAX_REQUEST_BODY_BYTES: int = 10 * 1024 * 1024  # 10 MB
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 120

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() in ("production", "prod")

    @property
    def admin_emails_set(self) -> Set[str]:
        return {e.strip().lower() for e in self.ADMIN_EMAILS.split(",") if e.strip()}

    def model_post_init(self, __context) -> None:
        if self.JWT_SECRET_KEY and (not self.SECRET_KEY or self.SECRET_KEY.startswith("pocketfi_")):
            self.SECRET_KEY = self.JWT_SECRET_KEY
        self.RAZORPAY_KEY_ID = (self.RAZORPAY_KEY_ID or "").strip()
        self.RAZORPAY_KEY_SECRET = (self.RAZORPAY_KEY_SECRET or "").strip()
        self.RAZORPAY_WEBHOOK_SECRET = (self.RAZORPAY_WEBHOOK_SECRET or "").strip()

    def validate_production_security(self) -> None:
        """Validate security invariants before serving traffic in production."""
        if self.is_production:
            effective = self.JWT_SECRET_KEY or self.SECRET_KEY
            if not effective or effective.startswith("pocketfi_") or len(effective) < 32:
                raise RuntimeError(
                    "FATAL SECURITY CONFIGURATION ERROR: A strong SECRET_KEY (min 32 characters, non-default) "
                    "MUST be provided in production via environment variables."
                )
            if (self.CLERK_PUBLISHABLE_KEY or self.CLERK_SECRET_KEY) and not self.CLERK_ISSUER:
                # Require explicit CLERK_ISSUER in production to enforce strict tenant binding
                raise RuntimeError(
                    "FATAL SECURITY CONFIGURATION ERROR: CLERK_ISSUER must be explicitly configured in production "
                    "to enforce strict tenant isolation and issuer validation."
                )



settings = Settings()
settings.validate_production_security()


def payments_enabled() -> bool:
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)

