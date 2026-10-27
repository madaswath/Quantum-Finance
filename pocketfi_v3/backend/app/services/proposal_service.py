"""Arthur / user-reviewed ledger proposals — PROPOSED → APPLIED via authenticated command."""

from __future__ import annotations

import json
import math
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.finance import Transaction
from app.models.operations import ReversibleOperation
from app.services.ledger_audit_service import log_audit_event

PROPOSAL_TTL_HOURS = 72
VALID_PROPOSAL_TYPES = frozenset({"transaction_recategorize", "transaction_update"})
VALID_TX_TYPES = frozenset({"income", "expense", "transfer", "investment"})
_TEXT_FIELDS = ("category", "subcategory", "merchant", "description")


def _validate_proposal_changes(changes: dict[str, Any]) -> None:
    """Reject types and amounts that would corrupt the ledger on apply."""
    for field in _TEXT_FIELDS:
        if field not in changes:
            continue
        value = changes[field]
        if not isinstance(value, str) or not value.strip() or len(value) > 200:
            raise HTTPException(status_code=400, detail=f"Invalid {field}.")
        changes[field] = value.strip()
    if "type" in changes:
        tx_type = str(changes["type"]).strip().lower()
        if tx_type not in VALID_TX_TYPES:
            raise HTTPException(status_code=400, detail="Invalid transaction type.")
        changes["type"] = tx_type
    if "amount" in changes:
        raw = changes["amount"]
        if isinstance(raw, bool) or isinstance(raw, (dict, list)):
            raise HTTPException(status_code=400, detail="Invalid amount.")
        try:
            amount = float(raw)
        except (TypeError, ValueError):
            raise HTTPException(status_code=400, detail="Invalid amount.")
        if not math.isfinite(amount):
            raise HTTPException(status_code=400, detail="Invalid amount.")
        changes["amount"] = amount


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


def _serialize_tx(tx: Transaction) -> dict[str, Any]:
    return {
        "transaction_id": str(tx.id),
        "transaction_date": str(tx.transaction_date),
        "amount": float(tx.amount or 0),
        "type": tx.type,
        "category": tx.category,
        "subcategory": tx.subcategory,
        "merchant": tx.merchant,
        "description": tx.description,
        "account_id": str(tx.account_id) if tx.account_id else None,
    }


def create_ledger_proposal(
    db: Session,
    *,
    user_id: str,
    proposal_type: str,
    transaction_id: str,
    changes: dict[str, Any],
    reason: str,
    source: str = "arthur",
    idempotency_key: str | None = None,
) -> ReversibleOperation:
    if proposal_type not in VALID_PROPOSAL_TYPES:
        raise HTTPException(status_code=400, detail=f"Unsupported proposal type: {proposal_type}")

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

    try:
        parsed_tx_id = uuid.UUID(str(transaction_id))
    except (ValueError, TypeError):
        raise HTTPException(status_code=400, detail="Invalid transaction_id.")

    tx = db.query(Transaction).filter(Transaction.id == parsed_tx_id, Transaction.user_id == user_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found.")

    old_state = _serialize_tx(tx)
    new_state = {**old_state, **changes}
    new_state["transaction_id"] = str(tx.id)

    now = _utcnow()
    op = ReversibleOperation(
        user_id=user_id,
        operation_type=proposal_type,
        status="PROPOSED",
        entity_type="transaction",
        entity_id=tx.id,
        revert_payload=json.dumps(
            {
                "source": source,
                "reason": reason,
                "old_state": old_state,
                "new_state": new_state,
                "changes": changes,
            },
            default=str,
        ),
        expires_at=now + timedelta(hours=PROPOSAL_TTL_HOURS),
        idempotency_key=idempotency_key,
    )
    db.add(op)
    db.flush()
    return op


def get_ledger_proposal(db: Session, user_id: str, proposal_id: str) -> ReversibleOperation | None:
    try:
        parsed = uuid.UUID(str(proposal_id))
    except (ValueError, TypeError):
        return None
    return (
        db.query(ReversibleOperation)
        .filter(
            ReversibleOperation.id == parsed,
            ReversibleOperation.user_id == user_id,
            ReversibleOperation.status == "PROPOSED",
        )
        .first()
    )


def serialize_proposal(op: ReversibleOperation) -> dict[str, Any]:
    payload = _parse_payload(op.revert_payload)
    now = _utcnow()
    expired = bool(op.expires_at and op.expires_at.replace(tzinfo=timezone.utc) <= now)
    return {
        "proposal_id": str(op.id),
        "proposal_type": op.operation_type,
        "status": "EXPIRED" if expired else op.status,
        "source": payload.get("source", "user"),
        "reason": payload.get("reason", ""),
        "transaction_id": str(op.entity_id) if op.entity_id else payload.get("old_state", {}).get("transaction_id"),
        "current": payload.get("old_state"),
        "proposed": payload.get("new_state"),
        "changes": payload.get("changes"),
        "expires_at": op.expires_at.isoformat() if op.expires_at else None,
        "expired": expired,
    }


def apply_ledger_proposal(
    db: Session,
    *,
    user_id: str,
    proposal_id: str,
    idempotency_key: str | None = None,
) -> dict[str, Any]:
    op = get_ledger_proposal(db, user_id, proposal_id)
    if not op:
        raise HTTPException(status_code=404, detail="Proposal not found or already applied.")

    if op.expires_at and op.expires_at.replace(tzinfo=timezone.utc) <= _utcnow():
        op.status = "EXPIRED"
        db.commit()
        raise HTTPException(status_code=409, detail="Proposal has expired. Ask Arthur for a new suggestion.")

    payload = _parse_payload(op.revert_payload)
    tx_id = op.entity_id
    if not tx_id:
        raise HTTPException(status_code=400, detail="Proposal missing transaction reference.")

    tx = db.query(Transaction).filter(Transaction.id == tx_id, Transaction.user_id == user_id).first()
    if not tx:
        op.status = "FAILED"
        db.commit()
        raise HTTPException(status_code=404, detail="Transaction no longer exists.")

    changes = payload.get("changes") or {}
    if not isinstance(changes, dict):
        raise HTTPException(status_code=400, detail="Proposal changes must be an object.")
    _validate_proposal_changes(changes)
    old_state = payload.get("old_state") or {}

    from app.api.v1.ledger import _apply_balance_delta, _snapshot_tx_balance

    old_snapshot = _snapshot_tx_balance(tx)

    if "category" in changes:
        tx.category = changes["category"]
    if "subcategory" in changes:
        tx.subcategory = changes["subcategory"]
    if "merchant" in changes:
        tx.merchant = changes["merchant"]
    if "description" in changes:
        tx.description = changes["description"]
    if "type" in changes:
        tx.type = changes["type"]
    if "amount" in changes:
        tx.amount = changes["amount"]

    _apply_balance_delta(db, user_id, old_snapshot, reverse=True)
    _apply_balance_delta(db, user_id, _snapshot_tx_balance(tx))

    op.status = "APPLIED"
    op.applied_at = _utcnow()
    if idempotency_key and not op.idempotency_key:
        op.idempotency_key = idempotency_key

    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="transaction",
        entity_id=tx.id,
        action="update",
        actor="user",
        source=f"proposal_apply:{payload.get('source', 'user')}",
        payload={
            "proposal_id": str(op.id),
            "proposal_type": op.operation_type,
            "previous": old_state,
            "applied": _serialize_tx(tx),
            "reason": payload.get("reason"),
        },
    )

    db.commit()
    db.refresh(op)
    db.refresh(tx)

    return {
        **serialize_proposal(op),
        "status": "APPLIED",
        "message": "Proposal applied successfully.",
        "transaction": _serialize_tx(tx),
    }
