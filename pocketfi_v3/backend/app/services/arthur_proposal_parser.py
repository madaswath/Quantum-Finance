"""Extract structured Arthur proposals from LLM output — proposals never mutate DB directly."""

from __future__ import annotations

import json
import re
from typing import Any


_PROPOSAL_BLOCK = re.compile(r"```(?:json)?\s*(\{[\s\S]*?\})\s*```", re.IGNORECASE)


def _coerce_proposal(raw: dict[str, Any]) -> dict[str, Any] | None:
    ptype = (raw.get("type") or raw.get("proposal_type") or "").strip()
    if not ptype:
        return None
    return {
        "type": ptype,
        "title": raw.get("title") or "Suggested change",
        "summary": raw.get("summary") or raw.get("reason") or "",
        "changes": raw.get("changes") or {},
        "entity_id": raw.get("transaction_id") or raw.get("entity_id"),
        "requires_user_approval": True,
    }


def parse_arthur_proposals(text: str) -> tuple[str, list[dict[str, Any]]]:
    """
    Returns cleaned reply text (proposal JSON blocks removed) and structured proposals.
    """
    proposals: list[dict[str, Any]] = []
    cleaned = text or ""

    for match in _PROPOSAL_BLOCK.finditer(text or ""):
        try:
            payload = json.loads(match.group(1))
        except json.JSONDecodeError:
            continue
        if isinstance(payload, dict) and "proposals" in payload:
            for item in payload.get("proposals") or []:
                if isinstance(item, dict):
                    coerced = _coerce_proposal(item)
                    if coerced:
                        proposals.append(coerced)
        elif isinstance(payload, dict):
            coerced = _coerce_proposal(payload)
            if coerced:
                proposals.append(coerced)
        cleaned = cleaned.replace(match.group(0), "").strip()

    inline = re.search(r"<arthur_proposals>([\s\S]*?)</arthur_proposals>", text or "", re.IGNORECASE)
    if inline:
        try:
            payload = json.loads(inline.group(1))
            for item in payload if isinstance(payload, list) else payload.get("proposals", []):
                if isinstance(item, dict):
                    coerced = _coerce_proposal(item)
                    if coerced:
                        proposals.append(coerced)
        except json.JSONDecodeError:
            pass
        cleaned = re.sub(r"<arthur_proposals>[\s\S]*?</arthur_proposals>", "", cleaned, flags=re.IGNORECASE).strip()

    return cleaned, proposals[:5]
