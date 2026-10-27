import uuid

from sqlalchemy import Column, String, DateTime, Numeric, Text, Boolean, Integer, func
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base


class Payment(Base):
    __tablename__ = "payments"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    plan_id = Column(String, nullable=False)
    provider = Column(String, nullable=False, default="razorpay")
    provider_payment_id = Column(String, nullable=True, unique=True, index=True)
    razorpay_order_id = Column(String, nullable=True, unique=True, index=True)
    razorpay_payment_id = Column(String, nullable=True, unique=True, index=True)
    provider_txn_id = Column(String, nullable=False, unique=True, index=True)
    amount_inr = Column(Numeric(12, 2), nullable=False)
    credit_inr = Column(Numeric(12, 2), nullable=False, default=0)
    currency = Column(String, nullable=False, default="INR")
    status = Column(String, nullable=False, default="created")
    payment_method = Column(String, nullable=True)
    paid_at = Column(DateTime(timezone=True), nullable=True)
    raw_reference = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class UserEntitlement(Base):
    __tablename__ = "user_entitlements"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, unique=True, index=True)
    premium = Column(Boolean, nullable=False, default=False)
    premium_until = Column(DateTime(timezone=True), nullable=True)
    plan_code = Column(String, nullable=True)
    billing_cycle = Column(String, nullable=True)
    lifetime = Column(Boolean, nullable=False, default=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class AIUsageLog(Base):
    __tablename__ = "ai_usage_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=True, index=True)
    scope = Column(String, nullable=False, default="arthur_user")
    model = Column(String, nullable=True)
    prompt_tokens = Column(Integer, nullable=False, default=0)
    completion_tokens = Column(Integer, nullable=False, default=0)
    total_tokens = Column(Integer, nullable=False, default=0)
    estimated_cost_inr = Column(Numeric(12, 4), nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class BillingPricingConfig(Base):
    __tablename__ = "billing_pricing_config"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    wealth_monthly_inr = Column(Numeric(12, 2), nullable=True)
    wealth_annual_inr = Column(Numeric(12, 2), nullable=True)
    founder_annual_inr = Column(Numeric(12, 2), nullable=True)
    founder_lifetime_inr = Column(Numeric(12, 2), nullable=True)
    razorpay_plan_monthly_id = Column(String, nullable=True)
    razorpay_plan_annual_id = Column(String, nullable=True)
    updated_by = Column(String, nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class UserPricingOverride(Base):
    __tablename__ = "user_pricing_overrides"

    user_id = Column(String, primary_key=True, index=True)
    wealth_monthly_inr = Column(Numeric(12, 2), nullable=True)
    wealth_annual_inr = Column(Numeric(12, 2), nullable=True)
    founder_annual_inr = Column(Numeric(12, 2), nullable=True)
    founder_lifetime_inr = Column(Numeric(12, 2), nullable=True)
    note = Column(Text, nullable=True)
    updated_by = Column(String, nullable=True)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ProcessedWebhookEvent(Base):
    __tablename__ = "processed_webhook_events"

    event_id = Column(String, primary_key=True, index=True)
    provider = Column(String, nullable=False, default="razorpay")
    event_type = Column(String, nullable=False)
    status = Column(String, nullable=False, default="processed")  # processed, ignored, failed
    payload = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

