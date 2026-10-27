import uuid
from datetime import date, datetime
from sqlalchemy import Column, String, Integer, Numeric, DateTime, Boolean, ForeignKey, Text, Date
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.core.database import Base


class UserEngagementState(Base):
    __tablename__ = "user_engagement_states"

    user_id = Column(String, primary_key=True, index=True)
    total_xp = Column(Integer, nullable=False, default=0)
    level = Column(Integer, nullable=False, default=1)
    level_title = Column(String, nullable=False, default="Money Rookie")
    current_streak = Column(Integer, nullable=False, default=0)
    longest_streak = Column(Integer, nullable=False, default=0)
    last_activity_date = Column(Date, nullable=True)
    streak_paused = Column(Boolean, nullable=False, default=False)
    streak_saves_available = Column(Integer, nullable=False, default=2)
    credit_points = Column(Integer, nullable=False, default=0)
    total_credits_earned = Column(Integer, nullable=False, default=0)
    credits_cycles_completed = Column(Integer, nullable=False, default=0)
    milestone_1000_xp_claimed = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class XPLedgerEntry(Base):
    __tablename__ = "xp_ledger_entries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    activity_type = Column(String, nullable=False)  # daily_quest, streak_bonus, weekly_recap, lesson_complete
    xp_amount = Column(Integer, nullable=False)
    idempotency_key = Column(String, nullable=True, unique=True, index=True)
    metadata_json = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class DailyQuest(Base):
    __tablename__ = "daily_quests"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    quest_date = Column(Date, nullable=False)
    quest_type = Column(String, nullable=False)  # review_transactions, check_budget, daily_checkin, learn_bite
    title = Column(String, nullable=False)
    description = Column(String, nullable=False)
    xp_reward = Column(Integer, nullable=False, default=20)
    action_route = Column(String, nullable=False, default="/ledger")
    completed = Column(Boolean, nullable=False, default=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class WeeklyRecap(Base):
    __tablename__ = "weekly_recaps"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    week_start_date = Column(Date, nullable=False)
    week_end_date = Column(Date, nullable=False)
    summary_json = Column(Text, nullable=False)
    is_reviewed = Column(Boolean, nullable=False, default=False)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
