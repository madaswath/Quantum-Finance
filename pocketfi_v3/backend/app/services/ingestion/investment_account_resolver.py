"""Resolve broker/investment account for holdings import previews."""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from typing import Any, Literal

from sqlalchemy.orm import Session

from app.models.finance import Account
from app.services.ingestion.jev_account_map import classify_statement_accounts_with_jev
from app.services.parser_service import match_account_name

AccountResolutionStatus = Literal["EXACT_MATCH", "LIKELY_MATCH", "AMBIGUOUS", "NO_MATCH"]

_INVESTMENT_ACCOUNT_TYPES = frozenset({"broker", "demat", "investment", "mutual_fund", "other"})
_BROKER_KEYWORDS = (
    "zerodha",
    "groww",
    "upstox",
    "angel",
    "icici direct",
    "hdfc securities",
    "kotak securities",
    "sharekhan",
    "paytm money",
    "5paisa",
)


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip().lower())


def _institution_from_filename(filename: str | None) -> str | None:
    if not filename:
        return None
    low = filename.lower()
    for kw in _BROKER_KEYWORDS:
        if kw.replace(" ", "") in low.replace(" ", "") or kw in low:
            return kw.title() if " " not in kw else kw.title()
    return None


def _institution_from_hints(hints: list[str]) -> str | None:
    for line in hints:
        low = line.lower()
        for kw in _BROKER_KEYWORDS:
            if kw in low:
                return kw.title() if kw != "icici direct" else "ICICI Direct"
    return None


def extract_investment_account_context(
    *,
    institution: str | None,
    filename: str | None,
    institution_hints: list[str] | None,
    source_sheet: str | None,
    broker_account_hints: list[str],
) -> dict[str, Any]:
    inst = institution or _institution_from_hints(institution_hints or []) or _institution_from_filename(filename)
    labels = [h for h in broker_account_hints if h and h.strip()]
    unique_labels = list(dict.fromkeys(labels))[:5]

    display_parts: list[str] = []
    if inst:
        display_parts.append(inst)
    if unique_labels:
        display_parts.append(unique_labels[0][:48])
    elif source_sheet and source_sheet.lower() not in ("sheet1", "holdings", "portfolio"):
        display_parts.append(source_sheet)

    display_name = " · ".join(display_parts) if display_parts else "Investment account"
    return {
        "institution": inst,
        "display_name": display_name,
        "source_labels": unique_labels,
        "source_sheet": source_sheet or "",
    }


@dataclass
class _ScoredAccount:
    account_id: str
    name: str
    account_type: str
    score: float
    reason: str


def _score_account_match(
    account: Account,
    *,
    display_name: str,
    institution: str | None,
    source_labels: list[str],
) -> _ScoredAccount | None:
    name = account.name or ""
    norm_name = _norm(name)
    norm_display = _norm(display_name)
    score = 0.0
    reasons: list[str] = []

    if norm_display and norm_name == norm_display:
        score = 1.0
        reasons.append("exact_name")
    elif norm_display and (norm_display in norm_name or norm_name in norm_display):
        score = max(score, 0.88)
        reasons.append("substring_name")

    for label in source_labels:
        matched = match_account_name(label, {name})
        if matched:
            score = max(score, 0.92)
            reasons.append("row_account_hint")

    if institution:
        inst_norm = _norm(institution)
        if inst_norm in norm_name:
            score = max(score, 0.75)
            reasons.append("institution_in_name")

    acct_type = (account.type or "").lower()
    if acct_type in _INVESTMENT_ACCOUNT_TYPES or acct_type == "broker":
        score += 0.05
        reasons.append("investment_type")

    if score < 0.5:
        return None
    return _ScoredAccount(
        account_id=str(account.id),
        name=name,
        account_type=account.type or "other",
        score=min(score, 1.0),
        reason=",".join(reasons),
    )


def resolve_investment_account(
    db: Session,
    user_id: str,
    *,
    institution: str | None,
    filename: str | None,
    institution_hints: list[str] | None,
    source_sheet: str | None,
    broker_account_hints: list[str],
) -> dict[str, Any]:
    """Deterministic (+ optional Jev) investment account resolution for one user."""
    ctx = extract_investment_account_context(
        institution=institution,
        filename=filename,
        institution_hints=institution_hints,
        source_sheet=source_sheet,
        broker_account_hints=broker_account_hints,
    )
    candidate_id = str(uuid.uuid4())
    display_name = ctx["display_name"]
    inst = ctx["institution"]

    accounts = (
        db.query(Account)
        .filter(Account.user_id == user_id, Account.is_active.is_(True))
        .order_by(Account.name.asc())
        .all()
    )

    scored: list[_ScoredAccount] = []
    for acct in accounts:
        hit = _score_account_match(
            acct,
            display_name=display_name,
            institution=inst,
            source_labels=ctx["source_labels"],
        )
        if hit:
            scored.append(hit)

    scored.sort(key=lambda s: (-s.score, s.name.lower()))
    top = scored[:8]

    candidates_public = [
        {
            "account_id": s.account_id,
            "name": s.name,
            "account_type": s.account_type,
            "score": round(s.score, 3),
            "reason": s.reason,
        }
        for s in top
    ]

    status: AccountResolutionStatus = "NO_MATCH"
    matched_id: str | None = None
    confidence = 0.0
    requires_user_selection = True

    if len(scored) == 1 and scored[0].score >= 0.95:
        status = "EXACT_MATCH"
        matched_id = scored[0].account_id
        confidence = scored[0].score
        requires_user_selection = False
    elif len(scored) == 1 and scored[0].score >= 0.72:
        status = "LIKELY_MATCH"
        matched_id = scored[0].account_id
        confidence = scored[0].score
        requires_user_selection = True
    elif len(scored) >= 2:
        best, second = scored[0], scored[1]
        if best.score >= 0.9 and best.score - second.score >= 0.12:
            status = "LIKELY_MATCH"
            matched_id = best.account_id
            confidence = best.score
            requires_user_selection = True
        else:
            status = "AMBIGUOUS"
            matched_id = best.account_id if best.score >= 0.7 else None
            confidence = best.score
            requires_user_selection = True
    elif len(scored) == 1:
        status = "LIKELY_MATCH"
        matched_id = scored[0].account_id
        confidence = scored[0].score
        requires_user_selection = True

    if status in ("NO_MATCH", "AMBIGUOUS") and ctx["source_labels"] and accounts:
        acc_list = [{"id": str(a.id), "name": a.name, "type": a.type or "bank"} for a in accounts]
        jev_hints = classify_statement_accounts_with_jev(
            unmapped_labels=[display_name, *ctx["source_labels"][:2]],
            existing_accounts=acc_list,
        )
        for label in [display_name, *ctx["source_labels"][:2]]:
            hint = jev_hints.get(label.lower())
            if not hint or not hint.account_id:
                continue
            if hint.confidence == "HIGH" and not hint.requires_review:
                status = "LIKELY_MATCH"
                matched_id = hint.account_id
                confidence = 0.85
                requires_user_selection = True
                candidates_public.insert(
                    0,
                    {
                        "account_id": hint.account_id,
                        "name": hint.account_name or label,
                        "account_type": "broker",
                        "score": 0.85,
                        "reason": "jev_match",
                    },
                )
                break

    account_candidate = {
        "candidate_id": candidate_id,
        "institution": inst,
        "display_name": display_name,
        "account_type": "investment",
        "resolution_status": status,
        "matched_account_id": matched_id,
        "confidence": round(confidence, 3),
        "candidates": candidates_public,
        "requires_review": status in ("LIKELY_MATCH", "AMBIGUOUS", "NO_MATCH"),
        "requires_user_selection": requires_user_selection,
        "allow_create": status == "NO_MATCH",
        "source_labels": ctx["source_labels"],
    }

    account_resolution = {
        "status": status,
        "matched_account_id": matched_id,
        "display_name": display_name,
        "institution": inst,
        "confidence": round(confidence, 3),
        "candidates": candidates_public,
        "requires_user_selection": requires_user_selection,
        "allow_create": status == "NO_MATCH",
    }

    return {
        "accounts": [account_candidate],
        "account_resolution": account_resolution,
    }
