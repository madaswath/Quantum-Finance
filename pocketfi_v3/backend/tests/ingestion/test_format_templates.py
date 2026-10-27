"""Stage 4 — format templates and manual column validation."""

from __future__ import annotations

import json

import pytest
from sqlalchemy.orm import Session

from tests.conftest import _postgres_reachable

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for template DB tests")

from app.models.import_intelligence import ImportFormatTemplate
from app.services.ingestion.column_map import resolve_column_mapping
from app.services.ingestion.column_semantics import ColumnSemantic
from app.services.ingestion.format_template_service import (
    header_signature,
    load_template_column_entries,
    sanitized_header_labels,
    upsert_format_template,
    validate_column_map,
)


def test_manual_mapping_validation_success():
    headers = ["Booking", "Operation", "Movement", "Sign"]
    errors = validate_column_map(headers, {"0": "DATE", "2": "AMOUNT"})
    assert errors == []


def test_missing_required_date():
    headers = ["A", "B"]
    errors = validate_column_map(headers, {"0": "AMOUNT"})
    assert any("DATE" in e for e in errors)


def test_duplicate_semantic_mapping():
    headers = ["Date", "AltDate", "Amount"]
    errors = validate_column_map(headers, {"0": "DATE", "1": "DATE", "2": "AMOUNT"})
    assert any("duplicate" in e.lower() for e in errors)


def test_template_contains_no_transaction_values(db: Session, seed_profile):
    user_id = seed_profile.user_id
    headers = ["Booking", "Operation", "Movement"]
    upsert_format_template(
        db,
        user_id=user_id,
        headers=headers,
        column_map={"0": "DATE", "2": "AMOUNT"},
        institution=None,
        document_type="bank_transactions",
    )
    row = db.query(ImportFormatTemplate).filter(ImportFormatTemplate.user_id == user_id).one()
    mapping = json.loads(row.column_mapping_json)
    labels = json.loads(row.header_labels_json)
    assert set(mapping.values()) == {"DATE", "AMOUNT"}
    assert labels == sanitized_header_labels(headers)
    assert "250" not in row.column_mapping_json
    assert "SWIGGY" not in row.header_labels_json


def test_remembered_format_reused(db: Session, seed_profile):
    user_id = seed_profile.user_id
    headers = ["Booking", "Operation", "Movement"]
    upsert_format_template(
        db,
        user_id=user_id,
        headers=headers,
        column_map={"0": "DATE", "2": "AMOUNT"},
        institution=None,
        document_type="bank_transactions",
    )
    entries = load_template_column_entries(
        db,
        user_id=user_id,
        headers=headers,
        institution=None,
        document_type="bank_transactions",
    )
    assert entries is not None
    result = resolve_column_mapping(
        headers=headers,
        user_id=user_id,
        db=db,
        document_type="bank_transactions",
    )
    assert result.format_template_used is True
    assert result.index_for(ColumnSemantic.DATE) == 0


def test_changed_header_invalidates_template(db: Session, seed_profile):
    user_id = seed_profile.user_id
    headers = ["Booking", "Operation", "Movement"]
    upsert_format_template(
        db,
        user_id=user_id,
        headers=headers,
        column_map={"0": "DATE", "2": "AMOUNT"},
        institution=None,
        document_type="bank_transactions",
    )
    changed = ["Booking", "Operation", "Amount"]
    assert header_signature(headers) != header_signature(changed)
    entries = load_template_column_entries(
        db,
        user_id=user_id,
        headers=changed,
        institution=None,
        document_type="bank_transactions",
    )
    assert entries is None


def test_user_a_template_unavailable_to_user_b(db: Session, seed_profile):
    user_a = seed_profile.user_id
    headers = ["Booking", "Operation", "Movement"]
    upsert_format_template(
        db,
        user_id=user_a,
        headers=headers,
        column_map={"0": "DATE", "2": "AMOUNT"},
        institution=None,
        document_type="bank_transactions",
    )
    from app.models.user import Profile
    from tests.conftest import create_test_profile

    other = create_test_profile(db, email="other-user-b@pocketfi.test")
    entries = load_template_column_entries(
        db,
        user_id=other.user_id,
        headers=headers,
        institution=None,
        document_type="bank_transactions",
    )
    assert entries is None
