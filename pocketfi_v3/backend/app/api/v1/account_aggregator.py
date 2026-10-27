"""Account Aggregator (AA) API Router: Consents, Synchronisation, and Webhooks."""

from __future__ import annotations

from typing import Any, List, Optional
from fastapi import APIRouter, Depends, HTTPException, Header, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.services.account_aggregator.service import (
    get_aa_provider,
    initiate_user_consent,
    sync_consent_status,
    list_user_consents,
    revoke_user_consent,
    fetch_and_ingest_fi_data,
)

router = APIRouter(prefix="/account-aggregator", tags=["Account Aggregator"])


class ConsentInitiateRequest(BaseModel):
    vpa: str = Field(..., description="User's AA Virtual Private Address e.g. user@finvu")
    fip_ids: Optional[List[str]] = Field(default=None, description="List of Financial Information Providers")
    fi_types: Optional[List[str]] = Field(default=None, description="Financial Information Types")
    fetch_frequency: str = Field(default="DAILY", description="Fetch frequency (DAILY, WEEKLY, ONETIME)")


class FetchDataRequest(BaseModel):
    consent_id: str = Field(..., description="Approved AA Consent ID")


@router.post("/consent/initiate")
def initiate_consent_endpoint(
    req: ConsentInitiateRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return initiate_user_consent(
            db=db,
            user_id=current_user["user_id"],
            vpa=req.vpa,
            fip_ids=req.fip_ids,
            fi_types=req.fi_types,
            fetch_frequency=req.fetch_frequency,
        )
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/consent/status/{consent_handle}")
def get_consent_status_endpoint(
    consent_handle: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return sync_consent_status(
            db=db,
            user_id=current_user["user_id"],
            consent_handle=consent_handle,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.get("/consents")
def list_consents_endpoint(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {"consents": list_user_consents(db, current_user["user_id"])}


@router.post("/consent/revoke/{consent_id}")
def revoke_consent_endpoint(
    consent_id: str,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return revoke_user_consent(
            db=db,
            user_id=current_user["user_id"],
            consent_id=consent_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))


@router.post("/session/fetch")
def fetch_fi_data_endpoint(
    req: FetchDataRequest,
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    try:
        return fetch_and_ingest_fi_data(
            db=db,
            user_id=current_user["user_id"],
            consent_id=req.consent_id,
        )
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=status.HTTP_500_INTERNAL_SERVER_ERROR, detail=str(e))


@router.post("/webhook")
async def aa_webhook_endpoint(
    request: Request,
    x_aa_signature: Optional[str] = Header(None, alias="X-AA-Signature"),
    db: Session = Depends(get_db),
):
    raw_body = await request.body()
    provider = get_aa_provider()
    
    if not x_aa_signature or not provider.verify_webhook_signature(raw_body, x_aa_signature, ""):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid AA webhook signature")
    
    payload = await request.json()
    return {"status": "SUCCESS", "event_type": payload.get("event_type", "UNKNOWN")}
