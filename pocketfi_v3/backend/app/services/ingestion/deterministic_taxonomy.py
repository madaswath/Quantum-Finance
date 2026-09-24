"""Keyword narration rules → taxonomy category/subcategory."""

from __future__ import annotations

_NARRATION_EXPENSE: list[tuple[tuple[str, ...], str, str]] = [
    (("swiggy", "zomato", "restaurant", "cafe", "dine"), "Food", "Food Delivery"),
    (("grocery", "grocer", "supermarket", "blinkit", "bigbasket"), "Groceries", "Supermarket Groceries"),
    (("rent", "electricity", "wifi", "broadband", "maintenance", "society"), "Housing", "Rent / Mortgage"),
    (("uber", "ola", "fuel", "petrol", "fastag", "metro", "cab"), "Travel", "Cab & Ride Share"),
    (("netflix", "spotify", "prime video", "ott"), "Bills", "OTT & Streaming"),
    (("amazon", "flipkart", "myntra", "shopping"), "Shopping", "Online Marketplace"),
    (("hospital", "pharmacy", "medical", "doctor"), "Health", "Medicines & Pharmacy"),
    (("school", "tuition", "coaching", "course"), "Education", "School & Tuition"),
    (("zerodha", "groww", "sip", "mutual fund"), "Investments", "Mutual Fund SIP"),
    (("emi", "loan repayment", "home loan"), "Misc", "Bank Charges & Fees"),
]

_NARRATION_INCOME: list[tuple[tuple[str, ...], str, str]] = [
    (("salary", "payroll", "wage", "stipend"), "Earned", "Salary"),
    (("dividend",), "Investment", "Dividends"),
    (("interest credited", "interest income"), "Investment", "Interest Income"),
    (("rental", "rent received"), "Investment", "Rental Income"),
    (("refund", "cashback", "reversal"), "Other", "Refunds & Cashbacks"),
    (("freelance", "consulting", "business income"), "Earned", "Freelance / Consulting"),
]


def deterministic_taxonomy_pair(*, text: str, category_type: str) -> tuple[str, str] | None:
    lower = (text or "").lower()
    if not lower:
        return None
    rules = _NARRATION_INCOME if category_type == "income" else _NARRATION_EXPENSE
    for keywords, cat_key, sub in rules:
        if any(k in lower for k in keywords):
            return cat_key, sub
    return None
