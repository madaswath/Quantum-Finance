"""Alembic migration environment.

Loads backend/.env before app settings so migration commands use the project
DATABASE_URL instead of stale shell exports (e.g. a broken direct :5432 URL).
"""
from pathlib import Path

from dotenv import load_dotenv

load_dotenv(Path(__file__).resolve().parents[1] / ".env", override=True)

import asyncio
from logging.config import fileConfig

from sqlalchemy import pool
from sqlalchemy.ext.asyncio import create_async_engine

from alembic import context

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

from app.database import Base
import app.models  # noqa: F401 — register all models with Base.metadata
from app.config import get_migration_database_url

target_metadata = Base.metadata

# Required for async SQLAlchemy; disables prepared statements for Supabase PgBouncer.
ASYNCPG_CONNECT_ARGS = {"statement_cache_size": 0}


def run_migrations_offline() -> None:
    url = get_migration_database_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)

    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online() -> None:
    connectable = create_async_engine(
        get_migration_database_url(),
        poolclass=pool.NullPool,
        connect_args=ASYNCPG_CONNECT_ARGS,
    )

    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)

    await connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
