"""Build CSV/statement import preview from tabular rows (shared by csv-preview and file-preview)."""

from __future__ import annotations

from datetime import date
from typing import Any

from sqlalchemy.orm import Session

from app.models.finance import Account, Transaction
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

    headers = [str(h).lstrip("\ufeff").strip().lower() for h in rows[0]]

    date_idx = -1
    source_idx = -1
    cat_idx = -1
    subcat_idx = -1
    note_idx = -1
    amt_idx = -1
    debit_idx = -1
    credit_idx = -1
    dir_idx = -1

    for idx, h in enumerate(headers):
        if date_idx == -1 and any(k in h for k in ["period", "date", "time", "txn", "day", "dt", "when"]):
            date_idx = idx
        elif source_idx == -1 and any(
            k in h for k in ["account", "source", "bank", "card", "wallet", "mode", "payment"]
        ):
            source_idx = idx
        elif cat_idx == -1 and "category" in h and "sub" not in h:
            cat_idx = idx
        elif subcat_idx == -1 and any(k in h for k in ["subcategory", "sub-category", "subcat", "sub_category"]):
            subcat_idx = idx
        elif note_idx == -1 and any(
            k in h
            for k in [
                "note",
                "merchant",
                "description",
                "detail",
                "narration",
                "payee",
                "particulars",
                "remarks",
                "title",
                "summary",
                "name",
            ]
        ):
            note_idx = idx
        elif debit_idx == -1 and any(k in h for k in ["debit", "withdrawal", "outflow", "spent", "paid out"]):
            debit_idx = idx
        elif credit_idx == -1 and any(k in h for k in ["credit", "deposit", "inflow", "received", "paid in"]):
            credit_idx = idx
        elif amt_idx == -1 and any(k in h for k in ["inr", "amount", "amt", "val", "price", "sum", "total", "cost"]):
            amt_idx = idx
        elif dir_idx == -1 and any(
            k in h for k in ["income/expense", "direction", "type", "flow", "d/c", "dr/cr", "cr/dr"]
        ):
            dir_idx = idx

    if date_idx == -1:
        date_idx = 0
    if amt_idx == -1 and debit_idx == -1 and credit_idx == -1:
        amt_idx = max(len(headers) - 2, 0)
    if dir_idx == -1:
        dir_idx = max(len(headers) - 1, 0)

    existing_accounts = db.query(Account).filter(Account.user_id == user_id).all()
    account_map_by_name = {a.name.lower(): str(a.id) for a in existing_accounts}
    known_account_names = {a.name for a in existing_accounts}

    parsed_raw_records = []
    csv_sources_found = set()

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

        tx_type_guess = classify_transaction_type(
            raw_dir,
            source=raw_source,
            category=raw_cat,
            subcategory=raw_subcat,
            known_account_names=known_account_names,
        )

        norm_cat, norm_subcat = normalize_transaction_category(
            category=raw_cat,
            subcategory=raw_subcat,
            merchant=raw_note,
            source=raw_source,
            tx_type=tx_type_guess,
            known_account_names=known_account_names,
        )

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
                "amount": amt,
                "direction": raw_dir,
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

    for rec in parsed_raw_records:
        tx_type = classify_transaction_type(
            rec["direction"],
            source=rec["source"],
            category=rec.get("raw_category", ""),
            subcategory=rec.get("raw_subcategory", ""),
            known_account_names=known_account_names,
        )

        merchant = rec["note"] or rec["category"]
        parsed_dt = parse_date_string(rec["date"]) or date.today()
        dup_key = f"{parsed_dt}_{rec['amount']:.2f}_{merchant.lower()}"
        is_dup = dup_key in existing_keys
        if is_dup:
            duplicate_count += 1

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
                "amount": rec["amount"],
                "direction_raw": rec["direction"],
                "is_duplicate": is_dup,
            }
        )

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
        },
    }
    if tabular_meta:
        result["tabular"] = tabular_meta
    return result
