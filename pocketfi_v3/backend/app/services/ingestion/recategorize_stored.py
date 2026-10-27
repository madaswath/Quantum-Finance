"""Place already saved expense rows onto the short category list.

Runs once at login, and again when Budget, Transactions, or the overview loads.
The note, description, and merchant decide the category. A saved user rule wins.
When the note names a different category from the one stored, the row is updated.
Rows with no matching phrase stay as they are, unless the stored name is an old
or empty category, which becomes Other. Jev is not called here.
"""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.finance import Transaction
from app.services.ingestion.categorization_rule_service import find_categorization_rule, list_categorization_rules
from app.services.ingestion.narration_lexicon import (
    LEGACY_CATEGORY_DEFAULTS,
    SUBCATEGORY_ALIASES,
    match_narration,
)
from app.services.ingestion.pocketfi_taxonomy import expense_category_label, expense_subcategories, expense_taxonomy

_IMPORT_BANNER = "csv import from"
_FALLBACK_LABELS = {"", "other", "miscellaneous", "general", "misc", "uncategorized"}


def _useful_text(tx: Transaction) -> str:
    parts: list[str] = []
    for value in (tx.merchant, tx.description, tx.raw_sms):
        text = (value or "").strip()
        if not text:
            continue
        if text.lower().startswith(_IMPORT_BANNER):
            continue
        parts.append(text)
    return " ".join(parts)


def _valid_expense_pairs() -> set[tuple[str, str]]:
    pairs: set[tuple[str, str]] = set()
    for meta in expense_taxonomy().values():
        for sub in meta["subcategories"]:
            pairs.add((meta["label"], sub))
    return pairs


def _canonical_sub(category_label: str, subcategory: str | None) -> str | None:
    raw = (subcategory or "").strip()
    if not raw:
        return None
    aliased = SUBCATEGORY_ALIASES.get(raw, raw)
    for meta in expense_taxonomy().values():
        if meta["label"] == category_label and aliased in meta["subcategories"]:
            return aliased
    return None


def _pair_from_rule(rule) -> tuple[str, str] | None:
    if rule.category_type != "expense":
        return None
    subs = expense_subcategories(rule.category_key)
    sub = (rule.subcategory or "").strip()
    if sub not in subs:
        return None
    return expense_category_label(rule.category_key), sub


def recategorize_stored_transactions(db: Session, user_id: str) -> int:
    """Update expense rows whose note maps to a different category or subcategory.

    Returns the number of rows changed.
    """
    valid_pairs = _valid_expense_pairs()
    rules = list_categorization_rules(db, user_id)
    rows = (
        db.query(Transaction)
        .filter(Transaction.user_id == user_id, Transaction.type == "expense")
        .all()
    )
    changed = 0
    for tx in rows:
        category = (tx.category or "").strip()
        subcategory = (tx.subcategory or "").strip() or None
        text = _useful_text(tx)

        label = None
        new_sub = None
        rule = find_categorization_rule(
            rules,
            merchant=tx.merchant or "",
            narration=text,
            transaction_nature=tx.transaction_nature or "EXPENSE",
        )
        ruled = _pair_from_rule(rule) if rule else None
        if ruled:
            label, new_sub = ruled
        else:
            hit = match_narration(text, category_type="expense") if text else None
            if hit:
                label = expense_category_label(hit[0])
                new_sub = hit[1] if hit[1] in expense_subcategories(hit[0]) else "Other"
            elif (category, subcategory) in valid_pairs:
                continue
            else:
                legacy = LEGACY_CATEGORY_DEFAULTS.get(category)
                if legacy:
                    label, new_sub = legacy
                elif category.lower() in _FALLBACK_LABELS or not category:
                    label, new_sub = "Other", "Other"
                else:
                    label = category
                    new_sub = _canonical_sub(category, subcategory) or subcategory
                    if (label, new_sub) not in valid_pairs:
                        continue

        if category == label and subcategory == new_sub:
            continue
        tx.category = label
        tx.subcategory = new_sub
        changed += 1

    if changed:
        db.commit()
    return changed
