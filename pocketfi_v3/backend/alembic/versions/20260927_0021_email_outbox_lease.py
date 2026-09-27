"""Email outbox worker lease column."""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "20260927_0021"
down_revision = "20260927_0020"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "email_outbox" not in inspector.get_table_names():
        return
    cols = {c["name"] for c in inspector.get_columns("email_outbox")}
    if "leased_until" not in cols:
        op.add_column("email_outbox", sa.Column("leased_until", sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column("email_outbox", "leased_until")
