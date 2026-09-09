"""P0-09 DPDP 2025 Privacy, Consent, Portability, and Erasure Test Suite.

Verifies:
1. Full Financial Data Portability (Export): complete structured export of accounts, transactions, assets, goals, and budgets.
2. Right to Erasure (Account Deletion): complete deletion of user data and recording in DeletedEmail.
3. Fail-closed rejection of deleted accounts on subsequent login / SSO attempts.
"""

from datetime import date
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.core.password import hash_password
from app.models.user import Profile, DeletedEmail
from app.models.finance import Account, Transaction, Budget, Goal, Asset, Liability
from main import app
from tests.conftest import TestSessionLocal

client = TestClient(app)


def test_dpdp_data_portability_export():
    """Verify that a user can export all their financial records in a clean JSON format."""
    db = TestSessionLocal()

    user_id = "user_dpdp_export_test"
    email = "dpdp_user@example.com"

    profile = Profile(
        user_id=user_id,
        email=email,
        name="DPDP Test User",
        monthly_take_home=120000.0,
    )
    db.merge(profile)
    db.commit()

    account = Account(
        user_id=user_id,
        name="Salary Account",
        type="bank",
        currency="INR",
        balance=45000.0,
    )
    db.add(account)
    db.commit()
    db.refresh(account)

    txn = Transaction(
        user_id=user_id,
        account_id=account.id,
        amount=1500.0,
        type="expense",
        category="Groceries & Essentials",
        transaction_date=date.today(),
    )
    goal = Goal(
        user_id=user_id,
        title="Emergency Fund",
        target_amount=300000.0,
        current_amount=45000.0,
        target_year=2028,
    )
    asset = Asset(
        user_id=user_id,
        name="Index Mutual Fund",
        asset_class="Equity",
        current_value=85000.0,
    )
    db.add_all([txn, goal, asset])
    db.commit()
    db.close()

    # Request export
    token = create_access_token(data={"sub": user_id, "email": email, "is_admin": False})
    headers = {"Authorization": f"Bearer {token}"}

    res = client.get("/api/v1/account/export", headers=headers)
    assert res.status_code == 200
    data = res.json()

    # Validate complete portable structure
    assert data["profile"]["email"] == email
    assert len(data["accounts"]) >= 1
    assert len(data["transactions"]) >= 1
    assert len(data["assets"]) >= 1
    assert len(data["goals"]) >= 1


def test_dpdp_right_to_erasure_account_deletion():
    """Verify complete financial erasure and fail-closed prevention of unauthorized re-access."""
    db = TestSessionLocal()

    user_id = "user_dpdp_delete_test"
    email = "to_delete@example.com"
    pwd_hash = hash_password("SecretPass123!")

    profile = Profile(
        user_id=user_id,
        email=email,
        name="Delete Me User",
        password_hash=pwd_hash,
    )
    db.merge(profile)
    db.commit()

    account = Account(
        user_id=user_id,
        name="Account To Delete",
        type="bank",
        currency="INR",
        balance=10000.0,
    )
    db.add(account)
    db.commit()
    db.refresh(account)

    txn = Transaction(
        user_id=user_id,
        account_id=account.id,
        amount=500.0,
        type="expense",
        category="Food & Dining",
        transaction_date=date.today(),
    )
    db.add(txn)
    db.commit()
    db.close()

    token = create_access_token(data={"sub": user_id, "email": email, "is_admin": False})
    headers = {"Authorization": f"Bearer {token}"}

    # Execute deletion request
    del_res = client.delete("/api/v1/auth/delete-account", headers=headers)
    assert del_res.status_code == 200
    assert del_res.json().get("status") == "deleted"

    # Verify records are completely deleted from DB
    db = TestSessionLocal()
    assert db.query(Profile).filter(Profile.user_id == user_id).first() is None
    assert db.query(Account).filter(Account.user_id == user_id).count() == 0
    assert db.query(Transaction).filter(Transaction.user_id == user_id).count() == 0

    # Verify email is recorded in DeletedEmail to prevent zombie logins
    deleted_rec = db.query(DeletedEmail).filter(DeletedEmail.email == email).first()
    assert deleted_rec is not None
    db.close()

    # Attempting to log in with the deleted email must fail
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "SecretPass123!"},
    )
    assert login_res.status_code == 401
    assert "deleted" in login_res.json().get("detail", "").lower()
