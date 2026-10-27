"""Privacy preferences, consent at signup, and retention cleanup of stored PII.

Revision ID: 20261026_0025
Revises: 20261018_0024
Create Date: 2026-10-26
"""

from __future__ import annotations

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = "20261026_0025"
down_revision: Union[str, None] = "20261018_0024"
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
    _add_column_if_missing("profiles", sa.Column("privacy_preferences", sa.Text(), nullable=True))
    _add_column_if_missing(
        "otp_verifications",
        sa.Column("privacy_policy_accepted", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    _add_column_if_missing(
        "otp_verifications",
        sa.Column("data_sharing_accepted", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.execute(sa.text("UPDATE transactions SET raw_sms = NULL WHERE raw_sms IS NOT NULL"))
    op.execute(
        sa.text(
            """
            UPDATE liabilities
            SET loan_account_no = REPEAT('X', GREATEST(length(regexp_replace(loan_account_no, '\\s', '', 'g')) - 4, 0))
                || RIGHT(regexp_replace(loan_account_no, '\\s', '', 'g'), 4)
            WHERE loan_account_no IS NOT NULL
              AND length(regexp_replace(loan_account_no, '\\s', '', 'g')) > 4
              AND loan_account_no !~ '^X+[0-9]{4}$'
            """
        )
    )


def downgrade() -> None:
    op.drop_column("otp_verifications", "data_sharing_accepted")
    op.drop_column("otp_verifications", "privacy_policy_accepted")
    op.drop_column("profiles", "privacy_preferences")
