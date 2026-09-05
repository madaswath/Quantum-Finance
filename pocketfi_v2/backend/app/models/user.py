from sqlalchemy import Column, String, Boolean, DateTime, Float, func, Text
from sqlalchemy.dialects.postgresql import UUID
import uuid
from app.core.database import Base

class Profile(Base):
    __tablename__ = "profiles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, unique=True, index=True)
    email = Column(String, nullable=False)
    name = Column(String, nullable=False)
    type = Column(String, nullable=False, default="personal")
    currency = Column(String, nullable=False, default="INR")
    is_admin = Column(Boolean, default=False)
    
    dob = Column(String, nullable=True)
    place = Column(String, nullable=True)
    occupation = Column(String, nullable=True)
    organisation = Column(String, nullable=True)
    monthly_take_home = Column(Float, nullable=True, default=350000.0)
    planned_retirement_age = Column(Float, nullable=True, default=60.0)
    status = Column(String, nullable=False, default="active") # active, suspended
    onboarding_completed = Column(Boolean, default=False)
    password_hash = Column(String, nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class SupportTicket(Base):
    __tablename__ = "support_tickets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    user_name = Column(String, nullable=False)
    user_email = Column(String, nullable=False)
    category = Column(String, nullable=False, default="General")
    subject = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    admin_response = Column(Text, nullable=True)
    status = Column(String, nullable=False, default="open") # open, replied, resolved
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class OTPVerification(Base):
    __tablename__ = "otp_verifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, nullable=False, index=True)
    username = Column(String, nullable=False)
    password_hash = Column(String, nullable=False)
    otp_code = Column(String, nullable=False)
    is_verified = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class DeletedEmail(Base):
    __tablename__ = "deleted_emails"

    email = Column(String, primary_key=True)
    deleted_at = Column(DateTime(timezone=True), server_default=func.now())


class SystemLog(Base):
    __tablename__ = "system_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=True)
    action = Column(String, nullable=False)
    details = Column(Text, nullable=True)
    ip_address = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
