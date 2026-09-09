"""Reversible operation registry and idempotent revert."""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.finance import Transaction
from app.models.operations import ReversibleOperation
from app.services.ledger_audit_service import log_audit_event

DEFAULT_UNDO_TTL_SECONDS = 15

VALID_STATUSES = frozenset({"PROPOSED", "CONFIRMED", "APPLIED", "REVERTED", "EXPIRED", "FAILED"})


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _parse_payload(raw: str | None) -> dict[str, Any]:
    if not raw:
        return {}
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {}
    except Exception:
        return {}


def register_applied_operation(
    db: Session,
    *,
    user_id: str,
    operation_type: str,
    entity_type: str,
    entity_id: Any,
    revert_payload: dict[str, Any],
    ttl_seconds: int = DEFAULT_UNDO_TTL_SECONDS,
    idempotency_key: str | None = None,
) -> ReversibleOperation:
    if idempotency_key:
        existing = (
            db.query(ReversibleOperation)
            .filter(
                ReversibleOperation.user_id == user_id,
                ReversibleOperation.idempotency_key == idempotency_key,
            )
            .first()
        )
        if existing:
            return existing

    parsed_entity_id = None
    if entity_id:
        try:
            parsed_entity_id = uuid.UUID(str(entity_id))
        except (ValueError, TypeError):
            parsed_entity_id = None

    now = _utcnow()
    op = ReversibleOperation(
        user_id=user_id,
        operation_type=operation_type,
        status="APPLIED",
        entity_type=entity_type,
        entity_id=parsed_entity_id,
        revert_payload=json.dumps(revert_payload, default=str),
        expires_at=now + timedelta(seconds=max(1, ttl_seconds)),
        applied_at=now,
        idempotency_key=idempotency_key,
    )
    db.add(op)
    db.flush()
    return op


def get_operation(db: Session, user_id: str, operation_id: str) -> ReversibleOperation | None:
    try:
        op_uuid = uuid.UUID(str(operation_id))
    except (ValueError, TypeError):
        return None
    return (
        db.query(ReversibleOperation)
        .filter(ReversibleOperation.id == op_uuid, ReversibleOperation.user_id == user_id)
        .first()
    )


def _expire_if_needed(op: ReversibleOperation) -> None:
    if op.status != "APPLIED":
        return
    if op.expires_at and op.expires_at.replace(tzinfo=timezone.utc) <= _utcnow():
        op.status = "EXPIRED"


def serialize_operation(op: ReversibleOperation) -> dict[str, Any]:
    _expire_if_needed(op)
    return {
        "operation_id": str(op.id),
        "operation_type": op.operation_type,
        "status": op.status,
        "entity_type": op.entity_type,
        "entity_id": str(op.entity_id) if op.entity_id else None,
        "expires_at": op.expires_at.isoformat() if op.expires_at else None,
        "applied_at": op.applied_at.isoformat() if op.applied_at else None,
        "reverted_at": op.reverted_at.isoformat() if op.reverted_at else None,
        "revertable": op.status == "APPLIED",
    }


def _revert_transaction_create(db: Session, user_id: str, op: ReversibleOperation) -> None:
    from app.api.v1.ledger import _apply_balance_delta, _snapshot_tx_balance

    payload = _parse_payload(op.revert_payload)
    tx_id = payload.get("transaction_id") or (str(op.entity_id) if op.entity_id else None)
    if not tx_id:
        raise HTTPException(status_code=400, detail="Operation is missing transaction context.")

    try:
        parsed_id = uuid.UUID(str(tx_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Invalid transaction reference on operation.")

    tx = db.query(Transaction).filter(Transaction.id == parsed_id, Transaction.user_id == user_id).first()
    if not tx:
        op.status = "REVERTED"
        op.reverted_at = _utcnow()
        return

    snapshot = _snapshot_tx_balance(tx)
    _apply_balance_delta(db, user_id, snapshot, reverse=True)

    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="transaction",
        entity_id=tx.id,
        action="revert",
        actor="user",
        source="operation_revert",
        payload={"operation_id": str(op.id), "operation_type": op.operation_type},
    )
    db.delete(tx)


def revert_operation(db: Session, user_id: str, operation_id: str) -> dict[str, Any]:
    op = get_operation(db, user_id, operation_id)
    if not op:
        raise HTTPException(status_code=404, detail="Operation not found.")

    if op.status == "REVERTED":
        return {
            **serialize_operation(op),
            "message": "Operation already reverted.",
            "already_reverted": True,
        }

    _expire_if_needed(op)
    if op.status == "EXPIRED":
        db.commit()
        raise HTTPException(status_code=409, detail="Undo window has expired for this operation.")

    if op.status != "APPLIED":
        raise HTTPException(status_code=409, detail=f"Operation cannot be reverted in status {op.status}.")

    try:
        if op.operation_type == "transaction_create":
            _revert_transaction_create(db, user_id, op)
        else:
            raise HTTPException(status_code=400, detail=f"Unsupported operation type: {op.operation_type}")

        op.status = "REVERTED"
        op.reverted_at = _utcnow()
        log_audit_event(
            db=db,
            user_id=user_id,
            entity_type="reversible_operation",
            entity_id=op.id,
            action="revert",
            actor="user",
            source="operation_revert",
            payload={"operation_type": op.operation_type},
        )
        db.commit()
        db.refresh(op)
        return {
            **serialize_operation(op),
            "message": "Operation reverted successfully.",
            "already_reverted": False,
        }
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        op.status = "FAILED"
        db.commit()
        raise HTTPException(status_code=500, detail=f"Revert failed: {exc}") from exc
