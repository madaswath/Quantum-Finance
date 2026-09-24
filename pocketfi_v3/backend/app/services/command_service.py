"""Unified command layer — UI, Arthur proposals, imports, and automation share validation."""

from __future__ import annotations

import uuid
from typing import Any

from fastapi import HTTPException
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.finance import Budget, Transaction
from app.services.cache_service import invalidate_user_caches
from app.services.domain_event_service import emit_domain_event
from app.services.ledger_audit_service import log_audit_event
from app.services.transaction_normalization_service import normalize_raw_transaction


SUPPORTED_COMMANDS = frozenset(
    {
        "create_transaction",
        "update_budget",
        "create_goal_contribution",
    }
)


def execute_command(
    db: Session,
    *,
    user_id: str,
    command_type: str,
    payload: dict[str, Any],
    actor: str = "user",
    source: str = "command_api",
) -> dict[str, Any]:
    if command_type not in SUPPORTED_COMMANDS:
        raise HTTPException(status_code=400, detail=f"Unsupported command: {command_type}")

    if command_type == "create_transaction":
        canonical = normalize_raw_transaction(payload, user_id=user_id, source=payload.get("source") or "manual")
        account_id = canonical.get("account_id")
        if account_id:
            try:
                account_id = uuid.UUID(str(account_id))
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid account_id")
        to_account_id = payload.get("to_account_id")
        parsed_to: uuid.UUID | None = None
        if to_account_id:
            try:
                parsed_to = uuid.UUID(str(to_account_id))
            except ValueError:
                raise HTTPException(status_code=400, detail="Invalid to_account_id")

        tx = Transaction(
            user_id=user_id,
            account_id=account_id,
            amount=canonical["amount"],
            type=canonical["type"],
            category=canonical["category"],
            subcategory=canonical.get("subcategory"),
            merchant=canonical.get("merchant"),
            description=canonical.get("description"),
            transaction_date=canonical["transaction_date"],
        )
        if parsed_to is not None and hasattr(Transaction, "to_account_id"):
            tx.to_account_id = parsed_to
        if hasattr(Transaction, "source"):
            tx.source = canonical.get("source")
        if hasattr(Transaction, "external_id"):
            tx.external_id = canonical.get("external_id")
        if hasattr(Transaction, "status"):
            tx.status = canonical.get("status")
        if hasattr(Transaction, "dedupe_hash"):
            tx.dedupe_hash = payload.get("dedupe_hash") or canonical.get("dedupe_hash")
        if hasattr(Transaction, "idempotency_key") and payload.get("idempotency_key"):
            tx.idempotency_key = str(payload.get("idempotency_key"))
        if hasattr(Transaction, "transaction_nature") and payload.get("transaction_nature"):
            tx.transaction_nature = str(payload.get("transaction_nature"))
        db.add(tx)
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            idem = str(payload.get("idempotency_key") or "")
            if idem:
                existing = (
                    db.query(Transaction)
                    .filter(Transaction.user_id == user_id, Transaction.idempotency_key == idem)
                    .first()
                )
                if existing:
                    return {
                        "status": "ok",
                        "command": command_type,
                        "transaction_id": str(existing.id),
                        "duplicate": True,
                    }
            raise
        emit_domain_event(
            db,
            user_id=user_id,
            event_type="TransactionCreated",
            payload={"transaction_id": str(tx.id), "amount": float(tx.amount), "type": tx.type},
        )
        log_audit_event(
            db=db,
            user_id=user_id,
            entity_type="transaction",
            entity_id=tx.id,
            action="create",
            actor=actor,
            source=source,
            payload={"command": command_type},
        )
        db.commit()
        db.refresh(tx)
        invalidate_user_caches(user_id)
        return {"status": "ok", "command": command_type, "transaction_id": str(tx.id)}

    if command_type == "update_budget":
        category = (payload.get("category") or "").strip()
        if not category:
            raise HTTPException(status_code=400, detail="category is required")
        allocated = float(payload.get("allocated_amount") or payload.get("allocated") or 0)
        budget = (
            db.query(Budget)
            .filter(Budget.user_id == user_id, Budget.category == category)
            .first()
        )
        if not budget:
            budget = Budget(user_id=user_id, category=category, allocated_amount=allocated)
            db.add(budget)
        else:
            budget.allocated_amount = allocated
        db.flush()
        emit_domain_event(
            db,
            user_id=user_id,
            event_type="BudgetUpdated",
            payload={"category": category, "allocated_amount": allocated},
        )
        db.commit()
        invalidate_user_caches(user_id)
        return {"status": "ok", "command": command_type, "category": category, "allocated_amount": allocated}

    if command_type == "create_goal_contribution":
        goal_id = payload.get("goal_id")
        amount = float(payload.get("amount") or 0)
        if not goal_id or amount <= 0:
            raise HTTPException(status_code=400, detail="goal_id and positive amount required")
        try:
            parsed_goal = uuid.UUID(str(goal_id))
        except ValueError:
            raise HTTPException(status_code=400, detail="Invalid goal_id")
        from app.models.finance import Goal

        goal = db.query(Goal).filter(Goal.id == parsed_goal, Goal.user_id == user_id).first()
        if not goal:
            raise HTTPException(status_code=404, detail="Goal not found")
        goal.current_amount = float(goal.current_amount or 0) + amount
        emit_domain_event(
            db,
            user_id=user_id,
            event_type="GoalContributionAdded",
            payload={"goal_id": str(goal.id), "amount": amount},
        )
        db.commit()
        return {"status": "ok", "command": command_type, "goal_id": str(goal.id), "new_balance": float(goal.current_amount)}

    raise HTTPException(status_code=400, detail="Command not implemented")
