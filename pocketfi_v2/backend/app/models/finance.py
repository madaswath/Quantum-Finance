import uuid
from datetime import datetime, date
from sqlalchemy import Column, String, Numeric, DateTime, Boolean, ForeignKey, Text, Date
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func
from app.core.database import Base

class Account(Base):
    __tablename__ = "accounts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    type = Column(String, nullable=False)  # bank, credit_card, cash, wallet, broker, other
    balance = Column(Numeric(15, 2), nullable=False, default=0.00)
    opening_balance = Column(Numeric(15, 2), default=0.00)
    balance_as_of = Column(Date, nullable=True)
    currency = Column(String, nullable=False, default="INR")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="CASCADE"), nullable=True)
    to_account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="CASCADE"), nullable=True)
    amount = Column(Numeric(15, 2), nullable=False)
    type = Column(String, nullable=False)  # income, expense, transfer
    category = Column(String, nullable=False, default="General")
    subcategory = Column(String, nullable=True)
    merchant = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    transaction_date = Column(Date, nullable=False, server_default=func.current_date())
    parsed_from_sms = Column(Boolean, default=False)
    raw_sms = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Asset(Base):
    __tablename__ = "assets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    asset_class = Column(String, nullable=False)
    current_value = Column(Numeric(15, 2), nullable=False, default=0.00)
    invested_value = Column(Numeric(15, 2), nullable=False, default=0.00)
    interest_rate = Column(Numeric(5, 2), nullable=True, default=0.00)
    start_date = Column(Date, nullable=True)
    accrued_interest = Column(Numeric(15, 2), nullable=True, default=0.00)
    held_in_account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="SET NULL"), nullable=True)
    units = Column(Numeric(15, 4), nullable=True)
    currency = Column(String, nullable=False, default="INR")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Liability(Base):
    __tablename__ = "liabilities"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    name = Column(String, nullable=False)
    liability_type = Column(String, nullable=False)
    outstanding_amount = Column(Numeric(15, 2), nullable=False, default=0.00)
    original_amount = Column(Numeric(15, 2), nullable=False, default=0.00)
    interest_rate = Column(Numeric(5, 2), nullable=False, default=0.00)
    emi_amount = Column(Numeric(15, 2), nullable=True, default=0.00)
    start_date = Column(Date, nullable=True)
    due_date = Column(Date, nullable=True)
    first_emi_date = Column(Date, nullable=True)
    lender_bank = Column(String, nullable=True)
    loan_account_no = Column(String, nullable=True)
    currency = Column(String, nullable=False, default="INR")
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Goal(Base):
    __tablename__ = "goals"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    title = Column(String, nullable=False)
    target_amount = Column(Numeric(15, 2), nullable=False)
    current_amount = Column(Numeric(15, 2), nullable=False, default=0.00)
    target_year = Column(Numeric(4, 0), nullable=False)
    inflation_rate = Column(Numeric(5, 2), default=6.00)
    monthly_sip = Column(Numeric(15, 2), default=0.00)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Budget(Base):
    __tablename__ = "budgets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    category = Column(String, nullable=False)
    allocated_amount = Column(Numeric(15, 2), nullable=False, default=0.00)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class RecurringEntry(Base):
    __tablename__ = "recurring_entries"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    type = Column(String, nullable=False)
    title = Column(String, nullable=False)
    amount = Column(Numeric(15, 2), nullable=False)
    category = Column(String, nullable=False, default="General")
    frequency = Column(String, nullable=False, default="monthly")
    next_due_date = Column(Date, nullable=False)
    account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class CustomCategory(Base):
    __tablename__ = "custom_categories"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    type = Column(String, nullable=False)
    main_category = Column(String, nullable=False)
    subcategory = Column(String, nullable=True)
    color = Column(String, nullable=True, default="#22d3ee")
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class TaxonomyOverride(Base):
    __tablename__ = "taxonomy_overrides"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    category_type = Column(String, nullable=False)  # expense | income
    main_key = Column(String, nullable=False)
    subcategory = Column(String, nullable=True)
    operation = Column(String, nullable=False)  # hide | rename | add
    value = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class BudgetRule(Base):
    __tablename__ = "budget_rules"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    type = Column(String, nullable=False)
    category = Column(String, nullable=False)
    reason = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String, nullable=False, default="duplicate_review")
    transaction_id = Column(UUID(as_uuid=True), ForeignKey("transactions.id", ondelete="CASCADE"), nullable=True)
    status = Column(String, nullable=False, default="pending")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class NetWorthSnapshot(Base):
    __tablename__ = "net_worth_snapshots"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    snapshot_date = Column(Date, nullable=False)
    total_assets = Column(Numeric(15, 2), nullable=False, default=0.00)
    total_liabilities = Column(Numeric(15, 2), nullable=False, default=0.00)
    net_worth = Column(Numeric(15, 2), nullable=False, default=0.00)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class UsageCounter(Base):
    __tablename__ = "usage_counters"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    metric = Column(String, nullable=False)
    period_key = Column(String, nullable=False)
    used_count = Column(Numeric(10, 0), nullable=False, default=0)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())
