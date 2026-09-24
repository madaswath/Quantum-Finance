"""Minimize sensitive data before any external classifier (Jev/LLM)."""

from __future__ import annotations

import re

_ACCOUNT_DIGITS = re.compile(r"\b\d{8,18}\b")
_EMAIL = re.compile(r"\S+@\S+")
_PAN = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b", re.I)
_HOLDER = re.compile(r"\b(?:Mr|Mrs|Ms|Dr|Shri|Smt)\.?\s+[A-Za-z]+(?:\s+[A-Za-z]+){0,3}\b", re.I)


def sanitize_header_label(value: str) -> str:
    text = (value or "").strip()
    text = _ACCOUNT_DIGITS.sub("[acct]", text)
    text = _EMAIL.sub("[email]", text)
    text = _PAN.sub("[id]", text)
    return text[:120]


def sanitize_sample_cell(value: str) -> str:
    text = (value or "").strip()
    if not text:
        return ""
    text = _ACCOUNT_DIGITS.sub("[acct]", text)
    text = _EMAIL.sub("[email]", text)
    text = _HOLDER.sub("[holder]", text)
    # Keep merchant fragments; drop long narration tails
    if len(text) > 80:
        text = text[:80] + "…"
    return text
