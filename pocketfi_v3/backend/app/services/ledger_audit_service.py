import json
import uuid
from typing import Optional, Dict, Any, List
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.finance import LedgerAuditEvent, Account, Transaction, Asset
from app.api.v1.accounts import ensure_asset_for_account


def log_audit_event(
    db: Session,
    user_id: str,
    entity_type: str,
    action: str,
    entity_id: Optional[Any] = None,
    actor: str = "user",
    source: str = "manual",
    payload: Optional[Dict[str, Any]] = None,
    ip_address: Optional[str] = None,
    user_agent: Optional[str] = None,
) -> LedgerAuditEvent:
    """Log an immutable audit event for financial integrity and compliance."""
    payload_str = json.dumps(payload, default=str) if payload is not None else None
    
    # Parse entity_id into UUID if string format
    parsed_uuid = None
    if entity_id:
        if isinstance(entity_id, uuid.UUID):
            parsed_uuid = entity_id
        else:
            try:
                parsed_uuid = uuid.UUID(str(entity_id))
            except (ValueError, TypeError):
                parsed_uuid = None

    event = LedgerAuditEvent(
        user_id=user_id,
        entity_type=entity_type,
        entity_id=parsed_uuid,
        action=action,
        actor=actor,
        source=source,
        payload=payload_str,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.add(event)
    return event


def get_audit_trail(
    db: Session,
    user_id: str,
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    """Retrieve paginated audit logs for the given user."""
    query = db.query(LedgerAuditEvent).filter(LedgerAuditEvent.user_id == user_id)
    if entity_type:
        query = query.filter(LedgerAuditEvent.entity_type == entity_type)
    if entity_id:
        try:
            target_uuid = uuid.UUID(str(entity_id))
            query = query.filter(LedgerAuditEvent.entity_id == target_uuid)
        except (ValueError, TypeError):
            pass

    total = query.count()
    events = (
        query.order_by(LedgerAuditEvent.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    items = []
    for ev in events:
        parsed_payload = None
        if ev.payload:
            try:
                parsed_payload = json.loads(ev.payload)
            except Exception:
                parsed_payload = ev.payload

        items.append({
            "id": str(ev.id),
            "user_id": ev.user_id,
            "entity_type": ev.entity_type,
            "entity_id": str(ev.entity_id) if ev.entity_id else None,
            "action": ev.action,
            "actor": ev.actor,
            "source": ev.source,
            "payload": parsed_payload,
            "ip_address": ev.ip_address,
            "user_agent": ev.user_agent,
            "created_at": ev.created_at.isoformat() if ev.created_at else None,
        })

    return {
        "total": total,
        "offset": offset,
        "limit": limit,
        "items": items,
    }


def reconcile_user_balances(
    db: Session,
    user_id: str,
    account_id: Optional[str] = None,
    auto_fix: bool = False,
    actor: str = "user",
    source: str = "reconciliation",
) -> Dict[str, Any]:
    """
    Recompute balances from opening balances and transaction ledger deltas.
    If auto_fix is True, updates accounts and corresponding asset records to match computed balance.
    Logs an audit event summarizing reconciliation.
    """
    query = db.query(Account).filter(Account.user_id == user_id, Account.is_active == True)
    if account_id:
        if isinstance(account_id, str):
            try:
                acc_uuid = uuid.UUID(account_id)
                query = query.filter(Account.id == acc_uuid)
            except (ValueError, TypeError):
                query = query.filter(Account.id == account_id)
        else:
            query = query.filter(Account.id == account_id)
    accounts = query.all()

    account_reports = []
    total_discrepancy = 0.0

    for acc in accounts:
        opening = float(acc.opening_balance or 0.0)
        current_bal = float(acc.balance or 0.0)

        # Inflows (Income to this account)
        income_total = (
            db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
            .filter(
                Transaction.user_id == user_id,
                Transaction.account_id == acc.id,
                Transaction.type == "income",
            )
            .scalar()
        )
        income_total = float(income_total or 0.0)

        # Outflows (Expenses from this account)
        expense_total = (
            db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
            .filter(
                Transaction.user_id == user_id,
                Transaction.account_id == acc.id,
                Transaction.type == "expense",
            )
            .scalar()
        )
        expense_total = float(expense_total or 0.0)

        # Transfers Out
        transfer_out = (
            db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
            .filter(
                Transaction.user_id == user_id,
                Transaction.account_id == acc.id,
                Transaction.type == "transfer",
            )
            .scalar()
        )
        transfer_out = float(transfer_out or 0.0)

        # Transfers In
        transfer_in = (
            db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
            .filter(
                Transaction.user_id == user_id,
                Transaction.to_account_id == acc.id,
                Transaction.type == "transfer",
            )
            .scalar()
        )
        transfer_in = float(transfer_in or 0.0)

        calculated_balance = round(opening + income_total - expense_total - transfer_out + transfer_in, 2)
        diff = round(calculated_balance - current_bal, 2)
        total_discrepancy += abs(diff)

        status = "synced"
        if abs(diff) > 0.001:
            if auto_fix:
                acc.balance = calculated_balance
                ensure_asset_for_account(db, user_id, acc)
                status = "reconciled"
            else:
                status = "discrepancy"

        account_reports.append({
            "account_id": str(acc.id),
            "account_name": acc.name,
            "account_type": acc.type,
            "opening_balance": opening,
            "current_balance": current_bal,
            "calculated_balance": calculated_balance,
            "income_total": income_total,
            "expense_total": expense_total,
            "transfer_in": transfer_in,
            "transfer_out": transfer_out,
            "discrepancy": diff,
            "status": status,
        })

    # Log the audit event for reconciliation run
    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="account_reconciliation",
        action="reconcile" if auto_fix else "audit_check",
        actor=actor,
        source=source,
        payload={
            "auto_fix": auto_fix,
            "account_id": account_id,
            "total_accounts_checked": len(accounts),
            "total_discrepancy": total_discrepancy,
            "details": account_reports,
        },
    )

    if auto_fix:
        db.commit()

    return {
        "status": "success",
        "auto_fix_applied": auto_fix,
        "accounts_checked": len(accounts),
        "total_discrepancy": total_discrepancy,
        "accounts": account_reports,
    }
