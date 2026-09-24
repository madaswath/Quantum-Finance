"""Stage 8 — merchant normalization and category assignment."""

from __future__ import annotations

import pytest
from sqlalchemy.orm import Session

from app.services.ingestion.category_engine import resolve_import_category
from app.services.ingestion.merchant_normalize import normalize_import_merchant
from app.services.ingestion.merchant_rule_service import upsert_merchant_rule
from app.services.ingestion.transaction_nature import TransactionNature
from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for import merchant rule DB tests",
)


def test_upi_merchant_normalization():
    norm = normalize_import_merchant("UPI-SWIGGY-BANGALORE@paytm-123456")
    assert norm.merchant == "Swiggy"
    assert norm.confidence == "HIGH"


def test_pos_merchant_normalization():
    norm = normalize_import_merchant("POS AMAZON PAY INDIA PVT LTD")
    assert "Amazon" in norm.merchant


def test_deterministic_category_from_merchant():
    from app.services.ingestion.deterministic_category import assign_category_deterministic

    assignment = assign_category_deterministic(text="Swiggy", tx_type="expense")
    assert assignment.category == "Food & Dining"


@requires_postgres
def test_transfer_skips_category_assignment(db: Session, seed_profile):
    user_id = seed_profile.user_id
    norm, assignment, _tax, cat, _sub = resolve_import_category(
        db,
        user_id=user_id,
        narration="NEFT TO SBI",
        nature=TransactionNature.INTERNAL_TRANSFER,
        raw_category="",
        raw_subcategory="",
        source="HDFC",
        known_account_names={"HDFC", "SBI"},
    )
    assert assignment is None
    assert cat in ("Transfer", "SBI")


@requires_postgres
def test_user_merchant_rule_overrides(db: Session, seed_profile):
    user_id = seed_profile.user_id
    upsert_merchant_rule(
        db,
        user_id=user_id,
        pattern="swiggy",
        category="Food & Dining",
        merchant_label="Swiggy",
        priority=10,
    )
    norm, assignment, _tax, cat, _sub = resolve_import_category(
        db,
        user_id=user_id,
        narration="UPI-SWIGGY-FOOD",
        nature=TransactionNature.EXPENSE,
        raw_category="",
        raw_subcategory="",
        source="HDFC",
        known_account_names=set(),
    )
    assert norm.merchant == "Swiggy"
    assert assignment is not None
    assert assignment.source == "user_merchant_rule"
    assert cat == "Food & Dining"


@requires_postgres
def test_jev_not_called_when_deterministic_high(monkeypatch, db: Session, seed_profile):
    called = {"n": 0}

    def _fake_jev(**kwargs):
        called["n"] += 1
        return None

    from app.services.ingestion import jev_category_classify

    monkeypatch.setattr(jev_category_classify, "classify_taxonomy_with_jev", _fake_jev)
    resolve_import_category(
        db,
        user_id=seed_profile.user_id,
        narration="UPI-ZOMATO-PAY",
        nature=TransactionNature.EXPENSE,
        raw_category="",
        raw_subcategory="",
        source="HDFC",
        known_account_names=set(),
    )
    assert called["n"] == 0
