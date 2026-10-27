"""DPDP-style privacy preferences, retention, and payment-payload minimization."""

from __future__ import annotations

import hashlib
import json
import re
from datetime import datetime, timedelta, timezone
from typing import Any

from sqlalchemy import text
from sqlalchemy.orm import Session

POLICY_VERSION = "2026.10.26"

RETENTION_POLICY: list[dict[str, str]] = [
    {
        "item": "Profile, ledger, goals, and budgets",
        "period": "Kept until you delete the account.",
    },
    {
        "item": "Bank SMS text",
        "period": "Off by default. If you turn it on, the text is deleted after 30 days.",
    },
    {
        "item": "Loan account numbers",
        "period": "Last 4 digits unless you allow the full number in Settings.",
    },
    {
        "item": "Email verification codes",
        "period": "Stored only as a hash, then removed after use or within 24 hours.",
    },
    {
        "item": "Payments",
        "period": "Amount and order id kept for tax records. Email, phone, and UPI VPA are removed from the stored payload.",
    },
    {
        "item": "Deleted account email",
        "period": "Only a hash is kept, so the address itself is not stored after deletion.",
    },
]

_DEFAULTS: dict[str, Any] = {
    "policy_version": POLICY_VERSION,
    "accepted_privacy_policy": False,
    "accepted_data_sharing": False,
    "accepted_at": None,
    "store_bank_sms": False,
    "store_full_loan_numbers": False,
    "arthur_ledger_context": True,
    "personalized_insights": True,
}

_PII_KEYS = {
    "email",
    "contact",
    "phone",
    "mobile",
    "vpa",
    "customer_email",
    "customer_contact",
    "upi",
}


def default_preferences(*, accepted: bool = False) -> dict[str, Any]:
    prefs = dict(_DEFAULTS)
    prefs["accepted_privacy_policy"] = accepted
    prefs["accepted_data_sharing"] = accepted
    if accepted:
        prefs["accepted_at"] = datetime.now(timezone.utc).isoformat()
    return prefs


def read_preferences(raw: str | None) -> dict[str, Any]:
    prefs = default_preferences()
    if not raw:
        return prefs
    try:
        loaded = json.loads(raw)
    except json.JSONDecodeError:
        return prefs
    if isinstance(loaded, dict):
        for key in _DEFAULTS:
            if key in loaded:
                prefs[key] = loaded[key]
    return prefs


def dump_preferences(prefs: dict[str, Any]) -> str:
    clean = read_preferences(json.dumps(prefs))
    clean["policy_version"] = POLICY_VERSION
    return json.dumps(clean, separators=(",", ":"))


def public_policy() -> dict[str, Any]:
    return {
        "policy_version": POLICY_VERSION,
        "summary": (
            "PocketFi stores your profile and the ledger you enter so it can show balances, "
            "budgets, and goals. It does not sell personal data. Arthur sees your ledger only "
            "if you leave that sharing control on. Bank SMS text and full loan numbers stay off "
            "unless you turn them on in Settings."
        ),
        "data_sharing": (
            "Payment processing uses Razorpay. Email delivery uses the configured mail provider. "
            "Arthur uses the configured model provider and receives only the financial context "
            "needed to answer you. Account numbers in that context are masked."
        ),
        "retention": RETENTION_POLICY,
        "choices": [
            "store_bank_sms",
            "store_full_loan_numbers",
            "arthur_ledger_context",
            "personalized_insights",
        ],
    }


def email_hash(email: str) -> str:
    normalized = email.lower().strip()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def mask_loan_account(value: str | None, *, store_full: bool) -> str | None:
    if value is None:
        return None
    digits = re.sub(r"\s+", "", str(value))
    if not digits:
        return None
    if store_full:
        return digits[:32]
    if len(digits) <= 4:
        return "X" * len(digits)
    return "X" * (len(digits) - 4) + digits[-4:]


def allow_raw_sms(prefs: dict[str, Any], raw_sms: str | None) -> str | None:
    if not raw_sms or not prefs.get("store_bank_sms"):
        return None
    return raw_sms[:4000]


def _strip_pii(value: Any) -> Any:
    if isinstance(value, dict):
        cleaned = {}
        for key, item in value.items():
            if str(key).lower() in _PII_KEYS:
                continue
            cleaned[key] = _strip_pii(item)
        return cleaned
    if isinstance(value, list):
        return [_strip_pii(item) for item in value]
    if isinstance(value, str) and "@" in value and " " not in value:
        return "[redacted-email]"
    return value


def minimize_payment_payload(raw: str | None) -> str | None:
    if not raw:
        return raw
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        return re.sub(r"[\w.+-]+@[\w.-]+\.\w+", "[redacted-email]", raw)[:4000]
    return json.dumps(_strip_pii(parsed), default=str, separators=(",", ":"))[:4000]


def apply_retention(db: Session) -> dict[str, int]:
    """Drop expired OTP rows and bank SMS text past the 30-day window."""
    otp = db.execute(
        text("DELETE FROM otp_verifications WHERE created_at < :cutoff"),
        {"cutoff": datetime.now(timezone.utc) - timedelta(days=1)},
    )
    sms = db.execute(
        text(
            """
            UPDATE transactions
            SET raw_sms = NULL
            WHERE raw_sms IS NOT NULL
              AND created_at < :cutoff
            """
        ),
        {"cutoff": datetime.now(timezone.utc) - timedelta(days=30)},
    )
    db.commit()
    return {"otp_rows_deleted": int(otp.rowcount or 0), "sms_cleared": int(sms.rowcount or 0)}
