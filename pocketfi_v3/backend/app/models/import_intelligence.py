"""Import intelligence — user-scoped format templates (no raw transaction data)."""

from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Column, DateTime, String, Text, UniqueConstraint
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
