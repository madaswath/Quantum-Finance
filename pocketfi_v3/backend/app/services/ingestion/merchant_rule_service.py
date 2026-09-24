"""User-scoped merchant → category rules for import."""

from __future__ import annotations

from sqlalchemy.orm import Session

from app.models.import_intelligence import ImportMerchantRule
from app.services.ingestion.deterministic_category import CategoryAssignment


def list_enabled_merchant_rules(db: Session, user_id: str) -> list[ImportMerchantRule]:
    return (
        db.query(ImportMerchantRule)
        .filter(ImportMerchantRule.user_id == user_id, ImportMerchantRule.enabled.is_(True))
        .order_by(ImportMerchantRule.priority.desc(), ImportMerchantRule.created_at.desc())
        .all()
    )


def find_matching_merchant_rule(
    rules: list[ImportMerchantRule],
    *,
    merchant: str,
    narration: str,
) -> ImportMerchantRule | None:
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


def assignment_from_rule(rule: ImportMerchantRule) -> CategoryAssignment:
    return CategoryAssignment(
        category=rule.category,
        subcategory=rule.subcategory,
        confidence="HIGH",
        source="user_rule",
        evidence=[f"import_merchant_rule:{rule.id}"],
    )


def upsert_merchant_rule(
    db: Session,
    *,
    user_id: str,
    pattern: str,
    category: str,
    subcategory: str | None = None,
    merchant_label: str | None = None,
    match_type: str = "contains",
    match_field: str = "merchant",
    priority: int = 0,
) -> ImportMerchantRule:
    normalized_pattern = (pattern or "").strip().lower()
    existing = (
        db.query(ImportMerchantRule)
        .filter(
            ImportMerchantRule.user_id == user_id,
            ImportMerchantRule.pattern == normalized_pattern,
            ImportMerchantRule.category == category,
        )
        .first()
    )
    if existing:
        existing.subcategory = subcategory
        existing.merchant_label = merchant_label
        existing.match_type = match_type
        existing.match_field = match_field
        existing.priority = priority
        existing.enabled = True
        db.commit()
        db.refresh(existing)
        return existing
    row = ImportMerchantRule(
        user_id=user_id,
        pattern=normalized_pattern,
        match_type=match_type,
        match_field=match_field,
        category=category,
        subcategory=subcategory,
        merchant_label=merchant_label,
        priority=priority,
        enabled=True,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row
