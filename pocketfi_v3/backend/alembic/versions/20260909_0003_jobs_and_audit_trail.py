"""Add ledger_audit_events and background_jobs tables.

Revision ID: 20260909_0003
Revises: 20260905_0002
Create Date: 2026-09-09
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20260909_0003"
down_revision: Union[str, None] = "20260905_0002"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "ledger_audit_events" not in existing:
        op.create_table(
            "ledger_audit_events",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("entity_type", sa.String(), nullable=False),
            sa.Column("entity_id", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("action", sa.String(), nullable=False),
            sa.Column("actor", sa.String(), nullable=False, server_default="user"),
            sa.Column("source", sa.String(), nullable=False, server_default="manual"),
            sa.Column("payload", sa.Text(), nullable=True),
            sa.Column("ip_address", sa.String(), nullable=True),
            sa.Column("user_agent", sa.String(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_ledger_audit_events_user_id", "ledger_audit_events", ["user_id"])
        op.create_index("ix_ledger_audit_events_created_at", "ledger_audit_events", ["created_at"])

    if "background_jobs" not in existing:
        op.create_table(
            "background_jobs",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.String(), nullable=True),
            sa.Column("job_type", sa.String(), nullable=False),
            sa.Column("status", sa.String(), nullable=False, server_default="queued"),
            sa.Column("idempotency_key", sa.String(), nullable=True),
            sa.Column("payload", sa.Text(), nullable=True),
            sa.Column("result", sa.Text(), nullable=True),
            sa.Column("error", sa.Text(), nullable=True),
            sa.Column("attempts", sa.Numeric(3, 0), nullable=False, server_default="0"),
            sa.Column("max_attempts", sa.Numeric(3, 0), nullable=False, server_default="3"),
            sa.Column("progress", sa.Numeric(5, 2), nullable=False, server_default="0.00"),
            sa.Column("scheduled_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("started_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("last_heartbeat", sa.DateTime(timezone=True), nullable=True),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_background_jobs_user_id", "background_jobs", ["user_id"])
        op.create_index("ix_background_jobs_status", "background_jobs", ["status"])
        op.create_index("ix_background_jobs_idempotency_key", "background_jobs", ["idempotency_key"], unique=True)

    if "processed_webhook_events" not in existing:
        op.create_table(
            "processed_webhook_events",
            sa.Column("event_id", sa.String(), primary_key=True),
            sa.Column("provider", sa.String(), nullable=False, server_default="razorpay"),
            sa.Column("event_type", sa.String(), nullable=False),
            sa.Column("status", sa.String(), nullable=False, server_default="processed"),
            sa.Column("payload", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_processed_webhook_events_event_id", "processed_webhook_events", ["event_id"])


def downgrade() -> None:
    op.drop_index("ix_processed_webhook_events_event_id", table_name="processed_webhook_events")
    op.drop_table("processed_webhook_events")

    op.drop_index("ix_background_jobs_idempotency_key", table_name="background_jobs")
    op.drop_index("ix_background_jobs_status", table_name="background_jobs")
    op.drop_index("ix_background_jobs_user_id", table_name="background_jobs")
    op.drop_table("background_jobs")

    op.drop_index("ix_ledger_audit_events_created_at", table_name="ledger_audit_events")
    op.drop_index("ix_ledger_audit_events_user_id", table_name="ledger_audit_events")
    op.drop_table("ledger_audit_events")

