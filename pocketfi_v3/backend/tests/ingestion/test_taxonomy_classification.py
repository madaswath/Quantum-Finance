"""Stage 9 — taxonomy category + subcategory engine."""

from __future__ import annotations

import pytest
from sqlalchemy.orm import Session

from app.models.finance import TaxonomyOverride
from app.services.ingestion.categorization_rule_service import upsert_categorization_rule
from app.services.ingestion.pocketfi_taxonomy import resolve_expense_category_key, subcategory_slug
from app.services.ingestion.taxonomy_classifier import classify_import_taxonomy
from app.services.ingestion.taxonomy_user_context import build_user_taxonomy_context, validate_taxonomy_pair
from app.services.ingestion.transaction_nature import TransactionNature
from app.services.ingestion.trusted_merchant_mappings import trusted_merchant_pair
from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for taxonomy DB tests",
)


def test_resolve_expense_category_key_from_label():
    assert resolve_expense_category_key("Food & Dining") == "Food"
    assert resolve_expense_category_key("Misc") == "Misc"


def test_trusted_swiggy_mapping():
    pair = trusted_merchant_pair(merchant="Swiggy", narration="UPI-SWIGGY", category_type="expense")
    assert pair == ("Food", "Food Delivery")


def test_trusted_salary_income():
    pair = trusted_merchant_pair(merchant="", narration="SALARY ACME PAYROLL", category_type="income")
    assert pair == ("Earned", "Salary")


def test_subcategory_slug():
    assert subcategory_slug("Food Delivery") == "food_delivery"


@requires_postgres
def test_user_categorization_rule_beats_trusted_map(db: Session, seed_profile):
    user_id = seed_profile.user_id
    upsert_categorization_rule(
        db,
        user_id=user_id,
        pattern="swiggy",
        category_type="expense",
        category_key="Social",
        subcategory="Outings & Recreation",
        priority=100,
    )
    result = classify_import_taxonomy(
        db,
        user_id=user_id,
        nature=TransactionNature.EXPENSE,
        merchant="Swiggy",
        narration="UPI-SWIGGY",
    )
    assert result is not None
    assert result.classification_source == "user_categorization_rule"
    assert result.category_id == "Social"
    assert result.subcategory == "Outings & Recreation"


@requires_postgres
def test_trusted_netflix_streaming(db: Session, seed_profile):
    result = classify_import_taxonomy(
        db,
        user_id=seed_profile.user_id,
        nature=TransactionNature.EXPENSE,
        merchant="Netflix",
        narration="NETFLIX COM",
    )
    assert result is not None
    assert result.category_id == "Bills"
    assert result.subcategory == "OTT & Streaming"
    assert result.classification_source == "trusted_merchant_mapping"


@requires_postgres
def test_salary_income_taxonomy(db: Session, seed_profile):
    result = classify_import_taxonomy(
        db,
        user_id=seed_profile.user_id,
        nature=TransactionNature.INCOME,
        merchant="ACME Corp",
        narration="SALARY ACME MARCH",
    )
    assert result is not None
    assert result.category_id == "Earned"
    assert result.subcategory == "Salary"


@requires_postgres
def test_internal_transfer_skips_taxonomy(db: Session, seed_profile):
    result = classify_import_taxonomy(
        db,
        user_id=seed_profile.user_id,
        nature=TransactionNature.INTERNAL_TRANSFER,
        merchant="NEFT",
        narration="NEFT TO SBI",
    )
    assert result is None


@requires_postgres
def test_hidden_category_rejected(db: Session, seed_profile):
    user_id = seed_profile.user_id
    db.add(
        TaxonomyOverride(
            user_id=user_id,
            category_type="expense",
            main_key="Food",
            operation="hide",
        )
    )
    db.commit()
    ctx = build_user_taxonomy_context(db, user_id, category_type="expense")
    ok, reason = validate_taxonomy_pair(ctx, category_key="Food", subcategory="Food Delivery")
    assert ok is False
    assert reason == "category_inaccessible_or_hidden"


@requires_postgres
def test_invalid_subcategory_for_category(db: Session, seed_profile):
    ctx = build_user_taxonomy_context(db, seed_profile.user_id, category_type="expense")
    ok, reason = validate_taxonomy_pair(ctx, category_key="Food", subcategory="OTT & Streaming")
    assert ok is False
    assert reason == "subcategory_not_in_category"


@requires_postgres
def test_ambiguous_fallback_requires_review(db: Session, seed_profile):
    result = classify_import_taxonomy(
        db,
        user_id=seed_profile.user_id,
        nature=TransactionNature.EXPENSE,
        merchant="MISC",
        narration="UNKNOWN ADJUSTMENT XYZ",
    )
    assert result is not None
    assert result.requires_review is True
    assert result.classification_source == "fallback"
