from datetime import datetime
from decimal import Decimal
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import AliasGenerator, BaseModel, EmailStr, Field
from pydantic.alias_generators import to_camel


class MilestoneSchema(BaseModel):
    target: str
    amount: Decimal
    timeline: str
    priority: Optional[float] = 1.0
    years_left: Optional[float] = 1.0
    amount_required_today: Optional[Decimal] = Decimal("0.0")
    amount_available_today: Optional[Decimal] = Decimal("0.0")
    inflation: Optional[Decimal] = Decimal("0.05")
    step_up: Optional[Decimal] = Decimal("0.05")
    sip_required: Optional[Decimal] = Decimal("0.0")


class CamelModel(BaseModel):
    model_config = {
        "alias_generator": AliasGenerator(
            validation_alias=to_camel,
            serialization_alias=to_camel,
        ),
        "populate_by_name": True,
        "from_attributes": True,
    }
