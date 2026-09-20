"""Offline Lite phase 2 — queued mutations with idempotent replay."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.cache_service import invalidate_user_caches
from app.services.command_service import execute_command
from app.services.domain_event_service import emit_domain_event

router = APIRouter(prefix="/sync", tags=["Offline Sync"])


class OfflineMutation(BaseModel):
    local_id: str
    idempotency_key: str = Field(..., min_length=8, max_length=128)
    operation: str
    payload: dict[str, Any] = {}


class OfflineSyncRequest(BaseModel):
    mutations: list[OfflineMutation] = Field(default_factory=list, max_length=50)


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

            outcome = execute_command(
                db,
                user_id=user_id,
                command_type=command_type,
                payload=payload,
                actor="user",
                source="offline_sync",
            )
            if op == "create_transaction" and mutation.idempotency_key:
                from app.models.finance import Transaction

                tx = db.query(Transaction).filter(Transaction.id == outcome.get("transaction_id")).first()
                if tx and not tx.idempotency_key:
                    tx.idempotency_key = mutation.idempotency_key
                    db.commit()
            emit_domain_event(
                db,
                user_id=user_id,
                event_type="OfflineMutationApplied",
                payload={"local_id": mutation.local_id, "operation": op},
            )
            results.append({"local_id": mutation.local_id, "status": "applied", **outcome})
        except HTTPException as exc:
            results.append({"local_id": mutation.local_id, "status": "error", "detail": exc.detail})
        except Exception as exc:
            results.append({"local_id": mutation.local_id, "status": "error", "detail": str(exc)})

    invalidate_user_caches(user_id)
    return {"results": results}
