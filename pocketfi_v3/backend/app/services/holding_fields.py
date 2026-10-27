"""Copy category-specific holding fields onto asset and liability rows."""

from __future__ import annotations

from datetime import date
from typing import Any

from app.models.finance import Asset, Liability


def _blank(value: Any) -> bool:
    return value is None or value == ""


def _as_date(value: Any) -> date | None:
    if _blank(value):
        return None
    if isinstance(value, date):
        return value
    return date.fromisoformat(str(value).split()[0])


def _as_int(value: Any) -> int | None:
    if _blank(value):
        return None
    return int(value)


def _as_float(value: Any) -> float | None:
    if _blank(value):
        return None
    return float(value)


def _as_text(value: Any) -> str | None:
    if _blank(value):
        return None
    return str(value).strip() or None


ASSET_FIELDS = {
    "maturity_date": _as_date,
    "tenure_months": _as_int,
    "installment_amount": _as_float,
    "installment_day": _as_int,
    "payout_type": _as_text,
    "folio": _as_text,
    "weight_grams": _as_float,
    "purity": _as_text,
    "tier": _as_text,
    "annual_contribution": _as_float,
    "maturity_year": _as_int,
    "lock_in_end": _as_date,
    "city": _as_text,
    "counterparty": _as_text,
    "employee_share": _as_float,
    "employer_share": _as_float,
    "symbol": _as_text,
    "scheme_code": _as_text,
    "isin": _as_text,
    "units": _as_float,
}

LIABILITY_FIELDS = {
    "credit_limit": _as_float,
    "billing_day": _as_int,
    "payment_due_day": _as_int,
    "statement_amount": _as_float,
}


def apply_asset_extras(asset: Asset, data: dict[str, Any]) -> None:
    for key, caster in ASSET_FIELDS.items():
        if key in data:
            setattr(asset, key, caster(data.get(key)))


def apply_liability_extras(liability: Liability, data: dict[str, Any]) -> None:
    for key, caster in LIABILITY_FIELDS.items():
        if key in data:
            setattr(liability, key, caster(data.get(key)))
