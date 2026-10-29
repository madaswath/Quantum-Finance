"""Offline Lite phase 2 — queued mutations with idempotent replay."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.cache_service import invalidate_user_caches
from app.services.command_service import execute_command
from app.services.domain_event_service import emit_domain_event

router = APIRouter(prefix="/sync", tags=["Offline Sync"])

_OWNERSHIP_DETAIL_MARKERS = ("not found or access denied", "invalid account id")


class OfflineMutation(BaseModel):
    local_id: str
    # Opaque per user action (e.g. offline:{uuid}) — not derived from amount/merchant.
    # Scoped to (user_id, idempotency_key) in PostgreSQL; one key → at most one committed mutation.
    idempotency_key: str = Field(..., min_length=8, max_length=128)
    operation: str
    payload: dict[str, Any] = {}


class OfflineSyncRequest(BaseModel):
    mutations: list[OfflineMutation] = Field(default_factory=list, max_length=50)


def _client_safe_error(
    *,
    local_id: str,
    error_code: str,
    detail: str,
    status: str = "error",
) -> dict[str, Any]:
    """Build a sync result that never echoes raw SQL / FK driver text."""
    return {
        "local_id": local_id,
        "status": status,
        "error_code": error_code,
        "detail": detail,
    }


@router.post("/offline-mutations")
def sync_offline_mutations(
    body: OfflineSyncRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    results: list[dict[str, Any]] = []

    for mutation in body.mutations:
        op = mutation.operation.strip().lower()
        if op not in {"create_transaction", "update_budget"}:
            results.append(
                {
                    "local_id": mutation.local_id,
                    "status": "rejected",
                    "detail": f"Unsupported offline operation: {op}",
                }
            )
            continue

        command_type = op
        payload = {**mutation.payload, "idempotency_key": mutation.idempotency_key, "source": "offline_lite"}
        try:
            if op == "create_transaction":
                from app.models.finance import Transaction

                existing = (
                    db.query(Transaction)
                    .filter(Transaction.user_id == user_id, Transaction.idempotency_key == mutation.idempotency_key)
                    .first()
                )
                if existing:
                    results.append(
                        {
                            "local_id": mutation.local_id,
                            "status": "duplicate",
                            "transaction_id": str(existing.id),
                        }
                    )
                    continue

            try:
                outcome = execute_command(
                    db,
                    user_id=user_id,
                    command_type=command_type,
                    payload=payload,
                    actor="user",
                    source="offline_sync",
                )
            except IntegrityError:
                db.rollback()
                if op == "create_transaction":
                    from app.models.finance import Transaction

                    existing = (
                        db.query(Transaction)
                        .filter(
                            Transaction.user_id == user_id,
                            Transaction.idempotency_key == mutation.idempotency_key,
                        )
                        .first()
                    )
                    if existing:
                        results.append(
                            {
                                "local_id": mutation.local_id,
                                "status": "duplicate",
                                "transaction_id": str(existing.id),
                            }
                        )
                        continue
                # Ownership / FK / other constraints are not idempotency conflicts.
                results.append(
                    _client_safe_error(
                        local_id=mutation.local_id,
                        status="rejected",
                        error_code="constraint_violation",
                        detail="Mutation rejected due to a data constraint.",
                    )
                )
                continue
            emit_domain_event(
                db,
                user_id=user_id,
                event_type="OfflineMutationApplied",
                payload={"local_id": mutation.local_id, "operation": op},
            )
            db.commit()
            results.append({**outcome, "local_id": mutation.local_id, "status": "applied"})
        except HTTPException as exc:
            detail = str(exc.detail or "")
            detail_l = detail.lower()
            if exc.status_code in (400, 404) and any(m in detail_l for m in _OWNERSHIP_DETAIL_MARKERS):
                results.append(
                    _client_safe_error(
                        local_id=mutation.local_id,
                        status="rejected",
                        error_code="account_ownership",
                        detail="Account not found or access denied",
                    )
                )
            else:
                results.append(
                    _client_safe_error(
                        local_id=mutation.local_id,
                        status="error",
                        error_code="command_rejected",
                        detail=detail or "Command rejected",
                    )
                )
        except Exception:
            db.rollback()
            results.append(
                _client_safe_error(
                    local_id=mutation.local_id,
                    status="error",
                    error_code="internal_error",
                    detail="Mutation failed due to an internal error.",
                )
            )

    invalidate_user_caches(user_id)
    return {"results": results}
