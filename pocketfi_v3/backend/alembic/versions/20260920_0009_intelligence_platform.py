"""Intelligence platform: canonical tx fields, outbox, Arthur audit.

Revision ID: 20260920_0009
Revises: 20260914_0008
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260920_0009"
down_revision: Union[str, None] = "20260914_0008"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "transactions" in existing:
        cols = {c["name"] for c in inspector.get_columns("transactions")}
        if "source" not in cols:
            op.add_column("transactions", sa.Column("source", sa.String(), nullable=False, server_default="manual"))
        if "external_id" not in cols:
            op.add_column("transactions", sa.Column("external_id", sa.String(), nullable=True))
        if "status" not in cols:
            op.add_column("transactions", sa.Column("status", sa.String(), nullable=False, server_default="posted"))
        if "dedupe_hash" not in cols:
            op.add_column("transactions", sa.Column("dedupe_hash", sa.String(), nullable=True))
            op.create_index("ix_transactions_dedupe_hash", "transactions", ["dedupe_hash"], unique=False)
        if "idempotency_key" not in cols:
            op.add_column("transactions", sa.Column("idempotency_key", sa.String(), nullable=True))
            op.create_index("ix_transactions_idempotency_key", "transactions", ["idempotency_key"], unique=False)

    if "domain_outbox_events" not in existing:
        op.create_table(
            "domain_outbox_events",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("user_id", sa.String(), nullable=True),
            sa.Column("event_type", sa.String(), nullable=False),
            sa.Column("payload", sa.Text(), nullable=False),
            sa.Column("status", sa.String(), nullable=False),
            sa.Column("attempts", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("available_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_error", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_domain_outbox_events_user_id", "domain_outbox_events", ["user_id"], unique=False)
        op.create_index("ix_domain_outbox_events_event_type", "domain_outbox_events", ["event_type"], unique=False)
        op.create_index("ix_domain_outbox_events_status", "domain_outbox_events", ["status"], unique=False)

    if "arthur_ai_audit_logs" not in existing:
        op.create_table(
            "arthur_ai_audit_logs",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("user_id", sa.String(), nullable=True),
            sa.Column("provider", sa.String(), nullable=False),
            sa.Column("model", sa.String(), nullable=True),
            sa.Column("purpose", sa.String(), nullable=False),
            sa.Column("context_categories", sa.Text(), nullable=True),
            sa.Column("prompt_tokens", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("completion_tokens", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("latency_ms", sa.Integer(), nullable=True),
            sa.Column("result_status", sa.String(), nullable=False),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.PrimaryKeyConstraint("id"),
        )
        op.create_index("ix_arthur_ai_audit_logs_user_id", "arthur_ai_audit_logs", ["user_id"], unique=False)


def downgrade() -> None:
    op.drop_table("arthur_ai_audit_logs")
    op.drop_table("domain_outbox_events")
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "transactions" in set(inspector.get_table_names()):
        cols = {c["name"] for c in inspector.get_columns("transactions")}
        for col in ("idempotency_key", "dedupe_hash", "status", "external_id", "source"):
            if col in cols:
                op.drop_column("transactions", col)
