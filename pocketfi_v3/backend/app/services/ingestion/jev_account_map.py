"""Jev fallback: map statement account labels to existing PocketFi accounts."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Any

from app.core.config import settings
from app.services.ingestion.jev_client import jev_choice_answer, jev_confidence_to_band, jev_configured, jev_systemone_sync
from app.services.ingestion.privacy_sanitize import sanitize_header_label

logger = logging.getLogger("pocketfi.import.jev_account")

_NO_MATCH_KEY = "__none__"


def jev_account_mapping_enabled() -> bool:
    return bool(getattr(settings, "IMPORT_JEV_ACCOUNT_ENABLED", True))


@dataclass
class AccountMappingHint:
    statement_label: str
    account_id: str | None
    account_name: str | None
    confidence: str
    source: str
    requires_review: bool


def _account_criteria(existing_accounts: list[dict[str, str]]) -> dict[str, str]:
    criteria: dict[str, str] = {_NO_MATCH_KEY: "No existing account matches; user should create or pick manually."}
    for a in existing_accounts:
        aid = str(a.get("id") or "").strip()
        if not aid:
            continue
        name = sanitize_header_label(str(a.get("name") or ""))
        typ = str(a.get("type") or "bank")
        criteria[aid] = f"Existing PocketFi account: {name} ({typ})"
    return criteria


def _label_question_id(label: str) -> str:
    safe = "".join(ch if ch.isalnum() else "_" for ch in label.lower())[:48] or "label"
    return f"acct_{safe}"


def classify_statement_accounts_with_jev(
    *,
    unmapped_labels: list[str],
    existing_accounts: list[dict[str, str]],
) -> dict[str, AccountMappingHint]:
    if not unmapped_labels or not jev_account_mapping_enabled() or not jev_configured():
        return {}

    allowed = {str(a["id"]) for a in existing_accounts if a.get("id")}
    id_to_name = {str(a["id"]): str(a.get("name") or "") for a in existing_accounts if a.get("id")}

    payload = {
        "allowed_accounts": [
            {
                "id": str(a["id"]),
                "name": sanitize_header_label(str(a.get("name") or "")),
                "type": str(a.get("type") or "bank"),
            }
            for a in existing_accounts[:40]
        ],
        "statement_labels": [sanitize_header_label(l) for l in unmapped_labels[:30]],
    }
    if not payload["allowed_accounts"] or not payload["statement_labels"]:
        return {}

    criteria = _account_criteria(payload["allowed_accounts"])
    questions: dict[str, Any] = {}
    label_by_qid: dict[str, str] = {}
    for raw_label in payload["statement_labels"]:
        qid = _label_question_id(raw_label)
        label_by_qid[qid] = raw_label
        questions[qid] = {
            "type": "choice",
            "instructions": (
                f"Match statement account label '{raw_label}' to one existing PocketFi account, "
                "or choose no match when unsure."
            ),
            "criteria": criteria,
        }

    try:
        response = jev_systemone_sync(state=json.dumps(payload, separators=(",", ":")), questions=questions)
        if not response:
            return {}
    except Exception as exc:
        logger.info("jev account mapping skipped: %s", type(exc).__name__)
        return {}

    out: dict[str, AccountMappingHint] = {}
    for qid, label in label_by_qid.items():
        choice, jev_conf = jev_choice_answer(response, qid)
        conf = jev_confidence_to_band(jev_conf)
        aid_str = str(choice or "").strip()
        if aid_str == _NO_MATCH_KEY or not aid_str or aid_str not in allowed:
            aid_str = ""
        requires = conf in ("REVIEW_REQUIRED",) or not aid_str
        out[label.lower()] = AccountMappingHint(
            statement_label=label,
            account_id=aid_str or None,
            account_name=id_to_name.get(aid_str) if aid_str else None,
            confidence=conf,
            source="jev",
            requires_review=requires,
        )
    return out


def hint_public(h: AccountMappingHint) -> dict[str, Any]:
    return {
        "statement_label": h.statement_label,
        "suggested_account_id": h.account_id,
        "suggested_account_name": h.account_name,
        "confidence": h.confidence,
        "source": h.source,
        "requires_review": h.requires_review,
    }
