"""PocketFi curated merchant → taxonomy mappings."""

from __future__ import annotations

TRUSTED_MERCHANT_EXPENSE: dict[str, tuple[str, str]] = {
    "swiggy": ("Food", "Food Delivery"),
    "zomato": ("Food", "Food Delivery"),
    "blinkit": ("Groceries", "Supermarket Groceries"),
    "bigbasket": ("Groceries", "Supermarket Groceries"),
    "netflix": ("Bills", "OTT & Streaming"),
    "spotify": ("Bills", "OTT & Streaming"),
    "prime video": ("Bills", "OTT & Streaming"),
    "amazon": ("Shopping", "Online Marketplace"),
    "flipkart": ("Shopping", "Online Marketplace"),
    "myntra": ("Shopping", "Clothing & Footwear"),
    "uber": ("Travel", "Cab & Ride Share"),
    "ola": ("Travel", "Cab & Ride Share"),
    "irctc": ("Travel", "Trains & Bus"),
    "pharmacy": ("Health", "Medicines & Pharmacy"),
    "apollo": ("Health", "Medicines & Pharmacy"),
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
