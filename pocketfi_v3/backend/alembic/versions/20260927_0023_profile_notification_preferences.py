"""Add notification_preferences to profiles table.

Revision ID: 20260927_0023
Revises: 20260927_0022
Create Date: 2026-09-27
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "20260927_0023"
down_revision: Union[str, None] = "20260927_0022"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "profiles" in tables:
        cols = {c["name"] for c in inspector.get_columns("profiles")}
        if "notification_preferences" not in cols:
            op.add_column("profiles", sa.Column("notification_preferences", sa.Text(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "profiles" in tables:
        cols = {c["name"] for c in inspector.get_columns("profiles")}
        if "notification_preferences" in cols:
            op.drop_column("profiles", "notification_preferences")
