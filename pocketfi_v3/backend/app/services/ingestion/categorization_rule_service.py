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


def find_categorization_rule(
    rules: list[ImportCategorizationRule],
    *,
    merchant: str,
    narration: str,
) -> ImportCategorizationRule | None:
    merchant_l = (merchant or "").lower()
    narration_l = (narration or "").lower()
    for rule in rules:
        pattern = (rule.pattern or "").strip().lower()
        if not pattern:
            continue
        haystack = narration_l if (rule.match_field or "merchant") == "narration" else merchant_l
        if not haystack:
            continue
        if rule.match_type == "exact":
            if haystack != pattern:
                continue
        elif pattern not in haystack:
            continue
        return rule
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
        priority=priority,
        enabled=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
