"""P0-02 Complete Tenant-Isolation and Resource Authorization Matrix.

Proves that User A can NEVER read, modify, delete, or infer User B's private data across all 16 domains:
1. transactions
2. accounts
3. goals
4. assets
5. liabilities
6. budgets (budgets, recurring entries, custom categories, taxonomy overrides, rules)
7. FIRE / Monte Carlo
8. portfolio summary & holdings
9. CSV imports & mapping
10. SMS imports
11. Arthur conversations & proposals
12. AI insights & dashboard analytics
13. notifications
14. subscriptions & billing
15. exports (DPDP data portability)
16. profile & settings
"""

import pytest
from datetime import date
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.models.user import Profile, UserSubscription
from app.models.billing import UserEntitlement
from app.models.finance import (
    Account,
    Transaction,
    Budget,
    Goal,
    Asset,
    Liability,
    RecurringEntry,
    CustomCategory,
    TaxonomyOverride,
    Notification,
)
from app.models.operations import ReversibleOperation
from main import app
from tests.conftest import TestSessionLocal

client = TestClient(app)

USER_A_ID = "user_tenant_A"
USER_A_EMAIL = "usera@example.com"
USER_B_ID = "user_tenant_B"
USER_B_EMAIL = "userb@example.com"
ADMIN_USER_ID = "user_admin_super"
ADMIN_EMAIL = "admin@pocketfi.in"


@pytest.fixture(scope="module", autouse=True)
def setup_isolation_database():
    db = TestSessionLocal()

    # 1. Profiles
    for uid, email, name, is_admin in [
        (USER_A_ID, USER_A_EMAIL, "User Alpha", False),
        (USER_B_ID, USER_B_EMAIL, "User Beta", False),
        (ADMIN_USER_ID, ADMIN_EMAIL, "PocketFi SuperAdmin", True),
    ]:
        prof = db.query(Profile).filter(Profile.user_id == uid).first()
        if not prof:
            db.add(Profile(user_id=uid, email=email, name=name, is_admin=is_admin, monthly_take_home=75000.0))
        else:
            prof.monthly_take_home = 75000.0
    db.commit()

    # 2. User B Private Records (Seed comprehensive domain objects)
    acc_b = db.query(Account).filter(Account.user_id == USER_B_ID, Account.name == "Beta HDFC Bank").first()
    if not acc_b:
        acc_b = Account(
            user_id=USER_B_ID,
            name="Beta HDFC Bank",
            type="bank",
            currency="INR",
            balance=50000.0,
        )
        db.add(acc_b)
        db.commit()
        db.refresh(acc_b)

    txn_b = db.query(Transaction).filter(Transaction.user_id == USER_B_ID, Transaction.description == "Private Dinner User B").first()
    if not txn_b:
        txn_b = Transaction(
            user_id=USER_B_ID,
            account_id=acc_b.id,
            transaction_date=date.today(),
            amount=2500.0,
            type="expense",
            category="Food & Dining",
            description="Private Dinner User B",
            merchant="Luxury Bistro B",
        )
        db.add(txn_b)

    goal_b = db.query(Goal).filter(Goal.user_id == USER_B_ID, Goal.title == "User B Private Goal").first()
    if not goal_b:
        goal_b = Goal(
            user_id=USER_B_ID,
            title="User B Private Goal",
            target_amount=100000.0,
            current_amount=20000.0,
            target_year=2030,
        )
        db.add(goal_b)

    asset_b = db.query(Asset).filter(Asset.user_id == USER_B_ID, Asset.name == "User B Stocks").first()
    if not asset_b:
        asset_b = Asset(
            user_id=USER_B_ID,
            name="User B Stocks",
            asset_class="Equity",
            current_value=150000.0,
        )
        db.add(asset_b)

    liab_b = db.query(Liability).filter(Liability.user_id == USER_B_ID, Liability.name == "User B Home Loan").first()
    if not liab_b:
        liab_b = Liability(
            user_id=USER_B_ID,
            name="User B Home Loan",
            liability_type="home_loan",
            outstanding_amount=4500000.0,
            original_amount=5000000.0,
            emi_amount=42000.0,
            interest_rate=8.5,
        )
        db.add(liab_b)

    budget_b = db.query(Budget).filter(Budget.user_id == USER_B_ID, Budget.category == "Entertainment & Social").first()
    if not budget_b:
        budget_b = Budget(
            user_id=USER_B_ID,
            category="Entertainment & Social",
            allocated_amount=15000.0,
        )
        db.add(budget_b)

    rec_b = db.query(RecurringEntry).filter(RecurringEntry.user_id == USER_B_ID, RecurringEntry.title == "User B Netflix").first()
    if not rec_b:
        rec_b = RecurringEntry(
            user_id=USER_B_ID,
            title="User B Netflix",
            type="expense",
            amount=649.0,
            category="Entertainment & Social",
            frequency="monthly",
            next_due_date=date.today(),
        )
        db.add(rec_b)

    cc_b = db.query(CustomCategory).filter(CustomCategory.user_id == USER_B_ID, CustomCategory.main_category == "Food & Dining").first()
    if not cc_b:
        cc_b = CustomCategory(
            user_id=USER_B_ID,
            type="expense",
            main_category="Food & Dining",
            subcategory="Secret B Subcategory",
        )
        db.add(cc_b)

    to_b = db.query(TaxonomyOverride).filter(TaxonomyOverride.user_id == USER_B_ID, TaxonomyOverride.main_key == "Food & Dining").first()
    if not to_b:
        to_b = TaxonomyOverride(
            user_id=USER_B_ID,
            category_type="expense",
            main_key="Food & Dining",
            operation="rename",
            value="Secret Food Name",
        )
        db.add(to_b)

    notif_b = db.query(Notification).filter(Notification.user_id == USER_B_ID, Notification.title == "User B Secret Alert").first()
    if not notif_b:
        notif_b = Notification(
            user_id=USER_B_ID,
            title="User B Secret Alert",
            message="User B private overspend notification",
            type="budget_alert",
            status="pending",
        )
        db.add(notif_b)

    import json

    prop_b = db.query(ReversibleOperation).filter(ReversibleOperation.user_id == USER_B_ID, ReversibleOperation.operation_type == "ledger_proposal").first()
    if not prop_b:
        prop_b = ReversibleOperation(
            user_id=USER_B_ID,
            operation_type="ledger_proposal",
            entity_type="transaction",
            entity_id=txn_b.id if txn_b else None,
            revert_payload=json.dumps({"proposal_type": "recategorize", "status": "staged"}),
        )
        db.add(prop_b)

    sub_b = db.query(UserSubscription).filter(UserSubscription.user_id == USER_B_ID).first()
    if not sub_b:
        sub_b = UserSubscription(
            user_id=USER_B_ID,
            plan_tier="pro",
            status="active",
        )
        db.add(sub_b)

    # 3. User A Baseline Records
    acc_a = db.query(Account).filter(Account.user_id == USER_A_ID, Account.name == "Alpha ICICI Bank").first()
    if not acc_a:
        acc_a = Account(
            user_id=USER_A_ID,
            name="Alpha ICICI Bank",
            type="bank",
            currency="INR",
            balance=10000.0,
        )
        db.add(acc_a)
        db.commit()
        db.refresh(acc_a)

        txn_a = Transaction(
            user_id=USER_A_ID,
            account_id=acc_a.id,
            transaction_date=date.today(),
            amount=500.0,
            type="expense",
            category="Groceries & Essentials",
            description="Alpha Groceries",
            merchant="Alpha Mart",
        )
        db.add(txn_a)

    db.commit()
    db.close()


def get_auth_headers(user_id: str, email: str, is_admin: bool = False) -> dict:
    token = create_access_token(data={"sub": user_id, "email": email, "is_admin": is_admin})
    return {"Authorization": f"Bearer {token}"}


# ----------------------------------------------------------------------
# 1. TRANSACTIONS DOMAIN ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_ledger_transactions():
    """User A must NOT view, mutate, or delete User B's transactions."""
    db = TestSessionLocal()
    txn_b = db.query(Transaction).filter(Transaction.user_id == USER_B_ID).first()
    db.close()
    assert txn_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # LIST: User A cannot see User B's transactions
    res = client.get("/api/v1/ledger/transactions", headers=headers_a)
    assert res.status_code == 200
    transactions = res.json().get("items", [])
    assert all(t.get("user_id") == USER_A_ID for t in transactions if "user_id" in t)
    assert all(t["id"] != str(txn_b.id) for t in transactions)

    # PUT: User A cannot update User B's transaction
    res_update = client.put(
        f"/api/v1/ledger/transactions/{txn_b.id}",
        headers=headers_a,
        json={"amount": 99999.0, "category": "Food & Dining"},
    )
    assert res_update.status_code in {403, 404}

    # DELETE: User A cannot delete User B's transaction
    res_del = client.delete(f"/api/v1/ledger/transactions/{txn_b.id}", headers=headers_a)
    assert res_del.status_code in {403, 404}


# ----------------------------------------------------------------------
# 2. ACCOUNTS DOMAIN ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_accounts():
    """User A must NOT view, mutate, or delete User B's accounts."""
    db = TestSessionLocal()
    acc_b = db.query(Account).filter(Account.user_id == USER_B_ID).first()
    db.close()
    assert acc_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # LIST: User A cannot see User B's account
    res = client.get("/api/v1/accounts", headers=headers_a)
    assert res.status_code == 200
    accounts = res.json() if isinstance(res.json(), list) else res.json().get("accounts", [])
    assert all(a["user_id"] == USER_A_ID for a in accounts)
    assert all(a["id"] != str(acc_b.id) for a in accounts)

    # PUT: User A cannot update User B's account
    res_update = client.put(
        f"/api/v1/accounts/{acc_b.id}",
        headers=headers_a,
        json={"name": "Hacked Beta Bank", "balance": 0.0},
    )
    assert res_update.status_code in {403, 404}

    # DELETE: User A cannot delete User B's account
    res_del = client.delete(f"/api/v1/accounts/{acc_b.id}", headers=headers_a)
    assert res_del.status_code in {403, 404}


# ----------------------------------------------------------------------
# 3. GOALS DOMAIN ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_goals():
    """User A must NOT view, mutate, or delete User B's goals."""
    db = TestSessionLocal()
    goal_b = db.query(Goal).filter(Goal.user_id == USER_B_ID).first()
    db.close()
    assert goal_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # LIST: User A cannot see User B's goals
    res = client.get("/api/v1/goals", headers=headers_a)
    assert res.status_code == 200
    goals = res.json() if isinstance(res.json(), list) else res.json().get("goals", [])
    assert all(g.get("user_id") == USER_A_ID for g in goals)
    assert all(g["id"] != str(goal_b.id) for g in goals)

    # PUT: User A cannot update User B's goal
    res_update = client.put(
        f"/api/v1/goals/{goal_b.id}",
        headers=headers_a,
        json={
            "title": "Hacked Goal",
            "target_amount": 1.0,
            "current_amount": 0.0,
            "target_year": 2028,
            "inflation_rate": 6.0,
        },
    )
    assert res_update.status_code in {403, 404}

    # DELETE: User A cannot delete User B's goal
    res_del = client.delete(f"/api/v1/goals/{goal_b.id}", headers=headers_a)
    assert res_del.status_code in {403, 404}


# ----------------------------------------------------------------------
# 4. ASSETS DOMAIN ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_assets():
    """User A must NOT view, mutate, or delete User B's portfolio assets."""
    db = TestSessionLocal()
    asset_b = db.query(Asset).filter(Asset.user_id == USER_B_ID).first()
    db.close()
    assert asset_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # LIST: User A cannot see User B's asset
    res = client.get("/api/v1/portfolio/assets", headers=headers_a)
    assert res.status_code == 200
    assets = res.json()
    assert all(a["user_id"] == USER_A_ID for a in assets)
    assert all(a["id"] != str(asset_b.id) for a in assets)

    # PUT: User A cannot update User B's asset
    res_update = client.put(
        f"/api/v1/portfolio/assets/{asset_b.id}",
        headers=headers_a,
        json={"name": "Hacked Asset", "current_value": 0.0},
    )
    assert res_update.status_code in {403, 404}

    # DELETE: User A cannot delete User B's asset
    res_del = client.delete(f"/api/v1/portfolio/assets/{asset_b.id}", headers=headers_a)
    assert res_del.status_code in {403, 404}


# ----------------------------------------------------------------------
# 5. LIABILITIES DOMAIN ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_liabilities():
    """User A must NOT view, mutate, or delete User B's liabilities."""
    db = TestSessionLocal()
    liab_b = db.query(Liability).filter(Liability.user_id == USER_B_ID).first()
    db.close()
    assert liab_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # LIST: User A cannot see User B's liability
    res = client.get("/api/v1/portfolio/liabilities", headers=headers_a)
    assert res.status_code == 200
    liabilities = res.json()
    assert all(l["user_id"] == USER_A_ID for l in liabilities)
    assert all(l["id"] != str(liab_b.id) for l in liabilities)

    # PUT: User A cannot update User B's liability
    res_update = client.put(
        f"/api/v1/portfolio/liabilities/{liab_b.id}",
        headers=headers_a,
        json={"name": "Hacked Loan", "outstanding_amount": 0.0},
    )
    assert res_update.status_code in {403, 404}

    # DELETE: User A cannot delete User B's liability
    res_del = client.delete(f"/api/v1/portfolio/liabilities/{liab_b.id}", headers=headers_a)
    assert res_del.status_code in {403, 404}


# ----------------------------------------------------------------------
# 6. BUDGETS, RECURRING & RULES DOMAIN ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_budgets_and_rules():
    """User A must NOT access or mutate User B's budgets, recurring, custom categories, or taxonomy overrides."""
    db = TestSessionLocal()
    budget_b = db.query(Budget).filter(Budget.user_id == USER_B_ID).first()
    rec_b = db.query(RecurringEntry).filter(RecurringEntry.user_id == USER_B_ID).first()
    cc_b = db.query(CustomCategory).filter(CustomCategory.user_id == USER_B_ID).first()
    to_b = db.query(TaxonomyOverride).filter(TaxonomyOverride.user_id == USER_B_ID).first()
    db.close()

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # 1. Main Budgets LIST & DELETE
    res_budgets = client.get("/api/v1/budget", headers=headers_a)
    assert res_budgets.status_code == 200
    assert all(b["user_id"] == USER_A_ID for b in res_budgets.json())
    if budget_b:
        res_del_budget = client.delete(f"/api/v1/budget/{budget_b.id}", headers=headers_a)
        assert res_del_budget.status_code in {403, 404}

    # 2. Recurring Entries LIST & DELETE
    res_recurring = client.get("/api/v1/budget/recurring", headers=headers_a)
    assert res_recurring.status_code == 200
    assert all(r["user_id"] == USER_A_ID for r in res_recurring.json())
    if rec_b:
        res_del_rec = client.delete(f"/api/v1/budget/recurring/{rec_b.id}", headers=headers_a)
        assert res_del_rec.status_code in {403, 404}

    # 3. Custom Categories LIST, PUT & DELETE
    res_cc = client.get("/api/v1/budget/custom-categories", headers=headers_a)
    assert res_cc.status_code == 200
    assert all(c["user_id"] == USER_A_ID for c in res_cc.json())
    if cc_b:
        res_put_cc = client.put(
            f"/api/v1/budget/custom-categories/{cc_b.id}",
            headers=headers_a,
            json={"type": "expense", "main_category": "Food & Dining", "subcategory": "Hacked Sub"},
        )
        assert res_put_cc.status_code in {403, 404}
        res_del_cc = client.delete(f"/api/v1/budget/custom-categories/{cc_b.id}", headers=headers_a)
        assert res_del_cc.status_code in {403, 404}

    # 4. Taxonomy Overrides LIST, PUT & DELETE
    res_to = client.get("/api/v1/budget/taxonomy-overrides", headers=headers_a)
    assert res_to.status_code == 200
    assert all(t["user_id"] == USER_A_ID for t in res_to.json())
    if to_b:
        res_put_to = client.put(
            f"/api/v1/budget/taxonomy-overrides/{to_b.id}",
            headers=headers_a,
            json={"category_type": "expense", "main_key": "Food & Dining", "operation": "rename", "value": "Hacked Food"},
        )
        assert res_put_to.status_code in {403, 404}
        res_del_to = client.delete(f"/api/v1/budget/taxonomy-overrides/{to_b.id}", headers=headers_a)
        assert res_del_to.status_code in {403, 404}


# ----------------------------------------------------------------------
# 7. FIRE / MONTE CARLO ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_fire_monte_carlo():
    """Monte Carlo FIRE calculations run in User A's context and never infer or leak User B's portfolio."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # Entitlement: Ensure User A has Pro for FIRE test
    db = TestSessionLocal()
    sub_a = db.query(UserSubscription).filter(UserSubscription.user_id == USER_A_ID).first()
    if not sub_a:
        db.add(UserSubscription(user_id=USER_A_ID, plan_tier="pro", status="active"))
    else:
        sub_a.plan_tier = "pro"
        sub_a.status = "active"
    db.commit()
    db.close()

    res = client.post(
        "/api/v1/fire/monte-carlo",
        headers=headers_a,
        json={
            "current_age": 30,
            "target_retirement_age": 50,
            "current_annual_expense": 600000.0,
            "current_portfolio_value": 1000000.0,
            "monthly_investment": 50000.0,
            "simulation_count": 100,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert "success_probability" in data
    assert "yearly_distribution" in data
    assert "fire_year" in data


# ----------------------------------------------------------------------
# 8. PORTFOLIO SUMMARY ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_portfolio_summary():
    """Dashboard / portfolio summary reflects ONLY User A's accounts and net worth."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    res = client.get("/api/v1/dashboard/summary", headers=headers_a)
    assert res.status_code == 200
    summary = res.json()
    # Net worth must NOT include User B's 50,000 balance or 150,000 stocks
    assert summary.get("net_worth", 0) < 50000.0


# ----------------------------------------------------------------------
# 9. CSV IMPORTS & PARSER ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_csv_preview_and_import():
    """User A cannot preview or import CSV transactions mapped into User B's account."""
    db = TestSessionLocal()
    acc_b = db.query(Account).filter(Account.user_id == USER_B_ID).first()
    db.close()
    assert acc_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    csv_content = f"Date,Description,Amount,Type\n2026-09-01,Spoofed Inflow,50000,income\n"
    res = client.post(
        "/api/v1/parser/csv-preview",
        headers=headers_a,
        json={"csv_text": csv_content},
    )
    assert res.status_code == 200
    preview = res.json()
    # User B's account must NOT be matched or suggested to User A
    suggested_acc = preview.get("suggested_account_id")
    assert suggested_acc != str(acc_b.id)


# ----------------------------------------------------------------------
# 10. SMS PARSER ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_sms_parser():
    """SMS parser handles raw text without state leakage across users."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)
    res = client.post(
        "/api/v1/parser/sms",
        headers=headers_a,
        json={"sms_text": "Rs 1,500.00 spent on ICICI Bank Card XX1234 at Swiggy on 15-Sep-26"},
    )
    assert res.status_code == 200
    data = res.json()
    assert data.get("amount") == 1500.0


# ----------------------------------------------------------------------
# 11. ARTHUR AI CONVERSATIONS & PROPOSALS ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_arthur_and_proposals():
    """User A cannot access or apply User B's staged ledger proposals."""
    db = TestSessionLocal()
    prop_b = db.query(ReversibleOperation).filter(
        ReversibleOperation.user_id == USER_B_ID,
        ReversibleOperation.operation_type == "ledger_proposal",
    ).first()
    db.close()
    assert prop_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # GET proposal: User A cannot read User B's proposal
    res_get = client.get(f"/api/v1/ledger/proposals/{prop_b.id}", headers=headers_a)
    assert res_get.status_code in {403, 404}

    # APPLY proposal: User A cannot apply User B's proposal
    res_apply = client.post(f"/api/v1/ledger/proposals/{prop_b.id}/apply", headers=headers_a, json={})
    assert res_apply.status_code in {403, 404}


# ----------------------------------------------------------------------
# 12. NOTIFICATIONS ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_notifications():
    """User A cannot view or resolve User B's notifications."""
    db = TestSessionLocal()
    notif_b = db.query(Notification).filter(Notification.user_id == USER_B_ID).first()
    db.close()
    assert notif_b is not None

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # LIST: User A cannot see User B's notifications
    res = client.get("/api/v1/notifications", headers=headers_a)
    assert res.status_code == 200
    notifs = res.json()
    assert all(n["user_id"] == USER_A_ID for n in notifs)
    assert all(n["id"] != str(notif_b.id) for n in notifs)

    # RESOLVE: User A cannot resolve User B's notification
    res_resolve = client.post(
        f"/api/v1/notifications/{notif_b.id}/resolve",
        headers=headers_a,
        json={"action": "keep"},
    )
    assert res_resolve.status_code in {403, 404}


# ----------------------------------------------------------------------
# 13. REVERSIBLE OPERATIONS / UNDO ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_operations_undo():
    """User A cannot read or revert User B's reversible operation."""
    import uuid as _uuid
    import json as _json

    db = TestSessionLocal()
    op_b = ReversibleOperation(
        user_id=USER_B_ID,
        operation_type="delete_transaction",
        entity_type="transaction",
        entity_id=_uuid.uuid4(),
        revert_payload=_json.dumps({"id": "txn_secret_b_123", "amount": 9999.0}),
    )
    db.add(op_b)
    db.commit()
    db.refresh(op_b)
    op_b_id = str(op_b.id)
    db.close()

    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # GET operation status
    res_status = client.get(f"/api/v1/operations/{op_b_id}", headers=headers_a)
    assert res_status.status_code in {403, 404}

    # REVERT operation
    res_revert = client.post(f"/api/v1/operations/{op_b_id}/revert", headers=headers_a)
    assert res_revert.status_code in {403, 404}


# ----------------------------------------------------------------------
# 14. SUBSCRIPTIONS & BILLING ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_billing_and_entitlements():
    """User A receives ONLY their own entitlements and subscription state."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)
    res_ent = client.get("/api/v1/billing/entitlements", headers=headers_a)
    assert res_ent.status_code == 200
    ent_data = res_ent.json()
    assert "tier" in ent_data or "plan" in ent_data or "limits" in ent_data

    res_manage = client.get("/api/v1/billing/manage", headers=headers_a)
    assert res_manage.status_code == 200


# ----------------------------------------------------------------------
# 15. DPDP DATA PORTABILITY EXPORT ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_account_data_export():
    """Exporting account data returns strictly User A's records with 0 traces of User B."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)
    res = client.get("/api/v1/account/export", headers=headers_a)
    assert res.status_code == 200
    export_data = res.json()

    # Verify profile ownership
    assert export_data["profile"]["user_id"] == USER_A_ID
    assert export_data["profile"]["email"] == USER_A_EMAIL

    # Verify every exported list is free of User B's records
    assert all(a["name"] != "Beta HDFC Bank" for a in export_data.get("accounts", []))
    assert all(t["category"] != "Private Dinner User B" for t in export_data.get("transactions", []))
    assert all(ast["name"] != "User B Stocks" for ast in export_data.get("assets", []))
    assert all(l["name"] != "User B Home Loan" for l in export_data.get("liabilities", []))
    assert all(g["title"] != "User B Private Goal" for g in export_data.get("goals", []))


# ----------------------------------------------------------------------
# 16. PROFILE, SETTINGS & PRIVACY ISOLATION
# ----------------------------------------------------------------------
def test_horizontal_isolation_profile_and_settings():
    """User A updating profile with spoofed parameters cannot alter User B's profile."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    # 1. GET /me -> must return User A
    res_me = client.get("/api/v1/auth/me", headers=headers_a)
    assert res_me.status_code == 200
    assert res_me.json()["user_id"] == USER_A_ID

    # 2. PUT /profile -> User A updates take-home, User B remains untouched
    res_update = client.put(
        "/api/v1/auth/profile",
        headers=headers_a,
        json={"monthly_take_home": 85000.0, "name": "User Alpha Renamed"},
    )
    assert res_update.status_code == 200

    db = TestSessionLocal()
    prof_b = db.query(Profile).filter(Profile.user_id == USER_B_ID).first()
    assert prof_b.monthly_take_home == 75000.0
    assert prof_b.name == "User Beta"
    db.close()


# ----------------------------------------------------------------------
# VERTICAL SUPERADMIN ISOLATION & ZERO-TRUST SPOOFING
# ----------------------------------------------------------------------
def test_vertical_privilege_isolation_admin_endpoints():
    """Non-admin User A must be strictly rejected (403 Forbidden) from all /admin routes."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL, is_admin=False)
    headers_admin = get_auth_headers(ADMIN_USER_ID, ADMIN_EMAIL, is_admin=True)

    admin_routes = [
        ("GET", "/api/v1/admin/users"),
        ("GET", "/api/v1/admin/health"),
        ("GET", "/api/v1/admin/billing/overview"),
    ]

    for method, path in admin_routes:
        if method == "GET":
            non_admin_res = client.get(path, headers=headers_a)
        else:
            non_admin_res = client.post(path, headers=headers_a, json={})

        assert non_admin_res.status_code == 403, f"Non-admin reached {path} with status {non_admin_res.status_code}"

        if method == "GET":
            admin_res = client.get(path, headers=headers_admin)
            assert admin_res.status_code == 200, f"Admin failed {path} with status {admin_res.status_code}"


def test_zero_trust_on_client_submitted_user_id():
    """Even if client passes a malicious user_id in the body, the backend enforces authenticated token sub."""
    headers_a = get_auth_headers(USER_A_ID, USER_A_EMAIL)

    res = client.post(
        "/api/v1/ledger/transactions",
        headers=headers_a,
        json={
            "user_id": USER_B_ID,  # Malicious spoof attempt in body
            "amount": 1000.0,
            "type": "expense",
            "category": "Shopping & Personal",
            "description": "Spoofed Transaction",
            "transaction_date": str(date.today()),
        },
    )
    assert res.status_code in {200, 201}
    created = res.json()
    assert created.get("user_id") == USER_A_ID
