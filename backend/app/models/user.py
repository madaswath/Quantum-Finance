import uuid
from decimal import Decimal
from typing import Optional

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, JSON, Numeric, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.database import Base
from app.services.encryption import decrypt_data, encrypt_data


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    is_active = Column(Boolean, default=True, server_default="true", nullable=False)
    otp_code = Column(String(10), nullable=True)
    otp_expires_at = Column(DateTime(timezone=True), nullable=True)
    is_admin = Column(Boolean, default=False, server_default="false", nullable=False)

    transactions = relationship("Transaction", back_populates="user", cascade="all, delete-orphan")
    categorization_rules = relationship("CategorizationRule", back_populates="user", cascade="all, delete-orphan")
    profile = relationship("UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    subscription_payments = relationship("SubscriptionPayment", back_populates="user", cascade="all, delete-orphan")
    wallet_transactions = relationship("WalletTransaction", back_populates="user", cascade="all, delete-orphan")
    llm_usages = relationship("LLMUsage", back_populates="user", cascade="all, delete-orphan")
    support_tickets = relationship("SupportTicket", back_populates="user", cascade="all, delete-orphan")


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)

    _name = Column("name", Text, nullable=True)
    _income = Column("income", Text, nullable=True)

    age = Column(Integer, nullable=True)
    goals = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    is_deleted = Column(Boolean, default=False, nullable=False)
    deleted_at = Column(DateTime(timezone=True), nullable=True)
    is_premium = Column(Boolean, default=False, nullable=False)
    is_onboarded = Column(Boolean, default=False, nullable=False)

    subscription_tier = Column(String(50), default="Free", nullable=False)
    wallet_balance = Column(Numeric(12, 2), default=0.00, nullable=False)
    current_theme = Column(String(50), default="cyberpunk-slate", nullable=False)
    layout_density = Column(String(20), default="cozy", nullable=False)
    current_language = Column(String(10), default="en", nullable=False)
    category_budgets = Column(JSON, default=dict, nullable=True)
    starting_balances = Column(JSON, default=dict, nullable=True)
    accounts = Column(JSON, default=list, nullable=True)
    custom_categories = Column(JSON, default=dict, nullable=True)

    user = relationship("User", back_populates="profile")

    @property
    def name(self) -> Optional[str]:
        if self._name:
            return decrypt_data(self._name)
        return None

    @name.setter
    def name(self, value: Optional[str]):
        if value is not None:
            self._name = encrypt_data(str(value))
        else:
            self._name = None

    @property
    def income(self) -> Optional[Decimal]:
        if self._income:
            val = decrypt_data(self._income)
            try:
                return Decimal(val)
            except Exception:
                return None
        return None

    @income.setter
    def income(self, value: Optional[Decimal]):
        if value is not None:
            self._income = encrypt_data(str(value))
        else:
            self._income = None


class LLMUsage(Base):
    __tablename__ = "llm_usages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    model = Column(String(50), default="gemini-2.5-flash", nullable=False)
    prompt_tokens = Column(Integer, default=0, nullable=False)
    completion_tokens = Column(Integer, default=0, nullable=False)
    total_tokens = Column(Integer, default=0, nullable=False)
    cost = Column(Numeric(12, 6), default=0.0, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    user = relationship("User", back_populates="llm_usages")
