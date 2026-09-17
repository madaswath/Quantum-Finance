import math

from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional
from datetime import datetime
from uuid import UUID

MAX_MONTHLY_TAKE_HOME = 100_000_000.0  # ₹10 Cr / month sanity cap

class ProfileBase(BaseModel):
    name: str
    email: str
    type: str = "personal"
    currency: str = "INR"
    dob: Optional[str] = None
    place: Optional[str] = None
    occupation: Optional[str] = None
    organisation: Optional[str] = None
    monthly_take_home: Optional[float] = 350000.0
    planned_retirement_age: Optional[float] = 60.0
    status: Optional[str] = "active"
    onboarding_completed: Optional[bool] = False

class ProfileCreate(ProfileBase):
    user_id: str

class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    dob: Optional[str] = None
    place: Optional[str] = None
    occupation: Optional[str] = None
    organisation: Optional[str] = None
    monthly_take_home: Optional[float] = None
    planned_retirement_age: Optional[float] = None
    onboarding_completed: Optional[bool] = None

    @field_validator("monthly_take_home")
    @classmethod
    def validate_monthly_take_home(cls, value: Optional[float]) -> Optional[float]:
        if value is None:
            return value
        if not math.isfinite(value):
            raise ValueError("Enter a valid monthly inflow amount.")
        if value <= 0:
            raise ValueError("Amount must be greater than 0.")
        if value > MAX_MONTHLY_TAKE_HOME:
            raise ValueError("Monthly inflow exceeds the allowed maximum.")
        return round(float(value), 2)

    @field_validator("planned_retirement_age")
    @classmethod
    def validate_planned_retirement_age(cls, value: Optional[float]) -> Optional[float]:
        if value is None:
            return value
        if not math.isfinite(value):
            raise ValueError("Enter a valid retirement age.")
        age = int(round(float(value)))
        if age < 35 or age > 75:
            raise ValueError("Planned retirement age must be between 35 and 75.")
        return float(age)


class OnboardingStateUpdate(BaseModel):
    current_step: Optional[int] = None
    steps_completed: Optional[dict[str, bool]] = None
    primary_goal: Optional[str] = None

class ProfileResponse(ProfileBase):
    id: UUID
    user_id: str
    is_admin: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)

class SystemHealthResponse(BaseModel):
    status: str
    database_connected: bool
    db_latency_ms: float
    total_users: int
    active_connections: int
    server_time: datetime

    model_config = ConfigDict(from_attributes=True)
