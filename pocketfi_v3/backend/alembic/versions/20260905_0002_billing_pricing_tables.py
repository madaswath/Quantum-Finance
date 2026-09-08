"""Add billing pricing config and per-user override tables.

Revision ID: 20260905_0002
Revises: 20260905_0001
Create Date: 2026-09-05
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20260905_0002"
down_revision: Union[str, None] = "20260905_0001"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "billing_pricing_config" not in existing:
        op.create_table(
            "billing_pricing_config",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("wealth_monthly_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("wealth_annual_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("founder_annual_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("founder_lifetime_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("updated_by", sa.String(), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )

    if "user_pricing_overrides" not in existing:
        op.create_table(
            "user_pricing_overrides",
            sa.Column("user_id", sa.String(), primary_key=True),
            sa.Column("wealth_monthly_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("wealth_annual_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("founder_annual_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("founder_lifetime_inr", sa.Numeric(12, 2), nullable=True),
            sa.Column("note", sa.Text(), nullable=True),
            sa.Column("updated_by", sa.String(), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_user_pricing_overrides_user_id", "user_pricing_overrides", ["user_id"])


def downgrade() -> None:
    op.drop_index("ix_user_pricing_overrides_user_id", table_name="user_pricing_overrides")
    op.drop_table("user_pricing_overrides")
    op.drop_table("billing_pricing_config")
