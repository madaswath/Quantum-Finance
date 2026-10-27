"""Deterministic merchant extraction from bank/CC narrations."""

from __future__ import annotations

import re

from pydantic import BaseModel, Field

_UPI_MERCHANT = re.compile(
    r"\bUPI[-/]\s*([A-Za-z0-9][A-Za-z0-9\s&.\']{1,40}?)(?:[-/@]|$)",
    re.I,
)
_VPA_MERCHANT = re.compile(r"\bVPA\s+([A-Za-z0-9][A-Za-z0-9\s&.\'-]{1,40})", re.I)
_POS_MERCHANT = re.compile(r"\bPOS\s+([A-Za-z0-9][A-Za-z0-9\s&.\'-]{1,40})", re.I)
_AT_MERCHANT = re.compile(r"\b(?:AT|@)\s+([A-Za-z0-9][A-Za-z0-9\s&.\'-]{2,40})\b", re.I)
_NOISE_TAIL = re.compile(r"\b(?:REF|UTR|IMPS|NEFT|RTGS|TXN|ID|RRN)[:\s#-]*[A-Z0-9]+\b", re.I)
_DIGIT_RUN = re.compile(r"\b\d{6,}\b")

_BRAND_CANONICAL: dict[str, str] = {
    "swiggy": "Swiggy",
    "zomato": "Zomato",
    "blinkit": "Blinkit",
    "bigbasket": "BigBasket",
    "amazon": "Amazon",
    "flipkart": "Flipkart",
    "myntra": "Myntra",
    "uber": "Uber",
    "ola": "Ola",
    "irctc": "IRCTC",
    "netflix": "Netflix",
    "spotify": "Spotify",
    "zerodha": "Zerodha",
    "groww": "Groww",
    "upstox": "Upstox",
    "paytm": "Paytm",
    "phonepe": "PhonePe",
    "gpay": "Google Pay",
    "google pay": "Google Pay",
}


class MerchantNormalization(BaseModel):
    raw: str = ""
    merchant: str = ""
    confidence: str = "LOW"
    evidence: list[str] = Field(default_factory=list)


def _title_fragment(text: str) -> str:
    cleaned = re.sub(r"\s+", " ", (text or "").strip(" -/@."))
    if not cleaned:
        return ""
    lower = cleaned.lower()
    for key, label in _BRAND_CANONICAL.items():
        if key in lower:
            return label
    if cleaned.isupper() and len(cleaned) <= 24:
        return cleaned.title()
    return cleaned[:80]


def normalize_import_merchant(narration: str | None) -> MerchantNormalization:
    raw = (narration or "").strip()
    if not raw:
        return MerchantNormalization(raw="", merchant="", confidence="REVIEW_REQUIRED", evidence=["empty_narration"])

    working = _NOISE_TAIL.sub(" ", raw)
    working = _DIGIT_RUN.sub(" ", working)
    working = re.sub(r"\s+", " ", working).strip()

    for pattern, evidence_key in (
        (_UPI_MERCHANT, "upi_merchant_fragment"),
        (_VPA_MERCHANT, "vpa_merchant_fragment"),
        (_POS_MERCHANT, "pos_merchant_fragment"),
        (_AT_MERCHANT, "at_merchant_fragment"),
    ):
        m = pattern.search(working)
        if m:
            merchant = _title_fragment(m.group(1))
            if merchant:
                return MerchantNormalization(
                    raw=raw,
                    merchant=merchant,
                    confidence="HIGH",
                    evidence=[evidence_key],
                )

    fallback = _title_fragment(working.split(" - ")[0].split(" / ")[0][:60])
    if fallback:
        return MerchantNormalization(raw=raw, merchant=fallback, confidence="MEDIUM", evidence=["narration_prefix"])
    return MerchantNormalization(raw=raw, merchant=raw[:80], confidence="LOW", evidence=["raw_narration"])
