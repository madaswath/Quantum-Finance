from typing import List

from fastapi import APIRouter, Depends, HTTPException, status

from app.dependencies import get_current_user, get_transaction_service
from app.models import User
from app.schemas.transaction import (
    BatchDeleteRequest,
    BatchTransactionRequest,
    BatchUpdateRequest,
    SMSParseRequest,
    TransactionCreate,
    TransactionResponse,
)
from app.services.transaction_service import TransactionService

router = APIRouter(prefix="/transactions", tags=["Transactions Ledger"])


@router.get("", response_model=List[TransactionResponse])
async def list_transactions(
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    return await service.list_transactions(current_user)


@router.post("", response_model=TransactionResponse, status_code=status.HTTP_201_CREATED)
async def create_transaction(
    tx_data: TransactionCreate,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    return await service.create_transaction(current_user, tx_data)


@router.put("/{tx_id}", response_model=TransactionResponse)
async def update_transaction(
    tx_id: str,
    tx_data: TransactionCreate,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    return await service.update_transaction(current_user, tx_id, tx_data)


@router.delete("/{tx_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_transaction(
    tx_id: str,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    await service.delete_transaction(current_user, tx_id)


@router.post("/batch", response_model=List[TransactionResponse], status_code=status.HTTP_201_CREATED)
async def upload_batch_ledger(
    payload: BatchTransactionRequest,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    return await service.upload_batch_ledger(current_user, payload)


@router.post("/parse-sms")
async def parse_sms_string(
    payload: SMSParseRequest,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    try:
        return await service.parse_sms(current_user, payload.text)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"SMS string parsing failed: {str(e)}")


@router.get("/metrics/burn-rates")
async def get_burn_rates(
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    return await service.get_burn_rates(current_user)


@router.post("/batch-delete", status_code=status.HTTP_204_NO_CONTENT)
async def delete_batch_ledger(
    payload: BatchDeleteRequest,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    await service.delete_batch_ledger(current_user, payload)


@router.post("/batch-update", status_code=status.HTTP_204_NO_CONTENT)
async def update_batch_ledger(
    payload: BatchUpdateRequest,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    await service.update_batch_ledger(current_user, payload)
