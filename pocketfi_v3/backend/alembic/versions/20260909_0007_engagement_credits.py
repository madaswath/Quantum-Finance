"""Engagement credit points and milestone fields."""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "20260909_0007"
down_revision: Union[str, None] = "20260909_0006"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "user_engagement_states" in existing_tables:
        cols = {c["name"] for c in inspector.get_columns("user_engagement_states")}
        if "credit_points" not in cols:
            op.add_column(
                "user_engagement_states",
                sa.Column("credit_points", sa.Integer(), nullable=False, server_default="0"),
            )
        if "total_credits_earned" not in cols:
            op.add_column(
                "user_engagement_states",
                sa.Column("total_credits_earned", sa.Integer(), nullable=False, server_default="0"),
            )
        if "credits_cycles_completed" not in cols:
            op.add_column(
                "user_engagement_states",
                sa.Column("credits_cycles_completed", sa.Integer(), nullable=False, server_default="0"),
            )
        if "milestone_1000_xp_claimed" not in cols:
            op.add_column(
                "user_engagement_states",
                sa.Column("milestone_1000_xp_claimed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            )


def downgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing_tables = set(inspector.get_table_names())

    if "user_engagement_states" in existing_tables:
        cols = {c["name"] for c in inspector.get_columns("user_engagement_states")}
        if "milestone_1000_xp_claimed" in cols:
            op.drop_column("user_engagement_states", "milestone_1000_xp_claimed")
        if "credits_cycles_completed" in cols:
            op.drop_column("user_engagement_states", "credits_cycles_completed")
        if "total_credits_earned" in cols:
            op.drop_column("user_engagement_states", "total_credits_earned")
        if "credit_points" in cols:
            op.drop_column("user_engagement_states", "credit_points")
