"""Arthur audit enrichment fields.

Revision ID: 20260921_0011
Revises: 20260920_0010
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260921_0011"
down_revision: Union[str, None] = "20260920_0010"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "arthur_ai_audit_logs" not in set(inspector.get_table_names()):
        return
    cols = {c["name"] for c in inspector.get_columns("arthur_ai_audit_logs")}
    if "fallback_used" not in cols:
        op.add_column("arthur_ai_audit_logs", sa.Column("fallback_used", sa.Boolean(), nullable=False, server_default="false"))
    if "proposal_generated" not in cols:
        op.add_column("arthur_ai_audit_logs", sa.Column("proposal_generated", sa.Boolean(), nullable=False, server_default="false"))
    if "response_type" not in cols:
        op.add_column("arthur_ai_audit_logs", sa.Column("response_type", sa.String(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "arthur_ai_audit_logs" not in set(inspector.get_table_names()):
        return
    cols = {c["name"] for c in inspector.get_columns("arthur_ai_audit_logs")}
    for col in ("response_type", "proposal_generated", "fallback_used"):
        if col in cols:
            op.drop_column("arthur_ai_audit_logs", col)
