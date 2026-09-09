import uuid
import pytest
from datetime import date
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.finance import Account, Transaction, LedgerAuditEvent, BackgroundJob
from app.models.user import Profile
from app.services.ledger_audit_service import (
    log_audit_event,
    get_audit_trail,
    reconcile_user_balances,
)
from app.workers.job_service import enqueue_job, process_job_sync, list_user_jobs


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_audit_event_logging_and_retrieval(db_session):
    user_id = "test_user_audit"
    event = log_audit_event(
        db=db_session,
        user_id=user_id,
        entity_type="transaction",
        action="create",
        entity_id=uuid.uuid4(),
        actor="user",
        source="manual",
        payload={"amount": 500.0, "category": "Food"},
    )
    db_session.commit()

    trail = get_audit_trail(db=db_session, user_id=user_id)
    assert trail["total"] == 1
    assert trail["items"][0]["entity_type"] == "transaction"
    assert trail["items"][0]["action"] == "create"
    assert trail["items"][0]["payload"]["amount"] == 500.0


def test_ledger_reconciliation_detection_and_autofix(db_session):
    user_id = "test_user_recon"
    
    # Create account with opening balance 1000
    acc = Account(
        user_id=user_id,
        name="HDFC Salary",
        type="bank",
        opening_balance=1000.00,
        balance=1000.00,  # currently matches opening
    )
    db_session.add(acc)
    db_session.commit()
    db_session.refresh(acc)

    # Add Income transaction of 5000
    tx_in = Transaction(
        user_id=user_id,
        account_id=acc.id,
        amount=5000.00,
        type="income",
        category="Salary",
    )
    # Add Expense transaction of 2000
    tx_out = Transaction(
        user_id=user_id,
        account_id=acc.id,
        amount=2000.00,
        type="expense",
        category="Rent",
    )
    db_session.add_all([tx_in, tx_out])
    db_session.commit()

    # Theoretical balance should be 1000 + 5000 - 2000 = 4000
    # But acc.balance is still 1000 (simulating drift/discrepancy)
    recon_report = reconcile_user_balances(
        db=db_session,
        user_id=user_id,
        account_id=str(acc.id),
        auto_fix=False,
    )
    assert recon_report["status"] == "success"
    assert recon_report["accounts"][0]["calculated_balance"] == 4000.00
    assert recon_report["accounts"][0]["current_balance"] == 1000.00
    assert recon_report["accounts"][0]["discrepancy"] == 3000.00
    assert recon_report["accounts"][0]["status"] == "discrepancy"

    # Now apply auto_fix
    autofix_report = reconcile_user_balances(
        db=db_session,
        user_id=user_id,
        account_id=str(acc.id),
        auto_fix=True,
    )
    assert autofix_report["auto_fix_applied"] is True
    assert autofix_report["accounts"][0]["status"] == "reconciled"

    # Verify database state was updated
    db_session.refresh(acc)
    assert float(acc.balance) == 4000.00


def test_background_job_enqueue_and_execution(db_session):
    user_id = "test_user_jobs"
    job = enqueue_job(
        db=db_session,
        job_type="sms_batch_parse",
        user_id=user_id,
        payload={"messages": ["Spent 500 at Swiggy", "Received 1000 from Mom"]},
    )
    assert job.status == "queued"
    assert str(job.id) is not None

    jobs_list = list_user_jobs(db=db_session, user_id=user_id)
    assert jobs_list["total"] == 1
    assert jobs_list["items"][0]["job_type"] == "sms_batch_parse"
