"""PocketFi import schema exposed to UI and Jev (required headers, existing portfolio)."""

from __future__ import annotations

from typing import Any

from sqlalchemy.orm import Session

from app.models.finance import Account, Asset, Liability


CANONICAL_LEDGER_HEADERS = [
    "Period",
    "Accounts",
    "Category",
    "Subcategory",
    "Note",
    "Income/Expense",
    "Amount (INR)",
]

POCKETFI_IMPORT_FIELDS: list[dict[str, str]] = [
    {"semantic": "DATE", "label": "Transaction date", "required": "yes"},
    {"semantic": "DESCRIPTION", "label": "Narration / remarks / particulars", "required": "recommended"},
    {"semantic": "MERCHANT", "label": "Merchant / payee", "required": "optional"},
    {"semantic": "DEBIT", "label": "Debit / withdrawal", "required": "one_of_amount_group"},
    {"semantic": "CREDIT", "label": "Credit / deposit", "required": "one_of_amount_group"},
    {"semantic": "AMOUNT", "label": "Signed or absolute amount", "required": "one_of_amount_group"},
    {"semantic": "DIRECTION", "label": "In/out or Dr/Cr type", "required": "optional"},
    {"semantic": "ACCOUNT", "label": "Source account name (statement)", "required": "recommended"},
    {"semantic": "CATEGORY", "label": "Category (if present in file)", "required": "optional"},
    {"semantic": "SUBCATEGORY", "label": "Subcategory", "required": "optional"},
    {"semantic": "BALANCE", "label": "Running balance", "required": "optional"},
    {"semantic": "REFERENCE", "label": "Reference / UTR", "required": "optional"},
]

IMPORT_REQUIREMENTS_SUMMARY = (
    "Minimum: DATE plus (AMOUNT or DEBIT and/or CREDIT). "
    "ACCOUNT helps map rows to PocketFi accounts; create new accounts in the import wizard if unmatched."
)


def build_import_schema(db: Session, user_id: str) -> dict[str, Any]:
    accounts = db.query(Account).filter(Account.user_id == user_id).order_by(Account.name.asc()).all()
    assets = db.query(Asset).filter(Asset.user_id == user_id).order_by(Asset.name.asc()).all()
    liabilities = db.query(Liability).filter(Liability.user_id == user_id).order_by(Liability.name.asc()).all()

    return {
        "canonical_ledger_headers": CANONICAL_LEDGER_HEADERS,
        "requirements_summary": IMPORT_REQUIREMENTS_SUMMARY,
        "required_rules": {
            "must_have": ["DATE"],
            "amount_group_any_of": ["AMOUNT", "DEBIT", "CREDIT"],
        },
        "pocketfi_fields": POCKETFI_IMPORT_FIELDS,
        "existing_accounts": [
            {"id": str(a.id), "name": a.name, "type": a.type or "bank"} for a in accounts
        ],
        "existing_assets": [
            {
                "id": str(a.id),
                "name": a.name,
                "asset_class": a.asset_class,
                "held_in_account_id": str(a.held_in_account_id) if a.held_in_account_id else None,
            }
            for a in assets
        ],
        "existing_liabilities": [
            {
                "id": str(l.id),
                "name": l.name,
                "liability_type": l.liability_type,
                "lender_bank": l.lender_bank,
            }
            for l in liabilities
        ],
        "account_mapping_policy": (
            "Match statement ACCOUNT column values to existing_accounts by name when confident; "
            "otherwise flag for user to link or create asset/liability-backed account."
        ),
    }
