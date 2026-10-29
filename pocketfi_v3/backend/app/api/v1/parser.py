import json
import queue
import threading
import uuid
from datetime import date
from typing import Dict, Any

from fastapi import APIRouter, Depends, HTTPException, Body, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.entitlements import consume_usage_quota
from app.models.finance import Account, Asset, Liability
from app.models.user import Profile
from app.services.privacy_service import mask_loan_account, read_preferences
from app.schemas.finance import SMSParseRequest, SMSParseResponse
from app.services.parser_service import parse_bank_sms
from app.services.portfolio_aggregation_service import cleanup_duplicate_account_portfolio_records
from app.services.ingestion.tabular_extract import (
    TabularExtractError,
    extract_tabular_document,
    institution_hints_from_metadata,
    select_primary_sheet,
)
from app.services.ingestion.statement_preview import (
    build_statement_preview,
    clean_amount_float,
    parse_date_string,
)
from app.services.ingestion.categorization_rule_service import (
    delete_categorization_rule,
    list_categorization_rules,
    set_categorization_rule_enabled,
    upsert_categorization_rule,
)
from app.services.ingestion.import_commit_service import bind_owned_account_resolutions, commit_import_transactions
from app.services.ingestion.import_commit_validation import ImportCommitValidationError
from app.services.ingestion.portfolio_import_commit_service import (
    PortfolioImportCommitError,
    commit_portfolio_holdings_import,
)
from app.services.ingestion.merchant_rule_service import list_enabled_merchant_rules, upsert_merchant_rule
from app.services.ingestion.transfer_persistence import user_import_lock
from app.services.ingestion.import_schema_service import build_import_schema

router = APIRouter(prefix="/parser", tags=["NLP & CSV Parsers"])


def _maybe_consume_import_upload_quota(
    db: Session,
    user_id: str,
    manual_column_map: dict[str, str] | None,
) -> None:
    """Count file uploads (not column-remap re-previews) against monthly import quota."""
    if manual_column_map:
        return
    consume_usage_quota(db, user_id, "csv_imports_per_month")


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


def _extract_sheet_from_bytes(filename: str, content: bytes, import_intent: str | None = None):
    from app.services.ingestion.tabular_extract import select_primary_sheet_for_intent

    try:
        document = extract_tabular_document(filename=filename, content=content)
        sheet = select_primary_sheet_for_intent(document, import_intent)
    except TabularExtractError as exc:
        status = 400
        if exc.code in {"file_too_large", "too_many_sheets", "too_many_rows", "too_many_cells"}:
            status = 413
        elif exc.code == "unsupported_extension":
            status = 415
        raise HTTPException(status_code=status, detail=str(exc)) from exc
    return document, sheet


def _preview_from_bytes(
    db: Session,
    user_id: str,
    *,
    filename: str,
    content: bytes,
    manual_column_map: dict[str, str] | None = None,
    remember_format: bool = False,
    template_display_name: str | None = None,
    progress_callback=None,
    import_intent: str | None = None,
) -> dict[str, Any]:
    document, sheet = _extract_sheet_from_bytes(filename, content, import_intent=import_intent)
    return build_statement_preview(
        db,
        user_id,
        all_rows=sheet.rows,
        header_idx=sheet.detected_header_index,
        tabular_meta=_tabular_meta_from_document(document, sheet),
        manual_column_map=manual_column_map,
        remember_format=remember_format,
        template_display_name=template_display_name,
        progress_callback=progress_callback,
    )


def _stream_preview_from_bytes(
    db: Session,
    user_id: str,
    *,
    filename: str,
    content: bytes,
    manual_column_map: dict[str, str] | None = None,
    remember_format: bool = False,
    template_display_name: str | None = None,
    import_intent: str | None = None,
):
    progress_queue: queue.Queue = queue.Queue()
    result_holder: dict[str, Any] = {}
    error_detail: list[str] = []

    def progress_callback(completed: int, total: int, phase: str) -> None:
        progress_queue.put(
            {"event": "progress", "completed": completed, "total": total, "phase": phase}
        )

    def worker() -> None:
        try:
            result_holder["data"] = _preview_from_bytes(
                db,
                user_id,
                filename=filename,
                content=content,
                manual_column_map=manual_column_map,
                remember_format=remember_format,
                template_display_name=template_display_name,
                progress_callback=progress_callback,
                import_intent=import_intent,
            )
        except HTTPException as exc:
            error_detail.append(str(exc.detail))
        except Exception as exc:
            error_detail.append(str(exc)[:500])
        finally:
            progress_queue.put({"event": "_done"})

    threading.Thread(target=worker, daemon=True).start()

    def generate():
        while True:
            item = progress_queue.get()
            if item.get("event") == "_done":
                if error_detail:
                    yield json.dumps({"event": "error", "detail": error_detail[0]}) + "\n"
                else:
                    yield json.dumps({"event": "complete", "data": result_holder["data"]}, default=str) + "\n"
                break
            yield json.dumps(item) + "\n"

    return StreamingResponse(generate(), media_type="application/x-ndjson")


@router.post("/sms", response_model=SMSParseResponse)
def parse_sms(
    payload: SMSParseRequest,
    current_user: dict = Depends(get_current_user),
):
    del current_user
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
    _maybe_consume_import_upload_quota(db, user_id, manual_map)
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
    import_intent: str | None = Form(None),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    filename = file.filename or "upload.csv"
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    manual_map = _parse_column_map_form(column_map_json)
    _maybe_consume_import_upload_quota(db, user_id, manual_map)
    return _preview_from_bytes(
        db,
        user_id,
        filename=filename,
        content=content,
        manual_column_map=manual_map,
        remember_format=remember_format,
        template_display_name=template_display_name,
        import_intent=import_intent,
    )


@router.get("/import-schema")
def get_import_schema(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    return build_import_schema(db, user_id)


@router.post("/file-preview-stream")
async def file_preview_stream(
    file: UploadFile = File(...),
    column_map_json: str | None = Form(None),
    remember_format: bool = Form(False),
    template_display_name: str | None = Form(None),
    import_intent: str | None = Form(None),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    filename = file.filename or "upload.csv"
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    manual_map = _parse_column_map_form(column_map_json)
    _maybe_consume_import_upload_quota(db, user_id, manual_map)
    return _stream_preview_from_bytes(
        db,
        user_id,
        filename=filename,
        content=content,
        manual_column_map=manual_map,
        remember_format=remember_format,
        template_display_name=template_display_name,
        import_intent=import_intent,
    )


@router.post("/csv-preview-stream")
def csv_preview_stream(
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
    _maybe_consume_import_upload_quota(db, user_id, manual_map)
    return _stream_preview_from_bytes(
        db,
        user_id,
        filename=filename,
        content=csv_text.encode("utf-8"),
        manual_column_map=manual_map,
        remember_format=remember,
        template_display_name=str(template_name) if template_name else None,
    )


@router.post("/csv-commit")
def csv_commit(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    user_import_lock(db, user_id)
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
                aid = uuid.UUID(str(res["account_id"]))
                acc_owned = db.query(Account).filter(Account.id == aid, Account.user_id == user_id).first()
                if not acc_owned:
                    raise HTTPException(status_code=400, detail=f"Account resolution failed ownership check for {src_name}")
                resolved_account_ids[src_name.lower()] = aid
            except HTTPException:
                raise
            except Exception:
                raise HTTPException(status_code=400, detail=f"Invalid account id for {src_name}")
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
                    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
                    prefs = read_preferences(profile.privacy_preferences if profile else None)
                    acc_no = mask_loan_account(
                        res.get("loan_account_no"),
                        store_full=bool(prefs.get("store_full_loan_numbers")),
                    )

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

    try:
        bind_owned_account_resolutions(db, user_id, account_resolutions, resolved_account_ids)
    except ImportCommitValidationError as exc:
        raise HTTPException(status_code=400, detail=exc.message) from exc

    commit_result = commit_import_transactions(
        db,
        user_id=user_id,
        transactions_to_import=transactions_to_import,
        resolved_account_ids=resolved_account_ids,
        all_accounts=all_accounts,
        known_account_names=known_account_names,
        default_acc_id=default_acc_id,
        format_template_id=payload.get("format_template_id"),
    )

    cleanup_duplicate_account_portfolio_records(db, user_id)

    imported_count = commit_result["imported_count"]
    status = "partial" if commit_result["failed_rows"] else "success"
    return {
        "status": status,
        "imported_count": imported_count,
        "message": f"Imported {imported_count} transactions"
        + (f" ({commit_result['failed_rows']} failed)" if commit_result["failed_rows"] else ""),
        "row_stats": {
            "requested_rows": len(transactions_to_import),
            "imported_rows": imported_count,
            "skipped_rows": max(0, len(transactions_to_import) - imported_count - commit_result["failed_rows"]),
            "failed_rows": commit_result["failed_rows"],
            "idempotent_replays": commit_result["idempotent_replays"],
            "remembered_category_rules": commit_result["remembered_rules"],
            "errors": commit_result["errors"],
        },
    }


@router.post("/holdings-commit")
@router.post("/imports/holdings-commit")
def holdings_commit(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Commit reviewed holdings into portfolio (account-scoped, idempotent)."""
    user_id = current_user["user_id"]
    try:
        result = commit_portfolio_holdings_import(
            db,
            user_id,
            account_id=str(payload.get("account_id") or ""),
            account_confirmed=bool(payload.get("account_confirmed")),
            holdings=payload.get("holdings") or [],
            idempotency_key=str(payload.get("idempotency_key") or ""),
            skip_row_numbers=set(int(x) for x in (payload.get("skip_row_numbers") or [])),
        )
    except PortfolioImportCommitError as exc:
        raise HTTPException(status_code=400, detail={"code": exc.code, "message": exc.message}) from exc
    return result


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
