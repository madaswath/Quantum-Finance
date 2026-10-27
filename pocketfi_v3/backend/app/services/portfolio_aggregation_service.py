from __future__ import annotations

from collections import defaultdict
from datetime import datetime
from typing import Any

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.finance import Account, Asset, Liability, Transaction

CASH_ACCOUNT_TYPES = frozenset({"bank", "cash", "wallet"})

CASH_SAVINGS_ASSET_CLASSES = frozenset({
    "savings bank account",
    "current bank account",
    "digital wallets",
    "cash in hand",
    "savings account",
    "cash balance",
    "digital wallet",
    "savings bank account",
})


def normalize_portfolio_name(name: str | None) -> str:
    return (name or "").strip().lower()


def owed_balance(acc: Account) -> float:
    """Amount owed on a liability account. Card balances are often stored negative."""
    balance = float(acc.balance or 0)
    if acc.type == "credit_card":
        return abs(balance)
    return balance


def is_cash_savings_asset_class(asset_class: str | None) -> bool:
    normalized = normalize_portfolio_name(asset_class)
    if not normalized:
        return False
    if normalized in CASH_SAVINGS_ASSET_CLASSES:
        return True
    return (
        "savings" in normalized and "account" in normalized
    ) or "digital wallet" in normalized or normalized == "cash"


def find_account_name_conflict(
    db: Session,
    user_id: str,
    name: str,
    *,
    exclude_account_id: Any = None,
) -> Account | None:
    key = normalize_portfolio_name(name)
    if not key:
        return None
    for acc in db.query(Account).filter(Account.user_id == user_id).all():
        if _is_excluded_id(acc.id, exclude_account_id):
            continue
        if normalize_portfolio_name(acc.name) == key:
            return acc
    return None


def find_asset_name_conflict(
    db: Session,
    user_id: str,
    name: str,
    *,
    exclude_asset_id: Any = None,
) -> Asset | None:
    key = normalize_portfolio_name(name)
    if not key:
        return None
    for asset in db.query(Asset).filter(Asset.user_id == user_id).all():
        if _is_excluded_id(asset.id, exclude_asset_id):
            continue
        if normalize_portfolio_name(asset.name) == key:
            return asset
    return None


def find_liability_name_conflict(
    db: Session,
    user_id: str,
    name: str,
    *,
    exclude_liability_id: Any = None,
) -> Liability | None:
    key = normalize_portfolio_name(name)
    if not key:
        return None
    for liability in db.query(Liability).filter(Liability.user_id == user_id).all():
        if _is_excluded_id(liability.id, exclude_liability_id):
            continue
        if normalize_portfolio_name(liability.name) == key:
            return liability
    return None


def assert_unique_portfolio_name(
    db: Session,
    user_id: str,
    name: str,
    *,
    exclude_account_id: Any = None,
    exclude_asset_id: Any = None,
    exclude_liability_id: Any = None,
) -> str:
    """Return cleaned name or raise ValueError when another portfolio row uses it."""
    clean = (name or "").strip()
    key = normalize_portfolio_name(clean)
    if not key:
        raise ValueError("Name is required.")

    if find_account_name_conflict(db, user_id, clean, exclude_account_id=exclude_account_id):
        raise ValueError(f"An account named '{clean}' already exists.")

    if find_asset_name_conflict(db, user_id, clean, exclude_asset_id=exclude_asset_id):
        raise ValueError(f"An asset named '{clean}' already exists.")

    if find_liability_name_conflict(db, user_id, clean, exclude_liability_id=exclude_liability_id):
        raise ValueError(f"A liability named '{clean}' already exists.")

    return clean


def normalize_id(value: Any) -> str | None:
    if value is None:
        return None
    return str(value)


def _is_excluded_id(row_id: Any, exclude: Any) -> bool:
    row_key = normalize_id(row_id)
    if not row_key or exclude is None:
        return False
    if isinstance(exclude, (list, tuple, set)):
        return row_key in {normalize_id(item) for item in exclude if item is not None}
    return row_key == normalize_id(exclude)


def is_account_represented(
    acc: Account,
    linked_account_ids: set[str],
    asset_names: set[str],
    liability_names: set[str],
) -> bool:
    name_lower = (acc.name or "").lower()
    return (
        normalize_id(acc.id) in linked_account_ids
        or name_lower in asset_names
        or name_lower in liability_names
    )


def is_cash_mirror_asset(asset: Asset, accounts_by_id: dict[str, Account]) -> bool:
    account_id = normalize_id(asset.held_in_account_id)
    if not account_id:
        return False
    acc = accounts_by_id.get(account_id)
    return bool(acc and acc.type in CASH_ACCOUNT_TYPES)


def compute_portfolio_totals(
    accounts: list[Account],
    assets: list[Asset],
    liabilities: list[Liability],
) -> dict[str, float]:
    """Consolidated totals with no double-counting between accounts and holdings."""
    linked_account_ids = {
        normalize_id(a.held_in_account_id) for a in assets if a.held_in_account_id
    }
    asset_names = {(a.name or "").lower() for a in assets}
    liability_names = {(l.name or "").lower() for l in liabilities}

    recorded_asset_holdings = sum(float(a.current_value or 0) for a in assets)

    standalone_account_balances = 0.0
    total_positive_account_balances = 0.0
    total_credit_card_debt = 0.0

    for acc in accounts:
        bal = float(acc.balance or 0)
        if acc.type != "credit_card" and bal > 0:
            total_positive_account_balances += bal

        if is_account_represented(acc, linked_account_ids, asset_names, liability_names):
            continue

        if acc.type == "credit_card":
            if bal < 0:
                total_credit_card_debt += abs(bal)
            continue

        if bal > 0:
            standalone_account_balances += bal

    total_assets = recorded_asset_holdings + standalone_account_balances

    total_liabilities = sum(float(l.outstanding_amount or 0) for l in liabilities)
    for acc in accounts:
        bal = float(acc.balance or 0)
        name_lower = (acc.name or "").lower()
        if acc.type == "credit_card" and name_lower not in liability_names and bal < 0:
            total_liabilities += abs(bal)

    return {
        "total_assets": round(total_assets, 2),
        "total_liabilities": round(total_liabilities, 2),
        "net_worth": round(total_assets - total_liabilities, 2),
        "recorded_asset_holdings": round(recorded_asset_holdings, 2),
        "standalone_account_balances": round(standalone_account_balances, 2),
        "total_account_balances": round(total_positive_account_balances, 2),
        "total_account_debt": round(total_credit_card_debt, 2),
    }


def category_for_asset_class(asset_class: str) -> str:
    cls_lower = (asset_class or "").lower()
    if any(k in cls_lower for k in ("stock", "equity", "fund", "share", "esop", "rsu")):
        return "Equity"
    if any(k in cls_lower for k in ("fd", "deposit", "rd", "ppf", "epf", "nps", "bond", "debt", "g-sec", "chit")):
        return "Debt"
    if any(k in cls_lower for k in ("property", "real estate", "land", "reit")):
        return "Real Estate"
    if any(k in cls_lower for k in ("gold", "silver", "commodity")):
        return "Commodities"
    if any(k in cls_lower for k in ("crypto", "bitcoin")):
        return "Crypto"
    return "Cash & Savings"


def _record_timestamp(record: Any) -> float:
    stamp = getattr(record, "updated_at", None) or getattr(record, "created_at", None)
    if isinstance(stamp, datetime):
        return stamp.timestamp()
    return 0.0


def _choose_canonical_asset(assets: list[Asset], acc: Account) -> Asset:
    acc_id = normalize_id(acc.id)

    def sort_key(asset: Asset) -> tuple[int, float]:
        linked = normalize_id(asset.held_in_account_id) == acc_id
        return (0 if linked else 1, -_record_timestamp(asset))

    return sorted(assets, key=sort_key)[0]


def dedupe_mirror_assets_for_account(
    db: Session,
    user_id: str,
    acc: Account,
    *,
    touch_values: bool = False,
) -> int:
    """Keep one asset mirror per account; delete extras that double-count cash/holdings."""
    matches = (
        db.query(Asset)
        .filter(
            Asset.user_id == user_id,
            ((Asset.held_in_account_id == acc.id) | (func.lower(Asset.name) == acc.name.lower())),
        )
        .all()
    )
    if not matches:
        return 0

    canonical = _choose_canonical_asset(matches, acc)
    canonical.held_in_account_id = acc.id
    canonical.name = acc.name
    if touch_values:
        canonical.current_value = acc.balance
        canonical.invested_value = acc.opening_balance

    removed = 0
    for asset in matches:
        if asset.id != canonical.id:
            db.delete(asset)
            removed += 1
    return removed


def dedupe_mirror_liabilities_for_account(
    db: Session,
    user_id: str,
    acc: Account,
    *,
    touch_values: bool = False,
) -> int:
    """Keep one liability mirror per account name; delete duplicate rows."""
    matches = (
        db.query(Liability)
        .filter(
            Liability.user_id == user_id,
            func.lower(Liability.name) == acc.name.lower(),
        )
        .all()
    )
    if len(matches) <= 1:
        if matches and touch_values:
            canonical = matches[0]
            canonical.name = acc.name
            canonical.outstanding_amount = owed_balance(acc) if acc.type == "credit_card" else acc.balance
            if float(canonical.original_amount or 0) == 0:
                canonical.original_amount = abs(float(acc.opening_balance or 0)) if acc.type == "credit_card" else acc.opening_balance
        return 0

    canonical = min(matches, key=lambda row: _record_timestamp(row))
    canonical.name = acc.name
    if touch_values:
        canonical.outstanding_amount = owed_balance(acc) if acc.type == "credit_card" else acc.balance
        if float(canonical.original_amount or 0) == 0:
            canonical.original_amount = abs(float(acc.opening_balance or 0)) if acc.type == "credit_card" else acc.opening_balance

    removed = 0
    for liability in matches:
        if liability.id != canonical.id:
            db.delete(liability)
            removed += 1
    return removed


def dedupe_orphan_assets(db: Session, user_id: str) -> int:
    """Remove duplicate standalone assets and orphans that mirror an account name."""
    accounts = db.query(Account).filter(Account.user_id == user_id).all()
    account_names = {normalize_portfolio_name(acc.name) for acc in accounts if acc.name}
    account_ids = {normalize_id(acc.id) for acc in accounts}

    assets = db.query(Asset).filter(Asset.user_id == user_id).all()
    grouped: dict[str, list[Asset]] = defaultdict(list)
    removed = 0

    for asset in assets:
        held_id = normalize_id(asset.held_in_account_id)
        name_key = normalize_portfolio_name(asset.name)

        if held_id and held_id in account_ids:
            continue

        if name_key in account_names:
            db.delete(asset)
            removed += 1
            continue

        if not held_id:
            grouped[name_key].append(asset)

    for group in grouped.values():
        if len(group) <= 1:
            continue
        canonical = sorted(group, key=lambda row: _record_timestamp(row), reverse=True)[0]
        for asset in group:
            if asset.id != canonical.id:
                db.delete(asset)
                removed += 1

    return removed


def dedupe_duplicate_accounts(
    db: Session,
    user_id: str,
    *,
    preserve_account_id: Any = None,
) -> int:
    """Remove duplicate accounts (same name); reassign transactions to the oldest account."""
    accounts = (
        db.query(Account)
        .filter(Account.user_id == user_id)
        .order_by(Account.created_at.asc())
        .all()
    )
    grouped: dict[str, list[Account]] = defaultdict(list)
    for acc in accounts:
        grouped[(acc.name or "").lower().strip()].append(acc)

    preserve_id = normalize_id(preserve_account_id)
    removed = 0
    for group in grouped.values():
        if len(group) <= 1:
            continue

        if preserve_id and any(normalize_id(acc.id) == preserve_id for acc in group):
            canonical = next(acc for acc in group if normalize_id(acc.id) == preserve_id)
            duplicates = [acc for acc in group if normalize_id(acc.id) != preserve_id]
        else:
            canonical = group[0]
            duplicates = group[1:]

        for duplicate in duplicates:
            db.query(Transaction).filter(
                Transaction.user_id == user_id,
                Transaction.account_id == duplicate.id,
            ).update({Transaction.account_id: canonical.id}, synchronize_session=False)
            db.query(Transaction).filter(
                Transaction.user_id == user_id,
                Transaction.to_account_id == duplicate.id,
            ).update({Transaction.to_account_id: canonical.id}, synchronize_session=False)

            db.query(Asset).filter(
                Asset.user_id == user_id,
                Asset.held_in_account_id == duplicate.id,
            ).delete(synchronize_session=False)

            db.delete(duplicate)
            removed += 1

    return removed


def clear_orphan_holdings_for_account_name(db: Session, user_id: str, name: str) -> None:
    """Remove standalone holdings that would block promoting a name to a ledger account."""
    key = normalize_portfolio_name(name)
    if not key:
        return

    for asset in db.query(Asset).filter(Asset.user_id == user_id).all():
        if normalize_portfolio_name(asset.name) == key and not asset.held_in_account_id:
            db.delete(asset)

    for liability in db.query(Liability).filter(Liability.user_id == user_id).all():
        if normalize_portfolio_name(liability.name) == key:
            db.delete(liability)

    db.flush()


def cleanup_duplicate_account_portfolio_records(
    db: Session,
    user_id: str,
    *,
    commit: bool = True,
    preserve_account_id: Any = None,
) -> dict[str, int]:
    """Automatic cleanup of duplicate accounts and their mirrored assets/liabilities."""
    removed_accounts = dedupe_duplicate_accounts(
        db,
        user_id,
        preserve_account_id=preserve_account_id,
    )
    removed_orphan_assets = dedupe_orphan_assets(db, user_id)

    removed_assets = removed_orphan_assets
    removed_liabilities = 0
    for acc in db.query(Account).filter(Account.user_id == user_id).all():
        removed_assets += dedupe_mirror_assets_for_account(db, user_id, acc)
        removed_liabilities += dedupe_mirror_liabilities_for_account(db, user_id, acc)

    if commit:
        db.commit()

    return {
        "removed_duplicate_accounts": removed_accounts,
        "removed_duplicate_assets": removed_assets,
        "removed_duplicate_liabilities": removed_liabilities,
    }
