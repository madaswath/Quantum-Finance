"""CSV import commit orchestration with authoritative validation."""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.models.finance import Account, Notification, Transaction
from app.services.ingestion.import_commit_validation import (
    ImportCommitValidationError,
    authoritative_category_fields,
    canonical_amount_and_date,
    find_idempotent_transaction,
    import_row_idempotency_key,
    recompute_nature_at_commit,
    resolve_destination_account_id,
    resolve_source_account_id,
    resolve_tx_type_at_commit,
    server_duplicate_check,
    validate_format_template_ownership,
    validate_nature_and_type,
)
from app.services.ingestion.learn_from_correction import remember_category_for_merchant, taxonomy_from_commit_row
from app.services.ingestion.transfer_persistence import (
    attach_transaction_to_transfer_group,
    create_transfer_group_for_commit,
    reconcile_pending_with_existing,
)
from app.services.parser_service import classify_transaction_type


def bind_owned_account_resolutions(
    db: Session,
    user_id: str,
    account_resolutions: dict[str, Any],
    resolved_account_ids: dict[str, uuid.UUID],
) -> None:
    for src_name, res in account_resolutions.items():
        action = res.get("action", "create")
        if (action == "existing" or action == "same") and res.get("account_id"):
            try:
                aid = uuid.UUID(str(res["account_id"]))
            except Exception:
                raise ImportCommitValidationError("account_resolution", f"Invalid account id for {src_name}")
            acc = db.query(Account).filter(Account.id == aid, Account.user_id == user_id).first()
            if not acc:
                raise ImportCommitValidationError("account_ownership", f"Account not owned by user: {src_name}")
            resolved_account_ids[src_name.lower()] = acc.id


def commit_import_transactions(
    db: Session,
    *,
    user_id: str,
    transactions_to_import: list[dict],
    resolved_account_ids: dict[str, uuid.UUID],
    all_accounts: list[Account],
    known_account_names: set[str],
    default_acc_id: uuid.UUID | None,
    format_template_id: str | None = None,
) -> dict[str, Any]:
    validate_format_template_ownership(db, user_id, format_template_id)

    transfer_groups_cache: dict[str, Any] = {}
    imported_count = 0
    idempotent_replays = 0
    failed_rows = 0
    errors: list[dict[str, str]] = []
    remembered_rules = 0

    for idx, tx_data in enumerate(transactions_to_import):
        if tx_data.get("skip", False):
            continue
        try:
            amount, tx_date = canonical_amount_and_date(tx_data)
            src_name = tx_data.get("source", "Cash")
            acc_id = resolve_source_account_id(
                db,
                user_id,
                src_name=src_name,
                resolved_account_ids=resolved_account_ids,
                default_acc_id=default_acc_id,
            )
            acc_row = next((a for a in all_accounts if a.id == acc_id), None)

            idem = import_row_idempotency_key(
                user_id=user_id,
                account_id=acc_id,
                tx_date=tx_date,
                amount=amount,
                merchant=tx_data.get("merchant"),
            )
            existing = find_idempotent_transaction(db, user_id, idem)
            if existing:
                idempotent_replays += 1
                continue

            is_dup = server_duplicate_check(
                db,
                user_id,
                tx_date=tx_date,
                amount=amount,
                merchant=tx_data.get("merchant"),
            )

            nature = recompute_nature_at_commit(
                tx_data=tx_data,
                src_name=src_name,
                acc_row=acc_row,
                known_account_names=known_account_names,
            )
            direction_raw = tx_data.get("direction_raw") or tx_data.get("direction") or ""
            legacy_type = classify_transaction_type(
                direction_raw,
                source=src_name,
                category=tx_data.get("raw_category") or tx_data.get("category", ""),
                subcategory=tx_data.get("raw_subcategory") or tx_data.get("subcategory", ""),
                known_account_names=known_account_names,
            )
            tx_type = resolve_tx_type_at_commit(tx_data=tx_data, nature=nature, legacy_type=legacy_type)
            transfer_meta = tx_data.get("transfer") or {}
            validate_nature_and_type(nature=nature, tx_type=tx_type, transfer_meta=transfer_meta)

            commit_merchant = tx_data.get("merchant") or tx_data.get("note") or ""
            norm_cat, norm_subcat = authoritative_category_fields(
                db,
                user_id,
                tx_data=tx_data,
                tx_type=tx_type,
                nature=nature,
                src_name=src_name,
                known_account_names=known_account_names,
                merchant=commit_merchant,
            )

            to_account_id = None
            to_name = tx_data.get("to_account_name")
            if tx_type == "transfer" and to_name:
                to_account_id = resolve_destination_account_id(
                    db,
                    user_id,
                    to_name=to_name,
                    tx_data=tx_data,
                    resolved_account_ids=resolved_account_ids,
                )

            note = str(tx_data.get("note") or "").strip()
            description = note or f"CSV Import from {src_name}"
            tx = Transaction(
                user_id=user_id,
                account_id=acc_id,
                to_account_id=to_account_id,
                amount=amount,
                type=tx_type,
                category=norm_cat,
                subcategory=norm_subcat,
                merchant=commit_merchant,
                description=description,
                transaction_date=tx_date,
                transaction_nature=nature.value,
                source="csv_import",
                idempotency_key=idem,
            )
            db.add(tx)
            db.flush()

            group_key = transfer_meta.get("group_key")
            if group_key:
                if group_key not in transfer_groups_cache:
                    status = "pending_one_sided" if transfer_meta.get("status") == "pending_counterpart" else "matched"
                    transfer_groups_cache[group_key] = create_transfer_group_for_commit(
                        db,
                        user_id=user_id,
                        group_key=str(group_key),
                        amount=float(tx.amount),
                        match_quality=str(transfer_meta.get("match_quality") or "LIKELY_TRANSFER_MATCH"),
                        reference=None,
                        status=status,
                    )
                group = transfer_groups_cache[group_key]
                leg_role = str(transfer_meta.get("leg_role") or ("out" if tx_type == "transfer" else "in"))
                attach_transaction_to_transfer_group(
                    db,
                    group=group,
                    transaction=tx,
                    account_id=acc_id,
                    leg_role=leg_role,
                    posting_date=tx_date,
                    preview_row_key=str(group_key),
                )
            elif transfer_meta.get("status") == "pending_counterpart":
                group = create_transfer_group_for_commit(
                    db,
                    user_id=user_id,
                    group_key=f"pending-{tx.id}",
                    amount=float(tx.amount),
                    match_quality="PENDING_ONE_SIDED",
                    reference=None,
                    status="pending_one_sided",
                )
                attach_transaction_to_transfer_group(
                    db,
                    group=group,
                    transaction=tx,
                    account_id=acc_id,
                    leg_role="out",
                    posting_date=tx_date,
                )
            else:
                reconcile_pending_with_existing(
                    db,
                    user_id=user_id,
                    transaction=tx,
                    account_id=acc_id,
                    leg_role="in" if tx.type == "income" else "out",
                )

            db.commit()
            db.refresh(tx)
            imported_count += 1

            if tx_data.get("remember_category") or tx_data.get("remember_merchant_category"):
                triple = taxonomy_from_commit_row(tx_data=tx_data, tx_type=tx_type)
                if triple:
                    category_type, category_key, subcategory = triple
                    remembered = remember_category_for_merchant(
                        db,
                        user_id=user_id,
                        merchant=commit_merchant,
                        narration=tx_data.get("merchant") or "",
                        transaction_nature=nature.value,
                        category_key=category_key,
                        subcategory=subcategory,
                        category_type=category_type,
                    )
                    if remembered:
                        remembered_rules += 1

            if is_dup or tx_data.get("is_duplicate"):
                notif = Notification(
                    user_id=user_id,
                    title="Potential Duplicate Transaction",
                    message=f"Imported '{tx.merchant}' (₹{float(tx.amount):.2f}) on {tx_date} matching an existing record. Please review.",
                    type="duplicate_review",
                    transaction_id=tx.id,
                    status="pending",
                )
                db.add(notif)
                db.commit()

        except ImportCommitValidationError as exc:
            db.rollback()
            failed_rows += 1
            errors.append({"index": str(idx), "code": exc.code, "message": exc.message})
        except Exception as exc:
            db.rollback()
            failed_rows += 1
            errors.append({"index": str(idx), "code": "commit_failed", "message": str(exc)[:200]})

    return {
        "imported_count": imported_count,
        "idempotent_replays": idempotent_replays,
        "failed_rows": failed_rows,
        "errors": errors,
        "remembered_rules": remembered_rules,
    }
