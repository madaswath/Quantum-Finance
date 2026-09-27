"""Composite indexes for ledger, notifications, and worker claim paths."""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260927_0022"
down_revision = "20260927_0021"
branch_labels = None
depends_on = None


def _index_names(inspector, table: str) -> set[str]:
    try:
        return {idx["name"] for idx in inspector.get_indexes(table)}
    except Exception:
        return set()


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    tables = set(inspector.get_table_names())

    if "transactions" in tables and "ix_transactions_user_id_transaction_date" not in _index_names(
        inspector, "transactions"
    ):
        op.create_index(
            "ix_transactions_user_id_transaction_date",
            "transactions",
            ["user_id", "transaction_date"],
            unique=False,
        )
    if "notifications" in tables and "ix_notifications_user_status_type" not in _index_names(inspector, "notifications"):
        op.create_index(
            "ix_notifications_user_status_type",
            "notifications",
            ["user_id", "status", "type"],
            unique=False,
        )
    if "domain_outbox_events" in tables and "ix_domain_outbox_status_available_at" not in _index_names(
        inspector, "domain_outbox_events"
    ):
        op.create_index(
            "ix_domain_outbox_status_available_at",
            "domain_outbox_events",
            ["status", "available_at"],
            unique=False,
        )
    if "background_jobs" in tables and "ix_background_jobs_status_created_at" not in _index_names(
        inspector, "background_jobs"
    ):
        op.create_index(
            "ix_background_jobs_status_created_at",
            "background_jobs",
            ["status", "created_at"],
            unique=False,
        )


def downgrade() -> None:
    op.drop_index("ix_background_jobs_status_created_at", table_name="background_jobs")
    op.drop_index("ix_domain_outbox_status_available_at", table_name="domain_outbox_events")
    op.drop_index("ix_notifications_user_status_type", table_name="notifications")
    op.drop_index("ix_transactions_user_id_transaction_date", table_name="transactions")
