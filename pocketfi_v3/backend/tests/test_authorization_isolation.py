"""P0-02 Authorization and Tenant Isolation Test Suite.

Verifies strict horizontal isolation (User A cannot access or mutate User B's data)
and vertical isolation (Non-admin users are strictly rejected from /admin routes).
"""

import pytest
from datetime import date
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.models.user import Profile
from app.models.finance import Account, Transaction, Budget, Goal, Asset, Liability
from main import app
from tests.conftest import TestSessionLocal

client = TestClient(app)


@pytest.fixture(scope="module", autouse=True)
def setup_database():
    db = TestSessionLocal()

    if not db.query(Profile).filter(Profile.user_id == "user_tenant_A").first():
        user_a = Profile(
            user_id="user_tenant_A",
            email="usera@example.com",
            name="User Alpha",
            is_admin=False,
        )
        db.add(user_a)

    if not db.query(Profile).filter(Profile.user_id == "user_tenant_B").first():
        user_b = Profile(
            user_id="user_tenant_B",
            email="userb@example.com",
            name="User Beta",
            is_admin=False,
        )
        db.add(user_b)

    if not db.query(Profile).filter(Profile.user_id == "user_admin_super").first():
        admin_user = Profile(
            user_id="user_admin_super",
            email="admin@pocketfi.in",
            name="PocketFi SuperAdmin",
            is_admin=True,
        )
        db.add(admin_user)
    db.commit()

    if not db.query(Account).filter(Account.user_id == "user_tenant_B").first():
        acc_b = Account(
            user_id="user_tenant_B",
            name="Beta HDFC Bank",
            type="bank",
            currency="INR",
            balance=50000.0,
        )
        db.add(acc_b)
        db.commit()
        db.refresh(acc_b)

        txn_b = Transaction(
            user_id="user_tenant_B",
            account_id=acc_b.id,
            transaction_date=date.today(),
            amount=2500.0,
            type="expense",
            category="Food & Dining",
            description="Private Dinner User B",
        )
        goal_b = Goal(
            user_id="user_tenant_B",
            title="User B Private Goal",
            target_amount=100000.0,
            current_amount=20000.0,
            target_year=2030,
        )
        asset_b = Asset(
            user_id="user_tenant_B",
            name="User B Stocks",
            asset_class="Equity",
            current_value=150000.0,
        )
        db.add_all([txn_b, goal_b, asset_b])
        db.commit()
    db.close()


def get_auth_headers(user_id: str, email: str, is_admin: bool = False) -> dict:
    token = create_access_token(data={"sub": user_id, "email": email, "is_admin": is_admin})
    return {"Authorization": f"Bearer {token}"}


def test_horizontal_isolation_ledger_transactions():
    """User A must NOT be able to view, update, or delete User B's transactions."""
    db = TestSessionLocal()
    txn_b = db.query(Transaction).filter(Transaction.user_id == "user_tenant_B").first()
    db.close()
    assert txn_b is not None

    headers_a = get_auth_headers("user_tenant_A", "usera@example.com")

    # 1. User A lists transactions -> should NOT see User B's transaction
    res = client.get("/api/v1/ledger/transactions", headers=headers_a)
    assert res.status_code == 200
    transactions = res.json().get("items", [])
    b_ids = [t["id"] for t in transactions if t.get("user_id") == "user_tenant_B"]
    assert len(b_ids) == 0

    # 2. User A attempts to update User B's transaction -> must be rejected (404 or 403)
    update_res = client.put(
        f"/api/v1/ledger/transactions/{txn_b.id}",
        headers=headers_a,
        json={"amount": 99999.0, "category": "Food & Dining"},
    )
    assert update_res.status_code in {403, 404}

    # 3. User A attempts to delete User B's transaction -> must be rejected
    del_res = client.delete(f"/api/v1/ledger/transactions/{txn_b.id}", headers=headers_a)
    assert del_res.status_code in {403, 404}


def test_horizontal_isolation_accounts_and_portfolio():
    """User A must NOT be able to access User B's accounts, assets, or liabilities."""
    db = TestSessionLocal()
    acc_b = db.query(Account).filter(Account.user_id == "user_tenant_B").first()
    db.close()

    headers_a = get_auth_headers("user_tenant_A", "usera@example.com")

    # User A lists accounts -> User B's account must not be present
    res = client.get("/api/v1/accounts", headers=headers_a)
    assert res.status_code == 200
    accounts = res.json() if isinstance(res.json(), list) else res.json().get("accounts", [])
    assert all(a["user_id"] == "user_tenant_A" for a in accounts)

    # User A attempts to mutate User B's account balance
    res_mutate = client.put(
        f"/api/v1/accounts/{acc_b.id}",
        headers=headers_a,
        json={"name": "Hacked Account", "balance": 0.0},
    )
    assert res_mutate.status_code in {403, 404}


def test_horizontal_isolation_goals():
    """User A must NOT see or mutate User B's goals."""
    db = TestSessionLocal()
    goal_b = db.query(Goal).filter(Goal.user_id == "user_tenant_B").first()
    db.close()

    headers_a = get_auth_headers("user_tenant_A", "usera@example.com")

    res = client.get("/api/v1/goals", headers=headers_a)
    assert res.status_code == 200
    goals = res.json() if isinstance(res.json(), list) else res.json().get("goals", [])
    assert all(g.get("user_id") == "user_tenant_A" for g in goals)

    # Attempt delete
    del_res = client.delete(f"/api/v1/goals/{goal_b.id}", headers=headers_a)
    assert del_res.status_code in {403, 404}


def test_vertical_privilege_isolation_admin_endpoints():
    """Non-admin User A must be strictly rejected (403 Forbidden) from all /admin routes."""
    headers_a = get_auth_headers("user_tenant_A", "usera@example.com", is_admin=False)
    headers_admin = get_auth_headers("user_admin_super", "admin@pocketfi.in", is_admin=True)

    admin_routes = [
        ("GET", "/api/v1/admin/users"),
        ("GET", "/api/v1/admin/health"),
        ("GET", "/api/v1/admin/billing/overview"),
    ]

    for method, path in admin_routes:
        # Non-admin request -> MUST return 403 Forbidden
        if method == "GET":
            non_admin_res = client.get(path, headers=headers_a)
        else:
            non_admin_res = client.post(path, headers=headers_a, json={})

        assert non_admin_res.status_code == 403, f"Non-admin reached {path} with status {non_admin_res.status_code}"

        # SuperAdmin request -> MUST succeed
        if method == "GET":
            admin_res = client.get(path, headers=headers_admin)
            assert admin_res.status_code == 200, f"Admin failed {path} with status {admin_res.status_code}"


def test_zero_trust_on_client_submitted_user_id():
    """Even if client passes a malicious user_id in the body, the backend enforces authenticated token sub."""
    headers_a = get_auth_headers("user_tenant_A", "usera@example.com")

    # User A tries to create a transaction claiming it belongs to User B in body
    res = client.post(
        "/api/v1/ledger/transactions",
        headers=headers_a,
        json={
            "user_id": "user_tenant_B",  # Malicious spoof attempt
            "amount": 1000.0,
            "type": "expense",
            "category": "Shopping & Personal",
            "description": "Spoofed Transaction",
            "transaction_date": str(date.today()),
        },
    )
    assert res.status_code in {200, 201}
    created = res.json()
    # The created transaction MUST be authoritatively bound to User A, NOT User B
    assert created.get("user_id") == "user_tenant_A"
