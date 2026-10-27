"""Add engagement, habit quest, and financial learning tables.

Revision ID: 20260909_0004
Revises: 20260909_0003
Create Date: 2026-09-09
"""

from __future__ import annotations

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "20260909_0004"
down_revision: Union[str, None] = "20260909_0003"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    existing = set(inspector.get_table_names())

    if "user_engagement_states" not in existing:
        op.create_table(
            "user_engagement_states",
            sa.Column("user_id", sa.String(), primary_key=True),
            sa.Column("total_xp", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("level", sa.Integer(), nullable=False, server_default="1"),
            sa.Column("level_title", sa.String(), nullable=False, server_default="Money Rookie"),
            sa.Column("current_streak", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("longest_streak", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("last_activity_date", sa.Date(), nullable=True),
            sa.Column("streak_paused", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("streak_saves_available", sa.Integer(), nullable=False, server_default="2"),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
            sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_user_engagement_states_user_id", "user_engagement_states", ["user_id"])

    if "xp_ledger_entries" not in existing:
        op.create_table(
            "xp_ledger_entries",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("activity_type", sa.String(), nullable=False),
            sa.Column("xp_amount", sa.Integer(), nullable=False),
            sa.Column("idempotency_key", sa.String(), nullable=True),
            sa.Column("metadata_json", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_xp_ledger_entries_user_id", "xp_ledger_entries", ["user_id"])
        op.create_index("ix_xp_ledger_entries_idempotency_key", "xp_ledger_entries", ["idempotency_key"], unique=True)

    if "daily_quests" not in existing:
        op.create_table(
            "daily_quests",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("quest_date", sa.Date(), nullable=False),
            sa.Column("quest_type", sa.String(), nullable=False),
            sa.Column("title", sa.String(), nullable=False),
            sa.Column("description", sa.String(), nullable=False),
            sa.Column("xp_reward", sa.Integer(), nullable=False, server_default="20"),
            sa.Column("action_route", sa.String(), nullable=False, server_default="/ledger"),
            sa.Column("completed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_daily_quests_user_id", "daily_quests", ["user_id"])
        op.create_index("ix_daily_quests_quest_date", "daily_quests", ["quest_date"])

    if "weekly_recaps" not in existing:
        op.create_table(
            "weekly_recaps",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("week_start_date", sa.Date(), nullable=False),
            sa.Column("week_end_date", sa.Date(), nullable=False),
            sa.Column("summary_json", sa.Text(), nullable=False),
            sa.Column("is_reviewed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_weekly_recaps_user_id", "weekly_recaps", ["user_id"])

    if "learning_lessons" not in existing:
        op.create_table(
            "learning_lessons",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("slug", sa.String(), nullable=False),
            sa.Column("title", sa.String(), nullable=False),
            sa.Column("category", sa.String(), nullable=False, server_default="Basics"),
            sa.Column("difficulty", sa.String(), nullable=False, server_default="Beginner"),
            sa.Column("summary", sa.String(), nullable=False),
            sa.Column("content_md", sa.Text(), nullable=False),
            sa.Column("disclaimer", sa.Text(), nullable=False),
            sa.Column("xp_reward", sa.Integer(), nullable=False, server_default="25"),
            sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("is_published", sa.Boolean(), nullable=False, server_default=sa.text("true")),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_learning_lessons_slug", "learning_lessons", ["slug"], unique=True)

    if "learning_quiz_questions" not in existing:
        op.create_table(
            "learning_quiz_questions",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("lesson_slug", sa.String(), nullable=False),
            sa.Column("question_text", sa.String(), nullable=False),
            sa.Column("options_json", sa.Text(), nullable=False),
            sa.Column("correct_option_index", sa.Integer(), nullable=False),
            sa.Column("explanation", sa.Text(), nullable=False),
            sa.Column("source_reference", sa.String(), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_learning_quiz_questions_lesson_slug", "learning_quiz_questions", ["lesson_slug"])

    if "user_learning_progress" not in existing:
        op.create_table(
            "user_learning_progress",
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
            sa.Column("user_id", sa.String(), nullable=False),
            sa.Column("lesson_slug", sa.String(), nullable=False),
            sa.Column("completed", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("quiz_score", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("xp_earned", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        )
        op.create_index("ix_user_learning_progress_user_id", "user_learning_progress", ["user_id"])
        op.create_index("ix_user_learning_progress_lesson_slug", "user_learning_progress", ["lesson_slug"])


def downgrade() -> None:
    op.drop_table("user_learning_progress")
    op.drop_table("learning_quiz_questions")
    op.drop_table("learning_lessons")
    op.drop_table("weekly_recaps")
    op.drop_table("daily_quests")
    op.drop_table("xp_ledger_entries")
    op.drop_table("user_engagement_states")
