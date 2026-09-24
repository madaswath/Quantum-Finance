"""Stage 10 — learn from explicit user category corrections."""

from __future__ import annotations

import pytest
from sqlalchemy.orm import Session

from app.models.finance import TaxonomyOverride
from app.models.import_intelligence import ImportCategorizationRule
from app.services.ingestion.categorization_rule_service import set_categorization_rule_enabled
from app.services.ingestion.learn_from_correction import remember_category_for_merchant
from app.services.ingestion.taxonomy_classifier import classify_import_taxonomy
from app.services.ingestion.transaction_nature import TransactionNature
from tests.conftest import _postgres_reachable, create_test_profile

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for user learning DB tests",
)


@requires_postgres
def test_remembered_rule_reused(db: Session, seed_profile):
    user_id = seed_profile.user_id
    remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="Amazon",
        narration="AMAZON PAY",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Groceries",
        subcategory="Household Staples",
        category_type="expense",
    )
    result = classify_import_taxonomy(
        db,
        user_id=user_id,
        nature=TransactionNature.EXPENSE,
        merchant="Amazon",
        narration="AMAZON IN",
    )
    assert result is not None
    assert result.category_id == "Groceries"
    assert result.subcategory == "Household Staples"
    assert result.classification_source == "user_categorization_rule"


@requires_postgres
def test_user_correction_overrides_trusted_map(db: Session, seed_profile):
    user_id = seed_profile.user_id
    remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="Swiggy",
        narration="UPI-SWIGGY",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Social",
        subcategory="Outings & Recreation",
        category_type="expense",
    )
    result = classify_import_taxonomy(
        db,
        user_id=user_id,
        nature=TransactionNature.EXPENSE,
        merchant="Swiggy",
        narration="UPI-SWIGGY",
    )
    assert result.category_id == "Social"


@requires_postgres
def test_user_a_rule_not_visible_to_user_b(db: Session, seed_profile):
    user_a = seed_profile.user_id
    profile_b = create_test_profile(db, email="userb-learning@test.local")
    remember_category_for_merchant(
        db,
        user_id=user_a,
        merchant="Netflix",
        narration="NETFLIX",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Education",
        subcategory="Courses & Certifications",
        category_type="expense",
    )
    result_b = classify_import_taxonomy(
        db,
        user_id=profile_b.user_id,
        nature=TransactionNature.EXPENSE,
        merchant="Netflix",
        narration="NETFLIX",
    )
    assert result_b is not None
    assert result_b.category_id == "Bills"
    assert result_b.classification_source == "trusted_merchant_mapping"


@requires_postgres
def test_hidden_category_not_remembered(db: Session, seed_profile):
    user_id = seed_profile.user_id
    db.add(
        TaxonomyOverride(
            user_id=user_id,
            category_type="expense",
            main_key="Housing",
            operation="hide",
        )
    )
    db.commit()
    rule = remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="Amazon",
        narration="AMAZON",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Housing",
        subcategory="Rent / Mortgage",
        category_type="expense",
    )
    assert rule is None


@requires_postgres
def test_disabled_rule_ignored(db: Session, seed_profile):
    user_id = seed_profile.user_id
    row = remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="Uber",
        narration="UBER TRIP",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Social",
        subcategory="Outings & Recreation",
        category_type="expense",
    )
    assert row is not None
    set_categorization_rule_enabled(db, user_id=user_id, rule_id=str(row.id), enabled=False)
    result = classify_import_taxonomy(
        db,
        user_id=user_id,
        nature=TransactionNature.EXPENSE,
        merchant="Uber",
        narration="UBER TRIP",
    )
    assert result.classification_source != "user_categorization_rule"


@requires_postgres
def test_merchant_mismatch_ignored(db: Session, seed_profile):
    user_id = seed_profile.user_id
    remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="Amazon",
        narration="AMAZON",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Shopping",
        subcategory="Online Marketplace",
        category_type="expense",
    )
    result = classify_import_taxonomy(
        db,
        user_id=user_id,
        nature=TransactionNature.EXPENSE,
        merchant="Flipkart",
        narration="FLIPKART",
    )
    assert result.category_id != "Shopping" or result.classification_source != "user_categorization_rule"


@requires_postgres
def test_transfer_cannot_be_remembered_as_expense(db: Session, seed_profile):
    user_id = seed_profile.user_id
    rule = remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="NEFT",
        narration="NEFT TO SBI",
        transaction_nature=TransactionNature.INTERNAL_TRANSFER.value,
        category_key="Food",
        subcategory="Food Delivery",
        category_type="expense",
    )
    assert rule is None
    assert (
        db.query(ImportCategorizationRule)
        .filter(ImportCategorizationRule.user_id == user_id, ImportCategorizationRule.pattern == "neft")
        .count()
        == 0
    )


@requires_postgres
def test_remember_replaces_prior_remembered_rule(db: Session, seed_profile):
    user_id = seed_profile.user_id
    remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="Amazon",
        narration="AMAZON",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Shopping",
        subcategory="Online Marketplace",
        category_type="expense",
    )
    remember_category_for_merchant(
        db,
        user_id=user_id,
        merchant="Amazon",
        narration="AMAZON",
        transaction_nature=TransactionNature.EXPENSE.value,
        category_key="Groceries",
        subcategory="Household Staples",
        category_type="expense",
    )
    active = (
        db.query(ImportCategorizationRule)
        .filter(
            ImportCategorizationRule.user_id == user_id,
            ImportCategorizationRule.pattern == "amazon",
            ImportCategorizationRule.enabled.is_(True),
        )
        .all()
    )
    assert len(active) == 1
    assert active[0].category_key == "Groceries"
