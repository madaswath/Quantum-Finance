"""Build import preview payload for holdings / investment exports."""

from __future__ import annotations

from typing import Any, Callable

from sqlalchemy.orm import Session

from app.services.ingestion.column_map import (
    column_map_from_result,
    column_mapping_public_payload,
    resolve_column_mapping,
)
from app.services.ingestion.format_template_service import (
    template_public_dict,
    upsert_format_template,
    validate_holdings_column_map,
)
from app.services.ingestion.holding_normalizer import (
    holdings_preview_confidence,
    normalize_holdings_from_rows,
)
from app.services.ingestion.instrument_preview_matcher import (
    classify_holdings_import_actions,
    holdings_action_counts,
)
from app.services.ingestion.investment_account_resolver import resolve_investment_account
from app.services.ingestion.portfolio_import_commit_service import import_fingerprint
from app.services.ingestion.import_schema_service import build_import_schema
from app.services.ingestion.jev_import_session import (
    begin_jev_import_session,
    end_jev_import_session,
    get_jev_import_session,
)

ImportProgressCallback = Callable[[int, int, str], None]


def _commit_ready(acct_res: dict, column_mapping, action_counts: dict) -> bool:
    if column_mapping.requires_manual_mapping:
        return False
    if action_counts.get("REVIEW", 0) > 0:
        return False
    status = acct_res.get("status")
    if status in ("EXACT_MATCH", "LIKELY_MATCH") and acct_res.get("matched_account_id"):
        return True
    if status == "AMBIGUOUS" and acct_res.get("matched_account_id"):
        return True
    return False


def _commit_message(acct_res: dict, column_mapping, action_counts: dict) -> str:
    if column_mapping.requires_manual_mapping:
        return "Complete column mapping before importing holdings."
    if action_counts.get("REVIEW", 0) > 0:
        return "Resolve or skip rows marked REVIEW before import."
    status = acct_res.get("status")
    if status == "NO_MATCH":
        return "Link or create an investment account when account creation is enabled."
    if status in ("LIKELY_MATCH", "AMBIGUOUS"):
        return "Confirm the investment account below, then import holdings."
    return "Review holdings and import when ready."


def _enrich_sheets_for_preview(
    sheets_meta: list[dict[str, Any]] | None,
    *,
    primary_sheet: str,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for raw in sheets_meta or []:
        name = raw.get("name") or raw.get("sheet_name") or ""
        out.append(
            {
                **raw,
                "sheet_name": name,
                "detected_kind": raw.get("sheet_kind") or raw.get("detected_kind") or "unknown",
                "confidence": raw.get("candidate_score") if raw.get("candidate_score") is not None else raw.get("confidence"),
                "row_count": raw.get("row_count", 0),
                "selected": name == primary_sheet,
            }
        )
    return out


def build_holdings_preview(
    db: Session,
    user_id: str,
    *,
    all_rows: list[list[str]],
    header_idx: int,
    tabular_meta: dict[str, Any] | None = None,
    manual_column_map: dict[str, str] | None = None,
    remember_format: bool = False,
    template_display_name: str | None = None,
    progress_callback: ImportProgressCallback | None = None,
) -> dict[str, Any]:
    begin_jev_import_session()
    try:
        return _build_holdings_preview_body(
            db,
            user_id,
            all_rows=all_rows,
            header_idx=header_idx,
            tabular_meta=tabular_meta,
            manual_column_map=manual_column_map,
            remember_format=remember_format,
            template_display_name=template_display_name,
            progress_callback=progress_callback,
        )
    finally:
        end_jev_import_session()


def _build_holdings_preview_body(
    db: Session,
    user_id: str,
    *,
    all_rows: list[list[str]],
    header_idx: int,
    tabular_meta: dict[str, Any] | None = None,
    manual_column_map: dict[str, str] | None = None,
    remember_format: bool = False,
    template_display_name: str | None = None,
    progress_callback: ImportProgressCallback | None = None,
) -> dict[str, Any]:
    from fastapi import HTTPException

    if len(all_rows) < 2:
        raise HTTPException(status_code=400, detail="File must contain a header and at least one data row")

    rows = all_rows[header_idx:]
    if len(rows) < 2:
        rows = all_rows
    if len(rows) < 2:
        raise HTTPException(status_code=400, detail="File must contain a header and at least one data row")

    raw_headers = [str(h).lstrip("\ufeff").strip() for h in rows[0]]
    sample_rows = rows[1 : min(len(rows), 4)]

    institution_hints = (tabular_meta or {}).get("institution_hints") or []
    filename = (tabular_meta or {}).get("filename")
    doc_type = "holdings"
    source_sheet = (tabular_meta or {}).get("primary_sheet") or ""
    sheet_score = float((tabular_meta or {}).get("candidate_score") or 0.0)

    if manual_column_map:
        map_errors = validate_holdings_column_map(raw_headers, manual_column_map)
        if map_errors:
            raise HTTPException(status_code=400, detail={"column_map_errors": map_errors})

    if progress_callback:
        progress_callback(0, 1, "mapping_columns")

    import_schema = build_import_schema(db, user_id)
    column_mapping = resolve_column_mapping(
        headers=raw_headers,
        sample_rows=sample_rows,
        institution_hints=institution_hints,
        filename=filename,
        document_type=doc_type,
        user_id=user_id,
        manual_column_map=manual_column_map,
        db=db,
        import_schema=import_schema,
    )

    holdings = normalize_holdings_from_rows(
        rows=all_rows,
        header_idx=header_idx,
        column_mapping=column_mapping,
        source_sheet=source_sheet,
    )

    if progress_callback:
        progress_callback(1, 1, "mapping_accounts")

    broker_hints = [h.broker_account_hint for h in holdings if h.broker_account_hint]
    account_bundle = resolve_investment_account(
        db,
        user_id,
        institution=column_mapping.institution,
        filename=filename,
        institution_hints=institution_hints,
        source_sheet=source_sheet,
        broker_account_hints=broker_hints,
    )
    matched_account_id = account_bundle["account_resolution"].get("matched_account_id")

    preview_holdings_raw = [h.public_dict() for h in holdings]
    preview_holdings = classify_holdings_import_actions(
        db,
        user_id,
        preview_holdings_raw,
        matched_account_id=matched_account_id,
    )
    action_counts = holdings_action_counts(preview_holdings)

    if progress_callback:
        progress_callback(1, 1, "finalizing")

    requires_review = column_mapping.requires_manual_mapping or any(h.requires_review for h in holdings)
    acct_res = account_bundle["account_resolution"]
    if acct_res.get("requires_user_selection"):
        requires_review = True
    warnings: list[str] = []
    if not holdings:
        warnings.append("No holding rows could be parsed from this file.")
    if column_mapping.requires_manual_mapping:
        warnings.append("Column mapping is incomplete — map headers before import.")
    if requires_review:
        warnings.append("Some rows need review before portfolio commit is enabled.")
    if acct_res.get("status") == "AMBIGUOUS":
        warnings.append("Multiple investment accounts may match this file — choose the correct account.")
    if acct_res.get("status") == "NO_MATCH":
        warnings.append("No matching investment account found — you can create one when import is enabled.")

    jev_session = get_jev_import_session()
    confidence = holdings_preview_confidence(holdings, column_mapping, sheet_score)
    institution = column_mapping.institution

    document_type = "BROKER_HOLDINGS"
    if institution:
        document_type = f"BROKER_HOLDINGS_{institution.upper().replace(' ', '_')[:32]}"

    sheets_meta = _enrich_sheets_for_preview(
        (tabular_meta or {}).get("sheets"),
        primary_sheet=source_sheet,
    )

    preview_fingerprint = import_fingerprint(
        user_id=user_id,
        account_id=str(matched_account_id or "unassigned"),
        holdings=preview_holdings,
    )

    result: dict[str, Any] = {
        "import_kind": "holdings",
        "document_type": document_type,
        "institution": institution,
        "confidence": confidence,
        "import_fingerprint": preview_fingerprint,
        "sheets": sheets_meta,
        "transactions": [],
        "holdings": preview_holdings,
        "preview_holdings": preview_holdings,
        "accounts": account_bundle["accounts"],
        "account_resolution": account_bundle["account_resolution"],
        "liabilities": [],
        "requires_review": requires_review,
        "warnings": warnings,
        "commit_enabled": _commit_ready(acct_res, column_mapping, action_counts),
        "commit_message": _commit_message(acct_res, column_mapping, action_counts),
        "import_schema": import_schema,
        "total_records": len(holdings),
        "unmapped_sources": [],
        "account_mapping_hints": {},
        "duplicate_count": 0,
        "existing_accounts": import_schema.get("existing_accounts") or [],
        "preview_transactions": [],
        "row_stats": {
            "total_rows": len(all_rows),
            "header_row_index": header_idx,
            "parsed_rows": len(holdings),
            "holdings_rows": len(holdings),
            "review_rows": sum(1 for h in holdings if h.requires_review),
            "import_actions": action_counts,
            "jev_calls_used": jev_session.calls_used if jev_session else 0,
            "jev_calls_budget": jev_session.max_calls if jev_session else 0,
        },
        "column_mapping": column_mapping_public_payload(column_mapping),
        "tabular": tabular_meta,
    }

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

    return result
