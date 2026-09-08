from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

# pocketfi_v2/.env — works when running from backend/ or via Docker
_POCKETFI_V2_ROOT = Path(__file__).resolve().parents[3]


def _resolve_env_file() -> str | None:
    for candidate in (
        _POCKETFI_V2_ROOT / ".env",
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
    VERSION: str = "2.0.0"
    API_V1_STR: str = "/api/v1"

    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/postgres"

    CLERK_PUBLISHABLE_KEY: str = "pk_test_cGxlYXNpbmctb2N0b3B1cy03MS5jbGVyay5hY2NvdW50cy5kZXYk"
    CLERK_SECRET_KEY: str = "sk_test_TG4cU24ihSJn2uWHmIbIFZtqs6JQ0uaVQ2jvHiDUKu"

    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "openai/gpt-oss-120b"

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""
    RAZORPAY_MODE: str = "test"
    FRONTEND_URL: str = "http://localhost:3000"
    API_PUBLIC_URL: str = "http://localhost:8000/api/v1"


settings = Settings()


def payments_enabled() -> bool:
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)
