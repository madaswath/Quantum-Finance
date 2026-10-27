from typing import List, Optional, Dict, Any
from datetime import date
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.core.entitlements import check_numeric_limit
from app.models.finance import Account, Transaction, Asset, Liability
from app.models.user import Profile
from app.services.privacy_service import mask_loan_account, read_preferences
from app.schemas.finance import AccountResponse
from app.services.holding_fields import apply_asset_extras, apply_liability_extras
from app.services.portfolio_aggregation_service import (
    CASH_ACCOUNT_TYPES,
    cleanup_duplicate_account_portfolio_records,
    assert_unique_portfolio_name,
    clear_orphan_holdings_for_account_name,
    normalize_id,
    normalize_portfolio_name,
    owed_balance,
)

router = APIRouter(prefix="/accounts", tags=["Accounts"])

GENERIC_ASSET_CLASSES = frozenset({
    "Savings Account",
    "Savings Bank Account",
    "Cash Balance",
    "Digital Wallet",
    "Brokerage / Demat",
    "",
})

def _cash_asset_class_for_account(acc_type: str) -> str:
    if acc_type == "wallet":
        return "Digital Wallet"
    if acc_type == "cash":
        return "Cash Balance"
    return "Savings Account"


def _infer_asset_class_from_account(acc: Account) -> str:
    name = (acc.name or "").lower()
    if "fd" in name or "fixed deposit" in name:
        return "Fixed Deposit (FD)"
    if "rd" in name or "recurring deposit" in name:
        return "Recurring Deposit (RD)"
    if "chit" in name:
        return "Chit Fund"
    if "ppf" in name:
        return "PPF / NPS / EPF"
    if "nps" in name:
        return "PPF / NPS / EPF"
    if "epf" in name:
        return "PPF / NPS / EPF"
    if "demat" in name or "broker" in name:
        return "Brokerage / Demat"
    if acc.type == "wallet":
        return "Digital Wallet"
    if acc.type == "cash":
        return "Cash Balance"
    if acc.type == "broker":
        return "Brokerage / Demat"
    if acc.type in CASH_ACCOUNT_TYPES:
        return "Savings Bank Account"
    return "Savings Account"


def _resolve_asset_class_for_account(acc: Account, existing: Asset | None) -> str:
    inferred = _infer_asset_class_from_account(acc)
    if not existing or not existing.asset_class:
        return inferred

    current = str(existing.asset_class).strip()
    if current not in GENERIC_ASSET_CLASSES:
        return current
    if inferred not in GENERIC_ASSET_CLASSES:
        return inferred
    return current or inferred


def _asset_class_for_account(acc_type: str) -> str:
    if acc_type in CASH_ACCOUNT_TYPES:
        return _cash_asset_class_for_account(acc_type)
    if acc_type == "broker":
        return "Brokerage / Demat"
    return "Savings Account"


def _is_liability_account(acc: Account, liability_names: set[str]) -> bool:
    if acc.type == "credit_card":
        return True
    return (acc.name or "").lower() in liability_names


def _assets_for_account(db: Session, user_id: str, acc: Account, previous_name_lower: str | None = None) -> list[Asset]:
    linked = (
        db.query(Asset)
        .filter(Asset.user_id == user_id, Asset.held_in_account_id == acc.id)
        .all()
    )
    if linked:
        return linked

    names = {acc.name.lower()}
    if previous_name_lower:
        names.add(previous_name_lower)
    return (
        db.query(Asset)
        .filter(Asset.user_id == user_id, func.lower(Asset.name).in_(names))
        .all()
    )


def _liabilities_for_account(db: Session, user_id: str, acc: Account, previous_name_lower: str | None = None) -> list[Liability]:
    names = {acc.name.lower()}
    if previous_name_lower:
        names.add(previous_name_lower)
    return (
        db.query(Liability)
        .filter(Liability.user_id == user_id, func.lower(Liability.name).in_(names))
        .all()
    )


def _parse_optional_date(value: Any) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(str(value).split()[0])
    except Exception:
        return None


def _apply_holding_to_asset(asset: Asset, acc: Account, holding: Dict[str, Any]) -> None:
    asset.name = acc.name
    asset.held_in_account_id = acc.id
    asset.current_value = acc.balance
    asset.value_recorded_on = date.today()
    asset.invested_value = float(holding["invested_value"]) if "invested_value" in holding else acc.opening_balance
    if holding.get("asset_class"):
        asset.asset_class = holding["asset_class"]
    if "interest_rate" in holding:
        asset.interest_rate = float(holding["interest_rate"] or 0)
    if "start_date" in holding:
        asset.start_date = _parse_optional_date(holding.get("start_date"))
    if "accrued_interest" in holding:
        asset.accrued_interest = float(holding["accrued_interest"])
    apply_asset_extras(asset, holding)


def _apply_holding_to_liability(
    db: Session,
    user_id: str,
    liability: Liability,
    acc: Account,
    holding: Dict[str, Any],
) -> None:
    liability.name = acc.name
    liability.outstanding_amount = owed_balance(acc) if acc.type == "credit_card" else acc.balance
    if "original_amount" in holding:
        liability.original_amount = float(holding["original_amount"] or 0)
    elif float(liability.original_amount or 0) == 0:
        liability.original_amount = abs(float(acc.opening_balance or 0)) if acc.type == "credit_card" else acc.opening_balance
    if holding.get("liability_type"):
        liability.liability_type = holding["liability_type"]
    if "interest_rate" in holding:
        liability.interest_rate = float(holding["interest_rate"] or 0)
    if "emi_amount" in holding:
        liability.emi_amount = float(holding["emi_amount"] or 0)
    if "tenure_months" in holding:
        raw_tenure = holding.get("tenure_months")
        liability.tenure_months = int(raw_tenure) if raw_tenure not in (None, "") else None
    if "start_date" in holding:
        liability.start_date = _parse_optional_date(holding.get("start_date"))
    if "due_date" in holding:
        liability.due_date = _parse_optional_date(holding.get("due_date"))
    if "lender_bank" in holding:
        liability.lender_bank = holding["lender_bank"] or None
    if "loan_account_no" in holding:
        profile = db.query(Profile).filter(Profile.user_id == user_id).first()
        prefs = read_preferences(profile.privacy_preferences if profile else None)
        liability.loan_account_no = mask_loan_account(
            holding["loan_account_no"],
            store_full=bool(prefs.get("store_full_loan_numbers")),
        )
    apply_liability_extras(liability, holding)


def ensure_asset_for_account(
    db: Session,
    user_id: str,
    acc: Account,
    *,
    create_only: bool = False,
) -> None:
    """Ensure each asset-side account has a linked asset row (create if missing)."""
    liability_names = {
        row[0]
        for row in db.query(func.lower(Liability.name))
        .filter(Liability.user_id == user_id)
        .all()
        if row[0]
    }
    if _is_liability_account(acc, liability_names):
        return

    asset = (
        db.query(Asset)
        .filter(
            Asset.user_id == user_id,
            ((Asset.held_in_account_id == acc.id) | (func.lower(Asset.name) == acc.name.lower())),
        )
        .first()
    )
    balance = float(acc.balance or 0)
    opening = float(acc.opening_balance or balance)

    if asset:
        if create_only:
            if not asset.held_in_account_id:
                asset.held_in_account_id = acc.id
            return
        asset.name = acc.name
        asset.held_in_account_id = acc.id
        asset.current_value = balance
        asset.invested_value = opening
        asset.asset_class = _resolve_asset_class_for_account(acc, asset)
        return

    db.add(
        Asset(
            user_id=user_id,
            name=acc.name,
            asset_class=_resolve_asset_class_for_account(acc, None),
            current_value=balance,
            invested_value=opening,
            held_in_account_id=acc.id,
            currency=acc.currency or "INR",
        )
    )


def ensure_liability_for_account(
    db: Session,
    user_id: str,
    acc: Account,
    *,
    create_only: bool = False,
) -> None:
    """Ensure each liability-side account has a linked liability row (create if missing)."""
    liability_names = {
        row[0]
        for row in db.query(func.lower(Liability.name))
        .filter(Liability.user_id == user_id)
        .all()
        if row[0]
    }
    if not _is_liability_account(acc, liability_names):
        return

    liability = (
        db.query(Liability)
        .filter(Liability.user_id == user_id, func.lower(Liability.name) == acc.name.lower())
        .first()
    )
    balance = owed_balance(acc) if acc.type == "credit_card" else float(acc.balance or 0)
    opening = abs(float(acc.opening_balance or balance)) if acc.type == "credit_card" else float(acc.opening_balance or balance)
    liability_type = "Credit Card" if acc.type == "credit_card" else "Personal Loan"

    if liability:
        if acc.type == "credit_card" and float(liability.outstanding_amount or 0) < 0:
            liability.outstanding_amount = balance
        if create_only:
            return
        liability.name = acc.name
        liability.outstanding_amount = balance
        if float(liability.original_amount or 0) == 0:
            liability.original_amount = opening
        return

    db.add(
        Liability(
            user_id=user_id,
            name=acc.name,
            liability_type=liability_type,
            outstanding_amount=balance,
            original_amount=opening,
            currency=acc.currency or "INR",
        )
    )


def ensure_all_account_portfolio_holdings(db: Session, user_id: str) -> None:
    """Create missing asset/liability rows so every account appears in one holdings tab."""
    accounts = db.query(Account).filter(Account.user_id == user_id).all()
    liability_names = {
        row[0]
        for row in db.query(func.lower(Liability.name))
        .filter(Liability.user_id == user_id)
        .all()
        if row[0]
    }

    for acc in accounts:
        if _is_liability_account(acc, liability_names):
            ensure_liability_for_account(db, user_id, acc, create_only=True)
            db.query(Asset).filter(
                Asset.user_id == user_id,
                ((Asset.held_in_account_id == acc.id) | (func.lower(Asset.name) == acc.name.lower())),
            ).delete(synchronize_session=False)
        else:
            ensure_asset_for_account(db, user_id, acc, create_only=True)
            db.query(Liability).filter(
                Liability.user_id == user_id,
                func.lower(Liability.name) == acc.name.lower(),
            ).delete(synchronize_session=False)

    db.commit()


def ensure_cash_asset_for_account(db: Session, user_id: str, acc: Account) -> None:
    """Ensure each cash-like account has exactly one linked asset (no duplicate cash rows)."""
    ensure_asset_for_account(db, user_id, acc)


def _resolve_holding_classification(payload: Dict[str, Any], acc: Account) -> str:
    classification = payload.get("classification")
    if classification in ("asset", "liability"):
        return classification
    if acc.type == "credit_card" or payload.get("liability_type"):
        return "liability"
    return "asset"


def _remove_opposite_holdings(
    db: Session,
    user_id: str,
    acc: Account,
    classification: str,
    previous_name_lower: str | None = None,
) -> None:
    """When switching asset/liability, remove the holding row on the other side."""
    names = {acc.name.lower()}
    if previous_name_lower:
        names.add(previous_name_lower)

    if classification == "liability":
        db.query(Asset).filter(
            Asset.user_id == user_id,
            ((Asset.held_in_account_id == acc.id) | (func.lower(Asset.name).in_(names))),
        ).delete(synchronize_session=False)
        return

    db.query(Liability).filter(
        Liability.user_id == user_id,
        func.lower(Liability.name).in_(names),
    ).delete(synchronize_session=False)


def sync_account_to_assets_and_liabilities(
    db: Session,
    user_id: str,
    acc: Account,
    holding: Optional[Dict[str, Any]] = None,
    previous_name_lower: str | None = None,
    classification: str | None = None,
) -> None:
    """Synchronize account changes to linked asset OR liability records (not both)."""
    holding = holding or {}
    side = classification or _resolve_holding_classification(holding, acc)

    if side == "asset":
        for ast in _assets_for_account(db, user_id, acc, previous_name_lower):
            if holding:
                _apply_holding_to_asset(ast, acc, holding)
            else:
                ast.name = acc.name
                ast.held_in_account_id = acc.id
                ast.current_value = acc.balance
                ast.invested_value = acc.opening_balance
        return

    for liab in _liabilities_for_account(db, user_id, acc, previous_name_lower):
        if holding:
            _apply_holding_to_liability(db, user_id, liab, acc, holding)
        else:
            liab.name = acc.name
            liab.outstanding_amount = owed_balance(acc) if acc.type == "credit_card" else acc.balance
            if float(liab.original_amount or 0) == 0:
                liab.original_amount = abs(float(acc.opening_balance or 0)) if acc.type == "credit_card" else acc.opening_balance


def _extract_holding_payload(payload: Dict[str, Any]) -> Dict[str, Any]:
    keys = (
        "classification",
        "asset_class",
        "invested_value",
        "interest_rate",
        "start_date",
        "accrued_interest",
        "liability_type",
        "original_amount",
        "emi_amount",
        "tenure_months",
        "due_date",
        "lender_bank",
        "loan_account_no",
        "maturity_date",
        "tenure_months",
        "installment_amount",
        "installment_day",
        "payout_type",
        "folio",
        "weight_grams",
        "purity",
        "tier",
        "annual_contribution",
        "maturity_year",
        "lock_in_end",
        "city",
        "counterparty",
        "employee_share",
        "employer_share",
        "symbol",
        "scheme_code",
        "units",
        "credit_limit",
        "billing_day",
        "payment_due_day",
        "statement_amount",
    )
    return {key: payload[key] for key in keys if key in payload}


def sync_asset_to_account(db: Session, user_id: str, asset: Asset) -> None:
    """Push asset value changes back to the linked bank/broker account."""
    acc = None
    if asset.held_in_account_id:
        acc = (
            db.query(Account)
            .filter(Account.id == asset.held_in_account_id, Account.user_id == user_id)
            .first()
        )
    if not acc:
        acc = (
            db.query(Account)
            .filter(Account.user_id == user_id, func.lower(Account.name) == asset.name.lower())
            .first()
        )
    if not acc:
        return

    acc.balance = asset.current_value
    if asset.invested_value is not None:
        acc.opening_balance = asset.invested_value


def sync_liability_to_account(db: Session, user_id: str, liability: Liability) -> None:
    """Push liability outstanding changes back to the linked account."""
    acc = (
        db.query(Account)
        .filter(Account.user_id == user_id, func.lower(Account.name) == liability.name.lower())
        .first()
    )
    if not acc:
        return

    acc.balance = liability.outstanding_amount
    if float(liability.original_amount or 0) > 0:
        acc.opening_balance = liability.original_amount

@router.get("", response_model=List[AccountResponse])
def list_accounts(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    cleanup_duplicate_account_portfolio_records(db, user_id)
    ensure_all_account_portfolio_holdings(db, user_id)
    accounts = db.query(Account).filter(Account.user_id == user_id).order_by(Account.created_at.asc()).all()
    return accounts

@router.post("", response_model=AccountResponse)
def create_account(
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    raw_name = str(payload.get("name") or "").strip()
    if not raw_name:
        raise HTTPException(status_code=400, detail="Account name is required.")

    acc_type = str(payload.get("type") or "bank").lower()
    existing_accounts = db.query(Account).filter(Account.user_id == user_id).all()
    check_numeric_limit(db, user_id, "accounts", len(existing_accounts))
    if acc_type == "credit_card":
        cc_count = sum(1 for a in existing_accounts if a.type == "credit_card")
        check_numeric_limit(db, user_id, "credit_cards", cc_count)
    if acc_type in {"cash", "wallet"}:
        wallet_count = sum(1 for a in existing_accounts if a.type in {"cash", "wallet"})
        check_numeric_limit(db, user_id, "wallets", wallet_count)

    clear_orphan_holdings_for_account_name(db, user_id, raw_name)

    try:
        clean_name = assert_unique_portfolio_name(db, user_id, raw_name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    op_bal = float(payload.get("opening_balance") or 0.0)
    bal_as_of = payload.get("balance_as_of")
    if bal_as_of:
        try:
            bal_as_of_date = date.fromisoformat(str(bal_as_of).split()[0])
        except Exception:
            bal_as_of_date = date.today()
    else:
        bal_as_of_date = date.today()

    acc = Account(
        user_id=user_id,
        name=clean_name,
        type=payload.get("type", "bank"),
        opening_balance=op_bal,
        balance=float(payload["balance"]) if payload.get("balance") is not None else op_bal,
        balance_as_of=bal_as_of_date,
    )
    db.add(acc)
    db.flush()
    acc_id = acc.id

    holding = _extract_holding_payload(payload)
    _persist_account_holdings(db, user_id, acc, holding, preserve_account_id=acc_id)

    saved = db.query(Account).filter(Account.id == acc_id, Account.user_id == user_id).first()
    if not saved:
        raise HTTPException(
            status_code=409,
            detail="Account could not be saved because a duplicate account already exists.",
        )
    return saved

def _persist_account_holdings(
    db: Session,
    user_id: str,
    acc: Account,
    holding: Dict[str, Any],
    previous_name_lower: str | None = None,
    preserve_account_id: str | None = None,
) -> None:
    classification = _resolve_holding_classification(holding, acc)
    _remove_opposite_holdings(db, user_id, acc, classification, previous_name_lower)

    if classification == "liability":
        ensure_liability_for_account(db, user_id, acc, create_only=True)
    else:
        ensure_asset_for_account(db, user_id, acc, create_only=True)
    db.flush()
    cleanup_duplicate_account_portfolio_records(
        db,
        user_id,
        commit=False,
        preserve_account_id=preserve_account_id or acc.id,
    )
    sync_account_to_assets_and_liabilities(
        db,
        user_id,
        acc,
        holding,
        previous_name_lower,
        classification=classification,
    )
    db.commit()


def _get_account_for_user(db: Session, user_id: str, account_id: str) -> Account | None:
    try:
        parsed_id = UUID(str(account_id))
    except ValueError:
        return None
    return db.query(Account).filter(Account.id == parsed_id, Account.user_id == user_id).first()


@router.put("/{id}", response_model=AccountResponse)
def update_account(
    id: str,
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    acc = _get_account_for_user(db, user_id, id)
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")

    previous_name_lower = acc.name.lower()

    if "name" in payload:
        account_key = normalize_portfolio_name(acc.name)
        linked_asset_ids = [
            row.id
            for row in db.query(Asset).filter(Asset.user_id == user_id).all()
            if normalize_id(row.held_in_account_id) == normalize_id(acc.id)
            or normalize_portfolio_name(row.name) == account_key
        ]
        linked_liability_ids = [
            row.id
            for row in db.query(Liability).filter(Liability.user_id == user_id).all()
            if normalize_portfolio_name(row.name) == account_key
        ]
        try:
            acc.name = assert_unique_portfolio_name(
                db,
                user_id,
                str(payload["name"]),
                exclude_account_id=acc.id,
                exclude_asset_id=linked_asset_ids,
                exclude_liability_id=linked_liability_ids,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    if "type" in payload:
        acc.type = payload["type"]
    if "opening_balance" in payload:
        new_op = float(payload["opening_balance"])
        acc.opening_balance = new_op
        if "balance" in payload:
            acc.balance = float(payload["balance"])
        else:
            tx_sum = db.query(Transaction).filter(
                Transaction.account_id == acc.id,
                Transaction.user_id == user_id,
            ).all()
            net_movement = sum(float(t.amount) if t.type == 'income' else -float(t.amount) if t.type == 'expense' else 0.0 for t in tx_sum)
            acc.balance = new_op + net_movement
    elif "balance" in payload:
        acc.balance = float(payload["balance"])

    if "balance_as_of" in payload and payload["balance_as_of"]:
        try:
            acc.balance_as_of = date.fromisoformat(str(payload["balance_as_of"]).split()[0])
        except Exception:
            pass

    holding = _extract_holding_payload(payload)
    db.flush()
    _persist_account_holdings(
        db,
        user_id,
        acc,
        holding,
        previous_name_lower,
        preserve_account_id=acc.id,
    )
    saved = db.query(Account).filter(Account.id == acc.id, Account.user_id == user_id).first()
    if not saved:
        raise HTTPException(status_code=404, detail="Account not found after update.")
    return saved

@router.delete("/{id}")
def delete_account(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    acc = _get_account_for_user(db, user_id, id)
    if not acc:
        raise HTTPException(status_code=404, detail="Account not found")
    
    # Unlink or remove corresponding Asset/Liability
    db.query(Asset).filter(Asset.user_id == user_id, ((Asset.held_in_account_id == acc.id) | (func.lower(Asset.name) == acc.name.lower()))).delete(synchronize_session=False)
    db.query(Liability).filter(Liability.user_id == user_id, func.lower(Liability.name) == acc.name.lower()).delete(synchronize_session=False)

    db.delete(acc)
    db.commit()
    cleanup_duplicate_account_portfolio_records(db, user_id)
    return {"message": "Account deleted successfully", "status": "success"}
