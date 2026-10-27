"""Column mapping orchestrator — institution → deterministic → template → Jev → manual."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.services.ingestion.column_semantics import (
    ColumnMappingEntry,
    ColumnMappingResult,
    ColumnSemantic,
)
from app.services.ingestion.deterministic_column_map import map_columns_deterministic
from app.services.ingestion.institution_column_adapters import (
    detect_institution,
    map_with_institution_adapter,
)
from app.services.ingestion import jev_column_map as jev_module
from app.services.ingestion.format_template_service import load_template_column_entries


def _merge_overlay(
    base: list[ColumnMappingEntry],
    overlay: list[ColumnMappingEntry],
    *,
    protected_sources: frozenset[str] = frozenset(),
) -> list[ColumnMappingEntry]:
    by_index = {c.index: c for c in base}
    for col in overlay:
        prev = by_index.get(col.index)
        if prev and prev.source in protected_sources:
            continue
        by_index[col.index] = col
    return sorted(by_index.values(), key=lambda c: c.index)


def _apply_manual_overrides(
    columns: list[ColumnMappingEntry],
    manual_map: dict[str, str] | None,
) -> list[ColumnMappingEntry]:
    if not manual_map:
        return columns
    by_index = {c.index: c for c in columns}
    for key, sem_raw in manual_map.items():
        try:
            idx = int(key)
        except ValueError:
            continue
        try:
            semantic = ColumnSemantic(str(sem_raw).upper())
        except ValueError:
            continue
        header = by_index[idx].header if idx in by_index else f"column_{idx}"
        by_index[idx] = ColumnMappingEntry(
            index=idx,
            header=header,
            semantic=semantic,
            source="manual",
            confidence="HIGH",
            requires_review=False,
            evidence=["manual_override"],
        )
    return sorted(by_index.values(), key=lambda c: c.index)


def _dedupe_single_value_semantics(columns: list[ColumnMappingEntry]) -> list[ColumnMappingEntry]:
    """Keep highest-confidence column for semantics that should appear once."""
    singletons = {
        ColumnSemantic.DATE,
        ColumnSemantic.DEBIT,
        ColumnSemantic.CREDIT,
        ColumnSemantic.AMOUNT,
        ColumnSemantic.DIRECTION,
        ColumnSemantic.BALANCE,
    }
    rank = {"HIGH": 3, "MEDIUM": 2, "LOW": 1, "REVIEW_REQUIRED": 0}
    winners: dict[ColumnSemantic, ColumnMappingEntry] = {}
    for col in columns:
        if col.semantic not in singletons:
            continue
        prev = winners.get(col.semantic)
        if prev is None or rank.get(col.confidence, 0) > rank.get(prev.confidence, 0):
            winners[col.semantic] = col
    out: list[ColumnMappingEntry] = []
    for col in columns:
        if col.semantic in singletons:
            winner = winners.get(col.semantic)
            if winner and winner.index != col.index:
                out.append(
                    col.model_copy(
                        update={
                            "semantic": ColumnSemantic.UNKNOWN,
                            "confidence": "REVIEW_REQUIRED",
                            "requires_review": True,
                            "evidence": col.evidence + ["duplicate_semantic_demoted"],
                        }
                    )
                )
                continue
        out.append(col)
    return out


def _mapping_sufficient(columns: list[ColumnMappingEntry]) -> bool:
    has_date = any(c.semantic == ColumnSemantic.DATE for c in columns)
    has_amount = any(
        c.semantic in (ColumnSemantic.AMOUNT, ColumnSemantic.DEBIT, ColumnSemantic.CREDIT) for c in columns
    )
    return has_date and has_amount


def _mapping_sufficient_holdings(columns: list[ColumnMappingEntry]) -> bool:
    has_identity = any(
        c.semantic
        in (
            ColumnSemantic.SYMBOL,
            ColumnSemantic.ISIN,
            ColumnSemantic.DESCRIPTION,
            ColumnSemantic.MERCHANT,
        )
        for c in columns
    )
    has_measure = any(
        c.semantic
        in (
            ColumnSemantic.QUANTITY,
            ColumnSemantic.VALUE,
            ColumnSemantic.AMOUNT,
            ColumnSemantic.PRICE,
        )
        for c in columns
    )
    return has_identity and has_measure


def mapping_sufficient_for_document(document_type: str, columns: list[ColumnMappingEntry]) -> bool:
    if document_type == "holdings":
        return _mapping_sufficient_holdings(columns)
    return _mapping_sufficient(columns)


def resolve_column_mapping(
    *,
    headers: list[str],
    sample_rows: list[list[str]] | None = None,
    institution_hints: list[str] | None = None,
    filename: str | None = None,
    document_type: str = "bank_transactions",
    user_id: str | None = None,
    manual_column_map: dict[str, str] | None = None,
    db: Session | None = None,
    import_schema: dict | None = None,
) -> ColumnMappingResult:
    institution = detect_institution(institution_hints, filename)
    deterministic = map_columns_deterministic(headers)
    columns = deterministic
    format_template_used = False

    if db and user_id:
        template_cols = load_template_column_entries(
            db,
            user_id=user_id,
            headers=headers,
            institution=institution,
            document_type=document_type,
        )
        if template_cols:
            columns = _merge_overlay(columns, template_cols)
            format_template_used = True

    institution_cols = map_with_institution_adapter(headers, institution)
    if institution_cols:
        columns = _merge_overlay(columns, institution_cols, protected_sources=frozenset({"format_template"}))

    ambiguous = [
        c.index
        for c in columns
        if c.semantic == ColumnSemantic.UNKNOWN or c.confidence in ("LOW", "REVIEW_REQUIRED")
    ]
    jev_used = False
    if ambiguous and not mapping_sufficient_for_document(document_type, columns) and jev_module.jev_column_mapping_enabled():
        jev_entries, jev_used = jev_module.classify_ambiguous_columns_with_jev(
            headers=headers,
            ambiguous_indices=ambiguous,
            document_type=document_type,
            sample_rows=sample_rows,
            import_schema=import_schema,
        )
        if jev_entries:
            by_index = {c.index: c for c in columns}
            for idx, entry in jev_entries.items():
                prev = by_index.get(idx)
                if prev and prev.source in ("institution_adapter", "format_template"):
                    continue
                if prev and prev.confidence == "HIGH" and prev.semantic != ColumnSemantic.UNKNOWN:
                    continue
                by_index[idx] = entry
            columns = sorted(by_index.values(), key=lambda c: c.index)

    columns = _apply_manual_overrides(columns, manual_column_map)
    columns = _dedupe_single_value_semantics(columns)

    requires_manual = not mapping_sufficient_for_document(document_type, columns)

    return ColumnMappingResult(
        columns=columns,
        requires_manual_mapping=requires_manual,
        jev_used=jev_used,
        format_template_used=format_template_used,
        institution=institution,
        document_type=document_type,
    )


def column_mapping_to_holding_indices(mapping: ColumnMappingResult) -> dict[str, int]:
    """Column indices for holdings row parsing."""

    def pick(*semantics: ColumnSemantic) -> int:
        for sem in semantics:
            idx = mapping.index_for(sem)
            if idx >= 0:
                return idx
        return -1

    return {
        "symbol_idx": pick(ColumnSemantic.SYMBOL),
        "isin_idx": pick(ColumnSemantic.ISIN),
        "name_idx": pick(ColumnSemantic.DESCRIPTION, ColumnSemantic.MERCHANT),
        "qty_idx": pick(ColumnSemantic.QUANTITY),
        "avg_cost_idx": pick(ColumnSemantic.AVERAGE_COST),
        "price_idx": pick(ColumnSemantic.PRICE),
        "value_idx": pick(ColumnSemantic.VALUE, ColumnSemantic.AMOUNT),
        "account_idx": pick(ColumnSemantic.ACCOUNT),
        "category_idx": pick(ColumnSemantic.CATEGORY),
    }


def column_mapping_to_indices(mapping: ColumnMappingResult) -> dict[str, int]:
    """Map semantics to column indices for statement row parsing."""

    def pick(*semantics: ColumnSemantic) -> int:
        for sem in semantics:
            idx = mapping.index_for(sem)
            if idx >= 0:
                return idx
        return -1

    date_idx = pick(ColumnSemantic.DATE)
    source_idx = pick(ColumnSemantic.ACCOUNT)
    cat_idx = pick(ColumnSemantic.CATEGORY)
    subcat_idx = pick(ColumnSemantic.SUBCATEGORY)
    note_idx = pick(ColumnSemantic.MERCHANT, ColumnSemantic.DESCRIPTION)
    debit_idx = pick(ColumnSemantic.DEBIT)
    credit_idx = pick(ColumnSemantic.CREDIT)
    amt_idx = pick(ColumnSemantic.AMOUNT)
    dir_idx = pick(ColumnSemantic.DIRECTION)

    headers_count = len(mapping.columns)
    if date_idx == -1:
        date_idx = 0
    if amt_idx == -1 and debit_idx == -1 and credit_idx == -1:
        amt_idx = max(headers_count - 2, 0)
    if dir_idx == -1:
        dir_idx = max(headers_count - 1, 0)

    return {
        "date_idx": date_idx,
        "source_idx": source_idx,
        "cat_idx": cat_idx,
        "subcat_idx": subcat_idx,
        "note_idx": note_idx,
        "debit_idx": debit_idx,
        "credit_idx": credit_idx,
        "amt_idx": amt_idx,
        "dir_idx": dir_idx,
    }


def column_mapping_public_payload(mapping: ColumnMappingResult) -> dict[str, Any]:
    return {
        "requires_manual_mapping": mapping.requires_manual_mapping,
        "jev_used": mapping.jev_used,
        "format_template_used": mapping.format_template_used,
        "institution": mapping.institution,
        "document_type": mapping.document_type,
        "columns": [
            {
                "index": c.index,
                "header": c.header,
                "semantic": c.semantic.value,
                "source": c.source,
                "confidence": c.confidence,
                "requires_review": c.requires_review,
                "evidence": c.evidence,
            }
            for c in mapping.columns
        ],
    }


def column_map_from_result(mapping: ColumnMappingResult) -> dict[str, str]:
    out: dict[str, str] = {}
    for col in mapping.columns:
        if col.semantic in (ColumnSemantic.UNKNOWN, ColumnSemantic.IGNORE):
            continue
        out[str(col.index)] = col.semantic.value
    return out
