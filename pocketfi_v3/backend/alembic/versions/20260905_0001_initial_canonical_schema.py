"""Initial canonical PocketFi schema.

Revision ID: 20260905_0001
Revises:
Create Date: 2026-09-05
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

from app.core.database import Base
import app.models  # noqa: F401

revision: str = "20260905_0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Temporary compatibility for databases bootstrapped from legacy schema.sql / main.py patches.
    op.execute(
        """
        DO $$
        BEGIN
            IF EXISTS (
                SELECT 1 FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = 'snapshots'
            ) AND NOT EXISTS (
                SELECT 1 FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = 'net_worth_snapshots'
            ) THEN
                ALTER TABLE snapshots RENAME TO net_worth_snapshots;
            END IF;
        END $$;
        """
    )
    op.execute("ALTER TABLE IF EXISTS assets DROP CONSTRAINT IF EXISTS assets_asset_class_check;")
    op.execute("ALTER TABLE IF EXISTS liabilities DROP CONSTRAINT IF EXISTS liabilities_liability_type_check;")
    op.execute("ALTER TABLE IF EXISTS accounts DROP CONSTRAINT IF EXISTS accounts_type_check;")
    op.execute("ALTER TABLE IF EXISTS profiles DROP CONSTRAINT IF EXISTS profiles_type_check;")
    op.execute("ALTER TABLE IF EXISTS transactions DROP CONSTRAINT IF EXISTS transactions_type_check;")

    bind = op.get_bind()
    Base.metadata.create_all(bind=bind)


def downgrade() -> None:
    bind = op.get_bind()
    Base.metadata.drop_all(bind=bind)
