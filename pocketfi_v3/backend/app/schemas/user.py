from pydantic import BaseModel, ConfigDict
from typing import Optional
from datetime import datetime
from uuid import UUID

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
