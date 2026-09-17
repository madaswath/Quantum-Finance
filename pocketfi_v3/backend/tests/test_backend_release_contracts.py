from datetime import datetime, timezone

import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.core.entitlements import get_entitlements_summary
from app.models.finance import Account, Transaction
from app.models.user import Profile
from app.services.dashboard_service import build_dashboard_analytics
from pydantic import ValidationError

from app.schemas.user import ProfileUpdate
from app.services.onboarding_service import get_onboarding_state, update_onboarding_state
from app.services.operation_service import register_applied_operation, revert_operation


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_entitlements_meter_usage_percentage(db_session):
    user_id = "quota_user"
    db_session.add(
        Profile(user_id=user_id, name="Quota User", email="quota@example.com", plan_tier="free")
    )
    db_session.commit()

    summary = get_entitlements_summary(db_session, user_id)
    meter = summary["meters"]["arthur_ai"]
    assert meter["used"] == 0
    assert meter["limit"] == 5
    assert meter["usage_percentage"] == 0


def test_dashboard_analytics_subset(db_session):
    user_id = "dash_user"
    db_session.add(Profile(user_id=user_id, name="Dash", email="dash@example.com", monthly_take_home=100000))
    db_session.commit()

    analytics = build_dashboard_analytics(db_session, user_id, "ytd")
    assert "monthly_trend" in analytics
    assert "wealth_summary" in analytics
    assert "goals_summary" in analytics
    assert "total_income" not in analytics
    assert "net_worth" not in analytics


def test_profile_update_rejects_invalid_monthly_income():
    with pytest.raises(ValidationError):
        ProfileUpdate(monthly_take_home=-1)
    with pytest.raises(ValidationError):
        ProfileUpdate(monthly_take_home=float("nan"))


def test_onboarding_state_completion(db_session):
    profile = Profile(user_id="ob_user", name="Onboard", email="ob@example.com")
    db_session.add(profile)
    db_session.commit()

    state = get_onboarding_state(profile)
    assert state["completion_percentage"] == 0
    assert state["current_step"] == 1

    updated = update_onboarding_state(
        profile,
        {"steps_completed": {"profile": True, "accounts": True}, "current_step": 3},
    )
    assert updated["completion_percentage"] == 50
    db_session.commit()

    state = get_onboarding_state(profile)
    assert state["steps_completed"]["profile"] is True


def test_reversible_operation_revert_transaction(db_session):
    user_id = "op_user"
    acc = Account(user_id=user_id, name="Primary", type="bank", balance=1000.0)
    db_session.add(acc)
    db_session.flush()

    tx = Transaction(
        user_id=user_id,
        account_id=acc.id,
        amount=100.0,
        type="expense",
        category="Food",
        transaction_date=datetime.now(timezone.utc).date(),
    )
    db_session.add(tx)
    db_session.flush()
    acc.balance = 900.0

    op = register_applied_operation(
        db_session,
        user_id=user_id,
        operation_type="transaction_create",
        entity_type="transaction",
        entity_id=tx.id,
        revert_payload={"transaction_id": str(tx.id)},
        ttl_seconds=60,
    )
    db_session.commit()

    result = revert_operation(db_session, user_id, str(op.id))
    assert result["status"] == "REVERTED"
    assert db_session.query(Transaction).filter(Transaction.id == tx.id).first() is None

    again = revert_operation(db_session, user_id, str(op.id))
    assert again["already_reverted"] is True


def test_account_sync_metadata_fields(db_session):
    acc = Account(
        user_id="sync_user",
        name="HDFC (1234)",
        type="bank",
        balance=5000,
        sync_source="aa",
        needs_reauth=False,
        last_synced_at=datetime.now(timezone.utc),
    )
    db_session.add(acc)
    db_session.commit()
    db_session.refresh(acc)

    assert acc.sync_source == "aa"
    assert acc.needs_reauth is False
    assert acc.last_synced_at is not None
