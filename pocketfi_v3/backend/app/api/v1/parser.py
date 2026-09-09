import csv
import io
import re
import uuid
from datetime import datetime, date
from typing import List, Dict, Any, Optional
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.entitlements import consume_usage_quota
from app.models.finance import Account, Transaction, Asset, Liability, Notification
from app.schemas.finance import SMSParseRequest, SMSParseResponse
from app.services.parser_service import (
    parse_bank_sms,
    normalize_transaction_category,
    classify_transaction_type,
    resolve_transfer_counterparty,
    match_account_name,
)
from app.services.portfolio_aggregation_service import cleanup_duplicate_account_portfolio_records

router = APIRouter(prefix="/parser", tags=["NLP & CSV Parsers"])

def parse_date_string(date_str: str) -> Optional[date]:
    """Parses various date string formats safely."""
    if not date_str or not str(date_str).strip():
        return None
    clean = str(date_str).strip().lstrip('\ufeff')

    # Direct ISO attempt
    try:
        iso_part = clean.split('T')[0].split()[0]
        return date.fromisoformat(iso_part)
    except Exception:
        pass

    formats = (
        "%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d",
        "%d/%m/%y", "%m/%d/%Y", "%m/%d/%y",
        "%d.%m.%Y", "%d.%m.%y", "%Y.%m.%d",
        "%d-%b-%Y", "%d-%b-%y", "%d %b %Y", "%d %B %Y",
        "%b %d, %Y", "%B %d, %Y", "%d-%B-%Y",
        "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%d/%m/%Y %H:%M:%S", "%d/%m/%Y %H:%M"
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
    """Safely extracts numeric float from currency strings containing ₹, $, Rs., etc."""
    if amt_str is None:
        return 0.0
    s = str(amt_str).replace(',', '').strip()
    if not s:
        return 0.0
    if s.startswith('(') and s.endswith(')'):
        s = '-' + s[1:-1]
    cleaned = re.sub(r'[^\d.-]', '', s)
    try:
        return float(cleaned) if cleaned else 0.0
    except ValueError:
        return 0.0

@router.post("/sms", response_model=SMSParseResponse)
def parse_sms(payload: SMSParseRequest):
    return parse_bank_sms(payload.sms_text)

@router.post("/csv-preview")
def csv_preview(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    csv_text = payload.get("csv_text", "")
    if not csv_text or not csv_text.strip():
        raise HTTPException(status_code=400, detail="CSV content cannot be empty")

    csv_text = csv_text.lstrip('\ufeff').strip()

    existing_accounts = db.query(Account).filter(Account.user_id == user_id).all()
    account_map_by_name = {a.name.lower(): str(a.id) for a in existing_accounts}

    # Detect delimiter
    sample = csv_text[:4000]
    delimiter = ','
    if '\t' in sample and sample.count('\t') > sample.count(','):
        delimiter = '\t'
    elif ';' in sample and sample.count(';') > sample.count(','):
        delimiter = ';'
    elif '|' in sample and sample.count('|') > sample.count(','):
        delimiter = '|'

    f = io.StringIO(csv_text)
    reader = csv.reader(f, delimiter=delimiter)
    all_rows = list(reader)

    if not all_rows:
        raise HTTPException(status_code=400, detail="CSV file is empty")

    # Find header row (skip leading bank metadata / summary lines)
    header_idx = 0
    header_keywords = [
        "date", "time", "period", "txn", "narration", "description", "particulars",
        "merchant", "payee", "debit", "credit", "amount", "withdrawal", "deposit", "account", "source"
    ]
    for idx, r in enumerate(all_rows[:15]):
        r_str = " ".join(str(c).lower() for c in r)
        if any(kw in r_str for kw in header_keywords):
            header_idx = idx
            break

    rows = all_rows[header_idx:]
    if len(rows) < 2:
        rows = all_rows

    if len(rows) < 2:
        raise HTTPException(status_code=400, detail="CSV file must contain a header and at least one data row")

    headers = [str(h).lstrip('\ufeff').strip().lower() for h in rows[0]]

    # Flexible Column Matching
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
        elif source_idx == -1 and any(k in h for k in ["account", "source", "bank", "card", "wallet", "mode", "payment"]):
            source_idx = idx
        elif cat_idx == -1 and "category" in h and "sub" not in h:
            cat_idx = idx
        elif subcat_idx == -1 and any(k in h for k in ["subcategory", "sub-category", "subcat", "sub_category"]):
            subcat_idx = idx
        elif note_idx == -1 and any(k in h for k in ["note", "merchant", "description", "detail", "narration", "payee", "particulars", "remarks", "title", "summary", "name"]):
            note_idx = idx
        elif debit_idx == -1 and any(k in h for k in ["debit", "withdrawal", "outflow", "spent", "paid out"]):
            debit_idx = idx
        elif credit_idx == -1 and any(k in h for k in ["credit", "deposit", "inflow", "received", "paid in"]):
            credit_idx = idx
        elif amt_idx == -1 and any(k in h for k in ["inr", "amount", "amt", "val", "price", "sum", "total", "cost"]):
            amt_idx = idx
        elif dir_idx == -1 and any(k in h for k in ["income/expense", "direction", "type", "flow", "d/c", "dr/cr", "cr/dr"]):
            dir_idx = idx

    # Fallbacks for mandatory fields
    if date_idx == -1:
        date_idx = 0
    if amt_idx == -1 and debit_idx == -1 and credit_idx == -1:
        amt_idx = max(len(headers) - 2, 0)
    if dir_idx == -1:
        dir_idx = max(len(headers) - 1, 0)

    known_account_names = {a.name for a in existing_accounts}

    parsed_raw_records = []
    csv_sources_found = set()

    for i, r in enumerate(rows[1:], start=2):
        if not r or all(not str(cell).strip() for cell in r):
            continue

        raw_date = str(r[date_idx]).strip() if date_idx >= 0 and date_idx < len(r) else ""
        raw_source = str(r[source_idx]).strip() if source_idx >= 0 and source_idx < len(r) and str(r[source_idx]).strip() else "Cash Account"
        raw_cat = str(r[cat_idx]).strip() if cat_idx >= 0 and cat_idx < len(r) else ""
        raw_subcat = str(r[subcat_idx]).strip() if subcat_idx >= 0 and subcat_idx < len(r) else ""
        raw_note = str(r[note_idx]).strip() if note_idx >= 0 and note_idx < len(r) else ""

        # Amount and direction determination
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

        parsed_raw_records.append({
            "line": i,
            "date": raw_date,
            "source": raw_source,
            "raw_category": raw_cat,
            "raw_subcategory": raw_subcat,
            "category": norm_cat,
            "subcategory": norm_subcat,
            "note": raw_note,
            "amount": amt,
            "direction": raw_dir
        })

    unmapped_sources = []
    for src in csv_sources_found:
        if src.lower() not in account_map_by_name:
            unmapped_sources.append(src)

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

        preview_transactions.append({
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
            "is_duplicate": is_dup
        })

    return {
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

@router.post("/csv-commit")
def csv_commit(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    consume_usage_quota(db, user_id, "csv_imports_per_month")
    account_resolutions = payload.get("account_resolutions", {})
    transactions_to_import = payload.get("transactions", [])

    resolved_account_ids: Dict[str, Any] = {}
    existing_accounts = db.query(Account).filter(Account.user_id == user_id).all()
    for a in existing_accounts:
        resolved_account_ids[a.name.lower()] = a.id

    for src_name, res in account_resolutions.items():
        action = res.get("action", "create")  # "same" | "different" | "create" | "existing"
        
        if (action == "existing" or action == "same") and res.get("account_id"):
            try:
                resolved_account_ids[src_name.lower()] = uuid.UUID(str(res["account_id"]))
            except Exception:
                pass
        else:
            new_acc_name = res.get("new_name") or src_name
            if action == "different":
                new_acc_name = f"{src_name} (New)"

            classification = res.get("classification", "asset")
            subcat = res.get("subcategory", "Savings Account")
            acc_type = res.get("account_type") or ("credit_card" if classification == "liability" else "bank")
            opening_bal = clean_amount_float(res.get("opening_balance", 0.0))
            bal_date = parse_date_string(res.get("balance_as_of", "")) or date.today()

            # Prevent duplicate account creation: check if account with same name already exists
            existing_match = db.query(Account).filter(
                Account.user_id == user_id,
                func.lower(Account.name) == new_acc_name.lower()
            ).first()

            if existing_match:
                resolved_account_ids[src_name.lower()] = existing_match.id
                resolved_account_ids[new_acc_name.lower()] = existing_match.id
            else:
                new_acc = Account(
                    user_id=user_id,
                    name=new_acc_name,
                    type=acc_type,
                    balance=opening_bal,
                    opening_balance=opening_bal,
                    balance_as_of=bal_date
                )
                db.add(new_acc)
                db.commit()
                db.refresh(new_acc)
                
                if classification == "asset":
                    inv_val = clean_amount_float(res.get("invested_value", opening_bal))
                    rate = clean_amount_float(res.get("interest_rate", 0.0))
                    start_dt = parse_date_string(res.get("start_date", ""))
                    accrued = clean_amount_float(res.get("accrued_interest", 0.0))

                    asset_rec = Asset(
                        user_id=user_id,
                        name=new_acc_name,
                        asset_class=subcat,
                        current_value=opening_bal,
                        invested_value=inv_val or opening_bal,
                        interest_rate=rate,
                        start_date=start_dt,
                        accrued_interest=accrued,
                        held_in_account_id=new_acc.id
                    )
                    db.add(asset_rec)
                else:
                    orig_amt = clean_amount_float(res.get("original_amount", opening_bal))
                    rate = clean_amount_float(res.get("interest_rate", 0.0))
                    emi = clean_amount_float(res.get("emi_amount", 0.0))
                    start_dt = parse_date_string(res.get("start_date", ""))
                    due_dt = parse_date_string(res.get("due_date", ""))
                    lender = res.get("lender_bank")
                    acc_no = res.get("loan_account_no")

                    liab_rec = Liability(
                        user_id=user_id,
                        name=new_acc_name,
                        liability_type=subcat,
                        outstanding_amount=opening_bal,
                        original_amount=orig_amt or opening_bal,
                        interest_rate=rate,
                        emi_amount=emi,
                        start_date=start_dt,
                        due_date=due_dt,
                        lender_bank=lender,
                        loan_account_no=acc_no
                    )
                    db.add(liab_rec)
                
                db.commit()

                resolved_account_ids[src_name.lower()] = new_acc.id
                resolved_account_ids[new_acc_name.lower()] = new_acc.id

    default_acc_id = existing_accounts[0].id if existing_accounts else None

    all_accounts = db.query(Account).filter(Account.user_id == user_id).all()
    known_account_names = {a.name for a in all_accounts}

    imported_count = 0
    for tx_data in transactions_to_import:
        if tx_data.get("skip", False):
            continue

        src_name = tx_data.get("source", "Cash")
        acc_id = resolved_account_ids.get(src_name.lower()) or default_acc_id

        tx_date = parse_date_string(tx_data.get("date", "")) or date.today()
        is_dup = tx_data.get("is_duplicate", False)

        raw_cat = tx_data.get("raw_category") or tx_data.get("category", "")
        raw_subcat = tx_data.get("raw_subcategory") or tx_data.get("subcategory", "")

        tx_type = classify_transaction_type(
            tx_data.get("direction_raw") or tx_data.get("direction") or "",
            source=src_name,
            category=raw_cat,
            subcategory=raw_subcat,
            known_account_names=known_account_names,
        )

        norm_cat, norm_subcat = normalize_transaction_category(
            category=raw_cat,
            subcategory=raw_subcat,
            merchant=tx_data.get("merchant"),
            source=src_name,
            tx_type=tx_type,
            known_account_names=known_account_names,
        )

        to_account_id = None
        if tx_type == "transfer":
            counterparty = resolve_transfer_counterparty(
                source=src_name,
                category=raw_cat,
                subcategory=raw_subcat,
                known_account_names=known_account_names,
            )
            if counterparty:
                to_account_id = resolved_account_ids.get(counterparty.lower())

        tx = Transaction(
            user_id=user_id,
            account_id=acc_id,
            to_account_id=to_account_id,
            amount=clean_amount_float(tx_data.get("amount", 0.0)),
            type=tx_type,
            category=norm_cat,
            subcategory=norm_subcat,
            merchant=tx_data.get("merchant"),
            description=f"CSV Import from {src_name}",
            transaction_date=tx_date
        )
        db.add(tx)
        db.commit()
        db.refresh(tx)
        imported_count += 1

        # Create Notification if transaction is a potential duplicate
        if is_dup:
            notif = Notification(
                user_id=user_id,
                title="Potential Duplicate Transaction",
                message=f"Imported '{tx.merchant}' (₹{float(tx.amount):.2f}) on {tx_date} matching an existing record. Please review.",
                type="duplicate_review",
                transaction_id=tx.id,
                status="pending"
            )
            db.add(notif)
            db.commit()

    cleanup_duplicate_account_portfolio_records(db, user_id)

    return {
        "status": "success",
        "imported_count": imported_count,
        "message": f"Successfully imported {imported_count} transactions",
        "row_stats": {
            "requested_rows": len(transactions_to_import),
            "imported_rows": imported_count,
            "skipped_rows": max(0, len(transactions_to_import) - imported_count),
        },
    }
