import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+asyncpg://postgres:app_production_pass@localhost:5432/quantum_wealth",
    )
    # Optional direct connection for Alembic (Supabase :5432). Falls back to DATABASE_URL.
    DATABASE_URL_DIRECT: str = os.getenv("DATABASE_URL_DIRECT", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GROQ_API_KEY: str = os.getenv("GROQ_API_KEY", "")
    GCP_PROJECT_ID: str = os.getenv("GCP_PROJECT_ID", "")
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "super_quantum_secure_secret_key_2026")
    GOOGLE_CLIENT_ID: str = os.getenv("GOOGLE_CLIENT_ID", "")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 43200
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    ENVIRONMENT: str = "production"

    # Support Email / SMTP configurations
    SMTP_HOST: str = os.getenv("SMTP_HOST", "")
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
    SMTP_USER: str = os.getenv("SMTP_USER", "")
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "")
    SMTP_FROM_EMAIL: str = os.getenv("SMTP_FROM_EMAIL", "support@pocketfi.in")

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()


def get_migration_database_url() -> str:
    """URL for Alembic. Uses pooler DATABASE_URL; set DATABASE_URL_DIRECT only if needed."""
    direct = (settings.DATABASE_URL_DIRECT or "").strip()
    if direct:
        return direct
    return settings.DATABASE_URL
