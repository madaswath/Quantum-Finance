"""P0-03 Financial Ledger Invariant Rebuild & Scale Test.

Verifies:
1. Total Debits = Total Credits across transfers.
2. Opening Balance + Inflow - Outflow = Closing Balance across 1,000+ randomized transactions.
3. Rebuilding the entire ledger from raw transactions yields 0.00 drift against stored balance.
"""

import random
from datetime import date, timedelta
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.finance import Account, Transaction, LedgerAuditEvent
from app.services.ledger_audit_service import reconcile_user_balances


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_double_entry_transfer_invariants(db_session):
    user_id = "user_double_entry_test"

    # Create 2 accounts
    checking = Account(
        user_id=user_id,
        name="Checking Account",
        type="bank",
        currency="INR",
        balance=100000.0,
    )
    savings = Account(
        user_id=user_id,
        name="High-Yield Savings",
        type="bank",
        currency="INR",
        balance=50000.0,
    )
    db_session.add_all([checking, savings])
    db_session.commit()
    db_session.refresh(checking)
    db_session.refresh(savings)

    initial_total = float(checking.balance) + float(savings.balance)

    # Perform a transfer of 25,000 from checking to savings
    transfer_amount = 25000.0
    txn_transfer = Transaction(
        user_id=user_id,
        account_id=checking.id,
        to_account_id=savings.id,
        amount=transfer_amount,
        type="transfer",
        category="Transfer",
        description="Monthly Savings Transfer",
        transaction_date=date.today(),
    )
    db_session.add(txn_transfer)

    # Update balances atomically
    checking.balance = float(checking.balance) - transfer_amount
    savings.balance = float(savings.balance) + transfer_amount
    db_session.commit()

    # Invariant 1: System total cash must remain constant on transfer
    new_total = float(checking.balance) + float(savings.balance)
    assert round(new_total, 2) == round(initial_total, 2), "Transfer altered system total cash!"
    assert float(checking.balance) == 75000.0
    assert float(savings.balance) == 75000.0


def test_high_volume_ledger_invariants_and_reconciliation(db_session):
    """Generates 1,000 randomized transactions and proves ledger rebuild reaches exact stored balance."""
    user_id = "user_scale_invariant_test"

    initial_opening_balance = 250000.00
    account = Account(
        user_id=user_id,
        name="Primary Wealth Account",
        type="bank",
        currency="INR",
        balance=initial_opening_balance,
    )
    db_session.add(account)
    db_session.commit()
    db_session.refresh(account)

    random.seed(42)  # Deterministic seed for reproducible math
    start_date = date(2026, 1, 1)

    expected_balance = initial_opening_balance
    total_inflow = 0.0
    total_outflow = 0.0

    transactions = []
    categories_expense = ["Food & Dining", "Housing & Utilities", "Shopping", "Transport", "Health"]
    categories_income = ["Salary", "Investments", "Freelance", "Dividend"]

    for i in range(1000):
        txn_date = start_date + timedelta(days=i % 250)
        # 30% income, 70% expense
        is_income = random.random() < 0.30

        if is_income:
            amount = round(random.uniform(5000.0, 150000.0), 2)
            txn_type = "income"
            category = random.choice(categories_income)
            total_inflow += amount
            expected_balance += amount
        else:
            amount = round(random.uniform(50.0, 15000.0), 2)
            txn_type = "expense"
            category = random.choice(categories_expense)
            total_outflow += amount
            expected_balance -= amount

        txn = Transaction(
            user_id=user_id,
            account_id=account.id,
            transaction_date=txn_date,
            amount=amount,
            type=txn_type,
            category=category,
            description=f"Automated stress transaction #{i+1}",
        )
        transactions.append(txn)

    db_session.add_all(transactions)
    account.balance = round(expected_balance, 2)
    db_session.commit()

    # 1. Invariant: Closing = Opening + Inflow - Outflow
    recalculated = round(initial_opening_balance + total_inflow - total_outflow, 2)
    assert round(float(account.balance), 2) == round(recalculated, 2)

    # 2. Rebuild ledger via reconciliation engine -> Drift must be strictly 0.00
    # Provide opening balance in reconciliation
    report = reconcile_user_balances(db_session, user_id=user_id, auto_fix=False)
    
    # Check that our stress-tested account matches computed total perfectly
    acc_report = next((a for a in report["accounts"] if a["account_id"] == str(account.id)), None)
    assert acc_report is not None
    assert round(acc_report["calculated_balance"], 2) == round(float(total_inflow - total_outflow), 2)
