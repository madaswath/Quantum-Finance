import pytest
from datetime import date, timedelta
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.engagement import UserEngagementState, DailyQuest, XPLedgerEntry, WeeklyRecap
from app.models.learning import LearningLesson, LearningQuizQuestion, UserLearningProgress
from app.models.finance import Transaction
from app.services.engagement_service import (
    get_or_create_engagement_state,
    award_xp,
    update_daily_streak,
    get_daily_quest,
    complete_daily_quest,
    get_or_generate_weekly_recap,
    review_weekly_recap,
    _calculate_level,
    MAX_DAILY_XP_CAP,
)
from app.services.learning_service import (
    list_lessons,
    get_lesson_by_slug,
    submit_lesson_quiz,
    seed_curriculum_if_needed,
)


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_engagement_levels_and_titles():
    lvl, title, base, next_xp = _calculate_level(0)
    assert lvl == 1
    assert title == "Money Rookie"
    assert next_xp == 100

    lvl2, title2, _, _ = _calculate_level(150)
    assert lvl2 == 2
    assert title2 == "Budget Builder"

    lvl3, title3, _, _ = _calculate_level(250)
    assert lvl3 == 3
    assert title3 == "Wealth Architect"

    lvl4, title4, _, _ = _calculate_level(350)
    assert lvl4 == 4
    assert title4 == "FIRE Navigator"

    lvl5, title5, _, _ = _calculate_level(450)
    assert lvl5 == 5
    assert title5 == "Financial Sovereign"


def test_daily_quest_lifecycle(db_session):
    user_id = "user_quest_test"
    quest = get_daily_quest(db_session, user_id)
    assert quest is not None
    assert quest.completed is False
    assert quest.xp_reward > 0

    # Complete quest
    res = complete_daily_quest(db_session, user_id, str(quest.id))
    assert res["status"] == "completed"
    assert res["xp_rewarded"] == quest.xp_reward
    assert res["total_xp"] == quest.xp_reward

    # Duplicate completion must be idempotent
    dup = complete_daily_quest(db_session, user_id, str(quest.id))
    assert dup["status"] == "already_completed"
    assert dup["xp_rewarded"] == 0


def test_daily_xp_earning_cap(db_session):
    user_id = "user_xp_cap_test"

    # Attempt to award 80 XP
    res1 = award_xp(db_session, user_id, "action_1", 80, idempotency_key="key_1")
    assert res1["awarded"] == 80
    assert res1["daily_cap_reached"] is False

    # Attempt to award another 50 XP (exceeding 100 max daily cap)
    res2 = award_xp(db_session, user_id, "action_2", 50, idempotency_key="key_2")
    assert res2["awarded"] == 20  # capped at remaining 20
    assert res2["daily_cap_reached"] is True
    assert res2["total_xp"] == MAX_DAILY_XP_CAP


def test_streak_progression_and_saves(db_session):
    user_id = "user_streak_test"
    today = date.today()

    # Day 1: start streak
    s1 = update_daily_streak(db_session, user_id, activity_date=today - timedelta(days=2))
    assert s1["current_streak"] == 1

    # Day 2: consecutive activity
    s2 = update_daily_streak(db_session, user_id, activity_date=today - timedelta(days=1))
    assert s2["current_streak"] == 2

    # Day 4: missed 1 day (yesterday was skipped), but has streak saves available
    # days_missed = 2 from last_activity (yesterday - 1)
    s3 = update_daily_streak(db_session, user_id, activity_date=today + timedelta(days=1))
    assert s3["streak_saved"] is True
    assert s3["current_streak"] == 3
    assert s3["streak_saves_available"] == 1


def test_weekly_recap_and_money_date_review(db_session):
    user_id = "user_recap_test"
    today = date.today()

    # Add transaction inside the 7 day window
    tx = Transaction(
        user_id=user_id,
        amount=1200,
        type="expense",
        category="Groceries",
        transaction_date=today - timedelta(days=2),
    )
    db_session.add(tx)
    db_session.commit()

    recap = get_or_generate_weekly_recap(db_session, user_id)
    assert recap is not None
    assert recap.is_reviewed is False

    res = review_weekly_recap(db_session, user_id, str(recap.id))
    assert res["status"] == "reviewed"
    assert res["xp_awarded"] == 50


def test_financial_learning_curriculum_and_quiz(db_session):
    user_id = "user_learning_test"
    seed_curriculum_if_needed(db_session)

    lessons = list_lessons(db_session, user_id)
    assert len(lessons) >= 3
    assert any(l["slug"] == "emergency-fund-101" for l in lessons)

    detail = get_lesson_by_slug(db_session, "emergency-fund-101", user_id)
    assert detail is not None
    assert "content_md" in detail
    assert len(detail["questions"]) >= 1

    # Submit quiz answers (correct indices: [1, 2])
    quiz_res = submit_lesson_quiz(
        db=db_session,
        user_id=user_id,
        slug="emergency-fund-101",
        selected_options=[1, 2],
    )
    assert quiz_res["status"] == "completed"
    assert quiz_res["score_pct"] == 100
    assert quiz_res["xp_awarded"] == 25

    # Verify lesson is now marked completed
    updated_lessons = list_lessons(db_session, user_id)
    completed_lesson = next(l for l in updated_lessons if l["slug"] == "emergency-fund-101")
    assert completed_lesson["completed"] is True
