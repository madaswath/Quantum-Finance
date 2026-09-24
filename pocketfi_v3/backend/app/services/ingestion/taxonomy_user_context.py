"""User-specific taxonomy visibility (overrides + custom categories)."""

from __future__ import annotations

from dataclasses import dataclass, field

from sqlalchemy.orm import Session

from app.models.finance import CustomCategory, TaxonomyOverride
from app.services.ingestion.pocketfi_taxonomy import (
    expense_category_label,
    expense_subcategories,
    expense_taxonomy,
    income_category_label,
    income_subcategories,
    income_taxonomy,
)


@dataclass
class UserTaxonomyContext:
    category_type: str  # expense | income
    categories: dict[str, dict] = field(default_factory=dict)  # key -> {label, subcategories[]}


def _sub_key(main_key: str, sub: str) -> str:
    return f"{main_key}|{sub}"


def build_user_taxonomy_context(db: Session, user_id: str, *, category_type: str) -> UserTaxonomyContext:
    base = expense_taxonomy() if category_type == "expense" else income_taxonomy()
    overrides = (
        db.query(TaxonomyOverride)
        .filter(TaxonomyOverride.user_id == user_id, TaxonomyOverride.category_type == category_type)
        .all()
    )
    custom = (
        db.query(CustomCategory)
        .filter(CustomCategory.user_id == user_id, CustomCategory.type == category_type)
        .all()
    )

    hidden_mains: set[str] = set()
    hidden_subs: set[str] = set()
    main_renames: dict[str, str] = {}
    sub_renames: dict[str, str] = {}
    added_subs: dict[str, list[str]] = {}
    added_mains: dict[str, dict] = {}

    for o in overrides:
        if o.operation == "hide" and not o.subcategory:
            hidden_mains.add(o.main_key)
        elif o.operation == "hide" and o.subcategory:
            hidden_subs.add(_sub_key(o.main_key, o.subcategory))
        elif o.operation == "rename" and not o.subcategory and o.value:
            main_renames[o.main_key] = o.value
        elif o.operation == "rename" and o.subcategory and o.value:
            sub_renames[_sub_key(o.main_key, o.subcategory)] = o.value
        elif o.operation == "add" and not o.subcategory and o.value:
            added_mains[o.main_key] = {"label": o.value, "subcategories": []}
        elif o.operation == "add" and o.subcategory:
            added_subs.setdefault(o.main_key, []).append(o.subcategory)

    for c in custom:
        key = c.main_category.strip()
        if not key:
            continue
        if key not in base and key not in added_mains:
            added_mains[key] = {"label": c.main_category, "subcategories": []}
        if c.subcategory:
            added_subs.setdefault(key, []).append(c.subcategory)

    categories: dict[str, dict] = {}
    for key, meta in base.items():
        if key in hidden_mains:
            continue
        label = main_renames.get(key, meta["label"])
        subs: list[str] = []
        for sub in meta["subcategories"]:
            if _sub_key(key, sub) in hidden_subs:
                continue
            subs.append(sub_renames.get(_sub_key(key, sub), sub))
        subs.extend(added_subs.get(key, []))
        categories[key] = {"label": label, "subcategories": subs}

    for key, meta in added_mains.items():
        if key in categories:
            continue
        categories[key] = {
            "label": meta["label"],
            "subcategories": list(dict.fromkeys(added_subs.get(key, []))),
        }

    return UserTaxonomyContext(category_type=category_type, categories=categories)


def validate_taxonomy_pair(
    ctx: UserTaxonomyContext,
    *,
    category_key: str,
    subcategory: str | None,
) -> tuple[bool, str]:
    if category_key not in ctx.categories:
        return False, "category_inaccessible_or_hidden"
    if not subcategory:
        return True, ""
    allowed = ctx.categories[category_key]["subcategories"]
    if subcategory not in allowed:
        return False, "subcategory_not_in_category"
    return True, ""


def finalize_taxonomy_pair(
    ctx: UserTaxonomyContext,
    *,
    category_key: str,
    subcategory: str | None,
    classification_source: str,
    confidence: str,
    evidence: list[str],
    requires_review: bool = False,
):
    from app.services.ingestion.pocketfi_taxonomy import subcategory_slug
    from app.services.ingestion.taxonomy_types import TaxonomyClassification

    ok, reason = validate_taxonomy_pair(ctx, category_key=category_key, subcategory=subcategory)
    if not ok:
        fb_key, fb_label, fb_sub = fallback_pair(ctx)
        return TaxonomyClassification(
            category_id=fb_key,
            category=fb_label,
            subcategory_id=subcategory_slug(fb_sub),
            subcategory=fb_sub or None,
            classification_source="fallback",
            confidence="REVIEW_REQUIRED",
            requires_review=True,
            evidence=evidence + [reason],
        )
    label = ctx.categories[category_key]["label"]
    subs = ctx.categories[category_key]["subcategories"]
    sub = subcategory or (subs[0] if subs else None)
    return TaxonomyClassification(
        category_id=category_key,
        category=label,
        subcategory_id=subcategory_slug(sub or ""),
        subcategory=sub,
        classification_source=classification_source,
        confidence=confidence,
        requires_review=requires_review,
        evidence=evidence,
    )


def fallback_pair(ctx: UserTaxonomyContext) -> tuple[str, str, str]:
    if ctx.category_type == "income":
        key = "Other" if "Other" in ctx.categories else next(iter(ctx.categories))
        label = ctx.categories[key]["label"]
        sub = "Other Income" if "Other Income" in ctx.categories[key]["subcategories"] else ctx.categories[key]["subcategories"][0]
        return key, label, sub
    key = "Misc" if "Misc" in ctx.categories else next(iter(ctx.categories))
    label = ctx.categories[key]["label"]
    subs = ctx.categories[key]["subcategories"]
    sub = "Uncategorized Expense" if "Uncategorized Expense" in subs else (subs[0] if subs else "")
    return key, label, sub
