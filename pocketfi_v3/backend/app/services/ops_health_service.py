"""Operational queue depth and dead-letter gauges for monitoring."""

from __future__ import annotations

import logging

from sqlalchemy.orm import Session

from app.core.observability import metrics_registry
from app.models.events import DomainOutboxEvent
from app.models.finance import BackgroundJob, EmailOutbox

logger = logging.getLogger(__name__)


def _count(db: Session, model, **filters) -> int:
    q = db.query(model)
    for key, val in filters.items():
        q = q.filter(getattr(model, key) == val)
    return q.count()


def refresh_operational_gauges(db: Session) -> dict[str, int]:
    """Update Prometheus gauges and return a snapshot for /health/ops."""
    snapshot: dict[str, int] = {}

    job_statuses = ("queued", "running", "failed", "dead_letter")
    for status in job_statuses:
        n = _count(db, BackgroundJob, status=status)
        snapshot[f"background_jobs_{status}"] = n
        metrics_registry.set_gauge("pocketfi_background_jobs", float(n), labels={"status": status})

    outbox_statuses = ("pending", "processing", "failed", "dead")
    for status in outbox_statuses:
        n = _count(db, DomainOutboxEvent, status=status)
        snapshot[f"domain_outbox_{status}"] = n
        metrics_registry.set_gauge("pocketfi_domain_outbox_events", float(n), labels={"status": status})

    email_statuses = ("queued", "in_progress", "failed", "dead")
    for status in email_statuses:
        n = _count(db, EmailOutbox, status=status)
        snapshot[f"email_outbox_{status}"] = n
        metrics_registry.set_gauge("pocketfi_email_outbox", float(n), labels={"status": status})

    return snapshot
