"""Stage 13 — enterprise regression matrix (no new product features).

Parametrized smoke checks across bank export shapes, privacy boundaries, and
deterministic import pipeline stages. Full DB/API e2e cases remain in sibling
modules (commit validation, user learning, format templates).
"""

from __future__ import annotations

import io
import json

import pytest
from openpyxl import Workbook

from app.services.ingestion.column_map import resolve_column_mapping
from app.services.ingestion.column_semantics import ColumnSemantic
from app.services.ingestion import jev_column_map
from app.services.ingestion.merchant_normalize import normalize_import_merchant
from app.services.ingestion.deterministic_category import assign_category_deterministic
from app.services.ingestion.privacy_sanitize import sanitize_header_label, sanitize_sample_cell
from app.services.ingestion.tabular_extract import extract_tabular_document, select_primary_sheet

# --- Realistic bank export header patterns (synthetic rows, no PII) ---

BANK_CSV_SAMPLES: list[tuple[str, str, list[str]]] = [
    (
        "hdfc",
        "hdfc.csv",
        [
            "HDFC Bank Account Statement",
            "Date,Narration,Debit,Credit,Balance",
            "2024-01-01,UPI-SWIGGY,250.00,,10000",
        ],
    ),
    (
        "icici",
        "icici.csv",
        [
            "ICICI Bank",
            "Transaction Date,Description,Debit,Credit,Balance",
            "01-01-2024,UPI/NETFLIX,649,,5000",
        ],
    ),
    (
        "sbi",
        "sbi.csv",
        [
            "State Bank of India",
            "Value Date,Details,Ref No.,Withdrawal Amt.,Deposit Amt.,Balance",
            "01-01-2024,NEFT CR-SALARY,,REF123,,50000,75000",
        ],
    ),
    (
        "axis",
        "axis.csv",
        [
            "Axis Bank",
            "Tran Date,Chq No,Particulars,Debit,Credit,Balance",
            "01-01-2024,,UPI-AMAZON,999,,4000",
        ],
    ),
    (
        "kotak",
        "kotak.csv",
        [
            "Kotak Mahindra Bank",
            "Date,Description,Amount,Dr/Cr,Balance",
            "01-01-2024,UPI ZOMATO,320,Dr,9680",
        ],
    ),
    (
        "generic",
        "export.csv",
        [
            "Date,Merchant,Amount,Type",
            "2024-01-01,Pharmacy Store,450,debit",
        ],
    ),
]

BROKER_SAMPLES: list[tuple[str, str, list[str]]] = [
    (
        "zerodha_txn",
        "zerodha-ledger.csv",
        [
            "Zerodha Equity Statement",
            "Trade Date,Symbol,Trade Type,Quantity,Price,Amount",
            "2024-01-05,RELIANCE,BUY,1,2500,2500",
        ],
    ),
    (
        "groww",
        "groww-export.csv",
        [
            "Groww Mutual Fund Transactions",
            "Date,Scheme,Transaction Type,Amount",
            "2024-02-01,Parag Parikh Flexi,SIP,5000",
        ],
    ),
]


@pytest.mark.parametrize("bank_id,filename,lines", BANK_CSV_SAMPLES + BROKER_SAMPLES)
def test_bank_export_extract_and_column_map(bank_id: str, filename: str, lines: list[str]):
    content = "\n".join(lines).encode("utf-8")
    doc = extract_tabular_document(filename=filename, content=content)
    sheet = select_primary_sheet(doc)
    assert sheet.detected_header_index >= 0
    headers = sheet.rows[sheet.detected_header_index]
    mapping = resolve_column_mapping(headers=headers, institution_hints=[bank_id.replace("_", " ")])
    assert mapping.index_for(ColumnSemantic.DATE) >= 0
    has_amount = mapping.index_for(ColumnSemantic.AMOUNT) >= 0 or (
        mapping.index_for(ColumnSemantic.DEBIT) >= 0 or mapping.index_for(ColumnSemantic.CREDIT) >= 0
    )
    assert has_amount, f"{bank_id}: could not map amount columns"


@pytest.mark.parametrize(
    "merchant,expected_fragment",
    [
        ("UPI-SWIGGY-BANGALORE", "Swiggy"),
        ("UPI-ZOMATO-PAY", "Zomato"),
        ("POS AMAZON PAY INDIA", "Amazon"),
        ("UBER TRIP MUMBAI", "Uber"),
        ("NETFLIX.COM", "Netflix"),
        ("BESCOM ELECTRICITY BILL", "Bescom"),
        ("JIO PREPAID RECHARGE", "Jio"),
        ("LIC PREMIUM", "LIC"),
        ("APOLLO PHARMACY", "Apollo"),
    ],
)
def test_merchant_and_category_regression(merchant: str, expected_fragment: str):
    norm = normalize_import_merchant(merchant)
    assert expected_fragment.lower() in norm.merchant.lower()
    assignment = assign_category_deterministic(text=merchant, tx_type="expense")
    assert assignment.category


def test_jev_column_payload_excludes_raw_account_and_long_narration(monkeypatch):
    captured: dict = {}

    def _capture_sync(*, state, questions):
        captured.update(json.loads(state))
        return {"answers": {}}

    monkeypatch.setattr(jev_column_map, "jev_systemone_sync", _capture_sync)
    monkeypatch.setattr(jev_column_map, "jev_configured", lambda: True)
    monkeypatch.setattr(jev_column_map, "jev_column_mapping_enabled", lambda: True)
    from app.core import config

    monkeypatch.setattr(config.settings, "GROQ_API_KEY", "test-key", raising=False)

    raw_account = "1234567890123456"
    headers = ["Booking", "Account Holder", "Movement"]
    sample_rows = [[
        "2024-01-01",
        f"Mr John Doe {raw_account}",
        "UPI-SWIGGY " + ("x" * 200),
    ]]
    jev_column_map.classify_ambiguous_columns_with_jev(
        headers=headers,
        ambiguous_indices=[0, 2],
        document_type="bank_transactions",
        sample_rows=sample_rows,
    )
    assert captured
    blob = json.dumps(captured)
    assert raw_account not in blob
    assert "Mr John Doe" not in blob
    for col in captured.get("columns", []):
        assert raw_account not in col.get("header", "")
    for row in captured.get("sample_rows", []):
        for cell in row:
            assert raw_account not in cell
            assert len(cell) <= 85


def test_privacy_sanitize_strips_holder_and_account_fragments():
    label = sanitize_header_label("Account 9876543210987654 John Smith")
    assert "9876543210987654" not in label
    assert "[acct]" in label
    cell = sanitize_sample_cell("payment from user@bank.com ref 1122334455667788 " + "n" * 120)
    assert "user@bank.com" not in cell
    assert "1122334455667788" not in cell


def test_hdfc_xlsx_regression():
    wb = Workbook()
    ws = wb.active
    ws.append(["HDFC Bank"])
    ws.append(["Date", "Narration", "Debit", "Credit"])
    ws.append(["2024-01-01", "UPI UBER", "350", ""])
    buf = io.BytesIO()
    wb.save(buf)
    doc = extract_tabular_document(filename="hdfc.xlsx", content=buf.getvalue())
    sheet = select_primary_sheet(doc)
    assert sheet.sheet_kind == "transactions"


def test_reordered_headers_still_map():
    headers = ["Balance", "Credit", "Debit", "Narration", "Date"]
    mapping = resolve_column_mapping(headers=headers, institution_hints=["HDFC"])
    assert mapping.index_for(ColumnSemantic.DATE) == headers.index("Date")
    assert mapping.index_for(ColumnSemantic.DEBIT) == headers.index("Debit")
