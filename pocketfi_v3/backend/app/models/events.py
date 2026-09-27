"""Domain outbox events and Arthur AI audit records."""

from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.sql import func

from app.core.database import Base


class DomainOutboxEvent(Base):
    __tablename__ = "domain_outbox_events"
    __table_args__ = (Index("ix_domain_outbox_status_available_at", "status", "available_at"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=True, index=True)
    event_type = Column(String, nullable=False, index=True)
    payload = Column(Text, nullable=False, default="{}")
    status = Column(String, nullable=False, default="pending", index=True)
    attempts = Column(Integer, nullable=False, default=0)
    available_at = Column(DateTime(timezone=True), server_default=func.now())
    processed_at = Column(DateTime(timezone=True), nullable=True)
    last_error = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class DomainOutboxConsumerReceipt(Base):
    """Idempotent outbox consumer completion — safe replays after worker crash."""

    __tablename__ = "domain_outbox_consumer_receipts"
    __table_args__ = (UniqueConstraint("event_id", "consumer", name="uq_outbox_consumer_receipt"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_id = Column(UUID(as_uuid=True), ForeignKey("domain_outbox_events.id", ondelete="CASCADE"), nullable=False, index=True)
    consumer = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now())


class ArthurAIAuditLog(Base):
    __tablename__ = "arthur_ai_audit_logs"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(String, nullable=True, index=True)
    provider = Column(String, nullable=False)
    model = Column(String, nullable=True)
    purpose = Column(String, nullable=False, default="arthur_chat")
    context_categories = Column(Text, nullable=True)
    prompt_tokens = Column(Integer, nullable=False, default=0)
    completion_tokens = Column(Integer, nullable=False, default=0)
    latency_ms = Column(Integer, nullable=True)
    result_status = Column(String, nullable=False, default="success")
    fallback_used = Column(Boolean, nullable=False, default=False)
    proposal_generated = Column(Boolean, nullable=False, default=False)
    response_type = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
