#!/usr/bin/env python3
"""Drop and recreate all PocketFi v2 tables from SQLAlchemy models."""
import os
import sys
import subprocess
from urllib.parse import urlparse

BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
sys.path.insert(0, BACKEND_DIR)


def ensure_database_exists(db_url: str) -> None:
    """Create target database if it does not exist yet."""
    from sqlalchemy import create_engine, text

    parsed = urlparse(db_url)
    db_name = (parsed.path or "/").lstrip("/") or "pocketfi_v2"
    admin_url = db_url.replace(f"/{db_name}", "/postgres", 1)
    admin_engine = create_engine(admin_url, isolation_level="AUTOCOMMIT")

    with admin_engine.connect() as conn:
        exists = conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :name"),
            {"name": db_name},
        ).scalar()
        if not exists:
            print(f"   Creating database '{db_name}'...")
            conn.execute(text(f'CREATE DATABASE "{db_name}"'))


def main() -> None:
    db_url = os.environ.get(
        "DATABASE_URL",
        "postgresql://postgres:postgres@localhost:5432/pocketfi_v2",
    )
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)

    print("🔄 Resetting PocketFi v2 PostgreSQL Database...")
    print(f"   Target: {db_url.split('@')[-1] if '@' in db_url else db_url}")

    ensure_database_exists(db_url)

    os.environ["DATABASE_URL"] = db_url

    from sqlalchemy import create_engine
    from app.core.database import Base  # noqa: E402
    import app.models  # noqa: F401, E402

    from sqlalchemy import text

    engine = create_engine(db_url, pool_pre_ping=True)

    print("   Dropping schema public with CASCADE...")
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA IF EXISTS public CASCADE;"))
        conn.execute(text("CREATE SCHEMA public;"))
        conn.execute(text("GRANT ALL ON SCHEMA public TO postgres;"))
        conn.execute(text("GRANT ALL ON SCHEMA public TO public;"))

    print("   Creating all tables from models...")
    Base.metadata.create_all(bind=engine)

    print("   Stamping Alembic head...")
    env = os.environ.copy()
    subprocess.run(
        [sys.executable, "-m", "alembic", "stamp", "head"],
        cwd=BACKEND_DIR,
        check=True,
        env=env,
    )

    print("✅ Database reset complete — empty fresh schema.")
    print("")
    print("Admin emails (sign up + OTP verify to get is_admin=true):")
    print("  • madaswath@gmail.com")
    print("  • support@pocketfi.in")


if __name__ == "__main__":
    main()
