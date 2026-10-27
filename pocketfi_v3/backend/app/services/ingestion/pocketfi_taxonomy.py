"""Canonical PocketFi expense/income taxonomy (mirrors frontend taxonomy.ts)."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

_TAXONOMY_PATH = Path(__file__).resolve().parents[2] / "data" / "pocketfi_taxonomy.json"


@lru_cache(maxsize=1)
def _load() -> dict:
    with open(_TAXONOMY_PATH, encoding="utf-8") as f:
        return json.load(f)


def expense_taxonomy() -> dict[str, dict]:
    return _load()["expense"]


def income_taxonomy() -> dict[str, dict]:
    return _load()["income"]


def expense_category_aliases() -> dict[str, str]:
    return _load().get("expense_category_aliases") or {}


def subcategory_slug(label: str) -> str:
    import re

    slug = re.sub(r"[^a-z0-9]+", "_", (label or "").strip().lower()).strip("_")
    return slug or "uncategorized"


def resolve_expense_category_key(label_or_key: str) -> str:
    raw = (label_or_key or "").strip()
    if not raw:
        return "Misc"
    expense = expense_taxonomy()
    if raw in expense:
        return raw
    alias = expense_category_aliases().get(raw, raw)
    for key, meta in expense.items():
        if meta["label"] == alias:
            return key
    return "Misc"


def expense_category_label(category_key: str) -> str:
    expense = expense_taxonomy()
    if category_key in expense:
        return expense[category_key]["label"]
    return expense_category_aliases().get(category_key, category_key)


def expense_subcategories(category_key: str) -> list[str]:
    expense = expense_taxonomy()
    return list(expense.get(category_key, expense["Misc"])["subcategories"])


def resolve_expense_subcategory(subcategory: str, category_key: str) -> str:
    raw = (subcategory or "").strip()
    if not raw:
        return ""
    valid = expense_subcategories(category_key)
    if raw in valid:
        return raw
    for sub in valid:
        if sub.lower() == raw.lower():
            return sub
    return ""


def resolve_income_main_key(*, category: str | None = None, subcategory: str | None = None) -> str:
    cat = (category or "").strip()
    sub = (subcategory or "").strip()
    income = income_taxonomy()
    for key, meta in income.items():
        if cat and meta["label"] == cat:
            return key
        if sub and sub in meta["subcategories"]:
            return key
    if sub:
        for key, meta in income.items():
            if sub in meta["subcategories"]:
                return key
    if cat:
        for key, meta in income.items():
            for sub_name in meta["subcategories"]:
                if sub_name.lower() == cat.lower():
                    return key
    return "Other"


def income_category_label(main_key: str) -> str:
    income = income_taxonomy()
    return income.get(main_key, income["Other"])["label"]


def income_subcategories(main_key: str) -> list[str]:
    income = income_taxonomy()
    return list(income.get(main_key, income["Other"])["subcategories"])
