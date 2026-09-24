"""Alembic import-intelligence migration chain smoke test."""

from __future__ import annotations

import os
import subprocess
import sys

import pytest

from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL required for migration tests",
)


@requires_postgres
def test_import_migrations_upgrade_and_partial_downgrade():
    db_url = os.environ.get("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/pocketfi_test")
    env = {**os.environ, "DATABASE_URL": db_url}
    backend = os.path.join(os.path.dirname(__file__), "..", "..")
    py = sys.executable
    subprocess.run([py, "-m", "alembic", "upgrade", "20260924_0019"], cwd=backend, env=env, check=True)
    # Downgrade one step — transaction_drafts table removable without touching ledger core
    subprocess.run([py, "-m", "alembic", "downgrade", "20260924_0018"], cwd=backend, env=env, check=True)
    subprocess.run([py, "-m", "alembic", "upgrade", "head"], cwd=backend, env=env, check=True)
