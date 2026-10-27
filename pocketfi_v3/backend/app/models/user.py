import sqlalchemy as sa
from sqlalchemy import Column, String, Boolean, DateTime, Float, func, Text, Integer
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
    plan_tier = Column(String, nullable=False, default="free")
    founder_member = Column(Boolean, default=False)
    onboarding_completed_at = Column(DateTime(timezone=True), nullable=True)
    onboarding_state = Column(Text, nullable=True)
    notification_preferences = Column(Text, nullable=True)
    privacy_preferences = Column(Text, nullable=True)
    token_version = Column(Integer, nullable=False, default=1, server_default="1")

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
    otp_used_at = Column(DateTime(timezone=True), nullable=True)
    verify_fail_count = Column(Integer, nullable=False, default=0, server_default="0")
    last_sent_at = Column(DateTime(timezone=True), nullable=True)
    otp_purpose = Column(String, nullable=False, default="signup", server_default="signup")
    privacy_policy_accepted = Column(Boolean, nullable=False, default=False, server_default="false")
    data_sharing_accepted = Column(Boolean, nullable=False, default=False, server_default="false")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class AuthLoginLockout(Base):
    __tablename__ = "auth_login_lockouts"

    email = Column(String, primary_key=True)
    failed_attempts = Column(Integer, nullable=False, default=0, server_default="0")
    locked_until = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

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


class UserSubscription(Base):
    __tablename__ = "user_subscriptions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, unique=True, index=True)
    plan_tier = Column(String, nullable=False, default="free")
    billing_cycle = Column(String, nullable=True)
    status = Column(String, nullable=False, default="active")
    provider = Column(String, nullable=True, default="manual")
    razorpay_subscription_id = Column(String, nullable=True)
    razorpay_customer_id = Column(String, nullable=True)
    provider_subscription_id = Column(String, nullable=True)
    cancel_at_period_end = Column(Boolean, default=False)
    current_period_start = Column(DateTime(timezone=True), nullable=True)
    current_period_end = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
