"""Composite tenant foreign keys on the ledger, and separate Razorpay ids.

Revision ID: 20261018_0024
Revises: 20260927_0023
Create Date: 2026-10-18
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "20261018_0024"
down_revision: Union[str, None] = "20260927_0023"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "accounts" in tables and "transactions" in tables:
        unique_names = {c["name"] for c in inspector.get_unique_constraints("accounts")}
        if "uq_accounts_id_user" not in unique_names:
            op.create_unique_constraint("uq_accounts_id_user", "accounts", ["id", "user_id"])

        # Detach cross-tenant links so the new foreign keys can be applied.
        op.execute(
            sa.text(
                """
                UPDATE transactions AS t
                SET account_id = NULL
                WHERE account_id IS NOT NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM accounts AS a
                    WHERE a.id = t.account_id AND a.user_id = t.user_id
                  )
                """
            )
        )
        op.execute(
            sa.text(
                """
                UPDATE transactions AS t
                SET to_account_id = NULL
                WHERE to_account_id IS NOT NULL
                  AND NOT EXISTS (
                    SELECT 1 FROM accounts AS a
                    WHERE a.id = t.to_account_id AND a.user_id = t.user_id
                  )
                """
            )
        )

        fk_names = {fk["name"] for fk in inspector.get_foreign_keys("transactions")}
        if "fk_tx_account_owner" not in fk_names:
            op.create_foreign_key(
                "fk_tx_account_owner",
                "transactions",
                "accounts",
                ["account_id", "user_id"],
                ["id", "user_id"],
                ondelete="CASCADE",
            )
        if "fk_tx_to_account_owner" not in fk_names:
            op.create_foreign_key(
                "fk_tx_to_account_owner",
                "transactions",
                "accounts",
                ["to_account_id", "user_id"],
                ["id", "user_id"],
                ondelete="CASCADE",
            )

    if "payments" in tables:
        cols = {c["name"] for c in inspector.get_columns("payments")}
        if "razorpay_order_id" not in cols:
            op.add_column("payments", sa.Column("razorpay_order_id", sa.String(), nullable=True))
        if "razorpay_payment_id" not in cols:
            op.add_column("payments", sa.Column("razorpay_payment_id", sa.String(), nullable=True))
        op.execute(
            sa.text(
                """
                UPDATE payments
                SET razorpay_order_id = provider_payment_id
                WHERE razorpay_order_id IS NULL
                  AND provider_payment_id LIKE 'order_%'
                """
            )
        )
        op.execute(
            sa.text(
                """
                UPDATE payments
                SET razorpay_payment_id = provider_payment_id
                WHERE razorpay_payment_id IS NULL
                  AND provider_payment_id LIKE 'pay_%'
                """
            )
        )
        indexes = {idx["name"] for idx in inspector.get_indexes("payments")}
        if "uq_payments_razorpay_order_id" not in indexes:
            op.create_index(
                "uq_payments_razorpay_order_id",
                "payments",
                ["razorpay_order_id"],
                unique=True,
            )
        if "uq_payments_razorpay_payment_id" not in indexes:
            op.create_index(
                "uq_payments_razorpay_payment_id",
                "payments",
                ["razorpay_payment_id"],
                unique=True,
            )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "payments" in tables:
        indexes = {idx["name"] for idx in inspector.get_indexes("payments")}
        if "uq_payments_razorpay_payment_id" in indexes:
            op.drop_index("uq_payments_razorpay_payment_id", table_name="payments")
        if "uq_payments_razorpay_order_id" in indexes:
            op.drop_index("uq_payments_razorpay_order_id", table_name="payments")
        cols = {c["name"] for c in inspector.get_columns("payments")}
        if "razorpay_payment_id" in cols:
            op.drop_column("payments", "razorpay_payment_id")
        if "razorpay_order_id" in cols:
            op.drop_column("payments", "razorpay_order_id")

    if "transactions" in tables:
        fk_names = {fk["name"] for fk in inspector.get_foreign_keys("transactions")}
        if "fk_tx_to_account_owner" in fk_names:
            op.drop_constraint("fk_tx_to_account_owner", "transactions", type_="foreignkey")
        if "fk_tx_account_owner" in fk_names:
            op.drop_constraint("fk_tx_account_owner", "transactions", type_="foreignkey")
    if "accounts" in tables:
        unique_names = {c["name"] for c in inspector.get_unique_constraints("accounts")}
        if "uq_accounts_id_user" in unique_names:
            op.drop_constraint("uq_accounts_id_user", "accounts", type_="unique")
