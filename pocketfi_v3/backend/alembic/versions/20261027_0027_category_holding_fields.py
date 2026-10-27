"""Category-specific fields for assets and liabilities.

Revision ID: 20261027_0027
Revises: 20261027_0026
Create Date: 2026-10-27
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "20261027_0027"
down_revision: Union[str, None] = "20261027_0026"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _add_column_if_missing(table: str, column: sa.Column) -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if table not in inspector.get_table_names():
        return
    names = {col["name"] for col in inspector.get_columns(table)}
    if column.name not in names:
        op.add_column(table, column)


def upgrade() -> None:
    asset_columns = [
        sa.Column("maturity_date", sa.Date(), nullable=True),
        sa.Column("tenure_months", sa.Integer(), nullable=True),
        sa.Column("installment_amount", sa.Numeric(15, 2), nullable=True),
        sa.Column("installment_day", sa.Integer(), nullable=True),
        sa.Column("payout_type", sa.String(), nullable=True),
        sa.Column("folio", sa.String(), nullable=True),
        sa.Column("weight_grams", sa.Numeric(12, 3), nullable=True),
        sa.Column("purity", sa.String(), nullable=True),
        sa.Column("tier", sa.String(), nullable=True),
        sa.Column("annual_contribution", sa.Numeric(15, 2), nullable=True),
        sa.Column("maturity_year", sa.Integer(), nullable=True),
        sa.Column("lock_in_end", sa.Date(), nullable=True),
        sa.Column("city", sa.String(), nullable=True),
        sa.Column("counterparty", sa.String(), nullable=True),
        sa.Column("employee_share", sa.Numeric(15, 2), nullable=True),
        sa.Column("employer_share", sa.Numeric(15, 2), nullable=True),
    ]
    liability_columns = [
        sa.Column("credit_limit", sa.Numeric(15, 2), nullable=True),
        sa.Column("billing_day", sa.Integer(), nullable=True),
        sa.Column("payment_due_day", sa.Integer(), nullable=True),
        sa.Column("statement_amount", sa.Numeric(15, 2), nullable=True),
    ]
    for column in asset_columns:
        _add_column_if_missing("assets", column)
    for column in liability_columns:
        _add_column_if_missing("liabilities", column)


def downgrade() -> None:
    for name in (
        "employer_share",
        "employee_share",
        "counterparty",
        "city",
        "lock_in_end",
        "maturity_year",
        "annual_contribution",
        "tier",
        "purity",
        "weight_grams",
        "folio",
        "payout_type",
        "installment_day",
        "installment_amount",
        "tenure_months",
        "maturity_date",
    ):
        op.drop_column("assets", name)
    for name in ("statement_amount", "payment_due_day", "billing_day", "credit_limit"):
        op.drop_column("liabilities", name)
