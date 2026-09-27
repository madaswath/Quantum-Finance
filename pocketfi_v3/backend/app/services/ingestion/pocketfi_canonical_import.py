"""Normalize any import row into PocketFi ledger table shape."""

from __future__ import annotations

from typing import Any

CANONICAL_HEADERS = [
    "Period",
    "Accounts",
    "Category",
    "Subcategory",
    "Note",
    "Income/Expense",
    "Amount (INR)",
]


def ledger_direction_label(*, tx_type: str, raw_direction: str = "") -> str:
    d = (raw_direction or "").strip().lower()
    if tx_type == "income" or "income" in d or d in ("in", "cr", "credit"):
        return "Income"
    if tx_type == "transfer" or "transfer" in d:
        return "Transfer"
    if d.startswith("exp") or d in ("out", "dr", "debit", "expense"):
        return "Exp."
    if tx_type == "expense":
        return "Exp."
    return "Exp."


def format_amount_inr(amount: float, *, tx_type: str) -> str:
    val = abs(float(amount or 0))
    sign = "+" if tx_type == "income" else "-"
    return f"{sign}₹{val:,.2f}"


def row_to_pocketfi_table(
    *,
    period: str,
    account: str,
    category: str,
    subcategory: str | None,
    note: str,
    tx_type: str,
    amount: float,
    raw_direction: str = "",
) -> dict[str, str]:
    return {
        "Period": period or "",
        "Accounts": account or "Cash Account",
        "Category": category or "",
        "Subcategory": subcategory or "",
        "Note": note or "",
        "Income/Expense": ledger_direction_label(tx_type=tx_type, raw_direction=raw_direction),
        "Amount (INR)": format_amount_inr(amount, tx_type=tx_type),
    }


def pocketfi_table_from_preview_row(row: dict[str, Any]) -> dict[str, str]:
    tx_type = str(row.get("type") or "expense")
    return row_to_pocketfi_table(
        period=str(row.get("date") or ""),
        account=str(row.get("source") or ""),
        category=str(row.get("category") or ""),
        subcategory=row.get("subcategory"),
        note=str(row.get("merchant") or row.get("note") or ""),
        tx_type=tx_type,
        amount=float(row.get("amount") or 0),
        raw_direction=str(row.get("direction_raw") or row.get("direction") or ""),
    )


def build_pocketfi_table_payload(rows: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "headers": CANONICAL_HEADERS,
        "rows": [pocketfi_table_from_preview_row(r) for r in rows],
    }
