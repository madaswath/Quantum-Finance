"""P0-03 Free/Premium Subscription Entitlement and Authorization Matrix.

Verifies:
1. Direct HTTP API calls by Free users to paid features are strictly denied (HTTP 402).
2. Wealth/Premium users are permitted Wealth features.
3. Pro users are permitted Pro features.
4. Quota boundaries (exactly at quota, one beyond quota, repeated calls) strictly enforce paywall.
5. Paywall responses return consistent structured error contracts.
6. Free users cannot tamper with plan tier, entitlements, or usage counters through client parameters.
"""

import pytest
from datetime import date
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.models.user import Profile, UserSubscription
from app.models.billing import UserEntitlement
from app.models.finance import Account, Goal, Budget, UsageCounter
from app.core.entitlements import (
    PLAN_LIMITS,
    get_plan_tier,
    get_plan_limits,
    get_usage_count,
    consume_usage_quota,
    current_period_key,
)
from main import app
from tests.conftest import TestSessionLocal

client = TestClient(app)

FREE_USER_ID = "entitlement_user_free"
FREE_USER_EMAIL = "free_user@example.com"
WEALTH_USER_ID = "entitlement_user_wealth"
WEALTH_USER_EMAIL = "wealth_user@example.com"
PRO_USER_ID = "entitlement_user_pro"
PRO_USER_EMAIL = "pro_user@example.com"


@pytest.fixture(scope="module", autouse=True)
def setup_entitlements_database():
    db = TestSessionLocal()

    # 1. Setup Profiles
    for uid, email, name in [
        (FREE_USER_ID, FREE_USER_EMAIL, "Free User"),
        (WEALTH_USER_ID, WEALTH_USER_EMAIL, "Wealth User"),
        (PRO_USER_ID, PRO_USER_EMAIL, "Pro User"),
    ]:
        prof = db.query(Profile).filter(Profile.user_id == uid).first()
        if not prof:
            db.add(Profile(user_id=uid, email=email, name=name, is_admin=False, monthly_take_home=100000.0))
        else:
            prof.monthly_take_home = 100000.0

    # 2. Setup Subscriptions
    # Wealth User
    sub_w = db.query(UserSubscription).filter(UserSubscription.user_id == WEALTH_USER_ID).first()
    if not sub_w:
        db.add(UserSubscription(user_id=WEALTH_USER_ID, plan_tier="wealth", status="active"))
    else:
        sub_w.plan_tier = "wealth"
        sub_w.status = "active"

    # Pro User
    sub_p = db.query(UserSubscription).filter(UserSubscription.user_id == PRO_USER_ID).first()
    if not sub_p:
        db.add(UserSubscription(user_id=PRO_USER_ID, plan_tier="pro", status="active"))
    else:
        sub_p.plan_tier = "pro"
        sub_p.status = "active"

    db.commit()
    db.close()


def get_auth_headers(user_id: str, email: str) -> dict:
    token = create_access_token(data={"sub": user_id, "email": email, "is_admin": False})
    return {"Authorization": f"Bearer {token}"}


# ----------------------------------------------------------------------
# 1. MONTE CARLO FIRE FEATURE GATE (FREE vs WEALTH vs PRO)
# ----------------------------------------------------------------------
def test_monte_carlo_fire_feature_authorization_gate():
    """Free user calling Monte Carlo FIRE directly must get 402; Wealth/Pro succeeds."""
    fire_payload = {
        "current_age": 30,
        "target_retirement_age": 50,
        "current_annual_expense": 600000.0,
        "current_portfolio_value": 1000000.0,
        "monthly_investment": 50000.0,
        "simulation_count": 100,
    }

    # 1. Free user -> direct API call MUST return 402 Payment Required
    headers_free = get_auth_headers(FREE_USER_ID, FREE_USER_EMAIL)
    res_free = client.post("/api/v1/fire/monte-carlo", headers=headers_free, json=fire_payload)
    assert res_free.status_code == 402
    err = res_free.json().get("detail", {}).get("error", {})
    assert err.get("code") == "FEATURE_REQUIRES_PLAN"
    assert err.get("feature") == "monte_carlo_fire"
    assert err.get("plan") == "free"

    # 2. Wealth user -> permitted
    headers_wealth = get_auth_headers(WEALTH_USER_ID, WEALTH_USER_EMAIL)
    res_wealth = client.post("/api/v1/fire/monte-carlo", headers=headers_wealth, json=fire_payload)
    assert res_wealth.status_code == 200
    assert "success_probability" in res_wealth.json()

    # 3. Pro user -> permitted
    headers_pro = get_auth_headers(PRO_USER_ID, PRO_USER_EMAIL)
    res_pro = client.post("/api/v1/fire/monte-carlo", headers=headers_pro, json=fire_payload)
    assert res_pro.status_code == 200
    assert "success_probability" in res_pro.json()


# ----------------------------------------------------------------------
# 2. BUDGET AUTO-ALLOCATE FEATURE GATE
# ----------------------------------------------------------------------
def test_budget_auto_allocate_feature_authorization_gate():
    """Free user calling auto-allocate gets 402; Wealth/Pro user succeeds."""
    headers_free = get_auth_headers(FREE_USER_ID, FREE_USER_EMAIL)
    headers_wealth = get_auth_headers(WEALTH_USER_ID, WEALTH_USER_EMAIL)

    # Free user -> 402
    res_free = client.post("/api/v1/budget/auto-allocate", headers=headers_free)
    assert res_free.status_code == 402
    err = res_free.json().get("detail", {}).get("error", {})
    assert err.get("code") == "FEATURE_REQUIRES_PLAN"
    assert err.get("feature") == "budget_auto_allocate"

    # Wealth user -> 200
    res_wealth = client.post("/api/v1/budget/auto-allocate", headers=headers_wealth)
    assert res_wealth.status_code == 200


# ----------------------------------------------------------------------
# 3. ARTHUR AI USAGE QUOTA BOUNDARY TESTS
# ----------------------------------------------------------------------
def test_arthur_ai_usage_quota_boundary():
    """Free user has 5 conversations/month. 6th must return 402 AI_CREDITS_EXHAUSTED."""
    db = TestSessionLocal()
    period = current_period_key()
    # Reset usage counter for Free User
    counter = db.query(UsageCounter).filter(
        UsageCounter.user_id == FREE_USER_ID,
        UsageCounter.metric == "arthur_messages_per_month",
        UsageCounter.period_key == period,
    ).first()
    if counter:
        counter.used_count = 0
        db.commit()
    db.close()

    # Consume up to quota limit (5) directly using backend service
    db = TestSessionLocal()
    for i in range(5):
        usage = consume_usage_quota(db, FREE_USER_ID, "arthur_messages_per_month")
        assert usage["used"] == i + 1

    # 6th request beyond quota limit -> must raise 402
    with pytest.raises(Exception) as excinfo:
        consume_usage_quota(db, FREE_USER_ID, "arthur_messages_per_month")
    
    assert "AI_CREDITS_EXHAUSTED" in str(excinfo.value.detail)
    db.close()


# ----------------------------------------------------------------------
# 4. GOALS NUMERIC LIMIT ENFORCEMENT
# ----------------------------------------------------------------------
def test_goals_numeric_limit_enforcement():
    """Free user can create at most 2 goals (cap=2). 3rd goal must return 402."""
    headers_free = get_auth_headers(FREE_USER_ID, FREE_USER_EMAIL)
    db = TestSessionLocal()
    # Clean up existing goals for free user
    db.query(Goal).filter(Goal.user_id == FREE_USER_ID).delete()
    db.commit()
    db.close()

    # 1. Create Goal 1 -> 200 OK
    res1 = client.post(
        "/api/v1/goals",
        headers=headers_free,
        json={
            "title": "Free Goal 1",
            "target_amount": 50000.0,
            "current_amount": 5000.0,
            "target_year": 2028,
            "inflation_rate": 6.0,
        },
    )
    assert res1.status_code == 200

    # 2. Create Goal 2 -> 200 OK (Limit reached: 2/2)
    res2 = client.post(
        "/api/v1/goals",
        headers=headers_free,
        json={
            "title": "Free Goal 2",
            "target_amount": 100000.0,
            "current_amount": 10000.0,
            "target_year": 2029,
            "inflation_rate": 6.0,
        },
    )
    assert res2.status_code == 200

    # 3. Create Goal 3 (Beyond limit: 3/2) -> MUST return 402 Payment Required
    res3 = client.post(
        "/api/v1/goals",
        headers=headers_free,
        json={
            "title": "Free Goal 3 (Over Limit)",
            "target_amount": 200000.0,
            "current_amount": 0.0,
            "target_year": 2030,
            "inflation_rate": 6.0,
        },
    )
    assert res3.status_code == 402
    err = res3.json().get("detail", {}).get("error", {})
    assert err.get("code") == "PLAN_LIMIT_REACHED"
    assert err.get("feature") == "goals"
    assert err.get("limit") == 2
    assert err.get("usage") == 2


# ----------------------------------------------------------------------
# 5. DATA EXPORT QUOTA BOUNDARY TESTS
# ----------------------------------------------------------------------
def test_data_export_quota_boundary():
    """Free user has 1 data export/month. 2nd export attempt returns 402."""
    headers_free = get_auth_headers(FREE_USER_ID, FREE_USER_EMAIL)
    db = TestSessionLocal()
    period = current_period_key()
    counter = db.query(UsageCounter).filter(
        UsageCounter.user_id == FREE_USER_ID,
        UsageCounter.metric == "data_exports_per_month",
        UsageCounter.period_key == period,
    ).first()
    if counter:
        counter.used_count = 0
        db.commit()
    db.close()

    # 1. First Export -> 200 OK
    res1 = client.get("/api/v1/account/export", headers=headers_free)
    assert res1.status_code == 200

    # 2. Second Export (Exceeding quota) -> 402 Payment Required
    res2 = client.get("/api/v1/account/export", headers=headers_free)
    assert res2.status_code == 402
    err = res2.json().get("detail", {}).get("error", {})
    assert err.get("code") == "PLAN_LIMIT_REACHED"
    assert err.get("feature") == "exports"


# ----------------------------------------------------------------------
# 6. PLAN & ENTITLEMENT TAMPER RESISTANCE
# ----------------------------------------------------------------------
def test_free_user_cannot_tamper_plan_or_billing_state():
    """Client sending spoofed plan_tier or entitlement params cannot elevate privileges."""
    headers_free = get_auth_headers(FREE_USER_ID, FREE_USER_EMAIL)

    # 1. Client attempts to update profile with plan_tier = "pro"
    res_update = client.put(
        "/api/v1/auth/profile",
        headers=headers_free,
        json={"name": "Spoofed Pro User", "plan_tier": "pro"},
    )
    assert res_update.status_code == 200

    # 2. Check authoritative server entitlement state
    db = TestSessionLocal()
    authoritative_tier = get_plan_tier(db, FREE_USER_ID)
    assert authoritative_tier == "free"
    db.close()

    # 3. Direct API call to gated feature still fails
    res_gate = client.post("/api/v1/budget/auto-allocate", headers=headers_free)
    assert res_gate.status_code == 402


# ----------------------------------------------------------------------
# 7. ENTITLEMENTS SUMMARY CONTRACT VERIFICATION
# ----------------------------------------------------------------------
def test_entitlements_summary_contracts():
    """GET /api/v1/billing/entitlements returns trusted authoritative plan & limit specs."""
    for uid, email, expected_tier in [
        (FREE_USER_ID, FREE_USER_EMAIL, "free"),
        (WEALTH_USER_ID, WEALTH_USER_EMAIL, "wealth"),
        (PRO_USER_ID, PRO_USER_EMAIL, "pro"),
    ]:
        headers = get_auth_headers(uid, email)
        res = client.get("/api/v1/billing/entitlements", headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert data.get("plan_tier") == expected_tier
        assert "limits" in data
        assert "features" in data
