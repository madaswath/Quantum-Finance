"""Transactional email outbox queue."""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260927_0020"
down_revision = "20260926_0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "email_outbox" not in inspector.get_table_names():
        op.create_table(
            "email_outbox",
            sa.Column("id", sa.UUID(), nullable=False),
            sa.Column("to_email", sa.String(), nullable=False),
            sa.Column("subject", sa.String(), nullable=False),
            sa.Column("body_text", sa.Text(), nullable=False),
            sa.Column("body_html", sa.Text(), nullable=True),
            sa.Column("idempotency_key", sa.String(), nullable=True),
            sa.Column("status", sa.String(), nullable=False, server_default="queued"),
            sa.Column("attempts", sa.Numeric(5, 0), nullable=False, server_default="0"),
            sa.Column("last_error", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
            sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("idempotency_key"),
        )
        op.create_index("ix_email_outbox_status_created", "email_outbox", ["status", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_email_outbox_status_created", table_name="email_outbox")
    op.drop_table("email_outbox")
