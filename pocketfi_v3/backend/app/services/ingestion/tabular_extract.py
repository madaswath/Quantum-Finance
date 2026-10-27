"""Extract CSV/TSV/TXT/XLSX into TabularDocument."""

from __future__ import annotations

import csv
import io
import re
from pathlib import PurePath

from typing import Literal

from app.services.ingestion.canonical_models import TabularDocument, TabularFormat, TabularSheet

SheetKind = Literal["transactions", "holdings", "unknown", "empty"]
from app.services.ingestion.limits import (
    ALLOWED_EXTENSIONS,
    MAX_CELLS_TOTAL,
    MAX_ROWS_PER_SHEET,
    MAX_SHEETS,
    MAX_UPLOAD_BYTES,
)

HEADER_KEYWORDS = frozenset(
    {
        "date",
        "time",
        "period",
        "txn",
        "narration",
        "description",
        "particulars",
        "merchant",
        "payee",
        "debit",
        "credit",
        "amount",
        "withdrawal",
        "deposit",
        "account",
        "source",
        "balance",
        "reference",
        "utr",
    }
)

TRANSACTION_COLUMN_KEYWORDS = frozenset(
    {"debit", "credit", "amount", "withdrawal", "deposit", "narration", "description", "particulars"}
)

HOLDINGS_KEYWORDS = frozenset(
    {
        "isin",
        "symbol",
        "scrip",
        "quantity",
        "qty",
        "units",
        "nav",
        "price",
        "unit price",
        "holding",
        "folio",
        "asset class",
        "current value",
        "invested value",
    }
)

_DATEISH = re.compile(r"^\d{1,4}[-/]\d{1,2}[-/]\d{1,4}$")

INSTRUCTION_SHEET_NAMES = frozenset(
    {"readme", "instructions", "help", "cover", "summary", "index", "disclaimer", "notes"}
)


class TabularExtractError(Exception):
    def __init__(self, message: str, *, code: str = "extract_failed"):
        super().__init__(message)
        self.code = code


def _cell_str(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value).strip()


def _detect_delimiter(sample: str) -> str:
    delimiter = ","
    if "\t" in sample and sample.count("\t") > sample.count(","):
        delimiter = "\t"
    elif ";" in sample and sample.count(";") > sample.count(","):
        delimiter = ";"
    elif "|" in sample and sample.count("|") > sample.count(","):
        delimiter = "|"
    return delimiter


def _parse_delimited_text(text: str, *, delimiter: str | None = None) -> list[list[str]]:
    sample = text[:4000]
    delim = delimiter or _detect_delimiter(sample)
    reader = csv.reader(io.StringIO(text), delimiter=delim)
    return [[cell.strip() for cell in row] for row in reader]


def _looks_like_value(cell: str) -> bool:
    s = cell.replace(",", "").replace("₹", "").strip()
    if s.startswith("(") and s.endswith(")"):
        s = s[1:-1].strip()
    if _DATEISH.match(s):
        return True
    try:
        float(s)
        return True
    except ValueError:
        return False


def _header_row_text(cells: list[str]) -> str:
    return " ".join(c.lower().replace("_", " ") for c in cells)


def _find_header_index(rows: list[list[str]], *, scan_limit: int = 25) -> int:
    """Pick the row that best resembles a table header (not intro prose or a data row)."""
    best_idx = 0
    best_score = 0.0
    for idx, row in enumerate(rows[:scan_limit]):
        cells = [str(c).strip() for c in row if str(c).strip()]
        if not cells:
            continue
        row_str = _header_row_text(cells)
        hits = sum(1 for kw in HEADER_KEYWORDS if kw in row_str)
        col_bonus = 2 if len(cells) >= 3 else 0
        tx_bonus = 2 if sum(1 for kw in TRANSACTION_COLUMN_KEYWORDS if kw in row_str) >= 2 else 0
        holdings_bonus = 2 if sum(1 for kw in HOLDINGS_KEYWORDS if kw in row_str) >= 2 else 0
        date_amount_bonus = (
            2
            if any(k in row_str for k in ("date", "period", "txn"))
            and any(k in row_str for k in ("amount", "debit", "credit"))
            else 0
        )
        value_cells = sum(1 for c in cells if _looks_like_value(c))
        data_penalty = 4 if len(cells) >= 3 and value_cells >= 2 and value_cells * 2 >= len(cells) else 0
        score = hits + col_bonus + tx_bonus + holdings_bonus + date_amount_bonus - data_penalty
        if score > best_score:
            best_score = score
            best_idx = idx
    return best_idx


def _row_has_data(row: list[str]) -> bool:
    return any(str(c).strip() for c in row)


def _score_sheet(name: str, rows: list[list[str]]) -> tuple[float, int, SheetKind]:
    if not rows or not any(_row_has_data(r) for r in rows):
        return 0.0, 0, "empty"

    lower_name = (name or "").strip().lower()
    if lower_name in INSTRUCTION_SHEET_NAMES:
        base_penalty = 0.15
    else:
        base_penalty = 0.0

    header_idx = _find_header_index(rows)
    header_cells = _header_row_text([str(c).strip() for c in rows[header_idx] if str(c).strip()]) if header_idx < len(rows) else ""

    tx_hits = sum(1 for kw in TRANSACTION_COLUMN_KEYWORDS if kw in header_cells)
    date_hit = 1 if any(k in header_cells for k in ("date", "period", "txn date", "value date")) else 0
    amount_hit = 1 if any(k in header_cells for k in ("amount", "debit", "credit", "withdrawal", "deposit")) else 0
    holdings_hits = sum(1 for kw in HOLDINGS_KEYWORDS if kw in header_cells)

    data_rows = 0
    for row in rows[header_idx + 1 :]:
        if _row_has_data(row):
            data_rows += 1

    if data_rows == 0 and holdings_hits == 0:
        return base_penalty + 0.05, header_idx, "empty"

    if holdings_hits >= 2 and tx_hits <= 1:
        score = 0.55 + min(0.35, holdings_hits * 0.08) + min(0.1, data_rows / 500)
        return base_penalty + score, header_idx, "holdings"

    if tx_hits >= 2 and date_hit and amount_hit:
        score = 0.65 + min(0.25, tx_hits * 0.05) + min(0.1, data_rows / 1000)
        return base_penalty + min(0.99, score), header_idx, "transactions"

    if tx_hits >= 1 or date_hit:
        score = 0.35 + tx_hits * 0.08 + date_hit * 0.1 + amount_hit * 0.1
        return base_penalty + min(0.75, score), header_idx, "unknown"

    return base_penalty + 0.1, header_idx, "unknown"


def _enforce_limits(*, total_cells: int, sheet_count: int, rows_in_sheet: int) -> None:
    if sheet_count > MAX_SHEETS:
        raise TabularExtractError(f"Workbook exceeds maximum of {MAX_SHEETS} sheets", code="too_many_sheets")
    if rows_in_sheet > MAX_ROWS_PER_SHEET:
        raise TabularExtractError(
            f"Sheet exceeds maximum of {MAX_ROWS_PER_SHEET} rows",
            code="too_many_rows",
        )
    if total_cells > MAX_CELLS_TOTAL:
        raise TabularExtractError(
            f"Document exceeds maximum of {MAX_CELLS_TOTAL} cells",
            code="too_many_cells",
        )


def _extension_for_filename(filename: str) -> str:
    ext = PurePath(filename or "upload.csv").suffix.lower()
    if not ext:
        return ".csv"
    return ext


def _format_from_extension(ext: str) -> TabularFormat:
    if ext == ".tsv":
        return "tsv"
    if ext == ".txt":
        return "txt"
    if ext == ".xlsx":
        return "xlsx"
    if ext == ".pdf":
        return "pdf"
    return "csv"


def extract_tabular_document(*, filename: str, content: bytes) -> TabularDocument:
    if len(content) > MAX_UPLOAD_BYTES:
        raise TabularExtractError(
            f"File exceeds maximum upload size of {MAX_UPLOAD_BYTES} bytes",
            code="file_too_large",
        )

    ext = _extension_for_filename(filename)
    if ext not in ALLOWED_EXTENSIONS:
        raise TabularExtractError(
            f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}",
            code="unsupported_extension",
        )

    fmt = _format_from_extension(ext)

    if fmt == "xlsx":
        return _extract_xlsx(filename=filename, content=content, fmt=fmt)

    if fmt == "pdf":
        return _extract_pdf(filename=filename, content=content, fmt=fmt)

    text = content.decode("utf-8-sig", errors="replace").strip()
    if not text:
        raise TabularExtractError("File is empty", code="empty_file")

    delimiter = "\t" if fmt == "tsv" else None
    rows = _parse_delimited_text(text, delimiter=delimiter)
    if not rows:
        raise TabularExtractError("File is empty", code="empty_file")

    score, header_idx, kind = _score_sheet("Sheet1", rows)
    cell_count = sum(len(r) for r in rows)
    _enforce_limits(total_cells=cell_count, sheet_count=1, rows_in_sheet=len(rows))

    sheet = TabularSheet(
        name="Sheet1",
        rows=rows,
        detected_header_index=header_idx,
        candidate_score=score,
        sheet_kind=kind,
    )
    meta_rows = rows[: min(15, len(rows))]
    return TabularDocument(
        filename=filename or "upload.csv",
        format=fmt,
        sheets=[sheet],
        metadata={"intro_rows": meta_rows, "delimiter": delimiter or _detect_delimiter(text[:4000])},
    )


def _extract_pdf(*, filename: str, content: bytes, fmt: TabularFormat) -> TabularDocument:
    try:
        import pdfplumber
    except ImportError as exc:
        raise TabularExtractError("PDF support is not available on this server", code="pdf_unavailable") from exc

    rows: list[list[str]] = []
    try:
        with pdfplumber.open(io.BytesIO(content)) as pdf:
            for page in pdf.pages:
                for table in page.extract_tables() or []:
                    for raw_row in table:
                        if not raw_row:
                            continue
                        str_row = [_cell_str(c) for c in raw_row]
                        if any(str(c).strip() for c in str_row):
                            rows.append(str_row)
    except Exception as exc:
        raise TabularExtractError("Malformed or unreadable PDF", code="malformed_pdf") from exc

    if not rows:
        raise TabularExtractError("No tables detected in PDF — export statement as CSV/XLSX if possible", code="no_data_sheet")

    score, header_idx, kind = _score_sheet("PDF", rows)
    cell_count = sum(len(r) for r in rows)
    _enforce_limits(total_cells=cell_count, sheet_count=1, rows_in_sheet=len(rows))

    sheet = TabularSheet(
        name="PDF",
        rows=rows,
        detected_header_index=header_idx,
        candidate_score=score,
        sheet_kind=kind,
    )
    return TabularDocument(
        filename=filename or "upload.pdf",
        format=fmt,
        sheets=[sheet],
        metadata={"intro_rows": rows[: min(15, len(rows))], "converted_from": "pdf"},
    )


def _extract_xlsx(*, filename: str, content: bytes, fmt: TabularFormat) -> TabularDocument:
    try:
        from openpyxl import load_workbook
    except ImportError as exc:
        raise TabularExtractError("XLSX support is not available on this server", code="xlsx_unavailable") from exc

    try:
        wb = load_workbook(filename=io.BytesIO(content), read_only=True, data_only=True)
    except Exception as exc:
        raise TabularExtractError("Malformed or unreadable XLSX workbook", code="malformed_xlsx") from exc

    sheet_names = wb.sheetnames[:MAX_SHEETS]
    if len(wb.sheetnames) > MAX_SHEETS:
        wb.close()
        raise TabularExtractError(f"Workbook exceeds maximum of {MAX_SHEETS} sheets", code="too_many_sheets")

    total_cells = 0
    tabular_sheets: list[TabularSheet] = []

    try:
        for name in sheet_names:
            ws = wb[name]
            rows: list[list[str]] = []
            row_count = 0
            for row in ws.iter_rows(values_only=True):
                row_count += 1
                if row_count > MAX_ROWS_PER_SHEET:
                    raise TabularExtractError(
                        f"Sheet '{name}' exceeds maximum of {MAX_ROWS_PER_SHEET} rows",
                        code="too_many_rows",
                    )
                str_row = [_cell_str(c) for c in row]
                rows.append(str_row)
                total_cells += len(str_row) or 1
                if total_cells > MAX_CELLS_TOTAL:
                    raise TabularExtractError(
                        f"Document exceeds maximum of {MAX_CELLS_TOTAL} cells",
                        code="too_many_cells",
                    )

            score, header_idx, kind = _score_sheet(name, rows)
            tabular_sheets.append(
                TabularSheet(
                    name=name,
                    rows=rows,
                    detected_header_index=header_idx,
                    candidate_score=score,
                    sheet_kind=kind,
                )
            )
    finally:
        wb.close()

    if not tabular_sheets:
        raise TabularExtractError("Workbook contains no sheets", code="empty_file")

    primary = max(tabular_sheets, key=lambda s: s.candidate_score)
    intro = primary.rows[: min(15, len(primary.rows))]

    return TabularDocument(
        filename=filename or "upload.xlsx",
        format=fmt,
        sheets=tabular_sheets,
        metadata={
            "intro_rows": intro,
            "sheet_count": len(tabular_sheets),
            "primary_sheet": primary.name,
            "converted_from": "xlsx",
        },
    )


def select_primary_sheet(document: TabularDocument) -> TabularSheet:
    sheet = document.primary_sheet()
    if sheet is None:
        raise TabularExtractError("No sheets in document", code="empty_file")
    if sheet.sheet_kind == "empty" and sheet.candidate_score < 0.2:
        raise TabularExtractError("No transaction or holdings data detected in file", code="no_data_sheet")
    return sheet


def select_primary_sheet_for_intent(document: TabularDocument, intent: str | None) -> TabularSheet:
    """Prefer sheet kind aligned with UI intent (investments vs transactions)."""
    intent_norm = (intent or "").strip().lower()
    if intent_norm in ("investments", "holdings", "assets"):
        candidates = [s for s in document.sheets if s.sheet_kind == "holdings"]
        if candidates:
            return max(candidates, key=lambda s: s.candidate_score)
    if intent_norm in ("transactions", "bank"):
        candidates = [s for s in document.sheets if s.sheet_kind == "transactions"]
        if candidates:
            return max(candidates, key=lambda s: s.candidate_score)
    return select_primary_sheet(document)


def institution_hints_from_metadata(document: TabularDocument) -> list[str]:
    """Non-authoritative hints from intro/metadata rows (for downstream detectors)."""
    hints: list[str] = []
    intro = document.metadata.get("intro_rows") or []
    for row in intro:
        line = " ".join(str(c) for c in row if str(c).strip())
        if not line:
            continue
        if re.search(r"\b(hdfc|icici|sbi|axis|kotak|zerodha|groww|hsbc|yes bank)\b", line, re.I):
            hints.append(line[:200])
    return hints[:5]
