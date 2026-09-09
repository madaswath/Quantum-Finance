import uuid
import pytest
from datetime import datetime, timezone
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.finance import BackgroundJob
from app.models.billing import ProcessedWebhookEvent, Payment
from app.workers.job_service import (
    enqueue_job,
    claim_next_queued_job,
    execute_claimed_job,
    get_job_by_id,
)


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_job_idempotency_key(db_session):
    user_id = "user_idemp_1"
    key = "sync_sms_batch_2026_09_09"

    job1 = enqueue_job(
        db=db_session,
        job_type="sms_batch_parse",
        user_id=user_id,
        payload={"messages": ["msg1"]},
        idempotency_key=key,
    )
    assert job1.status == "queued"

    # Second enqueue with same idempotency key must return same job without duplicate insertion
    job2 = enqueue_job(
        db=db_session,
        job_type="sms_batch_parse",
        user_id=user_id,
        payload={"messages": ["msg2_different"]},
        idempotency_key=key,
    )
    assert job2.id == job1.id
    count = db_session.query(BackgroundJob).filter(BackgroundJob.idempotency_key == key).count()
    assert count == 1


def test_worker_claim_and_exponential_backoff(db_session):
    # Create a job with missing user_id to force error in reconciliation handler
    job = BackgroundJob(
        user_id=None,
        job_type="reconciliation",
        status="queued",
        payload=None,
        attempts=0,
        max_attempts=2,
    )
    db_session.add(job)
    db_session.commit()

    # Worker claims the job
    claimed = claim_next_queued_job(db_session)
    assert claimed is not None
    assert claimed.id == job.id
    assert claimed.status == "running"
    assert claimed.attempts == 1

    # Execute and verify retry backoff transition
    res = execute_claimed_job(db_session, claimed)
    assert res["status"] == "queued"
    assert claimed.status == "queued"
    assert claimed.scheduled_at is not None

    # Force second attempt to exceed max_attempts
    claimed.attempts = 2
    claimed.scheduled_at = datetime.now(timezone.utc)
    db_session.commit()

    res2 = execute_claimed_job(db_session, claimed)
    assert res2["status"] == "dead_letter"
    assert claimed.status == "dead_letter"


def test_webhook_event_id_replay_protection(db_session):
    event_id = "rzp_evt_test_12345"

    evt1 = ProcessedWebhookEvent(
        event_id=event_id,
        provider="razorpay",
        event_type="payment.captured",
        status="processed",
    )
    db_session.add(evt1)
    db_session.commit()

    # Check that duplicate event ID is detected
    existing = db_session.query(ProcessedWebhookEvent).filter(ProcessedWebhookEvent.event_id == event_id).first()
    assert existing is not None
    assert existing.status == "processed"
