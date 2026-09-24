"""Persist transfer groups on import commit — idempotent, tenant-scoped."""

from __future__ import annotations

import hashlib
import uuid
from datetime import date

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.finance import Account, Transaction
from app.models.import_intelligence import TransferGroup, TransferGroupMember


def _user_import_lock(db: Session, user_id: str) -> None:
    digest = int(hashlib.sha256(user_id.encode()).hexdigest()[:15], 16)
    db.execute(text("SELECT pg_advisory_xact_lock(:k)"), {"k": digest})


def _idempotency_key(user_id: str, group_key: str) -> str:
    return f"import-transfer:{user_id}:{group_key}"


def create_transfer_group_for_commit(
    db: Session,
    *,
    user_id: str,
    group_key: str,
    amount: float,
    match_quality: str,
    reference: str | None,
    status: str = "matched",
) -> TransferGroup:
    idem = _idempotency_key(user_id, group_key)
    existing = db.query(TransferGroup).filter(TransferGroup.idempotency_key == idem).first()
    if existing:
        return existing
    row = TransferGroup(
        user_id=user_id,
        amount=amount,
        match_quality=match_quality,
        reference=reference,
        status=status,
        idempotency_key=idem,
    )
    db.add(row)
    db.flush()
    return row


def attach_transaction_to_transfer_group(
    db: Session,
    *,
    group: TransferGroup,
    transaction: Transaction,
    account_id: uuid.UUID,
    leg_role: str,
    posting_date: date | None,
    preview_row_key: str | None = None,
) -> None:
    if transaction.transfer_group_id:
        return
    existing_member = (
        db.query(TransferGroupMember)
        .filter(TransferGroupMember.transaction_id == transaction.id)
        .first()
    )
    if existing_member:
        return
    member = TransferGroupMember(
        transfer_group_id=group.id,
        transaction_id=transaction.id,
        account_id=account_id,
        leg_role=leg_role,
        posting_date=posting_date,
        preview_row_key=preview_row_key,
    )
    db.add(member)
    transaction.transfer_group_id = group.id
    if leg_role == "out" and transaction.type != "transfer":
        transaction.type = "transfer"
        transaction.transaction_nature = "INTERNAL_TRANSFER"


def validate_transfer_commit_payload(
    db: Session,
    *,
    user_id: str,
    tx_data: dict,
    resolved_account_ids: dict[str, uuid.UUID],
) -> tuple[bool, str | None]:
    transfer = tx_data.get("transfer") or {}
    if not transfer:
        return True, None
    if transfer.get("match_quality") == "PENDING_ONE_SIDED":
        return True, None
    to_name = tx_data.get("to_account_name") or transfer.get("to_account_name")
    if not to_name:
        return True, None
    to_id = resolved_account_ids.get(str(to_name).lower()) or tx_data.get("to_account_id")
    if not to_id:
        return False, "Transfer counterpart account could not be resolved"
    acc = db.query(Account).filter(Account.id == to_id, Account.user_id == user_id).first()
    if not acc:
        return False, "Transfer counterpart account is not owned by user"
    return True, None


def reconcile_pending_with_existing(
    db: Session,
    *,
    user_id: str,
    transaction: Transaction,
    account_id: uuid.UUID,
    leg_role: str,
) -> int:
    """If a one-sided transfer now has a ledger counterpart, link to existing pending group."""
    if transaction.transfer_group_id:
        return 0
    pending = (
        db.query(TransferGroup)
        .filter(TransferGroup.user_id == user_id, TransferGroup.status == "pending_one_sided")
        .order_by(TransferGroup.created_at.desc())
        .limit(20)
        .all()
    )
    for group in pending:
        if float(group.amount) != float(transaction.amount):
            continue
        attach_transaction_to_transfer_group(
            db,
            group=group,
            transaction=transaction,
            account_id=account_id,
            leg_role=leg_role,
            posting_date=transaction.transaction_date,
        )
        group.status = "matched"
        return 1
    return 0
