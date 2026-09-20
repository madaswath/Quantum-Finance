"""Canonical transaction normalization for imports, AA, CSV, and manual entry."""

from __future__ import annotations

import hashlib
import json
from datetime import date
from typing import Any


def compute_dedupe_hash(
    *,
    user_id: str,
    account_id: str | None,
    transaction_date: date,
    amount: float,
    direction: str,
    merchant: str | None,
    external_id: str | None = None,
) -> str:
    payload = "|".join(
        [
            user_id,
            account_id or "",
            str(transaction_date),
            f"{amount:.2f}",
            direction,
            (merchant or "").strip().lower()[:80],
            external_id or "",
        ]
    )
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def normalize_raw_transaction(raw: dict[str, Any], *, user_id: str, source: str) -> dict[str, Any]:
    """
    Map connector-specific payloads into PocketFi's canonical transaction shape.
    """
    amount = float(raw.get("amount") or 0)
    direction = (raw.get("direction") or raw.get("type") or "expense").lower()
    if direction not in {"income", "expense", "transfer"}:
        direction = "expense" if amount >= 0 else "income"
    tx_date = raw.get("transaction_date") or raw.get("date") or date.today()
    if isinstance(tx_date, str):
        tx_date = date.fromisoformat(tx_date[:10])

    account_id = raw.get("account_id")
    external_id = raw.get("external_id") or raw.get("source_reference")
    merchant = raw.get("merchant") or raw.get("payee")
    dedupe = compute_dedupe_hash(
        user_id=user_id,
        account_id=str(account_id) if account_id else None,
        transaction_date=tx_date,
        amount=abs(amount),
        direction=direction,
        merchant=merchant,
        external_id=str(external_id) if external_id else None,
    )

    return {
        "user_id": user_id,
        "account_id": account_id,
        "source": source,
        "external_id": external_id,
        "transaction_date": tx_date,
        "amount": abs(amount),
        "currency": raw.get("currency") or "INR",
        "direction": direction,
        "type": direction,
        "merchant": merchant,
        "category": raw.get("category") or "General",
        "subcategory": raw.get("subcategory"),
        "description": raw.get("description") or merchant,
        "status": raw.get("status") or "posted",
        "dedupe_hash": dedupe,
        "metadata": raw.get("metadata") or {},
    }


def serialize_canonical_preview(canonical: dict[str, Any]) -> str:
    return json.dumps(
        {k: canonical[k] for k in canonical if k != "metadata"},
        default=str,
        sort_keys=True,
    )
