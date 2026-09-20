import uuid
from dataclasses import dataclass
from typing import List, Optional, Dict, Any
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, Query, Body
from sqlalchemy.orm import Session
from sqlalchemy import func, extract
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.finance import Transaction, Account, Asset
from app.schemas.finance import TransactionCreate, TransactionResponse, PaginatedTransactionsResponse, DailySummaryResponse
from app.api.v1.accounts import ensure_asset_for_account
from app.services.ledger_audit_service import log_audit_event, reconcile_user_balances, get_audit_trail
from app.services.operation_service import register_applied_operation
from app.services.proposal_service import (
    apply_ledger_proposal,
    create_ledger_proposal,
    get_ledger_proposal,
    serialize_proposal,
)
from pydantic import BaseModel, Field

router = APIRouter(prefix="/ledger", tags=["Transactions Ledger"])

_today = date.today()


@dataclass(frozen=True)
class _TxBalanceSnapshot:
    amount: float
    type: str
    account_id: Optional[str]
    to_account_id: Optional[str]


def _snapshot_tx_balance(tx: Transaction) -> _TxBalanceSnapshot:
    return _TxBalanceSnapshot(
        amount=float(tx.amount or 0),
        type=tx.type or "",
        account_id=str(tx.account_id) if tx.account_id else None,
        to_account_id=str(tx.to_account_id) if tx.to_account_id else None,
    )


def _apply_balance_delta(
    db: Session,
    user_id: str,
    snapshot: _TxBalanceSnapshot,
    *,
    reverse: bool = False,
) -> None:
    """Apply (or reverse) account balance changes for a transaction snapshot."""
    sign = -1 if reverse else 1
    amount = snapshot.amount
    if amount <= 0:
        return

    def _adjust_account(account_id: Optional[str], delta: float) -> None:
        if not account_id or delta == 0:
            return
        try:
            parsed_account_id = uuid.UUID(str(account_id))
        except (ValueError, TypeError, AttributeError):
            parsed_account_id = account_id
        acc = db.query(Account).filter(Account.id == parsed_account_id, Account.user_id == user_id).first()
        if not acc:
            return
        acc.balance = float(acc.balance or 0) + sign * delta
        ensure_asset_for_account(db, user_id, acc)

    if snapshot.type == "income":
        _adjust_account(snapshot.account_id, amount)
    elif snapshot.type == "expense":
        _adjust_account(snapshot.account_id, -amount)
    elif snapshot.type == "transfer":
        _adjust_account(snapshot.account_id, -amount)
        _adjust_account(snapshot.to_account_id, amount)


@router.get("/transactions")
def list_transactions(
    category: Optional[str] = None,
    subcategory: Optional[str] = None,
    account_id: Optional[str] = None,
    trans_type: Optional[str] = None,
    month: int = Query(_today.month, ge=1, le=12),
    year: int = Query(_today.year, ge=2000, le=2100),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    query = db.query(Transaction).filter(Transaction.user_id == user_id)

    # Monthly filtering
    query = query.filter(
        extract('month', Transaction.transaction_date) == month,
        extract('year', Transaction.transaction_date) == year
    )

    if category:
        query = query.filter(Transaction.category == category)
    if subcategory:
        query = query.filter(Transaction.subcategory == subcategory)
    if account_id:
        query = query.filter(Transaction.account_id == account_id)
    if trans_type:
        query = query.filter(Transaction.type == trans_type)

    total = query.count()

    # Monthly Summary calculations for selected month & year
    income_sum = db.query(func.coalesce(func.sum(Transaction.amount), 0))\
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "income",
            extract('month', Transaction.transaction_date) == month,
            extract('year', Transaction.transaction_date) == year
        ).scalar()

    expense_sum = db.query(func.coalesce(func.sum(Transaction.amount), 0))\
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            extract('month', Transaction.transaction_date) == month,
            extract('year', Transaction.transaction_date) == year
        ).scalar()

    # Total Invested in Asset Accounts
    total_invested_assets = db.query(func.coalesce(func.sum(Asset.invested_value), 0))\
        .filter(Asset.user_id == user_id).scalar()

    offset = (page - 1) * limit
    transactions = query.order_by(Transaction.transaction_date.desc(), Transaction.created_at.desc()).offset(offset).limit(limit).all()

    accounts_map = {str(a.id): a.name for a in db.query(Account).filter(Account.user_id == user_id).all()}
    
    items = []
    for tx in transactions:
        acc_name = accounts_map.get(str(tx.account_id)) if tx.account_id else None
        to_acc_name = accounts_map.get(str(tx.to_account_id)) if tx.to_account_id else None

        cat = tx.category or "General"
        subcat = tx.subcategory
        if " - " in cat:
            parts = cat.split(" - ")
            cat = parts[0].trim() if hasattr(parts[0], 'trim') else parts[0].strip()
            if not subcat:
                subcat = " - ".join(parts[1:]).strip()
        
        items.append({
            "id": str(tx.id),
            "user_id": tx.user_id,
            "account_id": str(tx.account_id) if tx.account_id else None,
            "to_account_id": str(tx.to_account_id) if tx.to_account_id else None,
            "account_name": acc_name or "Primary Account",
            "to_account_name": to_acc_name,
            "amount": float(tx.amount),
            "type": tx.type,
            "category": cat,
            "subcategory": subcat,
            "merchant": tx.merchant or cat,
            "description": tx.description,
            "transaction_date": str(tx.transaction_date),
            "parsed_from_sms": tx.parsed_from_sms,
            "created_at": str(tx.created_at)
        })

    return {
        "total": total,
        "page": page,
        "limit": limit,
        "items": items,
        "monthly_summary": {
            "month": month,
            "year": year,
            "total_income": float(income_sum),
            "total_expense": float(expense_sum),
            "total_invested_assets": float(total_invested_assets)
        }
    }

@router.post("/transactions", response_model=TransactionResponse)
def create_transaction(
    payload: TransactionCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    cat = payload.category or "General"
    subcat = payload.subcategory
    if " - " in cat:
        parts = cat.split(" - ")
        cat = parts[0].strip()
        if not subcat:
            subcat = " - ".join(parts[1:]).strip()

    tx = Transaction(
        user_id=user_id,
        account_id=payload.account_id,
        to_account_id=payload.to_account_id,
        amount=payload.amount,
        type=payload.type,
        category=cat,
        subcategory=subcat,
        merchant=payload.merchant,
        description=payload.description,
        transaction_date=payload.transaction_date or date.today(),
        parsed_from_sms=payload.parsed_from_sms,
        raw_sms=payload.raw_sms
    )
    db.add(tx)
    _apply_balance_delta(db, user_id, _snapshot_tx_balance(tx))
    db.flush()
    operation = register_applied_operation(
        db,
        user_id=user_id,
        operation_type="transaction_create",
        entity_type="transaction",
        entity_id=tx.id,
        revert_payload={"transaction_id": str(tx.id)},
    )
    from app.services.domain_event_service import emit_domain_event

    emit_domain_event(
        db,
        user_id=user_id,
        event_type="TransactionCreated",
        payload={"transaction_id": str(tx.id), "amount": float(payload.amount), "type": payload.type},
    )
    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="transaction",
        entity_id=tx.id,
        action="create",
        actor="user",
        source="sms_sync" if payload.parsed_from_sms else "manual",
        payload={
            "amount": float(payload.amount),
            "type": payload.type,
            "category": cat,
            "subcategory": subcat,
            "account_id": str(payload.account_id) if payload.account_id else None,
            "to_account_id": str(payload.to_account_id) if payload.to_account_id else None,
            "merchant": payload.merchant,
            "transaction_date": str(payload.transaction_date or date.today()),
        }
    )
    db.commit()
    db.refresh(tx)
    from app.services.cache_service import invalidate_user_caches

    invalidate_user_caches(user_id)

    acc_name = None
    to_acc_name = None
    if tx.account_id:
        acc = db.query(Account).filter(Account.id == tx.account_id).first()
        if acc:
            acc_name = acc.name
    if tx.to_account_id:
        to_acc = db.query(Account).filter(Account.id == tx.to_account_id).first()
        if to_acc:
            to_acc_name = to_acc.name

    return TransactionResponse(
        id=tx.id,
        user_id=tx.user_id,
        account_id=tx.account_id,
        to_account_id=tx.to_account_id,
        account_name=acc_name,
        to_account_name=to_acc_name,
        amount=float(tx.amount),
        type=tx.type,
        category=tx.category,
        subcategory=tx.subcategory,
        merchant=tx.merchant,
        description=tx.description,
        transaction_date=tx.transaction_date,
        parsed_from_sms=tx.parsed_from_sms,
        created_at=tx.created_at,
        operation_id=operation.id,
    )

@router.put("/transactions/{id}")
def update_transaction(
    id: str,
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    tx = db.query(Transaction).filter(Transaction.id == parsed_id, Transaction.user_id == user_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction record not found")

    old_snapshot = _snapshot_tx_balance(tx)
    old_state = {
        "amount": float(tx.amount or 0),
        "type": tx.type,
        "category": tx.category,
        "subcategory": tx.subcategory,
        "account_id": str(tx.account_id) if tx.account_id else None,
        "to_account_id": str(tx.to_account_id) if tx.to_account_id else None,
        "merchant": tx.merchant,
        "transaction_date": str(tx.transaction_date),
    }

    if "amount" in payload:
        tx.amount = float(payload["amount"])
    if "type" in payload:
        tx.type = payload["type"]
    if "category" in payload:
        cat = str(payload["category"])
        if " - " in cat:
            parts = cat.split(" - ")
            tx.category = parts[0].strip()
            if "subcategory" not in payload or not payload["subcategory"]:
                tx.subcategory = " - ".join(parts[1:]).strip()
        else:
            tx.category = cat
    if "subcategory" in payload:
        tx.subcategory = payload["subcategory"]
    if "merchant" in payload:
        tx.merchant = payload["merchant"]
    if "description" in payload:
        tx.description = payload["description"]
    if "account_id" in payload:
        tx.account_id = payload["account_id"]
    if "to_account_id" in payload:
        tx.to_account_id = payload["to_account_id"]
    if "transaction_date" in payload and payload["transaction_date"]:
        try:
            tx.transaction_date = date.fromisoformat(str(payload["transaction_date"]).split()[0])
        except Exception:
            pass

    _apply_balance_delta(db, user_id, old_snapshot, reverse=True)
    _apply_balance_delta(db, user_id, _snapshot_tx_balance(tx))

    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="transaction",
        entity_id=tx.id,
        action="update",
        actor="user",
        source="manual",
        payload={
            "previous": old_state,
            "updated": {
                "amount": float(tx.amount or 0),
                "type": tx.type,
                "category": tx.category,
                "subcategory": tx.subcategory,
                "account_id": str(tx.account_id) if tx.account_id else None,
                "to_account_id": str(tx.to_account_id) if tx.to_account_id else None,
                "merchant": tx.merchant,
                "transaction_date": str(tx.transaction_date),
            },
        },
    )

    db.commit()
    db.refresh(tx)
    return {"message": "Transaction updated successfully", "status": "success"}

@router.delete("/transactions/{id}")
def delete_transaction(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    tx = db.query(Transaction).filter(Transaction.id == parsed_id, Transaction.user_id == user_id).first()
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction record not found")
    
    old_snapshot = _snapshot_tx_balance(tx)
    _apply_balance_delta(db, user_id, old_snapshot, reverse=True)

    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="transaction",
        entity_id=tx.id,
        action="delete",
        actor="user",
        source="manual",
        payload={
            "deleted_record": {
                "amount": float(tx.amount or 0),
                "type": tx.type,
                "category": tx.category,
                "subcategory": tx.subcategory,
                "account_id": str(tx.account_id) if tx.account_id else None,
                "to_account_id": str(tx.to_account_id) if tx.to_account_id else None,
                "transaction_date": str(tx.transaction_date),
            }
        },
    )

    db.delete(tx)
    db.commit()
    return {"message": "Transaction deleted", "status": "success"}


@router.post("/reconcile")
def run_ledger_reconciliation(
    payload: Dict[str, Any] = Body(default={}),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Reconcile user balances against the underlying transactions.
    Optionally pass {"account_id": "...", "auto_fix": true/false}.
    """
    user_id = current_user["user_id"]
    account_id = payload.get("account_id")
    auto_fix = bool(payload.get("auto_fix", False))

    result = reconcile_user_balances(
        db=db,
        user_id=user_id,
        account_id=account_id,
        auto_fix=auto_fix,
        actor="user",
        source="reconciliation_endpoint",
    )
    return result


class LedgerProposalCreate(BaseModel):
    proposal_type: str = "transaction_recategorize"
    transaction_id: str
    changes: Dict[str, Any] = Field(default_factory=dict)
    reason: str = ""
    source: str = "arthur"


class LedgerProposalApply(BaseModel):
    idempotency_key: str | None = None


@router.post("/proposals")
def create_proposal(
    payload: LedgerProposalCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a PROPOSED ledger mutation — no write until user confirms via /apply."""
    op = create_ledger_proposal(
        db,
        user_id=current_user["user_id"],
        proposal_type=payload.proposal_type,
        transaction_id=payload.transaction_id,
        changes=payload.changes,
        reason=payload.reason,
        source=payload.source,
    )
    db.commit()
    db.refresh(op)
    return serialize_proposal(op)


@router.get("/proposals/{proposal_id}")
def get_proposal(
    proposal_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    op = get_ledger_proposal(db, current_user["user_id"], proposal_id)
    if not op:
        raise HTTPException(status_code=404, detail="Proposal not found.")
    return serialize_proposal(op)


@router.post("/proposals/{proposal_id}/apply")
def apply_proposal(
    proposal_id: str,
    payload: LedgerProposalApply = Body(default=LedgerProposalApply()),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Authenticated command — applies proposal through ledger service with audit trail."""
    return apply_ledger_proposal(
        db,
        user_id=current_user["user_id"],
        proposal_id=proposal_id,
        idempotency_key=payload.idempotency_key,
    )


@router.get("/audit-trail")
def list_audit_trail(
    entity_type: Optional[str] = None,
    entity_id: Optional[str] = None,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List paginated audit events for the authenticated user."""
    user_id = current_user["user_id"]
    return get_audit_trail(
        db=db,
        user_id=user_id,
        entity_type=entity_type,
        entity_id=entity_id,
        limit=limit,
        offset=offset,
    )

