from typing import Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks, Query, Body
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.workers.job_service import enqueue_job, get_job_by_id, list_user_jobs, process_job_sync
from app.models.finance import BackgroundJob

router = APIRouter(prefix="/jobs", tags=["Background Jobs"])

# User-enqueued work. Monte Carlo FIRE stays on POST /fire/monte-carlo, which checks entitlements.
ALLOWED_USER_JOB_TYPES = frozenset({"reconciliation", "sms_batch_parse"})


@router.post("")
def create_job(
    payload: Dict[str, Any] = Body(...),
    background_tasks: BackgroundTasks = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Enqueue a new durable background job with optional idempotency key.
    Backed by durable database state transitions and worker processing.
    """
    user_id = current_user["user_id"]
    job_type = payload.get("job_type")
    if job_type not in ALLOWED_USER_JOB_TYPES:
        raise HTTPException(status_code=400, detail="Unsupported job type.")

    idempotency_key = payload.get("idempotency_key")
    job_payload = payload.get("payload", {})
    
    job = enqueue_job(
        db=db,
        job_type=job_type,
        user_id=user_id,
        payload=job_payload,
        idempotency_key=idempotency_key,
    )

    # Trigger local execution task if no dedicated worker daemon is running
    if background_tasks:
        background_tasks.add_task(process_job_sync, str(job.id))

    return {
        "id": str(job.id),
        "job_type": job.job_type,
        "status": job.status,
        "idempotency_key": job.idempotency_key,
        "created_at": job.created_at.isoformat() if job.created_at else None,
    }


@router.get("")
def list_jobs(
    status: Optional[str] = None,
    job_type: Optional[str] = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List background jobs for current user."""
    user_id = current_user["user_id"]
    return list_user_jobs(
        db=db,
        user_id=user_id,
        status=status,
        job_type=job_type,
        limit=limit,
        offset=offset,
    )


@router.get("/{id}")
def get_job(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve details, progress, and execution status of a background job."""
    user_id = current_user["user_id"]
    job = get_job_by_id(db, id, user_id=user_id)
    if not job:
        raise HTTPException(status_code=404, detail="Background job not found")

    import json
    result_data = None
    if job.result:
        try:
            result_data = json.loads(job.result)
        except Exception:
            result_data = job.result

    return {
        "id": str(job.id),
        "user_id": job.user_id,
        "job_type": job.job_type,
        "status": job.status,
        "idempotency_key": job.idempotency_key,
        "progress": float(job.progress or 0.0),
        "attempts": int(job.attempts or 0),
        "max_attempts": int(job.max_attempts or 3),
        "result": result_data,
        "error": job.error,
        "scheduled_at": job.scheduled_at.isoformat() if job.scheduled_at else None,
        "started_at": job.started_at.isoformat() if job.started_at else None,
        "last_heartbeat": job.last_heartbeat.isoformat() if job.last_heartbeat else None,
        "completed_at": job.completed_at.isoformat() if job.completed_at else None,
        "created_at": job.created_at.isoformat() if job.created_at else None,
    }


@router.post("/{id}/retry")
def retry_job(
    id: str,
    background_tasks: BackgroundTasks = None,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retry a failed or dead-letter background job."""
    user_id = current_user["user_id"]
    job = get_job_by_id(db, id, user_id=user_id)
    if not job:
        raise HTTPException(status_code=404, detail="Background job not found")

    if job.status not in ["failed", "dead_letter"]:
        raise HTTPException(status_code=400, detail=f"Cannot retry job in '{job.status}' status")

    job.status = "queued"
    job.error = None
    job.attempts = 0
    job.scheduled_at = None
    db.commit()

    if background_tasks:
        background_tasks.add_task(process_job_sync, str(job.id))

    return {"message": "Job requeued for execution", "id": str(job.id), "status": "queued"}


@router.post("/{id}/cancel")
def cancel_job(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Cancel a pending or running job."""
    user_id = current_user["user_id"]
    job = get_job_by_id(db, id, user_id=user_id)
    if not job:
        raise HTTPException(status_code=404, detail="Background job not found")

    if job.status in ["completed", "failed", "cancelled", "dead_letter"]:
        return {"message": f"Job already in terminal state: {job.status}", "status": job.status}

    job.status = "cancelled"
    db.commit()
    return {"message": "Job cancelled successfully", "status": "cancelled"}
