"""Add Account Aggregator (AA) consent, data session, and transaction provenance tables.

Revision ID: 20260909_0005
Revises: 20260909_0004
Create Date: 2026-09-09
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260909_0005"
down_revision: Union[str, None] = "20260909_0004"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "aa_consent_handles" not in existing:
        op.create_table(
            "aa_consent_handles",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("user_id", sa.String(128), nullable=False, index=True),
            sa.Column("consent_handle", sa.String(128), unique=True, nullable=False, index=True),
            sa.Column("consent_id", sa.String(128), nullable=True, index=True),
            sa.Column("status", sa.String(32), nullable=False, server_default="PENDING", index=True),
            sa.Column("fip_ids", sa.String(256), nullable=False, server_default="HDFC_BANK,ICICI_BANK,SBI"),
            sa.Column("fi_types", sa.String(256), nullable=False, server_default="DEPOSIT,TERM_DEPOSIT,MUTUAL_FUNDS"),
            sa.Column("fetch_frequency", sa.String(32), nullable=False, server_default="DAILY"),
            sa.Column("data_filter_from", sa.DateTime(timezone=True), nullable=True),
            sa.Column("data_filter_to", sa.DateTime(timezone=True), nullable=True),
            sa.Column("consent_expiry", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        )

    if "aa_data_sessions" not in existing:
        op.create_table(
            "aa_data_sessions",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("user_id", sa.String(128), nullable=False, index=True),
            sa.Column("consent_id", sa.String(128), nullable=False, index=True),
            sa.Column("session_id", sa.String(128), unique=True, nullable=False, index=True),
            sa.Column("status", sa.String(32), nullable=False, server_default="INITIATED", index=True),
            sa.Column("records_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("error_message", sa.Text(), nullable=True),
            sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        )

    if "aa_transaction_provenances" not in existing:
        op.create_table(
            "aa_transaction_provenances",
            sa.Column("id", sa.String(36), primary_key=True),
            sa.Column("user_id", sa.String(128), nullable=False, index=True),
            sa.Column("transaction_id", sa.String(128), nullable=False, index=True),
            sa.Column("aa_session_id", sa.String(128), nullable=False, index=True),
            sa.Column("fip_id", sa.String(64), nullable=False),
            sa.Column("account_masked_number", sa.String(32), nullable=False),
            sa.Column("fi_type", sa.String(32), nullable=False, server_default="DEPOSIT"),
            sa.Column("source_reference_id", sa.String(128), unique=True, nullable=False, index=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        )


def downgrade() -> None:
    op.drop_table("aa_transaction_provenances", if_exists=True)
    op.drop_table("aa_data_sessions", if_exists=True)
    op.drop_table("aa_consent_handles", if_exists=True)
