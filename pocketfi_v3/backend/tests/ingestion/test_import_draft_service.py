"""TransactionDraft linkage for uncertain import preview rows."""

from __future__ import annotations

from app.services.ingestion.import_draft_service import preview_row_needs_draft


def test_clean_row_does_not_need_draft():
    assert preview_row_needs_draft({"nature": {"requires_review": False}}) is False


def test_nature_review_requires_draft():
    assert preview_row_needs_draft({"nature": {"requires_review": True}}) is True


def test_taxonomy_review_requires_draft():
    assert preview_row_needs_draft({"taxonomy_classification": {"requires_review": True}}) is True
