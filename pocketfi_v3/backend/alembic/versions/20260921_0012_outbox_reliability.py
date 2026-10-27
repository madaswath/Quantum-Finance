"""Outbox consumer receipts and offline idempotency uniqueness.

Revision ID: 20260921_0012
Revises: 20260921_0011
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260921_0012"
down_revision: Union[str, None] = "20260921_0011"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "domain_outbox_consumer_receipts" not in existing:
        op.create_table(
            "domain_outbox_consumer_receipts",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("event_id", sa.UUID(), nullable=False),
            sa.Column("consumer", sa.String(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.ForeignKeyConstraint(["event_id"], ["domain_outbox_events.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("event_id", "consumer", name="uq_outbox_consumer_receipt"),
        )
        op.create_index(
            "ix_domain_outbox_consumer_receipts_event_id",
            "domain_outbox_consumer_receipts",
            ["event_id"],
            unique=False,
        )

    if "transactions" in existing:
        indexes = {idx["name"] for idx in inspector.get_indexes("transactions")}
        if "uq_transactions_user_idempotency_key" not in indexes:
            op.create_index(
                "uq_transactions_user_idempotency_key",
                "transactions",
                ["user_id", "idempotency_key"],
                unique=True,
                postgresql_where=sa.text("idempotency_key IS NOT NULL"),
            )


def downgrade() -> None:
    op.drop_index("uq_transactions_user_idempotency_key", table_name="transactions")
    op.drop_index("ix_domain_outbox_consumer_receipts_event_id", table_name="domain_outbox_consumer_receipts")
    op.drop_table("domain_outbox_consumer_receipts")
