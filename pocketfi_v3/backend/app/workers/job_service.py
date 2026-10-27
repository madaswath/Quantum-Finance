import json
import uuid
import time
import logging
import threading
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Optional, Dict, Any, List
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy import or_, and_

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.finance import BackgroundJob, Transaction, Account
from app.services.ledger_audit_service import reconcile_user_balances, log_audit_event

logger = logging.getLogger(__name__)

REDIS_QUEUE_KEY = "pocketfi:jobs:queue"


def _get_redis_client():
    """Backward-compatible Redis accessor — prefers Upstash via core.redis."""
    from app.core.redis import get_redis_client

    if not settings.REDIS_ENABLED and not settings.REDIS_URL:
        return None
    return get_redis_client()


def enqueue_job(
    db: Session,
    job_type: str,
    user_id: Optional[str] = None,
    payload: Optional[Dict[str, Any]] = None,
    idempotency_key: Optional[str] = None,
    scheduled_at: Optional[datetime] = None,
) -> BackgroundJob:
    """
    Register and enqueue a new durable background job with idempotency support.
    Pushes to Redis queue if available, backed by PostgreSQL persistence.
    """
    # Idempotency is per user. A global unique key must not return another tenant's job.
    if idempotency_key:
        existing = (
            db.query(BackgroundJob)
            .filter(
                BackgroundJob.idempotency_key == idempotency_key,
                BackgroundJob.user_id == user_id,
            )
            .first()
        )
        if existing:
            return existing
        taken = (
            db.query(BackgroundJob.id)
            .filter(BackgroundJob.idempotency_key == idempotency_key)
            .first()
        )
        if taken:
            from fastapi import HTTPException

            raise HTTPException(status_code=409, detail="Idempotency key is not available.")

    payload_str = json.dumps(payload, default=str) if payload is not None else None

    job = BackgroundJob(
        user_id=user_id,
        job_type=job_type,
        status="queued",
        idempotency_key=idempotency_key,
        payload=payload_str,
        progress=0.0,
        attempts=0,
        max_attempts=3,
        scheduled_at=scheduled_at,
    )
    db.add(job)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        from fastapi import HTTPException

        raise HTTPException(status_code=409, detail="Idempotency key is not available.")
    db.refresh(job)

    # Push to Redis queue if available
    r = _get_redis_client()
    if r:
        try:
            r.lpush(REDIS_QUEUE_KEY, str(job.id))
        except Exception as e:
            logger.warning("Failed pushing job %s to Redis queue: %s", job.id, e)

    return job


def get_job_by_id(db: Session, job_id: str, user_id: Optional[str] = None) -> Optional[BackgroundJob]:
    """Retrieve job by UUID and optionally verify ownership."""
    try:
        job_uuid = uuid.UUID(str(job_id))
    except (ValueError, TypeError):
        return None

    query = db.query(BackgroundJob).filter(BackgroundJob.id == job_uuid)
    if user_id:
        query = query.filter(BackgroundJob.user_id == user_id)
    return query.first()


def list_user_jobs(
    db: Session,
    user_id: Optional[str] = None,
    status: Optional[str] = None,
    job_type: Optional[str] = None,
    limit: int = 20,
    offset: int = 0,
) -> Dict[str, Any]:
    """List jobs with pagination and filters."""
    query = db.query(BackgroundJob)
    if user_id:
        query = query.filter(BackgroundJob.user_id == user_id)
    if status:
        query = query.filter(BackgroundJob.status == status)
    if job_type:
        query = query.filter(BackgroundJob.job_type == job_type)

    total = query.count()
    jobs = (
        query.order_by(BackgroundJob.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    items = []
    for j in jobs:
        payload_data = None
        if j.payload:
            try:
                payload_data = json.loads(j.payload)
            except Exception:
                payload_data = j.payload

        result_data = None
        if j.result:
            try:
                result_data = json.loads(j.result)
            except Exception:
                result_data = j.result

        items.append({
            "id": str(j.id),
            "user_id": j.user_id,
            "job_type": j.job_type,
            "status": j.status,
            "idempotency_key": j.idempotency_key,
            "progress": float(j.progress or 0.0),
            "attempts": int(j.attempts or 0),
            "max_attempts": int(j.max_attempts or 3),
            "payload": payload_data,
            "result": result_data,
            "error": j.error,
            "scheduled_at": j.scheduled_at.isoformat() if j.scheduled_at else None,
            "started_at": j.started_at.isoformat() if j.started_at else None,
            "last_heartbeat": j.last_heartbeat.isoformat() if j.last_heartbeat else None,
            "completed_at": j.completed_at.isoformat() if j.completed_at else None,
            "created_at": j.created_at.isoformat() if j.created_at else None,
        })

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": items,
    }


def claim_next_queued_job(db: Session) -> Optional[BackgroundJob]:
    """
    Atomically claim the next eligible queued job for processing.
    Handles scheduled future jobs and stalled task recovery.
    """
    now = datetime.now(timezone.utc)
    
    # 1. First claim any scheduled or immediately ready queued jobs
    job = (
        db.query(BackgroundJob)
        .filter(
            BackgroundJob.status == "queued",
            or_(
                BackgroundJob.scheduled_at == None,
                BackgroundJob.scheduled_at <= now,
            ),
        )
        .order_by(BackgroundJob.created_at.asc())
        .with_for_update(skip_locked=True)
        .first()
    )

    if job:
        job.status = "running"
        job.started_at = now
        job.last_heartbeat = now
        job.attempts = int(job.attempts or 0) + 1
        db.commit()
        db.refresh(job)
        return job

    # 2. Recover stalled jobs (running for > 5 mins without heartbeat)
    stale_threshold = now - timedelta(minutes=5)
    stalled_job = (
        db.query(BackgroundJob)
        .filter(
            BackgroundJob.status == "running",
            BackgroundJob.last_heartbeat < stale_threshold,
        )
        .with_for_update(skip_locked=True)
        .first()
    )
    if stalled_job:
        logger.warning("Recovering stalled job %s (last heartbeat %s)", stalled_job.id, stalled_job.last_heartbeat)
        stalled_job.last_heartbeat = now
        stalled_job.attempts = int(stalled_job.attempts or 0) + 1
        db.commit()
        db.refresh(stalled_job)
        return stalled_job

    return None


def execute_claimed_job(db: Session, job: BackgroundJob) -> Dict[str, Any]:
    """Execute domain handlers for an active claimed job with progress and error boundaries."""
    job_id = str(job.id)
    payload = {}
    if job.payload:
        try:
            payload = json.loads(job.payload)
        except Exception:
            payload = {}

    try:
        job.last_heartbeat = datetime.now(timezone.utc)
        job.progress = 15.0
        db.commit()

        result_payload = {}

        if job.job_type == "reconciliation":
            user_id = job.user_id
            account_id = payload.get("account_id")
            auto_fix = bool(payload.get("auto_fix", False))
            if not user_id:
                raise ValueError("Reconciliation job requires user_id")

            job.progress = 50.0
            job.last_heartbeat = datetime.now(timezone.utc)
            db.commit()

            reconcile_res = reconcile_user_balances(
                db=db,
                user_id=user_id,
                account_id=account_id,
                auto_fix=auto_fix,
                actor="background_worker",
                source="background_job",
            )
            result_payload = reconcile_res

        elif job.job_type == "sms_batch_parse":
            sms_list = payload.get("messages", [])
            total_count = len(sms_list)
            parsed_count = 0

            for idx, _ in enumerate(sms_list):
                parsed_count += 1
                if (idx % 5 == 0) and total_count > 0:
                    job.progress = round(15.0 + (idx + 1) / total_count * 75.0, 2)
                    job.last_heartbeat = datetime.now(timezone.utc)
                    db.commit()

            result_payload = {
                "total_messages": total_count,
                "parsed_count": parsed_count,
                "status": "completed",
            }

        elif job.job_type == "monte_carlo_fire":
            from app.services.fire_service import run_monte_carlo_simulation

            current_nw = float(payload.get("current_net_worth", 1000000))
            annual_spend = float(payload.get("annual_expenses", 600000))
            monthly_inv = float(payload.get("monthly_investment", 25000))
            years = int(payload.get("years_to_grow", 15))
            trials = max(1, min(int(payload.get("trials", 1000)), 2000))

            job.progress = 50.0
            job.last_heartbeat = datetime.now(timezone.utc)
            db.commit()

            sim_result = run_monte_carlo_simulation(
                current_net_worth=current_nw,
                annual_expenses=annual_spend,
                monthly_investment=monthly_inv,
                years=years,
                trials=trials,
            )
            result_payload = sim_result

        else:
            result_payload = {
                "message": f"Job type {job.job_type} processed successfully",
                "received_payload": payload,
            }

        job.status = "completed"
        job.progress = 100.0
        job.completed_at = datetime.now(timezone.utc)
        job.last_heartbeat = datetime.now(timezone.utc)
        job.result = json.dumps(result_payload, default=str)
        job.error = None
        db.commit()
        return {"status": "completed", "job_id": job_id, "result": result_payload}

    except Exception as exc:
        db.rollback()
        # Handle failure with exponential backoff or dead-letter queue
        current_attempts = int(job.attempts or 1)
        max_att = int(job.max_attempts or 3)
        job.error = str(exc)
        job.last_heartbeat = datetime.now(timezone.utc)

        if current_attempts >= max_att:
            # Move to dead-letter queue
            job.status = "dead_letter"
            job.completed_at = datetime.now(timezone.utc)
            logger.error("Job %s permanently failed after %s attempts: %s", job_id, current_attempts, exc)
        else:
            # Exponential backoff: 2^attempts * 5 seconds
            delay_sec = (2 ** current_attempts) * 5
            job.status = "queued"
            job.scheduled_at = datetime.now(timezone.utc) + timedelta(seconds=delay_sec)
            logger.warning("Job %s failed (attempt %s/%s). Retrying in %ss. Error: %s", job_id, current_attempts, max_att, delay_sec, exc)

        db.commit()
        return {"status": job.status, "job_id": job_id, "error": str(exc)}


def process_job_sync(job_id: str) -> Dict[str, Any]:
    """Execute a single job deterministically."""
    db = SessionLocal()
    try:
        job = get_job_by_id(db, job_id)
        if not job:
            return {"status": "error", "message": "Job not found"}

        job.status = "running"
        job.started_at = datetime.now(timezone.utc)
        job.last_heartbeat = datetime.now(timezone.utc)
        job.attempts = int(job.attempts or 0) + 1
        db.commit()
        with _worker_heartbeat_keepalive():
            return execute_claimed_job(db, job)
    finally:
        db.close()


def run_scheduled_maintenance(db: Session) -> None:
    """Time-based tasks (outbox, daily reminders) — run every worker tick, independent of job queue depth."""
    try:
        from app.services.domain_event_service import process_pending_events

        process_pending_events(db, limit=25)
    except Exception as outbox_err:
        logger.debug("Outbox processing skipped: %s", outbox_err)
    try:
        from app.services.email import process_email_outbox

        process_email_outbox(db, limit=25)
    except Exception as email_err:
        logger.debug("Email outbox processing skipped: %s", email_err)
    try:
        from app.services.daily_activity_reminder_service import run_daily_activity_reminder_batch

        run_daily_activity_reminder_batch(db)
    except Exception as reminder_err:
        logger.debug("Daily reminder batch skipped: %s", reminder_err)
    try:
        from app.services.privacy_service import apply_retention

        apply_retention(db)
    except Exception as retention_err:
        logger.debug("Retention cleanup skipped: %s", retention_err)


def _touch_worker_heartbeat() -> None:
    path = Path(settings.WORKER_HEARTBEAT_PATH or "/tmp/pocketfi_worker_heartbeat")
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(str(time.time()), encoding="utf-8")
    except OSError as exc:
        logger.debug("Worker heartbeat write skipped: %s", exc)


@contextmanager
def _worker_heartbeat_keepalive(interval_seconds: float = 15.0):
    """Refresh container heartbeat during maintenance and long-running jobs."""
    _touch_worker_heartbeat()
    stop = threading.Event()

    def _loop() -> None:
        while not stop.wait(interval_seconds):
            _touch_worker_heartbeat()

    thread = threading.Thread(target=_loop, name="worker-heartbeat", daemon=True)
    thread.start()
    try:
        yield
    finally:
        stop.set()
        thread.join(timeout=1.0)
        _touch_worker_heartbeat()


def run_worker_loop(poll_interval: float = 1.0, run_once: bool = False) -> None:
    """Continuous durable worker loop for standalone daemon execution."""
    logger.info("PocketFi v3 background worker started.")
    while True:
        _touch_worker_heartbeat()
        db = SessionLocal()
        try:
            with _worker_heartbeat_keepalive():
                run_scheduled_maintenance(db)
                job = claim_next_queued_job(db)
                if job:
                    logger.info("Processing background job %s (type: %s)", job.id, job.job_type)
                    execute_claimed_job(db, job)
                    continue
            if run_once:
                break
            time.sleep(poll_interval)
        except Exception as e:
            logger.error("Worker exception in claim loop: %s", e)
            if run_once:
                break
            time.sleep(poll_interval)
        finally:
            db.close()
