"""Merchant-level taxonomy cache — one classification pass per merchant identity."""

from __future__ import annotations

import pytest
from sqlalchemy.orm import Session

from app.services.ingestion.taxonomy_classifier import classify_import_taxonomy
from app.services.ingestion.transaction_nature import TransactionNature
from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL required for merchant taxonomy cache test",
)


@requires_postgres
def test_same_merchant_rows_reuse_taxonomy_cache(db: Session, seed_profile):
    cache: dict = {}
    nature = TransactionNature.EXPENSE
    results = []
    for narration in ("UPI-SWIGGY-1", "UPI-SWIGGY-2", "UPI-SWIGGY-3"):
        results.append(
            classify_import_taxonomy(
                db,
                user_id=seed_profile.user_id,
                nature=nature,
                merchant="Swiggy",
                narration=narration,
                merchant_taxonomy_cache=cache,
            )
        )
    assert len(cache) == 1
    assert results[0] is not None
    assert results[1].category_id == results[0].category_id
    assert results[2].category_id == results[0].category_id
