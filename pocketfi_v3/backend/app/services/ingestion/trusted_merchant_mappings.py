"""PocketFi curated merchant → taxonomy mappings."""

from __future__ import annotations

TRUSTED_MERCHANT_EXPENSE: dict[str, tuple[str, str]] = {
    "swiggy": ("Food", "Dining"),
    "zomato": ("Food", "Dining"),
    "blinkit": ("Food", "Groceries"),
    "bigbasket": ("Food", "Groceries"),
    "netflix": ("Social", "Subscriptions"),
    "spotify": ("Social", "Subscriptions"),
    "prime video": ("Social", "Subscriptions"),
    "amazon": ("Shopping", "Personal care"),
    "flipkart": ("Shopping", "Personal care"),
    "myntra": ("Shopping", "Clothes"),
    "uber": ("Travel", "Commute"),
    "ola": ("Travel", "Commute"),
    "irctc": ("Travel", "Travel"),
    "pharmacy": ("Health", "Medical"),
    "apollo": ("Health", "Medical"),
}

TRUSTED_MERCHANT_INCOME: dict[str, tuple[str, str]] = {
    "salary": ("Earned", "Salary"),
    "payroll": ("Earned", "Salary"),
    "dividend": ("Investment", "Dividends"),
    "interest": ("Investment", "Interest Income"),
    "rental": ("Investment", "Rental Income"),
    "refund": ("Other", "Refunds & Cashbacks"),
    "cashback": ("Other", "Refunds & Cashbacks"),
}


def trusted_merchant_pair(*, merchant: str, narration: str, category_type: str) -> tuple[str, str] | None:
    hay = f"{merchant} {narration}".lower()
    table = TRUSTED_MERCHANT_INCOME if category_type == "income" else TRUSTED_MERCHANT_EXPENSE
    for needle, pair in table.items():
        if needle in hay:
            return pair
    return None
