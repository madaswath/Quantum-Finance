"""Add Razorpay recurring plan id columns to billing pricing config.

Revision ID: 20260918_0009
Revises: 20260914_0008
Create Date: 2026-09-18
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260918_0009"
down_revision: Union[str, None] = "20260914_0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "billing_pricing_config" not in inspector.get_table_names():
        return
    columns = {col["name"] for col in inspector.get_columns("billing_pricing_config")}
    if "razorpay_plan_monthly_id" not in columns:
        op.add_column("billing_pricing_config", sa.Column("razorpay_plan_monthly_id", sa.String(), nullable=True))
    if "razorpay_plan_annual_id" not in columns:
        op.add_column("billing_pricing_config", sa.Column("razorpay_plan_annual_id", sa.String(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "billing_pricing_config" not in inspector.get_table_names():
        return
    columns = {col["name"] for col in inspector.get_columns("billing_pricing_config")}
    if "razorpay_plan_annual_id" in columns:
        op.drop_column("billing_pricing_config", "razorpay_plan_annual_id")
    if "razorpay_plan_monthly_id" in columns:
        op.drop_column("billing_pricing_config", "razorpay_plan_monthly_id")
