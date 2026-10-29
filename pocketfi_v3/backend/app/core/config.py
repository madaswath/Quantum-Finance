from pathlib import Path
from typing import Set
from pydantic_settings import BaseSettings, SettingsConfigDict

# pocketfi_v3 root directory
_POCKETFI_V3_ROOT = Path(__file__).resolve().parents[3]

# Historical source default — never ship as Settings default; reject in production.
LEGACY_ADMIN_EMAILS_DEFAULT = "support@pocketfi.in,madaswath@gmail.com"


def _resolve_env_file() -> str | None:
    for candidate in (
        _POCKETFI_V3_ROOT / ".env",
        _POCKETFI_V3_ROOT / ".env.local",
        _POCKETFI_V3_ROOT / ".env.production",
        Path.cwd() / ".env",
        Path.cwd() / ".env.local",
        Path.cwd() / ".env.production",
        Path.cwd().parent / ".env",
        Path.cwd().parent / ".env.local",
    ):
        if candidate.is_file():
            return str(candidate)
    return None


def normalize_sync_database_url(db_url: str) -> str:
    """Use psycopg2 (psycopg2-binary) for sync SQLAlchemy; plain postgresql:// may pick psycopg v3."""
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)
    if db_url.startswith("postgresql+asyncpg://"):
        db_url = db_url.replace("postgresql+asyncpg://", "postgresql+psycopg2://", 1)
    elif db_url.startswith("postgresql://"):
        db_url = db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return db_url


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
    REDIS_ENABLED: bool = False
    UPSTASH_REDIS_REST_URL: str = ""
    UPSTASH_REDIS_REST_TOKEN: str = ""
    REDIS_KEY_PREFIX: str = "pocketfi:v3"
    REDIS_DEFAULT_TTL: int = 300

    SECRET_KEY: str = "pocketfi_v3_jwt_signing_secret_key_change_in_production"
    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 12  # used when SESSION_UNTIL_SIGN_OUT=false
    # When true, JWT has no exp claim; sessions end only on sign-out (token_version bump) or idle max-age cookie.
    SESSION_UNTIL_SIGN_OUT: bool = False
    # Honor X-Forwarded-For / X-Real-IP only when the app sits behind a trusted reverse proxy (e.g. Caddy).
    TRUST_PROXY_HEADERS: bool = False

    SESSION_COOKIE_NAME: str = "pocketfi_session"
    SESSION_COOKIE_PATH: str = "/"
    SESSION_COOKIE_SAMESITE: str = "lax"
    SESSION_COOKIE_SECURE: bool = False
    # Browser-session cookie (0) until sign-out clears it; set e.g. 2592000 for 30-day persistent cookie.
    SESSION_COOKIE_MAX_AGE: int = 0

    CLERK_PUBLISHABLE_KEY: str = ""
    CLERK_SECRET_KEY: str = ""
    CLERK_JWKS_URL: str = ""
    CLERK_ISSUER: str = ""
    CLERK_AUDIENCE: str = ""

    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "openai/gpt-oss-120b"
    # Import intelligence (Jev System One — separate from Arthur Groq/Gemini)
    JEV_API_KEY: str = ""
    JEV_API_URL: str = "https://jev-agent.com/api/v1/systemone"
    JEV_MODEL: str = "jev-latest"
    JEV_CONFIDENCE_HIGH: float = 0.85
    JEV_CONFIDENCE_MEDIUM: float = 0.65

    IMPORT_JEV_COLUMN_MAPPING_ENABLED: bool = True
    IMPORT_JEV_NATURE_ENABLED: bool = True
    IMPORT_JEV_CATEGORY_ENABLED: bool = True
    IMPORT_JEV_ACCOUNT_ENABLED: bool = True
    IMPORT_JEV_MAX_CALLS_PER_PREVIEW: int = 24
    IMPORT_JEV_BATCH_ENABLED: bool = True
    IMPORT_JEV_BATCH_CHUNK_SIZE: int = 40

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    RAZORPAY_MODE: str = "test"
    # Sandbox Account Aggregator. Off by default. Production never mounts it:
    # the only provider is a hardcoded sandbox, and a live FIU TSP is not wired.
    AA_ENABLED: bool = False
    FRONTEND_URL: str = "http://localhost:3000"
    API_PUBLIC_URL: str = "http://localhost:8000/api/v1"

    ADMIN_EMAILS: str = ""

    SMTP_HOST: str = ""
    SMTP_PORT: int = 465
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "support@pocketfi.in"
    SMTP_TIMEOUT_SECONDS: float = 15.0
    EMAIL_OUTBOX_MAX_ATTEMPTS: int = 5
    EMAIL_OUTBOX_LEASE_SECONDS: int = 120

    # Edge Security & Limits
    MAX_REQUEST_BODY_BYTES: int = 10 * 1024 * 1024  # 10 MB
    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_WINDOW_SECONDS: int = 60
    RATE_LIMIT_AUTH_PER_MINUTE: int = 20
    RATE_LIMIT_EXPENSIVE_PER_MINUTE: int = 30
    RATE_LIMIT_AUTH_USER_PER_MINUTE: int = 120
    RATE_LIMIT_ANONYMOUS_PER_MINUTE: int = 60
    RATE_LIMIT_ADMIN_PER_MINUTE: int = 60
    RATE_LIMIT_REQUESTS_PER_MINUTE: int = 120
    RATE_LIMIT_ARTHUR_FREE_PER_MINUTE: int = 6
    RATE_LIMIT_ARTHUR_PREMIUM_PER_MINUTE: int = 15
    RATE_LIMIT_ARTHUR_PRO_PER_MINUTE: int = 30

    # Observability & Metrics
    LOG_LEVEL: str = "INFO"
    LOG_FORMAT: str = "text"  # "json" or "text" (auto "json" in production)
    METRICS_ENABLED: bool = True
    METRICS_SECRET_TOKEN: str = ""
    WORKER_HEARTBEAT_PATH: str = "/tmp/pocketfi_worker_heartbeat"
    WORKER_HEARTBEAT_MAX_AGE_SECONDS: int = 120
    SENTRY_DSN: str = ""

    OTP_EXPIRE_MINUTES: int = 10
    OTP_RESEND_COOLDOWN_SECONDS: int = 30
    OTP_MAX_VERIFY_ATTEMPTS: int = 5
    LOGIN_MAX_FAILED_ATTEMPTS: int = 3
    LOGIN_LOCKOUT_MINUTES: int = 5

    @property
    def is_production(self) -> bool:
        return self.ENVIRONMENT.lower() in ("production", "prod")

    @property
    def account_aggregator_enabled(self) -> bool:
        """Sandbox AA routes stay off unless explicitly enabled, and never in production."""
        return bool(self.AA_ENABLED) and not self.is_production

    @property
    def admin_emails_set(self) -> Set[str]:
        return {e.strip().lower() for e in self.ADMIN_EMAILS.split(",") if e.strip()}

    def model_post_init(self, __context) -> None:
        if self.JWT_SECRET_KEY and (not self.SECRET_KEY or self.SECRET_KEY.startswith("pocketfi_")):
            self.SECRET_KEY = self.JWT_SECRET_KEY
        if self.is_production:
            self.SESSION_COOKIE_SECURE = True
            self.LOG_FORMAT = "json"
            if not self.TRUST_PROXY_HEADERS:
                self.TRUST_PROXY_HEADERS = True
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
            if not self.DATABASE_URL:
                raise RuntimeError(
                    "FATAL DATABASE CONFIGURATION ERROR: Production requires a configured DATABASE_URL."
                )
            if (self.CLERK_PUBLISHABLE_KEY or self.CLERK_SECRET_KEY) and not self.CLERK_ISSUER:
                # Require explicit CLERK_ISSUER in production to enforce strict tenant binding
                raise RuntimeError(
                    "FATAL SECURITY CONFIGURATION ERROR: CLERK_ISSUER must be explicitly configured in production "
                    "to enforce strict tenant isolation and issuer validation."
                )
            if self.RAZORPAY_KEY_ID and self.RAZORPAY_KEY_SECRET and not self.RAZORPAY_WEBHOOK_SECRET:
                raise RuntimeError(
                    "FATAL SECURITY CONFIGURATION ERROR: RAZORPAY_WEBHOOK_SECRET is required in production "
                    "when Razorpay API keys are configured."
                )
            admin_raw = (self.ADMIN_EMAILS or "").strip()
            if not admin_raw:
                raise RuntimeError(
                    "FATAL SECURITY CONFIGURATION ERROR: ADMIN_EMAILS must be explicitly set in production "
                    "(comma-separated). An empty default is not allowed."
                )
            if admin_raw.lower() == LEGACY_ADMIN_EMAILS_DEFAULT.lower():
                raise RuntimeError(
                    "FATAL SECURITY CONFIGURATION ERROR: ADMIN_EMAILS must not equal the historical source "
                    "default. Set an explicit production allowlist via environment variables."
                )



settings = Settings()
settings.validate_production_security()


def payments_enabled() -> bool:
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)

