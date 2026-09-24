"""transaction drafts for import review rows"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "20260924_0019"
down_revision = "20260924_0018"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "transaction_drafts" in inspector.get_table_names():
        return
    op.create_table(
        "transaction_drafts",
        sa.Column("id", UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", sa.String(), nullable=False, index=True),
        sa.Column("source", sa.String(), nullable=False, server_default="import_preview"),
        sa.Column("status", sa.String(), nullable=False, server_default="pending"),
        sa.Column("fingerprint", sa.String(), nullable=False, index=True),
        sa.Column("payload_json", sa.Text(), nullable=False),
        sa.Column("review_reasons_json", sa.Text(), nullable=False, server_default="[]"),
        sa.Column("transaction_id", UUID(as_uuid=True), sa.ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_transaction_drafts_user_status", "transaction_drafts", ["user_id", "status"])
    op.create_unique_constraint(
        "uq_transaction_drafts_user_fp_status",
        "transaction_drafts",
        ["user_id", "fingerprint", "status"],
    )


def downgrade() -> None:
    op.drop_table("transaction_drafts")
