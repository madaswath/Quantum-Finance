"""Account Aggregator (AA) data models: Consents, Data Sessions, and Transaction Provenance."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String, Text
from sqlalchemy.orm import declarative_base

from app.core.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _uuid() -> str:
    return str(uuid.uuid4())


class AAConsentHandle(Base):
    __tablename__ = "aa_consent_handles"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(128), nullable=False, index=True)
    consent_handle = Column(String(128), unique=True, nullable=False, index=True)
    consent_id = Column(String(128), nullable=True, index=True)
    status = Column(String(32), nullable=False, default="PENDING", index=True)  # PENDING, ACTIVE, REJECTED, REVOKED, EXPIRED
    fip_ids = Column(String(256), nullable=False, default="HDFC_BANK,ICICI_BANK,SBI")
    fi_types = Column(String(256), nullable=False, default="DEPOSIT,TERM_DEPOSIT,MUTUAL_FUNDS")
    fetch_frequency = Column(String(32), nullable=False, default="DAILY")
    data_filter_from = Column(DateTime(timezone=True), nullable=True)
    data_filter_to = Column(DateTime(timezone=True), nullable=True)
    consent_expiry = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
    updated_at = Column(DateTime(timezone=True), default=_now, onupdate=_now, nullable=False)


class AADataSession(Base):
    __tablename__ = "aa_data_sessions"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(128), nullable=False, index=True)
    consent_id = Column(String(128), nullable=False, index=True)
    session_id = Column(String(128), unique=True, nullable=False, index=True)
    status = Column(String(32), nullable=False, default="INITIATED", index=True)  # INITIATED, FETCHED, PROCESSED, FAILED
    records_count = Column(Integer, default=0, nullable=False)
    error_message = Column(Text, nullable=True)
    fetched_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)


class AATransactionProvenance(Base):
    __tablename__ = "aa_transaction_provenances"

    id = Column(String(36), primary_key=True, default=_uuid)
    user_id = Column(String(128), nullable=False, index=True)
    transaction_id = Column(String(128), nullable=False, index=True)
    aa_session_id = Column(String(128), nullable=False, index=True)
    fip_id = Column(String(64), nullable=False)
    account_masked_number = Column(String(32), nullable=False)
    fi_type = Column(String(32), nullable=False, default="DEPOSIT")
    source_reference_id = Column(String(128), unique=True, nullable=False, index=True)  # Bank reference for deduplication
    created_at = Column(DateTime(timezone=True), default=_now, nullable=False)
