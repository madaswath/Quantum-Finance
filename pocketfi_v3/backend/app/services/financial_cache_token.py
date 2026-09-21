"""Lightweight PostgreSQL cache generation — Redis entries must match or are ignored."""

from __future__ import annotations

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.finance import Budget, Transaction


def financial_cache_token(db: Session, user_id: str) -> str:
    tx_count, tx_sum = (
        db.query(func.count(Transaction.id), func.coalesce(func.sum(Transaction.amount), 0))
        .filter(Transaction.user_id == user_id)
        .one()
    )
    budget_sum = (
        db.query(func.coalesce(func.sum(Budget.allocated_amount), 0))
        .filter(Budget.user_id == user_id)
        .scalar()
    )
    return f"{int(tx_count)}:{float(tx_sum or 0):.2f}:{float(budget_sum or 0):.2f}"
