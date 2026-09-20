"""Learn conversion funnel columns.

Revision ID: 20260920_0010
Revises: 20260920_0009
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260920_0010"
down_revision: Union[str, None] = "20260920_0009"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "learning_lessons" not in set(inspector.get_table_names()):
        return
    cols = {c["name"] for c in inspector.get_columns("learning_lessons")}
    if "linked_tool_slug" not in cols:
        op.add_column("learning_lessons", sa.Column("linked_tool_slug", sa.String(), nullable=True))
    if "signup_intent" not in cols:
        op.add_column("learning_lessons", sa.Column("signup_intent", sa.String(), nullable=True))
    if "conversion_cta" not in cols:
        op.add_column("learning_lessons", sa.Column("conversion_cta", sa.String(), nullable=True))


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if "learning_lessons" not in set(inspector.get_table_names()):
        return
    cols = {c["name"] for c in inspector.get_columns("learning_lessons")}
    for col in ("conversion_cta", "signup_intent", "linked_tool_slug"):
        if col in cols:
            op.drop_column("learning_lessons", col)
