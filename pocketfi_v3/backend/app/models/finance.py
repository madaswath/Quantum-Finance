import uuid
from datetime import datetime, date
from sqlalchemy import Column, String, Numeric, DateTime, Boolean, ForeignKey, Text, Date, Index, Integer, text, UniqueConstraint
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
    sync_source = Column(String, nullable=False, default="manual")
    aa_consent_id = Column(String, nullable=True)
    last_synced_at = Column(DateTime(timezone=True), nullable=True)
    needs_reauth = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

class Transaction(Base):
    __tablename__ = "transactions"
    __table_args__ = (
        Index(
            "uq_transactions_user_idempotency_key",
            "user_id",
            "idempotency_key",
            unique=True,
            postgresql_where=text("idempotency_key IS NOT NULL"),
        ),
        Index("ix_transactions_user_id_transaction_date", "user_id", "transaction_date"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="CASCADE"), nullable=True)
    to_account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="CASCADE"), nullable=True)
    amount = Column(Numeric(15, 2), nullable=False)
    type = Column(String, nullable=False)  # income, expense, transfer
    transaction_nature = Column(String, nullable=True, index=True)  # INCOME, EXPENSE, INTERNAL_TRANSFER, ...
    transfer_group_id = Column(UUID(as_uuid=True), nullable=True, index=True)
    category = Column(String, nullable=False, default="General")
    subcategory = Column(String, nullable=True)
    merchant = Column(String, nullable=True)
    description = Column(Text, nullable=True)
    transaction_date = Column(Date, nullable=False, server_default=func.current_date())
    source = Column(String, nullable=False, default="manual")
    external_id = Column(String, nullable=True)
    status = Column(String, nullable=False, default="posted")
    dedupe_hash = Column(String, nullable=True, index=True)
    idempotency_key = Column(String, nullable=True, index=True)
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
    isin = Column(String, nullable=True, index=True)
    scheme_code = Column(String, nullable=True, index=True)
    symbol = Column(String, nullable=True, index=True)
    units = Column(Numeric(15, 4), nullable=True)
    maturity_date = Column(Date, nullable=True)
    tenure_months = Column(Integer, nullable=True)
    installment_amount = Column(Numeric(15, 2), nullable=True)
    installment_day = Column(Integer, nullable=True)
    payout_type = Column(String, nullable=True)
    folio = Column(String, nullable=True)
    weight_grams = Column(Numeric(12, 3), nullable=True)
    purity = Column(String, nullable=True)
    tier = Column(String, nullable=True)
    annual_contribution = Column(Numeric(15, 2), nullable=True)
    maturity_year = Column(Integer, nullable=True)
    lock_in_end = Column(Date, nullable=True)
    city = Column(String, nullable=True)
    counterparty = Column(String, nullable=True)
    employee_share = Column(Numeric(15, 2), nullable=True)
    employer_share = Column(Numeric(15, 2), nullable=True)
    currency = Column(String, nullable=False, default="INR")
    value_recorded_on = Column(Date, nullable=True)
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
    tenure_months = Column(Integer, nullable=True)
    start_date = Column(Date, nullable=True)
    due_date = Column(Date, nullable=True)
    first_emi_date = Column(Date, nullable=True)
    lender_bank = Column(String, nullable=True)
    loan_account_no = Column(String, nullable=True)
    credit_limit = Column(Numeric(15, 2), nullable=True)
    billing_day = Column(Integer, nullable=True)
    payment_due_day = Column(Integer, nullable=True)
    statement_amount = Column(Numeric(15, 2), nullable=True)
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
    __table_args__ = (Index("ix_notifications_user_status_type", "user_id", "status", "type"),)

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


class LedgerAuditEvent(Base):
    __tablename__ = "ledger_audit_events"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    entity_type = Column(String, nullable=False)  # transaction, account, asset, liability
    entity_id = Column(UUID(as_uuid=True), nullable=True)
    action = Column(String, nullable=False)  # create, update, delete, reconcile
    actor = Column(String, nullable=False, default="user")
    source = Column(String, nullable=False, default="manual")  # manual, sms_sync, statement_import, reconciliation
    payload = Column(Text, nullable=True)  # JSON serialized metadata or diff
    ip_address = Column(String, nullable=True)
    user_agent = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class BackgroundJob(Base):
    __tablename__ = "background_jobs"
    __table_args__ = (Index("ix_background_jobs_status_created_at", "status", "created_at"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=True, index=True)
    job_type = Column(String, nullable=False)  # sms_batch_parse, statement_import, weekly_recap, monte_carlo_fire, reconciliation
    status = Column(String, nullable=False, default="queued")  # queued, running, completed, failed, cancelled, dead_letter
    idempotency_key = Column(String, nullable=True, unique=True, index=True)
    payload = Column(Text, nullable=True)
    result = Column(Text, nullable=True)
    error = Column(Text, nullable=True)
    attempts = Column(Numeric(3, 0), nullable=False, default=0)
    max_attempts = Column(Numeric(3, 0), nullable=False, default=3)
    progress = Column(Numeric(5, 2), nullable=False, default=0.00)
    scheduled_at = Column(DateTime(timezone=True), nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    last_heartbeat = Column(DateTime(timezone=True), nullable=True)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class DailyReminderBatchRun(Base):
    """One row per IST calendar day — primary key prevents duplicate email batch runs."""

    __tablename__ = "daily_reminder_batch_runs"

    run_date = Column(Date, primary_key=True)
    started_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)
    emails_sent = Column(Numeric(10, 0), nullable=False, default=0)


class DailyReminderDelivery(Base):
    """Per-user daily reminder delivery audit (email / in_app)."""

    __tablename__ = "daily_reminder_deliveries"
    __table_args__ = (
        UniqueConstraint("user_id", "reminder_date", "channel", name="uq_daily_reminder_delivery"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    reminder_date = Column(Date, nullable=False)
    channel = Column(String, nullable=False)
    status = Column(String, nullable=False, default="pending")
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class EmailOutbox(Base):
    """Durable transactional email queue — processed by the background worker."""

    __tablename__ = "email_outbox"
    __table_args__ = (
        Index("ix_email_outbox_status_created", "status", "created_at"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    to_email = Column(String, nullable=False)
    subject = Column(String, nullable=False)
    body_text = Column(Text, nullable=False)
    body_html = Column(Text, nullable=True)
    idempotency_key = Column(String, nullable=True, unique=True)
    status = Column(String, nullable=False, default="queued")
    attempts = Column(Numeric(5, 0), nullable=False, default=0)
    last_error = Column(Text, nullable=True)
    leased_until = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    sent_at = Column(DateTime(timezone=True), nullable=True)


