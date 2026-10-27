import re
from datetime import datetime
from app.schemas.finance import SMSParseResponse


def _normalize_label(value: str) -> str:
    return (value or "").strip().lower().replace(".", "")


def match_account_name(label: str, known_account_names: set[str]) -> str | None:
    """Return the known account name if label refers to one."""
    if not label or label.strip() in ("-", "", "—", "Standard"):
        return None
    norm = _normalize_label(label)
    exact = {name.lower(): name for name in known_account_names if name}
    if norm in exact:
        return exact[norm]
    for name in known_account_names:
        n = name.lower()
        if norm in n or n in norm:
            return name
    return None


def is_same_account_label(a: str, b: str) -> bool:
    return _normalize_label(a) == _normalize_label(b)


def classify_transaction_type(
    direction: str,
    *,
    source: str | None = None,
    category: str | None = None,
    subcategory: str | None = None,
    known_account_names: set[str] | None = None,
) -> str:
    """
    Classify CSV / ledger direction into income | expense | transfer.
    Transfer In / Transfer Out must be detected before loose 'in' / 'out' matching.
    """
    known = known_account_names or set()
    d = _normalize_label(direction)

    if "transfer" in d or "xfer" in d or d in ("trf", "tr"):
        return "transfer"

    if known and source:
        dest = match_account_name(category or "", known) or match_account_name(subcategory or "", known)
        if dest and not is_same_account_label(dest, source):
            return "transfer"

    if any(k in d for k in ("expense", "exp", "debit", "withdrawal", "spent", "paid")):
        return "expense"
    if re.search(r"\bout\b", d):
        return "expense"

    if any(k in d for k in ("income", "credit", "deposit", "salary")):
        return "income"
    if re.search(r"\bin\b", d):
        return "income"

    return "expense"


def resolve_transfer_counterparty(
    *,
    source: str | None,
    category: str | None,
    subcategory: str | None,
    known_account_names: set[str],
) -> str | None:
    """Account name on the other side of a transfer (usually in Category column)."""
    for field in (category, subcategory):
        matched = match_account_name(field or "", known_account_names)
        if matched and source and not is_same_account_label(matched, source):
            return matched
    return None

def parse_bank_sms(sms_text: str) -> SMSParseResponse:
    """
    Parses Indian Bank SMS strings (HDFC, ICICI, SBI, Axis, Cred, Paytm) to extract date, amount, merchant, type.
    """
    cleaned_text = sms_text.strip()
    
    # 1. Extract Amount (Matches Rs, Rs., INR, INR.)
    amount = None
    amount_match = re.search(r'(?:Rs\.?|INR\.?)\s*([\d,]+(?:\.\d{1,2})?)', cleaned_text, re.IGNORECASE)
    if amount_match:
        try:
            amount_str = amount_match.group(1).replace(',', '')
            amount = float(amount_str)
        except ValueError:
            amount = None

    # 2. Extract Type (debited/spent vs credited/received)
    trans_type = "expense"
    if re.search(r'\b(credited|received|deposited|added|refunded)\b', cleaned_text, re.IGNORECASE):
        trans_type = "income"
    elif re.search(r'\b(debited|spent|paid|withdrawn|charged)\b', cleaned_text, re.IGNORECASE):
        trans_type = "expense"

    # 3. Extract Merchant / Vendor Name
    merchant = "Unknown Vendor"
    merchant_match = re.search(r'(?:at|to|vpa|info)\s+([A-Za-z0-9\.\s&]+?)(?=\s+on|\s+ref|\s+avail|\s+bal|\.|$)', cleaned_text, re.IGNORECASE)
    if merchant_match:
        vendor = merchant_match.group(1).strip()
        if len(vendor) > 2 and len(vendor) < 30:
            merchant = vendor

    # 4. Extract Account Last 4 digits
    account_last4 = None
    acc_match = re.search(r'(?:card|ac|account|a/c|ending)\s*(?:no\.?)?\s*[*X]*(\d{4})', cleaned_text, re.IGNORECASE)
    if acc_match:
        account_last4 = acc_match.group(1)

    # 5. Determine Category
    category = "Other"
    lower_text = cleaned_text.lower()
    if any(k in lower_text for k in ['swiggy', 'zomato', 'restaurant', 'food', 'cafe', 'dine']):
        category = "Food"
    elif any(k in lower_text for k in ['uber', 'ola', 'fuel', 'petrol', 'fastag', 'transit']):
        category = "Transport"
    elif any(k in lower_text for k in ['zerodha', 'groww', 'sip', 'mutual fund', 'stocks', 'asset']):
        category = "Savings"
    elif any(k in lower_text for k in ['salary', 'interest', 'dividend', 'cashback']):
        category = "Income"
    elif any(k in lower_text for k in ['rent', 'electricity', 'wifi', 'recharge', 'bill']):
        category = "Home"

    success = amount is not None
    confidence = 0.95 if (amount and merchant != "Unknown Vendor") else (0.7 if amount else 0.0)

    return SMSParseResponse(
        success=success,
        amount=amount,
        merchant=merchant,
        type=trans_type,
        transaction_date=datetime.now().strftime("%Y-%m-%d"),
        account_last4=account_last4,
        category=category,
        confidence=confidence,
        raw_text=cleaned_text
    )


def infer_category_from_text(text: str, tx_type: str = "expense") -> str:
    """Infer a spending/income category label from merchant or note text."""
    from app.services.ingestion.narration_lexicon import match_narration
    from app.services.ingestion.pocketfi_taxonomy import expense_category_label

    raw = (text or "").strip()
    if not raw:
        return "Salary" if tx_type == "income" else "Other"

    if tx_type == "income":
        hit = match_narration(raw, category_type="income")
        return hit[1] if hit else "Other Income"

    hit = match_narration(raw, category_type="expense")
    if not hit:
        return "Other"
    return expense_category_label(hit[0])


def normalize_transaction_category(
    *,
    category: str | None,
    subcategory: str | None = None,
    merchant: str | None = None,
    source: str | None = None,
    tx_type: str = "expense",
    known_account_names: set[str] | None = None,
) -> tuple[str, str | None]:
    """
    Ensure category is a spending/income label — never a bank account name.
    Used by CSV import and dashboard aggregation.
    """
    known = {name.strip().lower() for name in (known_account_names or set()) if name and name.strip()}

    if tx_type == "transfer":
        dest = resolve_transfer_counterparty(
            source=source,
            category=category,
            subcategory=subcategory,
            known_account_names=known_account_names or set(),
        )
        note = (merchant or "").strip()
        return dest or "Transfer", note or subcategory or None

    cat = (category or "").strip()
    subcat = (subcategory or "").strip()
    note = (merchant or "").strip()
    acct = (source or "").strip()

    if " - " in cat:
        parts = cat.split(" - ", 1)
        cat = parts[0].strip()
        if not subcat:
            subcat = parts[1].strip()

    def is_account_label(value: str) -> bool:
        if not value:
            return False
        lower = value.lower()
        return lower in known or (acct and lower == acct.lower())

    if is_account_label(cat):
        cat = ""

    if is_account_label(subcat):
        subcat = ""

    if not cat:
        cat = infer_category_from_text(subcat or note, tx_type)
    elif not is_account_label(cat):
        pass
    else:
        cat = infer_category_from_text(note or subcat, tx_type)

    if not cat:
        cat = "Salary" if tx_type == "income" else "Other"

    legacy_aliases = {
        "Food & Dining": "Food",
        "Groceries & Essentials": "Food",
        "Housing & Utilities": "Home",
        "Household & Utilities": "Home",
        "Travel & Transport": "Transport",
        "Health & Medical": "Health",
        "Shopping & Personal": "Shopping",
        "Shopping & Clothes": "Shopping",
        "Entertainment & Social": "Fun",
        "Social Life & Entertainment": "Fun",
        "Bills & Subscriptions": "Other",
        "Bills & Utilities": "Other",
        "Education & Learning": "Other",
        "Investments & Savings": "Savings",
        "Investments": "Savings",
        "Miscellaneous": "Other",
        "General": "Other",
        "Income": "Other Income",
    }
    cat = legacy_aliases.get(cat, cat)

    return cat, subcat or None
