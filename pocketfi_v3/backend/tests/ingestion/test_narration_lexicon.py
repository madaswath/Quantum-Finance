"""Phrase lexicon and stored-transaction recategorization."""

from __future__ import annotations

from datetime import date

import pytest
from sqlalchemy.orm import Session

from app.models.finance import Transaction
from app.services.ingestion.narration_lexicon import match_narration
from app.services.ingestion.recategorize_stored import recategorize_stored_transactions
from tests.conftest import _postgres_reachable

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for stored recategorize tests",
)

_SAMPLE_NOTES = [
    ("UPI-SWIGGY-BANGALORE", "expense", "Food", "Dining"),
    ("BESCOM ELECTRICITY BILL", "expense", "Housing", "Utilities"),
    ("UBER TRIP BANGALORE", "expense", "Travel", "Commute"),
    ("NETFLIX.COM", "expense", "Social", "Subscriptions"),
    ("BIGBASKET GROCERY", "expense", "Food", "Groceries"),
    ("APOLLO PHARMACY", "expense", "Health", "Medical"),
    ("MYNTRA FASHION", "expense", "Shopping", "Clothes"),
    ("ZERODHA SIP", "expense", "Investments", "SIPs"),
    ("SCHOOL TUITION", "expense", "Misc", "Other"),
    ("HDFC EMI", "expense", "Misc", "Fees"),
    ("IRCTC TRAIN", "expense", "Travel", "Travel"),
    ("HOUSE RENT APRIL", "expense", "Housing", "Rent"),
    ("PVR CINEMAS", "expense", "Social", "Outings"),
    ("GROWW MUTUAL FUND", "expense", "Investments", "SIPs"),
    ("HPCL PETROL", "expense", "Travel", "Commute"),
    ("PHARMEASY MEDICINE", "expense", "Health", "Medical"),
    ("AMAZON PAY INDIA", "expense", "Shopping", "Personal care"),
    ("AIRTEL BROADBAND", "expense", "Housing", "Utilities"),
    ("ZOMATO ORDER", "expense", "Food", "Dining"),
    ("SPOTIFY", "expense", "Social", "Subscriptions"),
    ("Appa Medicines", "expense", "Health", "Medical"),
]


def test_lexicon_covers_typical_statement_notes():
    matched = 0
    for note, kind, key, sub in _SAMPLE_NOTES:
        assert match_narration(note, category_type=kind) == (key, sub)
        matched += 1
    assert matched / len(_SAMPLE_NOTES) >= 0.9


def test_unrecognised_note_stays_unmatched():
    assert match_narration("ZXCV REFERENCE 991122", category_type="expense") is None
    assert match_narration("current account", category_type="expense") is None


def test_short_tokens_do_not_match_inside_other_words():
    assert match_narration("solar panel", category_type="expense") is None
    assert match_narration("parent gift", category_type="expense") is None


@requires_postgres
def test_existing_rows_follow_the_note(db: Session, seed_profile):
    user_id = seed_profile.user_id
    bescom = Transaction(
        user_id=user_id,
        amount=840,
        type="expense",
        category="Miscellaneous",
        description="BESCOM electricity bill",
        merchant="BESCOM",
        transaction_date=date.today(),
        source="csv_import",
    )
    settled = Transaction(
        user_id=user_id,
        amount=200,
        type="expense",
        category="Food",
        subcategory="Dining",
        description="NETFLIX",
        merchant="Netflix",
        transaction_date=date.today(),
        source="manual",
    )
    blank = Transaction(
        user_id=user_id,
        amount=50,
        type="expense",
        category="General",
        description="ZXCV REFERENCE 991122",
        merchant="Unknown",
        transaction_date=date.today(),
        source="csv_import",
    )
    medicines = Transaction(
        user_id=user_id,
        amount=120,
        type="expense",
        category="Shopping",
        subcategory="Personal care",
        description="Appa Medicines",
        merchant="Appa",
        transaction_date=date.today(),
        source="csv_import",
    )
    db.add_all([bescom, settled, blank, medicines])
    db.commit()

    changed = recategorize_stored_transactions(db, user_id)
    db.refresh(bescom)
    db.refresh(settled)
    db.refresh(blank)
    db.refresh(medicines)

    assert changed == 4
    assert bescom.category == "Home"
    assert bescom.subcategory == "Utilities"
    assert settled.category == "Fun"
    assert settled.subcategory == "Subscriptions"
    assert blank.category == "Other"
    assert blank.subcategory == "Other"
    assert medicines.category == "Health"
    assert medicines.subcategory == "Medical"
    assert recategorize_stored_transactions(db, user_id) == 0
