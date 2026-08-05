from typing import List

from fastapi import APIRouter, Depends

from app.dependencies import get_current_user, get_transaction_service
from app.models import User
from app.schemas.transaction import CategorizationRuleCreate, CategorizationRuleResponse
from app.services.transaction_service import TransactionService

router = APIRouter(prefix="/categorization-rules", tags=["Categorization Rules"])


@router.get("", response_model=List[CategorizationRuleResponse])
async def list_rules(
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    return await service.list_categorization_rules(current_user)


@router.post("", response_model=CategorizationRuleResponse, status_code=201)
async def create_rule(
    rule_data: CategorizationRuleCreate,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    return await service.create_categorization_rule(current_user, rule_data)


@router.delete("/{rule_id}", status_code=204)
async def delete_rule(
    rule_id: str,
    current_user: User = Depends(get_current_user),
    service: TransactionService = Depends(get_transaction_service),
):
    await service.delete_categorization_rule(current_user, rule_id)
