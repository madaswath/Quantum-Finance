"""Engagement credit points and milestone fields."""

from alembic import op
import sqlalchemy as sa

revision = "20260909_0007"
down_revision = "20260909_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "user_engagement_states",
        sa.Column("credit_points", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "user_engagement_states",
        sa.Column("total_credits_earned", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "user_engagement_states",
        sa.Column("credits_cycles_completed", sa.Integer(), nullable=False, server_default="0"),
    )
    op.add_column(
        "user_engagement_states",
        sa.Column("milestone_1000_xp_claimed", sa.Boolean(), nullable=False, server_default="false"),
    )


def downgrade() -> None:
    op.drop_column("user_engagement_states", "milestone_1000_xp_claimed")
    op.drop_column("user_engagement_states", "credits_cycles_completed")
    op.drop_column("user_engagement_states", "total_credits_earned")
    op.drop_column("user_engagement_states", "credit_points")
