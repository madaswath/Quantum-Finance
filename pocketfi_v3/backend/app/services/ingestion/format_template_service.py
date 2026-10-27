"""User-scoped import format templates — header signature only, no transaction values."""

from __future__ import annotations

import hashlib
import json
import re
from typing import Any

from sqlalchemy.orm import Session

from app.models.import_intelligence import ImportFormatTemplate
from app.services.ingestion.column_semantics import ColumnMappingEntry, ColumnSemantic
from app.services.ingestion.privacy_sanitize import sanitize_header_label

PARSER_VERSION = "1"

_SINGLETON_SEMANTICS = frozenset(
    {
        ColumnSemantic.DATE,
        ColumnSemantic.DEBIT,
        ColumnSemantic.CREDIT,
        ColumnSemantic.AMOUNT,
        ColumnSemantic.DIRECTION,
        ColumnSemantic.BALANCE,
    }
)


def _normalize_header_token(value: str) -> str:
    text = sanitize_header_label(value).lower()
    text = re.sub(r"\s+", " ", text).strip()
    return text


def header_signature(headers: list[str]) -> str:
    normalized = [_normalize_header_token(h) for h in headers]
    payload = "|".join(normalized)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def sanitized_header_labels(headers: list[str]) -> list[str]:
    return [sanitize_header_label(h) for h in headers]


def validate_holdings_column_map(headers: list[str], column_map: dict[str, str]) -> list[str]:
    """Validate manual column map for holdings imports."""
    errors: list[str] = []
    if not column_map:
        errors.append("column_map is required")
        return errors

    semantics_by_index: dict[int, ColumnSemantic] = {}
    for key, raw in column_map.items():
        try:
            idx = int(key)
        except ValueError:
            errors.append(f"invalid column index: {key}")
            continue
        if idx < 0 or idx >= len(headers):
            errors.append(f"column index out of range: {idx}")
            continue
        try:
            sem = ColumnSemantic(str(raw).upper())
        except ValueError:
            errors.append(f"unsupported semantic for column {idx}: {raw}")
            continue
        if sem in (ColumnSemantic.UNKNOWN, ColumnSemantic.IGNORE):
            continue
        semantics_by_index[idx] = sem

    identity = {
        ColumnSemantic.SYMBOL,
        ColumnSemantic.ISIN,
        ColumnSemantic.DESCRIPTION,
        ColumnSemantic.MERCHANT,
    }
    measure = {
        ColumnSemantic.QUANTITY,
        ColumnSemantic.VALUE,
        ColumnSemantic.AMOUNT,
        ColumnSemantic.PRICE,
    }
    if not any(s in semantics_by_index.values() for s in identity):
        errors.append("Instrument identity column is required (SYMBOL, ISIN, or DESCRIPTION)")
    if not any(s in semantics_by_index.values() for s in measure):
        errors.append("Quantity or value column is required (QUANTITY, VALUE, PRICE, or AMOUNT)")

    return errors


def validate_column_map(headers: list[str], column_map: dict[str, str]) -> list[str]:
    """Return validation error messages (empty if valid)."""
    errors: list[str] = []
    if not column_map:
        errors.append("column_map is required")
        return errors

    semantics_by_index: dict[int, ColumnSemantic] = {}
    for key, raw in column_map.items():
        try:
            idx = int(key)
        except ValueError:
            errors.append(f"invalid column index: {key}")
            continue
        if idx < 0 or idx >= len(headers):
            errors.append(f"column index out of range: {idx}")
            continue
        try:
            sem = ColumnSemantic(str(raw).upper())
        except ValueError:
            errors.append(f"unsupported semantic for column {idx}: {raw}")
            continue
        if sem in (ColumnSemantic.UNKNOWN, ColumnSemantic.IGNORE):
            continue
        semantics_by_index[idx] = sem

    if ColumnSemantic.DATE not in semantics_by_index.values():
        errors.append("DATE column is required")
    has_amount = ColumnSemantic.AMOUNT in semantics_by_index.values()
    has_debit_credit = ColumnSemantic.DEBIT in semantics_by_index.values() or ColumnSemantic.CREDIT in semantics_by_index.values()
    if not has_amount and not has_debit_credit:
        errors.append("AMOUNT or DEBIT/CREDIT column is required")

    seen: dict[ColumnSemantic, int] = {}
    for idx, sem in semantics_by_index.items():
        if sem not in _SINGLETON_SEMANTICS:
            continue
        if sem in seen:
            errors.append(f"duplicate mapping for {sem.value} (columns {seen[sem]} and {idx})")
        else:
            seen[sem] = idx
    return errors


def infer_amount_representation(column_map: dict[str, str]) -> str:
    values = {str(v).upper() for v in column_map.values()}
    if "DEBIT" in values or "CREDIT" in values:
        return "debit_credit"
    return "signed_amount"


def entries_from_column_map(headers: list[str], column_map: dict[str, str]) -> list[ColumnMappingEntry]:
    entries: list[ColumnMappingEntry] = []
    for key, raw in column_map.items():
        try:
            idx = int(key)
            sem = ColumnSemantic(str(raw).upper())
        except (ValueError, KeyError):
            continue
        if idx < 0 or idx >= len(headers):
            continue
        entries.append(
            ColumnMappingEntry(
                index=idx,
                header=headers[idx],
                semantic=sem,
                source="format_template",
                confidence="HIGH",
                requires_review=False,
                evidence=["remembered_format"],
            )
        )
    return entries


def find_matching_template(
    db: Session,
    *,
    user_id: str,
    headers: list[str],
    institution: str | None,
    document_type: str,
) -> ImportFormatTemplate | None:
    sig = header_signature(headers)
    row = (
        db.query(ImportFormatTemplate)
        .filter(
            ImportFormatTemplate.user_id == user_id,
            ImportFormatTemplate.header_signature == sig,
            ImportFormatTemplate.enabled.is_(True),
        )
        .first()
    )
    if not row:
        return None
    if row.document_type != document_type:
        return None
    if row.parser_version != PARSER_VERSION:
        return None
    try:
        stored_labels = json.loads(row.header_labels_json or "[]")
    except json.JSONDecodeError:
        return None
    current_labels = sanitized_header_labels(headers)
    if stored_labels != current_labels:
        return None
    if institution and row.institution and row.institution != institution:
        return None
    return row


def load_template_column_entries(db: Session, *, user_id: str, headers: list[str], **ctx) -> list[ColumnMappingEntry] | None:
    template = find_matching_template(db, user_id=user_id, headers=headers, **ctx)
    if not template:
        return None
    try:
        mapping = json.loads(template.column_mapping_json or "{}")
    except json.JSONDecodeError:
        return None
    if validate_column_map(headers, {str(k): str(v) for k, v in mapping.items()}):
        return None
    return entries_from_column_map(headers, {str(k): str(v) for k, v in mapping.items()})


def upsert_format_template(
    db: Session,
    *,
    user_id: str,
    headers: list[str],
    column_map: dict[str, str],
    institution: str | None,
    document_type: str,
    display_name: str | None = None,
    date_format_hint: str | None = None,
) -> ImportFormatTemplate:
    errors = validate_column_map(headers, column_map)
    if errors:
        raise ValueError("; ".join(errors))

    sig = header_signature(headers)
    labels_json = json.dumps(sanitized_header_labels(headers))
    mapping_json = json.dumps({str(k): str(v).upper() for k, v in column_map.items()})
    amount_repr = infer_amount_representation(column_map)

    existing = (
        db.query(ImportFormatTemplate)
        .filter(ImportFormatTemplate.user_id == user_id, ImportFormatTemplate.header_signature == sig)
        .first()
    )
    if existing:
        existing.header_labels_json = labels_json
        existing.column_mapping_json = mapping_json
        existing.institution = institution
        existing.document_type = document_type
        existing.parser_version = PARSER_VERSION
        existing.amount_representation = amount_repr
        existing.date_format_hint = date_format_hint
        existing.enabled = True
        if display_name:
            existing.display_name = display_name
        db.commit()
        db.refresh(existing)
        return existing

    row = ImportFormatTemplate(
        user_id=user_id,
        display_name=display_name,
        header_signature=sig,
        header_labels_json=labels_json,
        institution=institution,
        document_type=document_type,
        column_mapping_json=mapping_json,
        parser_version=PARSER_VERSION,
        date_format_hint=date_format_hint,
        amount_representation=amount_repr,
        enabled=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def template_public_dict(template: ImportFormatTemplate) -> dict[str, Any]:
    return {
        "id": str(template.id),
        "display_name": template.display_name,
        "header_signature": template.header_signature,
        "institution": template.institution,
        "document_type": template.document_type,
        "parser_version": template.parser_version,
        "amount_representation": template.amount_representation,
    }
