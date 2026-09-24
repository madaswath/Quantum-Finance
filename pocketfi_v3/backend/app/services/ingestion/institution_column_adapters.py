"""Known institution header signatures → column semantics."""

from __future__ import annotations

from app.services.ingestion.column_semantics import ColumnMappingEntry, ColumnSemantic, MappingSource


def _norm(h: str) -> str:
    return (h or "").strip().lower().replace("_", " ")


def _match(headers: list[str], aliases: dict[ColumnSemantic, tuple[str, ...]]) -> list[ColumnMappingEntry] | None:
    normalized = [_norm(h) for h in headers]
    entries: list[ColumnMappingEntry] = []
    used: set[int] = set()
    for semantic, patterns in aliases.items():
        found_idx = -1
        for idx, h in enumerate(normalized):
            if idx in used:
                continue
            if any(p in h or h == p for p in patterns):
                found_idx = idx
                break
        if found_idx < 0:
            if semantic in (ColumnSemantic.DATE, ColumnSemantic.DEBIT, ColumnSemantic.CREDIT, ColumnSemantic.AMOUNT):
                return None
            continue
        used.add(found_idx)
        entries.append(
            ColumnMappingEntry(
                index=found_idx,
                header=headers[found_idx],
                semantic=semantic,
                source="institution_adapter",
                confidence="HIGH",
                requires_review=False,
                evidence=[f"institution_adapter:{semantic.value}"],
            )
        )
    if not any(e.semantic == ColumnSemantic.DATE for e in entries):
        return None
    return entries


HDFC_ALIASES = {
    ColumnSemantic.DATE: ("txn date", "transaction date", "value date", "date"),
    ColumnSemantic.DESCRIPTION: ("narration", "description", "particulars"),
    ColumnSemantic.DEBIT: ("debit", "withdrawal"),
    ColumnSemantic.CREDIT: ("credit", "deposit"),
    ColumnSemantic.BALANCE: ("balance", "closing balance"),
    ColumnSemantic.REFERENCE: ("chq", "ref", "reference", "utr"),
}

ICICI_ALIASES = {
    ColumnSemantic.DATE: ("transaction date", "value date", "txn date", "date"),
    ColumnSemantic.DESCRIPTION: ("description", "transaction remarks", "narration"),
    ColumnSemantic.DEBIT: ("debit amount", "debit"),
    ColumnSemantic.CREDIT: ("credit amount", "credit"),
    ColumnSemantic.BALANCE: ("balance",),
}

SBI_ALIASES = {
    ColumnSemantic.DATE: ("txn date", "value date", "date"),
    ColumnSemantic.DESCRIPTION: ("description", "narration"),
    ColumnSemantic.DEBIT: ("debit",),
    ColumnSemantic.CREDIT: ("credit",),
    ColumnSemantic.BALANCE: ("balance",),
}

INSTITUTION_ADAPTERS: dict[str, dict] = {
    "hdfc": HDFC_ALIASES,
    "icici": ICICI_ALIASES,
    "sbi": SBI_ALIASES,
}


def detect_institution(institution_hints: list[str] | None, filename: str | None = None) -> str | None:
    blob = " ".join(institution_hints or []).lower()
    if filename:
        blob += " " + filename.lower()
    for key in INSTITUTION_ADAPTERS:
        if key in blob:
            return key
    return None


def map_with_institution_adapter(
    headers: list[str],
    institution: str | None,
) -> list[ColumnMappingEntry] | None:
    if not institution or institution not in INSTITUTION_ADAPTERS:
        return None
    return _match(headers, INSTITUTION_ADAPTERS[institution])
