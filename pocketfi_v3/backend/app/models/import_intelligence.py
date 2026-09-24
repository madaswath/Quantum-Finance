"""Import intelligence — user-scoped format templates (no raw transaction data)."""

from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, Integer, Numeric, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func

from app.core.database import Base


class ImportFormatTemplate(Base):
    __tablename__ = "import_format_templates"
    __table_args__ = (
        UniqueConstraint("user_id", "header_signature", name="uq_import_format_templates_user_signature"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    display_name = Column(String, nullable=True)
    header_signature = Column(String, nullable=False, index=True)
    header_labels_json = Column(Text, nullable=False)  # sanitized header names in order
    institution = Column(String, nullable=True)
    document_type = Column(String, nullable=False, default="bank_transactions")
    column_mapping_json = Column(Text, nullable=False)  # index → semantic, no cell values
    parser_version = Column(String, nullable=False, default="1")
    date_format_hint = Column(String, nullable=True)
    amount_representation = Column(String, nullable=True)  # debit_credit | signed_amount
    enabled = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TransferGroup(Base):
    """Links two legs of the same user's internal money movement."""

    __tablename__ = "transfer_groups"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    amount = Column(Numeric(15, 2), nullable=False)
    match_quality = Column(String, nullable=False, default="EXACT_TRANSFER_MATCH")
    reference = Column(String, nullable=True)
    status = Column(String, nullable=False, default="matched")  # matched | pending_one_sided
    idempotency_key = Column(String, nullable=True, unique=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ImportCategorizationRule(Base):
    """Explicit user pattern → taxonomy category/subcategory (import)."""

    __tablename__ = "import_categorization_rules"
    __table_args__ = (
        UniqueConstraint(
            "user_id",
            "pattern",
            "category_key",
            "subcategory",
            name="uq_import_categorization_rules_user_pattern_pair",
        ),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    pattern = Column(String, nullable=False)
    match_type = Column(String, nullable=False, default="contains")
    match_field = Column(String, nullable=False, default="merchant")
    category_type = Column(String, nullable=False, default="expense")
    category_key = Column(String, nullable=False)
    subcategory = Column(String, nullable=False)
    transaction_nature = Column(String, nullable=True)
    source = Column(String, nullable=False, default="manual")
    priority = Column(Integer, nullable=False, default=0)
    enabled = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class ImportMerchantRule(Base):
    """User-defined merchant/narration pattern → category (import only)."""

    __tablename__ = "import_merchant_rules"
    __table_args__ = (
        UniqueConstraint("user_id", "pattern", "category", name="uq_import_merchant_rules_user_pattern_cat"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    pattern = Column(String, nullable=False)
    match_type = Column(String, nullable=False, default="contains")  # contains | exact
    match_field = Column(String, nullable=False, default="merchant")  # merchant | narration
    category = Column(String, nullable=False)
    subcategory = Column(String, nullable=True)
    merchant_label = Column(String, nullable=True)
    priority = Column(Integer, nullable=False, default=0)
    enabled = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TransactionDraft(Base):
    """Review queue for uncertain import preview rows before/alongside ledger commit."""

    __tablename__ = "transaction_drafts"
    __table_args__ = (
        UniqueConstraint("user_id", "fingerprint", "status", name="uq_transaction_drafts_user_fp_status"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=False, index=True)
    source = Column(String, nullable=False, default="import_preview")
    status = Column(String, nullable=False, default="pending")  # pending | committed | dismissed
    fingerprint = Column(String, nullable=False, index=True)
    payload_json = Column(Text, nullable=False)
    review_reasons_json = Column(Text, nullable=False, default="[]")
    transaction_id = Column(UUID(as_uuid=True), ForeignKey("transactions.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())


class TransferGroupMember(Base):
    __tablename__ = "transfer_group_members"
    __table_args__ = (
        UniqueConstraint("transfer_group_id", "leg_role", name="uq_transfer_group_leg_role"),
        UniqueConstraint("transaction_id", name="uq_transfer_group_member_transaction"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    transfer_group_id = Column(UUID(as_uuid=True), ForeignKey("transfer_groups.id", ondelete="CASCADE"), nullable=False, index=True)
    transaction_id = Column(UUID(as_uuid=True), ForeignKey("transactions.id", ondelete="CASCADE"), nullable=True, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False)
    leg_role = Column(String, nullable=False)  # out | in
    posting_date = Column(Date, nullable=True)
    preview_row_key = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
