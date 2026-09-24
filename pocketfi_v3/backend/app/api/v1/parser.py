import uuid
from datetime import date
from typing import Dict, Any
import json

from fastapi import APIRouter, Depends, HTTPException, Body, UploadFile, File, Form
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
)
from app.services.portfolio_aggregation_service import cleanup_duplicate_account_portfolio_records
from app.services.ingestion.tabular_extract import (
    TabularExtractError,
    extract_tabular_document,
    institution_hints_from_metadata,
    select_primary_sheet,
)
from app.services.ingestion.nature_engine import classify_import_transaction_nature, resolve_ledger_type_for_import
from app.services.ingestion.statement_preview import (
    build_statement_preview,
    clean_amount_float,
    parse_date_string,
)
from app.services.ingestion.transaction_nature import TransactionNature, should_apply_expense_income_category
from app.services.ingestion.categorization_rule_service import (
    delete_categorization_rule,
    list_categorization_rules,
    set_categorization_rule_enabled,
    upsert_categorization_rule,
)
from app.services.ingestion.learn_from_correction import remember_category_for_merchant, taxonomy_from_commit_row
from app.services.ingestion.merchant_rule_service import list_enabled_merchant_rules, upsert_merchant_rule
from app.services.ingestion.transfer_persistence import (
    attach_transaction_to_transfer_group,
    create_transfer_group_for_commit,
    reconcile_pending_with_existing,
    validate_transfer_commit_payload,
    user_import_lock,
)

router = APIRouter(prefix="/parser", tags=["NLP & CSV Parsers"])


def _tabular_meta_from_document(document, sheet) -> dict[str, Any]:
    return {
        "filename": document.filename,
        "format": document.format,
        "primary_sheet": sheet.name,
        "sheet_kind": sheet.sheet_kind,
        "candidate_score": round(sheet.candidate_score, 3),
        "sheets": [
            {
                "name": s.name,
                "candidate_score": round(s.candidate_score, 3),
                "sheet_kind": s.sheet_kind,
                "detected_header_index": s.detected_header_index,
                "row_count": len(s.rows),
            }
            for s in document.sheets
        ],
        "institution_hints": institution_hints_from_metadata(document),
        "filename": document.filename,
        "sheet_kind": sheet.sheet_kind,
    }


def _preview_from_bytes(
    db: Session,
    user_id: str,
    *,
    filename: str,
    content: bytes,
    manual_column_map: dict[str, str] | None = None,
    remember_format: bool = False,
    template_display_name: str | None = None,
) -> dict[str, Any]:
    try:
        document = extract_tabular_document(filename=filename, content=content)
        sheet = select_primary_sheet(document)
    except TabularExtractError as exc:
        status = 400
        if exc.code in {"file_too_large", "too_many_sheets", "too_many_rows", "too_many_cells"}:
            status = 413
        elif exc.code == "unsupported_extension":
            status = 415
        raise HTTPException(status_code=status, detail=str(exc)) from exc

    return build_statement_preview(
        db,
        user_id,
        all_rows=sheet.rows,
        header_idx=sheet.detected_header_index,
        tabular_meta=_tabular_meta_from_document(document, sheet),
        manual_column_map=manual_column_map,
        remember_format=remember_format,
        template_display_name=template_display_name,
    )


@router.post("/sms", response_model=SMSParseResponse)
def parse_sms(payload: SMSParseRequest):
    return parse_bank_sms(payload.sms_text)

@router.post("/csv-preview")
def csv_preview(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    csv_text = payload.get("csv_text", "")
    if not csv_text or not csv_text.strip():
        raise HTTPException(status_code=400, detail="CSV content cannot be empty")

    csv_text = csv_text.lstrip("\ufeff").strip()
    filename = str(payload.get("filename") or "upload.csv")
    manual_map = payload.get("column_map") or payload.get("manual_column_map")
    if manual_map is not None and not isinstance(manual_map, dict):
        raise HTTPException(status_code=400, detail="column_map must be an object")
    remember = bool(payload.get("remember_format"))
    template_name = payload.get("template_display_name")
    return _preview_from_bytes(
        db,
        user_id,
        filename=filename,
        content=csv_text.encode("utf-8"),
        manual_column_map=manual_map,
        remember_format=remember,
        template_display_name=str(template_name) if template_name else None,
    )


def _parse_column_map_form(raw: str | None) -> dict[str, str] | None:
    if not raw or not str(raw).strip():
        return None
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="column_map_json must be valid JSON") from exc
    if not isinstance(data, dict):
        raise HTTPException(status_code=400, detail="column_map_json must be an object")
    return {str(k): str(v) for k, v in data.items()}


@router.post("/file-preview")
async def file_preview(
    file: UploadFile = File(...),
    column_map_json: str | None = Form(None),
    remember_format: bool = Form(False),
    template_display_name: str | None = Form(None),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    filename = file.filename or "upload.csv"
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    manual_map = _parse_column_map_form(column_map_json)
    return _preview_from_bytes(
        db,
        user_id,
        filename=filename,
        content=content,
        manual_column_map=manual_map,
        remember_format=remember_format,
        template_display_name=template_display_name,
    )

@router.post("/csv-commit")
def csv_commit(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    consume_usage_quota(db, user_id, "csv_imports_per_month")
    user_import_lock(db, user_id)
    account_resolutions = payload.get("account_resolutions", {})
    transactions_to_import = payload.get("transactions", [])
    transfer_groups_cache: dict[str, Any] = {}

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
    remembered_rules = 0
    for tx_data in transactions_to_import:
        if tx_data.get("skip", False):
            continue

        ok, err = validate_transfer_commit_payload(
            db,
            user_id=user_id,
            tx_data=tx_data,
            resolved_account_ids=resolved_account_ids,
        )
        if not ok:
            raise HTTPException(status_code=400, detail=err or "Invalid transfer payload")

        src_name = tx_data.get("source", "Cash")
        acc_id = resolved_account_ids.get(src_name.lower()) or default_acc_id

        tx_date = parse_date_string(tx_data.get("date", "")) or date.today()
        is_dup = tx_data.get("is_duplicate", False)

        raw_cat = tx_data.get("raw_category") or tx_data.get("category", "")
        raw_subcat = tx_data.get("raw_subcategory") or tx_data.get("subcategory", "")

        direction_raw = tx_data.get("direction_raw") or tx_data.get("direction") or ""
        legacy_type = classify_transaction_type(
            direction_raw,
            source=src_name,
            category=raw_cat,
            subcategory=raw_subcat,
            known_account_names=known_account_names,
        )
        acc_row = next((a for a in all_accounts if a.name.lower() == src_name.lower()), None)
        nature_result = classify_import_transaction_nature(
            narration=tx_data.get("merchant") or "",
            merchant=tx_data.get("merchant"),
            raw_direction=direction_raw,
            source_account_name=src_name,
            source_account_type=acc_row.type if acc_row else None,
            raw_category=raw_cat,
            raw_subcategory=raw_subcat,
            known_account_names=known_account_names,
        )
        transfer_meta = tx_data.get("transfer") or {}
        preview_nature = tx_data.get("transaction_nature")
        if transfer_meta.get("match_quality") not in (None, "", "PENDING_ONE_SIDED"):
            if preview_nature in (
                TransactionNature.INTERNAL_TRANSFER.value,
                TransactionNature.CREDIT_CARD_PAYMENT.value,
                TransactionNature.INVESTMENT_TRANSFER.value,
            ):
                nature_result.nature = TransactionNature(preview_nature)
            else:
                nature_result.nature = TransactionNature.INTERNAL_TRANSFER
        preview_tx_type = tx_data.get("type")
        if preview_tx_type in ("income", "expense", "transfer"):
            tx_type = preview_tx_type
        else:
            tx_type = resolve_ledger_type_for_import(nature_result, legacy_type=legacy_type)
            if not should_apply_expense_income_category(nature_result.nature):
                tx_type = "transfer"

        tax_blob = tx_data.get("taxonomy_classification") or {}
        if tax_blob.get("category"):
            norm_cat = str(tax_blob["category"])
            norm_subcat = tax_blob.get("subcategory")
        elif tx_data.get("category"):
            norm_cat = str(tx_data["category"])
            norm_subcat = tx_data.get("subcategory")
        else:
            norm_cat, norm_subcat = normalize_transaction_category(
                category=raw_cat,
                subcategory=raw_subcat,
                merchant=tx_data.get("merchant"),
                source=src_name,
                tx_type=tx_type,
                known_account_names=known_account_names,
            )
        commit_merchant = tx_data.get("merchant") or tx_data.get("note") or ""

        to_account_id = None
        to_name = tx_data.get("to_account_name")
        if to_name:
            to_account_id = resolved_account_ids.get(str(to_name).lower())
        if tx_type == "transfer" and not to_account_id:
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
            merchant=commit_merchant,
            description=f"CSV Import from {src_name}",
            transaction_date=tx_date,
            transaction_nature=nature_result.nature.value,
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
                    transaction_nature=nature_result.nature.value,
                    category_key=category_key,
                    subcategory=subcategory,
                    category_type=category_type,
                )
                if remembered:
                    remembered_rules += 1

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
            "remembered_category_rules": remembered_rules,
        },
    }


@router.delete("/import-categorization-rules/{rule_id}")
def delete_import_categorization_rule(
    rule_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(rule_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid rule id")
    if not delete_categorization_rule(db, user_id=user_id, rule_id=str(parsed_id)):
        raise HTTPException(status_code=404, detail="Rule not found")
    return {"status": "deleted", "id": rule_id}


@router.patch("/import-categorization-rules/{rule_id}")
def patch_import_categorization_rule(
    rule_id: str,
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(rule_id)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid rule id")
    if "enabled" not in payload:
        raise HTTPException(status_code=400, detail="enabled is required")
    if not set_categorization_rule_enabled(db, user_id=user_id, rule_id=str(parsed_id), enabled=bool(payload["enabled"])):
        raise HTTPException(status_code=404, detail="Rule not found")
    return {"status": "updated", "id": rule_id, "enabled": bool(payload["enabled"])}


@router.get("/import-categorization-rules")
def list_import_categorization_rules(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    rules = list_categorization_rules(db, user_id)
    return [
        {
            "id": str(r.id),
            "pattern": r.pattern,
            "match_type": r.match_type,
            "match_field": r.match_field,
            "category_type": r.category_type,
            "category_key": r.category_key,
            "subcategory": r.subcategory,
            "priority": r.priority,
            "transaction_nature": r.transaction_nature,
            "source": r.source,
            "enabled": r.enabled,
        }
        for r in rules
    ]


@router.post("/import-categorization-rules")
def create_import_categorization_rule(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    pattern = str(payload.get("pattern") or "").strip()
    category_key = str(payload.get("category_key") or "").strip()
    subcategory = str(payload.get("subcategory") or "").strip()
    category_type = str(payload.get("category_type") or "expense")
    if not pattern or not category_key or not subcategory:
        raise HTTPException(status_code=400, detail="pattern, category_key, and subcategory are required")
    row = upsert_categorization_rule(
        db,
        user_id=user_id,
        pattern=pattern,
        category_type=category_type,
        category_key=category_key,
        subcategory=subcategory,
        match_type=str(payload.get("match_type") or "contains"),
        match_field=str(payload.get("match_field") or "merchant"),
        priority=int(payload.get("priority") or 0),
    )
    return {
        "id": str(row.id),
        "pattern": row.pattern,
        "category_key": row.category_key,
        "subcategory": row.subcategory,
        "category_type": row.category_type,
    }


@router.get("/import-merchant-rules")
def list_import_merchant_rules(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    rules = list_enabled_merchant_rules(db, user_id)
    return [
        {
            "id": str(r.id),
            "pattern": r.pattern,
            "match_type": r.match_type,
            "match_field": r.match_field,
            "category": r.category,
            "subcategory": r.subcategory,
            "merchant_label": r.merchant_label,
            "priority": r.priority,
        }
        for r in rules
    ]


@router.post("/import-merchant-rules")
def create_import_merchant_rule(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    pattern = str(payload.get("pattern") or "").strip()
    category = str(payload.get("category") or "").strip()
    if not pattern or not category:
        raise HTTPException(status_code=400, detail="pattern and category are required")
    row = upsert_merchant_rule(
        db,
        user_id=user_id,
        pattern=pattern,
        category=category,
        subcategory=payload.get("subcategory"),
        merchant_label=payload.get("merchant_label"),
        match_type=str(payload.get("match_type") or "contains"),
        match_field=str(payload.get("match_field") or "merchant"),
        priority=int(payload.get("priority") or 0),
    )
    return {
        "id": str(row.id),
        "pattern": row.pattern,
        "category": row.category,
        "subcategory": row.subcategory,
        "merchant_label": row.merchant_label,
        "priority": row.priority,
    }
