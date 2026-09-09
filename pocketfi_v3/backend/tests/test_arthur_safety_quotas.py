import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.finance import Account, Transaction, Budget, Goal
from app.models.user import Profile, UserSubscription
from app.services.arthur_context_service import (
    build_user_context,
    format_context_for_prompt,
    _scrub_pii,
    _mask_account_name,
    PROMPT_VERSION,
)
from app.core.entitlements import consume_usage_quota, get_entitlements_summary


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_pii_scrubbing_and_account_masking():
    raw_desc = "Paid ₹4,500 to user@example.com for card 4321876543219999 OTP sent to 9876543210"
    scrubbed = _scrub_pii(raw_desc)
    assert "user@example.com" not in scrubbed
    assert "[EMAIL_REDACTED]" in scrubbed
    assert "4321876543219999" not in scrubbed
    assert "9876543210" not in scrubbed
    assert "XXXX-####" in scrubbed

    masked_acc = _mask_account_name("HDFC Bank 501002345678")
    assert "501002345678" not in masked_acc
    assert "XXXX" in masked_acc


def test_user_context_pii_safety(db_session):
    user_id = "test_safe_user"
    prof = Profile(
        user_id=user_id,
        name="Alex Mercer",
        email="alex.mercer@secretcorp.com",
        monthly_take_home=120000,
        planned_retirement_age=55,
    )
    acc = Account(
        user_id=user_id,
        name="ICICI Salary 409988776655",
        type="bank",
        balance=450000,
    )
    tx = Transaction(
        user_id=user_id,
        amount=1500,
        type="expense",
        category="Shopping",
        description="Amazon order ref 998877665544 by alex.mercer@secretcorp.com",
    )
    budget = Budget(
        user_id=user_id,
        category="Shopping",
        allocated_amount=10000,
    )
    db_session.add_all([prof, acc, tx, budget])
    db_session.commit()

    context = build_user_context(db_session, user_id)
    assert context["user_id"] == user_id
    assert context["metadata"]["prompt_version"] == PROMPT_VERSION
    assert "accounts" in context["metadata"]["data_categories_used"]
    assert "budgets" in context["metadata"]["data_categories_used"]
    assert "recent_transactions" in context["metadata"]["data_categories_used"]

    # Verify accounts masked
    assert "409988776655" not in context["accounts"][0]["name"]
    # Verify transaction description scrubbed
    assert "alex.mercer@secretcorp.com" not in context["recent_transactions"][0]["description"]

    # Verify prompt string formatting
    prompt_str = format_context_for_prompt(context)
    assert "alex.mercer@secretcorp.com" not in prompt_str
    assert f"Prompt version: {PROMPT_VERSION}" in prompt_str


def test_entitlements_and_quota_consumption(db_session):
    user_id = "test_free_user"
    prof = Profile(user_id=user_id, email="free_tier@example.com", name="Free Tier User")
    db_session.add(prof)
    db_session.commit()

    entitlements = get_entitlements_summary(db_session, user_id)
    assert entitlements["plan_tier"] == "free"

    # Consume quota
    usage = consume_usage_quota(db_session, user_id, "arthur_messages_per_month")
    assert usage["metric"] == "arthur_messages_per_month"
    assert usage["used"] == 1
