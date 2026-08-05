from datetime import datetime
from decimal import Decimal
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import Field

from app.schemas.common import CamelModel


class TransactionBase(CamelModel):
    period: datetime
    account_source: str = Field(..., description="Cash, HDFC Card, or ICICI")
    category: str = Field(..., description="e.g. 🍜 Food, 🪑 Household")
    subcategory: Optional[str] = None
    note: Optional[str] = None
    amount: Decimal = Field(..., max_digits=12, decimal_places=2)
    flow_direction: Literal["Income", "Exp.", "Transfer"]
    transaction_type: Optional[str] = None


class TransactionCreate(TransactionBase):
    pass


class TransactionResponse(TransactionBase):
    id: UUID
    user_id: UUID
    created_at: datetime


class BatchTransactionRequest(CamelModel):
    transactions: List[TransactionCreate]


class BatchDeleteRequest(CamelModel):
    ids: List[str]


class BatchUpdateRequest(CamelModel):
    ids: List[str]
    account_source: Optional[str] = None
    category: Optional[str] = None
    subcategory: Optional[str] = None
    flow_direction: Optional[str] = None


class SMSParseRequest(CamelModel):
    text: str


class CategorizationRuleCreate(CamelModel):
    keyword: str
    category: str


class CategorizationRuleResponse(CamelModel):
    id: UUID
    user_id: UUID
    keyword: str
    category: str
    created_at: datetime
