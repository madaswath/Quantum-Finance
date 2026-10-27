"""Stage 2 — tabular extraction (CSV/TSV/TXT/XLSX)."""

from __future__ import annotations

import io

import pytest
from openpyxl import Workbook

from app.services.ingestion.limits import MAX_UPLOAD_BYTES, MAX_ROWS_PER_SHEET
from app.services.ingestion.tabular_extract import (
    TabularExtractError,
    extract_tabular_document,
    select_primary_sheet,
)


def _bank_csv_with_intro() -> bytes:
    text = """HDFC Bank Account Statement
Account Number: XXXX4821
Date,Narration,Debit,Credit,Balance
2024-01-01,UPI-SWIGGY,250.00,,10000
2024-01-02,SALARY,,50000,60000
"""
    return text.encode("utf-8")


def test_csv_regression_preserves_header_detection():
    doc = extract_tabular_document(filename="hdfc.csv", content=_bank_csv_with_intro())
    sheet = select_primary_sheet(doc)
    assert sheet.detected_header_index == 2
    assert len(sheet.rows) >= 4
    assert sheet.sheet_kind == "transactions"
    assert sheet.candidate_score > 0.6


def test_tsv_delimited():
    content = b"Date\tDescription\tAmount\n2024-01-01\tCoffee\t120\n"
    doc = extract_tabular_document(filename="export.tsv", content=content)
    sheet = select_primary_sheet(doc)
    assert doc.format == "tsv"
    assert sheet.rows[0][0] == "Date"
    assert len(sheet.rows) == 2


def test_normal_xlsx_bank_statement():
    wb = Workbook()
    ws = wb.active
    ws.title = "Statement"
    ws.append(["HDFC Bank"])
    ws.append(["Date", "Narration", "Debit", "Credit"])
    ws.append(["2024-01-01", "UPI AMAZON", "999", ""])
    buf = io.BytesIO()
    wb.save(buf)
    doc = extract_tabular_document(filename="hdfc.xlsx", content=buf.getvalue())
    sheet = select_primary_sheet(doc)
    assert doc.format == "xlsx"
    assert sheet.name == "Statement"
    assert sheet.detected_header_index == 1
    assert sheet.sheet_kind == "transactions"


def test_multi_sheet_workbook_picks_transactions():
    wb = Workbook()
    intro = wb.active
    intro.title = "Readme"
    intro.append(["How to read this export"])

    tx = wb.create_sheet("Transactions")
    tx.append(["Date", "Narration", "Debit", "Credit"])
    tx.append(["2024-01-01", "NETFLIX", "649", ""])

    buf = io.BytesIO()
    wb.save(buf)
    doc = extract_tabular_document(filename="multi.xlsx", content=buf.getvalue())
    primary = select_primary_sheet(doc)
    readme = next(s for s in doc.sheets if s.name == "Readme")
    assert primary.name == "Transactions"
    assert primary.sheet_kind == "transactions"
    assert primary.candidate_score > readme.candidate_score


def test_pocketfi_investment_csv_is_holdings():
    content = """name,asset_class,quantity,unit_price,current_value,invested_value,notes
Nifty index fund,Index Funds & Equity ETFs,420,1000,420000,380000,Sample demat holding
HDFC Salary,Savings Bank Account,1,48000,48000,48000,Bank balance
""".encode("utf-8")
    doc = extract_tabular_document(filename="sample-investments.csv", content=content)
    sheet = select_primary_sheet(doc)
    assert sheet.detected_header_index == 0
    assert sheet.sheet_kind == "holdings"


def test_holdings_workbook():
    wb = Workbook()
    ws = wb.active
    ws.title = "Holdings"
    ws.append(["Symbol", "ISIN", "Quantity", "Price", "Value"])
    ws.append(["RELIANCE", "INE002A01018", "10", "2500", "25000"])
    buf = io.BytesIO()
    wb.save(buf)
    doc = extract_tabular_document(filename="holdings.xlsx", content=buf.getvalue())
    sheet = select_primary_sheet(doc)
    assert sheet.sheet_kind == "holdings"


def test_blank_workbook_rejected():
    wb = Workbook()
    ws = wb.active
    ws.title = "Empty"
    buf = io.BytesIO()
    wb.save(buf)
    doc = extract_tabular_document(filename="blank.xlsx", content=buf.getvalue())
    with pytest.raises(TabularExtractError) as exc:
        select_primary_sheet(doc)
    assert exc.value.code == "no_data_sheet"


def test_malformed_xlsx():
    with pytest.raises(TabularExtractError) as exc:
        extract_tabular_document(filename="bad.xlsx", content=b"not-a-zip-file")
    assert exc.value.code == "malformed_xlsx"


def test_oversized_upload():
    huge = b"x" * (MAX_UPLOAD_BYTES + 1)
    with pytest.raises(TabularExtractError) as exc:
        extract_tabular_document(filename="big.csv", content=huge)
    assert exc.value.code == "file_too_large"


def test_unsupported_extension():
    with pytest.raises(TabularExtractError) as exc:
        extract_tabular_document(filename="report.doc", content=b"dummy word doc content")
    assert exc.value.code == "unsupported_extension"


def test_too_many_rows(monkeypatch):
    monkeypatch.setattr(
        "app.services.ingestion.tabular_extract.MAX_ROWS_PER_SHEET",
        5,
    )
    lines = ["Date,Narration,Amount\n"] + [f"2024-01-{i % 28 + 1:02d},Row{i},100\n" for i in range(10)]
    content = "".join(lines).encode()
    with pytest.raises(TabularExtractError) as exc:
        extract_tabular_document(filename="many.csv", content=content)
    assert exc.value.code == "too_many_rows"


def test_institution_hint_metadata():
    doc = extract_tabular_document(filename="hdfc.csv", content=_bank_csv_with_intro())
    from app.services.ingestion.tabular_extract import institution_hints_from_metadata

    hints = institution_hints_from_metadata(doc)
    assert any("hdfc" in h.lower() for h in hints)
