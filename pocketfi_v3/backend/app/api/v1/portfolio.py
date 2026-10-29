import uuid
from datetime import date
from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.security import get_current_user
from app.models.finance import Asset, Liability
from app.models.user import Profile
from app.schemas.finance import AssetCreate, AssetResponse, LiabilityCreate, LiabilityResponse
from app.services.privacy_service import mask_loan_account, read_preferences
from app.api.v1.accounts import ensure_all_account_portfolio_holdings, sync_asset_to_account, sync_liability_to_account

from app.services.holding_fields import apply_asset_extras, apply_liability_extras
from app.services.portfolio_aggregation_service import (
    cleanup_duplicate_account_portfolio_records,
    assert_unique_portfolio_name,
    is_cash_savings_asset_class,
)

router = APIRouter(prefix="/portfolio", tags=["Portfolio Assets & Liabilities"])


def _loan_number_for_storage(db: Session, user_id: str, value: str | None) -> str | None:
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    prefs = read_preferences(profile.privacy_preferences if profile else None)
    return mask_loan_account(value, store_full=bool(prefs.get("store_full_loan_numbers")))

@router.get("/assets", response_model=List[AssetResponse])
def list_assets(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    cleanup_duplicate_account_portfolio_records(db, user_id)
    ensure_all_account_portfolio_holdings(db, user_id)
    return db.query(Asset).filter(Asset.user_id == user_id).all()

@router.post("/assets", response_model=AssetResponse)
def create_asset(
    payload: AssetCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    if is_cash_savings_asset_class(payload.asset_class) and not payload.held_in_account_id:
        raise HTTPException(
            status_code=400,
            detail=(
                "Cash and bank balances must be added as accounts, not standalone assets. "
                "Use Accounts & Cash → Add New Account."
            ),
        )

    try:
        clean_name = assert_unique_portfolio_name(db, user_id, payload.name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    if payload.held_in_account_id:
        from app.services.ownership import require_owned_account

        require_owned_account(db, user_id, payload.held_in_account_id)

    asset = Asset(
        user_id=user_id,
        name=clean_name,
        asset_class=payload.asset_class,
        current_value=payload.current_value,
        invested_value=payload.invested_value,
        interest_rate=payload.interest_rate,
        start_date=payload.start_date,
        accrued_interest=payload.accrued_interest,
        held_in_account_id=payload.held_in_account_id,
        units=payload.units,
        currency=payload.currency,
        value_recorded_on=date.today(),
    )
    apply_asset_extras(asset, payload.model_dump())
    db.add(asset)
    db.commit()
    db.refresh(asset)
    cleanup_duplicate_account_portfolio_records(db, user_id)
    db.refresh(asset)
    return asset

@router.put("/assets/{id}", response_model=AssetResponse)
def update_asset(
    id: str,
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    asset = db.query(Asset).filter(Asset.id == parsed_id, Asset.user_id == user_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")

    if "name" in payload:
        try:
            asset.name = assert_unique_portfolio_name(
                db,
                user_id,
                str(payload["name"]),
                exclude_asset_id=asset.id,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    if "asset_class" in payload:
        asset.asset_class = payload["asset_class"]
    if "current_value" in payload:
        asset.current_value = float(payload["current_value"])
        asset.value_recorded_on = date.today()
    if "invested_value" in payload:
        asset.invested_value = float(payload["invested_value"])
    if "interest_rate" in payload:
        asset.interest_rate = float(payload["interest_rate"])
    if "start_date" in payload and payload["start_date"]:
        try:
            asset.start_date = date.fromisoformat(str(payload["start_date"]).split()[0])
        except Exception:
            pass
    if "accrued_interest" in payload:
        asset.accrued_interest = float(payload["accrued_interest"])
    if "held_in_account_id" in payload and payload["held_in_account_id"]:
        from app.services.ownership import require_owned_account

        require_owned_account(db, user_id, payload["held_in_account_id"])
        asset.held_in_account_id = payload["held_in_account_id"]
    if "units" in payload:
        asset.units = payload["units"]
    if "currency" in payload:
        asset.currency = payload["currency"]
    apply_asset_extras(asset, payload)

    db.commit()
    db.refresh(asset)
    sync_asset_to_account(db, user_id, asset)
    db.commit()
    cleanup_duplicate_account_portfolio_records(db, user_id)
    db.refresh(asset)
    return asset

@router.delete("/assets/{id}")
def delete_asset(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    asset = db.query(Asset).filter(Asset.id == parsed_id, Asset.user_id == user_id).first()
    if not asset:
        raise HTTPException(status_code=404, detail="Asset not found")
    db.delete(asset)
    db.commit()
    return {"message": "Asset deleted successfully", "status": "success"}

@router.get("/liabilities", response_model=List[LiabilityResponse])
def list_liabilities(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    cleanup_duplicate_account_portfolio_records(db, user_id)
    ensure_all_account_portfolio_holdings(db, user_id)
    return db.query(Liability).filter(Liability.user_id == user_id).all()

@router.post("/liabilities", response_model=LiabilityResponse)
def create_liability(
    payload: LiabilityCreate,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    user_id = current_user["user_id"]
    try:
        clean_name = assert_unique_portfolio_name(db, user_id, payload.name)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    liability = Liability(
        user_id=user_id,
        name=clean_name,
        liability_type=payload.liability_type,
        outstanding_amount=payload.outstanding_amount,
        original_amount=payload.original_amount,
        interest_rate=payload.interest_rate,
        emi_amount=payload.emi_amount,
        tenure_months=payload.tenure_months,
        start_date=payload.start_date,
        due_date=payload.due_date,
        first_emi_date=payload.first_emi_date,
        lender_bank=payload.lender_bank,
        loan_account_no=_loan_number_for_storage(db, user_id, payload.loan_account_no),
        currency=payload.currency
    )
    apply_liability_extras(liability, payload.model_dump())
    db.add(liability)
    db.commit()
    db.refresh(liability)
    cleanup_duplicate_account_portfolio_records(db, user_id)
    db.refresh(liability)
    return liability

@router.put("/liabilities/{id}", response_model=LiabilityResponse)
def update_liability(
    id: str,
    payload: Dict[str, Any] = Body(...),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    liability = db.query(Liability).filter(Liability.id == parsed_id, Liability.user_id == user_id).first()
    if not liability:
        raise HTTPException(status_code=404, detail="Liability not found")

    if "name" in payload:
        try:
            liability.name = assert_unique_portfolio_name(
                db,
                user_id,
                str(payload["name"]),
                exclude_liability_id=liability.id,
            )
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc)) from exc
    if "liability_type" in payload:
        liability.liability_type = payload["liability_type"]
    if "outstanding_amount" in payload:
        liability.outstanding_amount = float(payload["outstanding_amount"])
    if "original_amount" in payload:
        liability.original_amount = float(payload["original_amount"])
    if "interest_rate" in payload:
        liability.interest_rate = float(payload["interest_rate"])
    if "emi_amount" in payload:
        liability.emi_amount = float(payload["emi_amount"])
    if "tenure_months" in payload:
        raw_tenure = payload["tenure_months"]
        liability.tenure_months = int(raw_tenure) if raw_tenure not in (None, "") else None
    if "start_date" in payload and payload["start_date"]:
        try:
            liability.start_date = date.fromisoformat(str(payload["start_date"]).split()[0])
        except Exception:
            pass
    if "due_date" in payload and payload["due_date"]:
        try:
            liability.due_date = date.fromisoformat(str(payload["due_date"]).split()[0])
        except Exception:
            pass
    if "first_emi_date" in payload and payload["first_emi_date"]:
        try:
            liability.first_emi_date = date.fromisoformat(str(payload["first_emi_date"]).split()[0])
        except Exception:
            pass
    if "lender_bank" in payload:
        liability.lender_bank = payload["lender_bank"]
    if "loan_account_no" in payload:
        liability.loan_account_no = _loan_number_for_storage(db, user_id, payload["loan_account_no"])
    apply_liability_extras(liability, payload)
    if "currency" in payload:
        liability.currency = payload["currency"]

    db.commit()
    db.refresh(liability)
    sync_liability_to_account(db, user_id, liability)
    db.commit()
    cleanup_duplicate_account_portfolio_records(db, user_id)
    db.refresh(liability)
    return liability


@router.delete("/liabilities/{id}")
def delete_liability_route(
    id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user_id = current_user["user_id"]
    try:
        parsed_id = uuid.UUID(str(id))
    except (ValueError, TypeError, AttributeError):
        parsed_id = id
    liability = db.query(Liability).filter(Liability.id == parsed_id, Liability.user_id == user_id).first()
    if not liability:
        raise HTTPException(status_code=404, detail="Liability not found")
    db.delete(liability)
    db.commit()
    return {"message": "Liability deleted successfully", "status": "success"}
