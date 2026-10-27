"""UX data contracts (AA sync, onboarding state) and reversible operations.

Revision ID: 20260909_0006
Revises: 20260909_0005
Create Date: 2026-09-09
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20260909_0006"
down_revision: Union[str, None] = "20260909_0005"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    account_cols = {c["name"] for c in inspector.get_columns("accounts")} if "accounts" in existing else set()
    if "last_synced_at" not in account_cols:
        op.add_column("accounts", sa.Column("last_synced_at", sa.DateTime(timezone=True), nullable=True))
    if "needs_reauth" not in account_cols:
        op.add_column(
            "accounts",
            sa.Column("needs_reauth", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        )
    if "sync_source" not in account_cols:
        op.add_column(
            "accounts",
            sa.Column("sync_source", sa.String(), nullable=False, server_default="manual"),
        )
    if "aa_consent_id" not in account_cols:
        op.add_column("accounts", sa.Column("aa_consent_id", sa.String(), nullable=True))

    profile_cols = {c["name"] for c in inspector.get_columns("profiles")} if "profiles" in existing else set()
    if "onboarding_state" not in profile_cols:
        op.add_column("profiles", sa.Column("onboarding_state", sa.Text(), nullable=True))

    if "reversible_operations" not in existing:
        op.create_table(
            "reversible_operations",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("operation_type", sa.String(), nullable=False),
            sa.Column("status", sa.String(), nullable=False, server_default="APPLIED"),
            sa.Column("entity_type", sa.String(), nullable=False),
            sa.Column("entity_id", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("revert_payload", sa.Text(), nullable=True),
            sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("applied_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("reverted_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("idempotency_key", sa.String(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_reversible_operations_user_id", "reversible_operations", ["user_id"])
        op.create_index(
            "ix_reversible_operations_idempotency_key",
            "reversible_operations",
            ["idempotency_key"],
            unique=True,
        )


def downgrade() -> None:
    op.drop_index("ix_reversible_operations_idempotency_key", table_name="reversible_operations")
    op.drop_index("ix_reversible_operations_user_id", table_name="reversible_operations")
    op.drop_table("reversible_operations")

    op.drop_column("profiles", "onboarding_state")
    op.drop_column("accounts", "aa_consent_id")
    op.drop_column("accounts", "sync_source")
    op.drop_column("accounts", "needs_reauth")
    op.drop_column("accounts", "last_synced_at")
