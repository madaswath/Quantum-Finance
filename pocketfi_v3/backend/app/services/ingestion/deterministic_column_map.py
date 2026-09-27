"""Generic deterministic header → semantic classification."""

from __future__ import annotations

from app.services.ingestion.column_semantics import ColumnMappingEntry, ColumnSemantic, MappingSource

# Order matters for tie-breaking when scores equal
SEMANTIC_PATTERNS: dict[ColumnSemantic, tuple[str, ...]] = {
    ColumnSemantic.DATE: ("transaction date", "value date", "txn date", "posting date", "period", "date", "time", "dt", "when"),
    ColumnSemantic.MERCHANT: ("merchant", "payee", "vendor"),
    ColumnSemantic.DESCRIPTION: (
        "narration",
        "description",
        "particulars",
        "remarks",
        "detail",
        "summary",
        "title",
        "note",
        "instrument",
        "holding",
        "security",
        "company name",
        "name",
        "asset name",
    ),
    ColumnSemantic.DEBIT: ("debit amount", "debit", "withdrawal", "outflow", "spent", "paid out", "dr"),
    ColumnSemantic.CREDIT: ("credit amount", "credit", "deposit", "inflow", "received", "paid in", "cr"),
    ColumnSemantic.AMOUNT: ("transaction amount", "amount (inr)", "amount", "amt", "inr", "sum", "total amount"),
    ColumnSemantic.DIRECTION: ("income/expense", "direction", "dr/cr", "cr/dr", "d/c", "type", "flow"),
    ColumnSemantic.BALANCE: ("closing balance", "balance", "running balance"),
    ColumnSemantic.REFERENCE: ("reference", "utr", "ref no", "ref.", "cheque", "chq"),
    ColumnSemantic.ACCOUNT: (
        "account name",
        "account number",
        "accounts",
        "account",
        "source",
        "bank",
        "card",
        "wallet",
        "mode",
    ),
    ColumnSemantic.CATEGORY: ("category", "main category", "asset class", "asset_class", "class"),
    ColumnSemantic.SUBCATEGORY: ("subcategory", "sub-category", "subcat", "sub category"),
    ColumnSemantic.SYMBOL: ("tradingsymbol", "trading symbol", "symbol", "scrip", "ticker"),
    ColumnSemantic.ISIN: ("isin",),
    ColumnSemantic.QUANTITY: ("quantity", "qty", "units", "qty."),
    ColumnSemantic.AVERAGE_COST: (
        "avg cost",
        "average cost",
        "avg. cost",
        "cost price",
        "buy avg",
        "invested",
        "invested value",
        "invested_value",
    ),
    ColumnSemantic.PRICE: ("ltp", "last price", "current price", "price", "nav", "rate", "unit price"),
    ColumnSemantic.VALUE: ("cur. val", "cur val", "current value", "value", "market value", "mkt val"),
    ColumnSemantic.IGNORE: ("serial", "sr no", "s.no", "s no", "#"),
}


def _norm(h: str) -> str:
    return (h or "").strip().lower().replace("_", " ").replace("-", " ")


def _score_header(header: str, semantic: ColumnSemantic) -> float:
    h = _norm(header)
    if not h:
        return 0.0
    patterns = SEMANTIC_PATTERNS.get(semantic, ())
    best = 0.0
    for p in patterns:
        if h == p:
            best = max(best, 1.0)
        elif p in h:
            best = max(best, 0.85)
        elif h in p and len(h) >= 3:
            best = max(best, 0.7)
    if semantic == ColumnSemantic.CATEGORY and "sub" in h:
        return 0.0
    if semantic == ColumnSemantic.AMOUNT and "balance" in h:
        return 0.0
    return best


def map_columns_deterministic(headers: list[str]) -> list[ColumnMappingEntry]:
    """Assign one semantic per column (best score wins per column)."""
    entries: list[ColumnMappingEntry] = []
    for idx, raw in enumerate(headers):
        header = str(raw).strip()
        scores: list[tuple[float, ColumnSemantic]] = []
        for semantic in SEMANTIC_PATTERNS:
            sc = _score_header(header, semantic)
            if sc > 0:
                scores.append((sc, semantic))
        scores.sort(key=lambda x: (-x[0], x[1].value))
        if not scores:
            entries.append(
                ColumnMappingEntry(
                    index=idx,
                    header=header,
                    semantic=ColumnSemantic.UNKNOWN,
                    source="deterministic",
                    confidence="REVIEW_REQUIRED",
                    requires_review=True,
                    evidence=["no_alias_match"],
                )
            )
            continue
        score, semantic = scores[0]
        if score >= 0.95:
            band = "HIGH"
            review = False
        elif score >= 0.75:
            band = "MEDIUM"
            review = False
        else:
            band = "LOW"
            review = True
        entries.append(
            ColumnMappingEntry(
                index=idx,
                header=header,
                semantic=semantic,
                source="deterministic",
                confidence=band,
                requires_review=review,
                evidence=[f"alias_score:{score:.2f}"],
            )
        )
    return entries


def merge_institution_over_deterministic(
    institution_cols: list[ColumnMappingEntry],
    deterministic_cols: list[ColumnMappingEntry],
) -> list[ColumnMappingEntry]:
    """Institution adapter wins on overlapping indices/semantics."""
    by_index = {c.index: c for c in deterministic_cols}
    for col in institution_cols:
        by_index[col.index] = col
    # Ensure institution-only semantics also occupy their slots
    used_semantics = {c.semantic for c in institution_cols}
    merged = list(by_index.values())
    for col in deterministic_cols:
        if col.semantic in used_semantics and col.index not in {c.index for c in institution_cols}:
            # demote duplicate semantic on other columns
            if col.semantic in used_semantics:
                alt = col.model_copy(
                    update={
                        "semantic": ColumnSemantic.UNKNOWN,
                        "confidence": "REVIEW_REQUIRED",
                        "requires_review": True,
                        "source": "deterministic",
                        "evidence": col.evidence + ["superseded_by_institution_adapter"],
                    }
                )
                by_index[col.index] = alt
    return sorted(by_index.values(), key=lambda c: c.index)
