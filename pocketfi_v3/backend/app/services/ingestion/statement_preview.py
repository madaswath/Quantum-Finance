"""Build CSV/statement import preview from tabular rows (shared by csv-preview and file-preview)."""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy.orm import Session

from app.models.finance import Account, Transaction
from app.services.ingestion.column_map import (
    column_map_from_result,
    column_mapping_public_payload,
    column_mapping_to_indices,
    resolve_column_mapping,
)
from app.services.ingestion.format_template_service import (
    template_public_dict,
    upsert_format_template,
    validate_column_map,
)
from app.services.ingestion.category_engine import (
    category_assignment_public,
    merchant_public,
    resolve_import_category,
)
from app.services.ingestion.taxonomy_types import taxonomy_classification_public
from app.services.ingestion.nature_engine import classify_import_transaction_nature, resolve_ledger_type_for_import
from app.services.ingestion.transfer_matcher import (
    apply_transfer_matches_to_preview,
    leg_from_existing_transaction,
    leg_from_preview_row,
    match_internal_transfers,
)
from app.services.ingestion.transaction_nature import (
    NatureClassification,
    TransactionNature,
    nature_public_dict,
    should_apply_expense_income_category,
)
from app.services.parser_service import (
    classify_transaction_type,
    normalize_transaction_category,
)


def parse_date_string(date_str: str) -> date | None:
    """Parses various date string formats safely."""
    from datetime import datetime

    import re

    if not date_str or not str(date_str).strip():
        return None
    clean = str(date_str).strip().lstrip("\ufeff")

    try:
        iso_part = clean.split("T")[0].split()[0]
        return date.fromisoformat(iso_part)
    except Exception:
        pass

    formats = (
        "%Y-%m-%d",
        "%d-%m-%Y",
        "%d/%m/%Y",
        "%Y/%m/%d",
        "%d/%m/%y",
        "%m/%d/%Y",
        "%m/%d/%y",
        "%d.%m.%Y",
        "%d.%m.%y",
        "%Y.%m.%d",
        "%d-%b-%Y",
        "%d-%b-%y",
        "%d %b %Y",
        "%d %B %Y",
        "%b %d, %Y",
        "%B %d, %Y",
        "%d-%B-%Y",
        "%Y-%m-%dT%H:%M:%S",
        "%Y-%m-%d %H:%M:%S",
        "%d/%m/%Y %H:%M:%S",
        "%d/%m/%Y %H:%M",
    )

    for fmt in formats:
        try:
            return datetime.strptime(clean, fmt).date()
        except ValueError:
            continue

    first_word = clean.split()[0] if clean.split() else clean
    for fmt in formats:
        try:
            return datetime.strptime(first_word, fmt).date()
        except ValueError:
            continue

    try:
        from dateutil import parser as du_parser

        return du_parser.parse(clean).date()
    except Exception:
        return None


def clean_amount_float(amt_str: Any) -> float:
    import re

    if amt_str is None:
        return 0.0
    s = str(amt_str).replace(",", "").strip()
    if not s:
        return 0.0
    if s.startswith("(") and s.endswith(")"):
        s = "-" + s[1:-1]
    cleaned = re.sub(r"[^\d.-]", "", s)
    try:
        return float(cleaned) if cleaned else 0.0
    except ValueError:
        return 0.0


def build_statement_preview(
    db: Session,
    user_id: str,
    *,
    all_rows: list[list[str]],
    header_idx: int,
    tabular_meta: dict[str, Any] | None = None,
    manual_column_map: dict[str, str] | None = None,
    remember_format: bool = False,
    template_display_name: str | None = None,
) -> dict[str, Any]:
    if len(all_rows) < 2 and header_idx >= len(all_rows):
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail="File must contain a header and at least one data row")

    rows = all_rows[header_idx:]
    if len(rows) < 2:
        rows = all_rows

    if len(rows) < 2:
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail="File must contain a header and at least one data row")

    raw_headers = [str(h).lstrip("\ufeff").strip() for h in rows[0]]
    sample_rows = rows[1 : min(len(rows), 4)]

    institution_hints = (tabular_meta or {}).get("institution_hints") or []
    filename = (tabular_meta or {}).get("filename")
    doc_type = "holdings" if (tabular_meta or {}).get("sheet_kind") == "holdings" else "bank_transactions"

    if manual_column_map:
        map_errors = validate_column_map(raw_headers, manual_column_map)
        if map_errors:
            from fastapi import HTTPException

            raise HTTPException(status_code=400, detail={"column_map_errors": map_errors})

    column_mapping = resolve_column_mapping(
        headers=raw_headers,
        sample_rows=sample_rows,
        institution_hints=institution_hints,
        filename=filename,
        document_type=doc_type,
        user_id=user_id,
        manual_column_map=manual_column_map,
        db=db,
    )
    indices = column_mapping_to_indices(column_mapping)
    date_idx = indices["date_idx"]
    source_idx = indices["source_idx"]
    cat_idx = indices["cat_idx"]
    subcat_idx = indices["subcat_idx"]
    note_idx = indices["note_idx"]
    debit_idx = indices["debit_idx"]
    credit_idx = indices["credit_idx"]
    amt_idx = indices["amt_idx"]
    dir_idx = indices["dir_idx"]

    existing_accounts = db.query(Account).filter(Account.user_id == user_id).all()
    account_map_by_name = {a.name.lower(): str(a.id) for a in existing_accounts}
    known_account_names = {a.name for a in existing_accounts}
    account_type_by_name = {a.name.lower(): (a.type or "") for a in existing_accounts}

    parsed_raw_records = []
    csv_sources_found = set()
    merchant_taxonomy_cache: dict[tuple[str, str, str], Any] = {}

    for i, r in enumerate(rows[1:], start=2):
        if not r or all(not str(cell).strip() for cell in r):
            continue

        raw_date = str(r[date_idx]).strip() if date_idx >= 0 and date_idx < len(r) else ""
        raw_source = (
            str(r[source_idx]).strip()
            if source_idx >= 0 and source_idx < len(r) and str(r[source_idx]).strip()
            else "Cash Account"
        )
        raw_cat = str(r[cat_idx]).strip() if cat_idx >= 0 and cat_idx < len(r) else ""
        raw_subcat = str(r[subcat_idx]).strip() if subcat_idx >= 0 and subcat_idx < len(r) else ""
        raw_note = str(r[note_idx]).strip() if note_idx >= 0 and note_idx < len(r) else ""

        debit_val = clean_amount_float(r[debit_idx]) if debit_idx >= 0 and debit_idx < len(r) else 0.0
        credit_val = clean_amount_float(r[credit_idx]) if credit_idx >= 0 and credit_idx < len(r) else 0.0

        if debit_idx >= 0 or credit_idx >= 0:
            if credit_val > 0 and debit_val == 0:
                amt = credit_val
                raw_dir = "Income"
            elif debit_val > 0:
                amt = debit_val
                raw_dir = "Exp."
            elif credit_val > 0:
                amt = credit_val
                raw_dir = "Income"
            else:
                amt = 0.0
                raw_dir = "Exp."
        elif amt_idx >= 0 and amt_idx < len(r):
            raw_amt_str = str(r[amt_idx]).strip()
            raw_dir = str(r[dir_idx]).strip() if dir_idx >= 0 and dir_idx < len(r) else "Exp."
            raw_amt_float = clean_amount_float(raw_amt_str)
            if raw_amt_float < 0:
                amt = abs(raw_amt_float)
                raw_dir = "Exp."
            else:
                amt = raw_amt_float
        else:
            amt = 0.0
            raw_dir = "Exp."

        if raw_source:
            csv_sources_found.add(raw_source)

        legacy_type = classify_transaction_type(
            raw_dir,
            source=raw_source,
            category=raw_cat,
            subcategory=raw_subcat,
            known_account_names=known_account_names,
        )

        nature_result = classify_import_transaction_nature(
            narration=raw_note,
            merchant=raw_note,
            raw_direction=raw_dir,
            debit_val=debit_val,
            credit_val=credit_val,
            source_account_name=raw_source,
            source_account_type=account_type_by_name.get(raw_source.lower()),
            raw_category=raw_cat,
            raw_subcategory=raw_subcat,
            known_account_names=known_account_names,
            document_type=doc_type,
        )
        tx_type_guess = resolve_ledger_type_for_import(nature_result, legacy_type=legacy_type)
        if not should_apply_expense_income_category(nature_result.nature):
            tx_type_guess = "transfer"

        merchant_norm, category_assignment, taxonomy_result, norm_cat, norm_subcat = resolve_import_category(
            db,
            user_id=user_id,
            narration=raw_note,
            nature=nature_result.nature,
            raw_category=raw_cat,
            raw_subcategory=raw_subcat,
            source=raw_source,
            known_account_names=known_account_names,
            merchant_taxonomy_cache=merchant_taxonomy_cache,
        )
        display_merchant = merchant_norm.merchant or raw_note

        parsed_raw_records.append(
            {
                "line": i,
                "date": raw_date,
                "source": raw_source,
                "raw_category": raw_cat,
                "raw_subcategory": raw_subcat,
                "category": norm_cat,
                "subcategory": norm_subcat,
                "note": raw_note,
                "merchant": display_merchant,
                "merchant_normalization": merchant_public(merchant_norm),
                "category_assignment": category_assignment_public(category_assignment),
                "taxonomy_classification": taxonomy_classification_public(taxonomy_result),
                "amount": amt,
                "direction": raw_dir,
                "nature": nature_public_dict(nature_result),
                "transaction_nature": nature_result.nature.value,
            }
        )

    unmapped_sources = [src for src in csv_sources_found if src.lower() not in account_map_by_name]

    existing_txs = db.query(Transaction).filter(Transaction.user_id == user_id).all()
    existing_keys = set()
    for tx in existing_txs:
        key = f"{tx.transaction_date}_{float(tx.amount):.2f}_{(tx.merchant or '').lower()}"
        existing_keys.add(key)

    preview_transactions = []
    duplicate_count = 0
    seen_in_file_keys: set[str] = set()
    nature_counts: dict[str, int] = {}
    category_counts: dict[str, int] = {}

    for rec in parsed_raw_records:
        legacy_type = classify_transaction_type(
            rec["direction"],
            source=rec["source"],
            category=rec.get("raw_category", ""),
            subcategory=rec.get("raw_subcategory", ""),
            known_account_names=known_account_names,
        )
        nature_blob = rec.get("nature") or {}
        nature_value = rec.get("transaction_nature") or "UNKNOWN"
        nature_result = NatureClassification(
            nature=TransactionNature(nature_value),
            confidence=nature_blob.get("confidence", "REVIEW_REQUIRED"),
            evidence=nature_blob.get("evidence") or [],
            requires_review=bool(nature_blob.get("requires_review")),
            source=nature_blob.get("source") or "deterministic",
        )
        tx_type = resolve_ledger_type_for_import(nature_result, legacy_type=legacy_type)
        if not should_apply_expense_income_category(nature_result.nature):
            tx_type = "transfer"
        nature_counts[nature_value] = nature_counts.get(nature_value, 0) + 1

        merchant = rec.get("merchant") or rec["note"] or rec["category"]
        parsed_dt = parse_date_string(rec["date"]) or date.today()
        category_counts[rec["category"]] = category_counts.get(rec["category"], 0) + 1
        merchant_norm = (merchant or "").lower()
        dup_key = f"{parsed_dt}_{rec['amount']:.2f}_{merchant_norm}"
        is_dup = dup_key in existing_keys or dup_key in seen_in_file_keys
        if is_dup:
            duplicate_count += 1
        else:
            seen_in_file_keys.add(dup_key)

        preview_transactions.append(
            {
                "date": rec["date"],
                "source": rec["source"],
                "type": tx_type,
                "raw_category": rec.get("raw_category", ""),
                "raw_subcategory": rec.get("raw_subcategory", ""),
                "category": rec["category"],
                "subcategory": rec["subcategory"],
                "merchant": merchant,
                "merchant_normalization": rec.get("merchant_normalization"),
                "category_assignment": rec.get("category_assignment"),
                "taxonomy_classification": rec.get("taxonomy_classification"),
                "amount": rec["amount"],
                "direction_raw": rec["direction"],
                "is_duplicate": is_dup,
                "transaction_nature": nature_value,
                "nature": nature_blob,
                "_parsed_date": parsed_dt,
            }
        )

    account_id_by_name = {a.name.lower(): str(a.id) for a in existing_accounts}
    preview_legs = [
        leg_from_preview_row(
            i,
            row,
            user_id=user_id,
            account_name_to_id=account_id_by_name,
            account_type_by_name=account_type_by_name,
        )
        for i, row in enumerate(preview_transactions)
    ]
    account_name_by_id = {str(a.id): a.name for a in existing_accounts}
    account_type_by_id = {str(a.id): (a.type or "bank") for a in existing_accounts}
    for tx in existing_txs:
        if tx.transfer_group_id:
            continue
        leg = leg_from_existing_transaction(
            tx,
            user_id=user_id,
            account_name_by_id=account_name_by_id,
            account_type_by_id=account_type_by_id,
        )
        if leg:
            preview_legs.append(leg)

    pairs, pending_one_sided = match_internal_transfers(preview_legs, known_account_names=known_account_names)
    transfer_stats = apply_transfer_matches_to_preview(
        preview_transactions,
        pairs,
        pending_one_sided=[p for p in pending_one_sided if p.index >= 0],
        account_name_to_id=account_id_by_name,
    )
    for row in preview_transactions:
        if row.get("type") == "transfer":
            cat, sub = normalize_transaction_category(
                category=row.get("raw_category"),
                subcategory=row.get("raw_subcategory"),
                merchant=row.get("merchant"),
                source=row.get("source"),
                tx_type="transfer",
                known_account_names=known_account_names,
            )
            row["category"] = cat
            row["subcategory"] = sub
            row["category_assignment"] = None
            row["taxonomy_classification"] = None
        row.pop("_parsed_date", None)

    result = {
        "total_records": len(parsed_raw_records),
        "unmapped_sources": unmapped_sources,
        "duplicate_count": duplicate_count,
        "existing_accounts": [{"id": str(a.id), "name": a.name, "type": a.type} for a in existing_accounts],
        "preview_transactions": preview_transactions,
        "row_stats": {
            "total_rows": len(all_rows),
            "header_row_index": header_idx,
            "parsed_rows": len(parsed_raw_records),
            "skipped_rows": max(0, len(all_rows) - header_idx - 1 - len(parsed_raw_records)),
            "duplicate_rows": duplicate_count,
            "importable_rows": max(0, len(parsed_raw_records) - duplicate_count),
            "nature_counts": nature_counts,
            "category_counts": category_counts,
            "transfer_pairs_linked": transfer_stats.get("transfer_pairs_linked", 0),
            "pending_one_sided_transfers": transfer_stats.get("pending_one_sided", 0),
        },
    }
    result["column_mapping"] = column_mapping_public_payload(column_mapping)

    saved_template = None
    if remember_format and not column_mapping.requires_manual_mapping:
        to_save = manual_column_map or column_map_from_result(column_mapping)
        if to_save:
            saved_template = upsert_format_template(
                db,
                user_id=user_id,
                headers=raw_headers,
                column_map=to_save,
                institution=column_mapping.institution,
                document_type=doc_type,
                display_name=template_display_name,
            )
    if saved_template:
        result["saved_format_template"] = template_public_dict(saved_template)

    if tabular_meta:
        result["tabular"] = tabular_meta

    from app.services.ingestion.import_draft_service import sync_import_preview_drafts

    sync_import_preview_drafts(db, user_id=user_id, preview_rows=preview_transactions)
    result["preview_transactions"] = preview_transactions
    result["row_stats"]["draft_rows"] = sum(1 for r in preview_transactions if r.get("draft_id"))

    return result
