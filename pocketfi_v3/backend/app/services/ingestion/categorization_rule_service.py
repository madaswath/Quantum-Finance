"""Explicit user categorization rules (highest precedence)."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.import_intelligence import ImportCategorizationRule


def list_categorization_rules(db: Session, user_id: str) -> list[ImportCategorizationRule]:
    return (
        db.query(ImportCategorizationRule)
        .filter(ImportCategorizationRule.user_id == user_id, ImportCategorizationRule.enabled.is_(True))
        .order_by(ImportCategorizationRule.priority.desc(), ImportCategorizationRule.created_at.desc())
        .all()
    )


def _rule_matches(rule: ImportCategorizationRule, *, merchant: str, narration: str) -> bool:
    merchant_l = (merchant or "").lower()
    narration_l = (narration or "").lower()
    pattern = (rule.pattern or "").strip().lower()
    if not pattern:
        return False
    haystack = narration_l if (rule.match_field or "merchant") == "narration" else merchant_l
    if not haystack:
        return False
    if rule.match_type == "exact":
        return haystack == pattern
    return pattern in haystack


def find_categorization_rule(
    rules: list[ImportCategorizationRule],
    *,
    merchant: str,
    narration: str,
    transaction_nature: str | None = None,
) -> ImportCategorizationRule | None:
    exact_hits: list[ImportCategorizationRule] = []
    broad_hits: list[ImportCategorizationRule] = []
    for rule in rules:
        if rule.transaction_nature and transaction_nature and rule.transaction_nature != transaction_nature:
            continue
        if not _rule_matches(rule, merchant=merchant, narration=narration):
            continue
        if rule.match_type == "exact":
            exact_hits.append(rule)
        else:
            broad_hits.append(rule)
    if exact_hits:
        return exact_hits[0]
    if broad_hits:
        return broad_hits[0]
    return None


def upsert_categorization_rule(
    db: Session,
    *,
    user_id: str,
    pattern: str,
    category_type: str,
    category_key: str,
    subcategory: str,
    match_type: str = "contains",
    match_field: str = "merchant",
    priority: int = 0,
    transaction_nature: str | None = None,
    source: str = "manual",
) -> ImportCategorizationRule:
    normalized_pattern = (pattern or "").strip().lower()
    existing = (
        db.query(ImportCategorizationRule)
        .filter(
            ImportCategorizationRule.user_id == user_id,
            ImportCategorizationRule.pattern == normalized_pattern,
            ImportCategorizationRule.category_key == category_key,
            ImportCategorizationRule.subcategory == subcategory,
        )
        .first()
    )
    if existing:
        existing.match_type = match_type
        existing.match_field = match_field
        existing.priority = priority
        existing.transaction_nature = transaction_nature
        existing.source = source
        existing.enabled = True
        db.commit()
        db.refresh(existing)
        return existing
    row = ImportCategorizationRule(
        user_id=user_id,
        pattern=normalized_pattern,
        match_type=match_type,
        match_field=match_field,
        category_type=category_type,
        category_key=category_key,
        subcategory=subcategory,
        transaction_nature=transaction_nature,
        source=source,
        priority=priority,
        enabled=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def delete_categorization_rule(db: Session, *, user_id: str, rule_id: str) -> bool:
    row = db.query(ImportCategorizationRule).filter(ImportCategorizationRule.id == rule_id, ImportCategorizationRule.user_id == user_id).first()
    if not row:
        return False
    db.delete(row)
    db.commit()
    return True


def set_categorization_rule_enabled(db: Session, *, user_id: str, rule_id: str, enabled: bool) -> bool:
    row = db.query(ImportCategorizationRule).filter(ImportCategorizationRule.id == rule_id, ImportCategorizationRule.user_id == user_id).first()
    if not row:
        return False
    row.enabled = enabled
    db.commit()
    return True
