"""Internal transfer matcher — same user, opposite legs, no cross-tenant pairing."""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass, field
from datetime import date, timedelta
from enum import Enum
from typing import Any

from app.services.ingestion.special_transfer import (
    infer_paired_transfer_nature,
    pending_one_sided_nature,
    should_reject_false_transfer_pair,
)
from app.services.ingestion.transaction_nature import TransactionNature
from app.services.parser_service import match_account_name

UTR_PATTERN = re.compile(r"\b(?:UTR|REF|IMPS|NEFT|RTGS)[:\s#-]*([A-Z0-9]{8,22})\b", re.I)
UTR_FALLBACK = re.compile(r"\b([A-Z0-9]{12,22})\b")

DATE_WINDOW_DAYS = 3


class TransferMatchQuality(str, Enum):
    EXACT_TRANSFER_MATCH = "EXACT_TRANSFER_MATCH"
    LIKELY_TRANSFER_MATCH = "LIKELY_TRANSFER_MATCH"
    POSSIBLE_TRANSFER = "POSSIBLE_TRANSFER"
    NOT_TRANSFER = "NOT_TRANSFER"


@dataclass
class TransferLeg:
    index: int
    user_id: str
    account_name: str
    account_id: str | None
    amount: float
    posting_date: date
    is_outflow: bool
    narration: str
    reference: str | None = None
    nature: str = "UNKNOWN"
    account_type: str = "bank"
    existing_transaction_id: str | None = None
    matched: bool = False


@dataclass
class TransferPairMatch:
    quality: TransferMatchQuality
    out_leg: TransferLeg
    in_leg: TransferLeg
    evidence: list[str] = field(default_factory=list)
    group_key: str = field(default_factory=lambda: str(uuid.uuid4()))
    requires_confirmation: bool = False
    paired_nature: str = TransactionNature.INTERNAL_TRANSFER.value


def extract_reference(text: str | None) -> str | None:
    if not text:
        return None
    m = UTR_PATTERN.search(text)
    if m:
        return m.group(1).upper()
    m2 = UTR_FALLBACK.search(text.upper())
    if m2:
        return m2.group(1).upper()
    return None


def _direction_is_outflow(direction_raw: str | None, *, debit: float = 0, credit: float = 0) -> bool:
    if debit > 0 and credit == 0:
        return True
    if credit > 0 and debit == 0:
        return False
    d = (direction_raw or "").lower()
    if any(k in d for k in ("exp", "debit", "withdrawal", "dr", "paid out")):
        return True
    if any(k in d for k in ("income", "credit", "deposit", "cr", "received")):
        return False
    return True


def leg_from_preview_row(
    index: int,
    row: dict[str, Any],
    *,
    user_id: str,
    account_name_to_id: dict[str, str],
    account_type_by_name: dict[str, str] | None = None,
) -> TransferLeg:
    source = str(row.get("source") or "Cash Account")
    type_by_name = account_type_by_name or {}
    direction = row.get("direction_raw") or row.get("direction") or ""
    amount = float(row.get("amount") or 0)
    narration = str(row.get("merchant") or row.get("note") or "")
    parsed = row.get("_parsed_date")
    if not isinstance(parsed, date):
        parsed = date.today()
    return TransferLeg(
        index=index,
        user_id=user_id,
        account_name=source,
        account_id=account_name_to_id.get(source.lower()),
        amount=round(abs(amount), 2),
        posting_date=parsed,
        is_outflow=_direction_is_outflow(direction),
        narration=narration,
        reference=extract_reference(narration),
        nature=str(row.get("transaction_nature") or "UNKNOWN"),
        account_type=type_by_name.get(source.lower(), "bank"),
    )


def _transfer_like(leg: TransferLeg) -> bool:
    if leg.nature in (
        TransactionNature.INTERNAL_TRANSFER.value,
        TransactionNature.INVESTMENT_TRANSFER.value,
        TransactionNature.CREDIT_CARD_PAYMENT.value,
    ):
        return True
    text = leg.narration.lower()
    return any(
        k in text
        for k in (
            "neft",
            "imps",
            "rtgs",
            "transfer",
            "trf",
            "self transfer",
            "to self",
            "from self",
            "between accounts",
        )
    )


def _account_hint_in_narration(narration: str, account_name: str) -> bool:
    if not narration or not account_name:
        return False
    last4 = re.search(r"(\d{4})", account_name)
    if last4 and last4.group(1) in narration:
        return True
    norm = account_name.lower()
    return norm in narration.lower() or norm.split()[0] in narration.lower()


def _score_pair(out_leg: TransferLeg, in_leg: TransferLeg, *, known_accounts: set[str]) -> tuple[TransferMatchQuality, list[str]]:
    evidence: list[str] = []
    if out_leg.user_id != in_leg.user_id:
        return TransferMatchQuality.NOT_TRANSFER, ["cross_user_rejected"]
    reject, reject_reason = should_reject_false_transfer_pair(out_leg, in_leg)
    if reject:
        return TransferMatchQuality.NOT_TRANSFER, [reject_reason]
    if not out_leg.is_outflow or in_leg.is_outflow:
        return TransferMatchQuality.NOT_TRANSFER, ["direction_mismatch"]
    if out_leg.amount != in_leg.amount:
        return TransferMatchQuality.NOT_TRANSFER, ["amount_mismatch"]
    if out_leg.account_name.lower() == in_leg.account_name.lower():
        return TransferMatchQuality.NOT_TRANSFER, ["same_account"]

    day_delta = abs((out_leg.posting_date - in_leg.posting_date).days)
    if day_delta > DATE_WINDOW_DAYS:
        return TransferMatchQuality.NOT_TRANSFER, ["date_window_exceeded"]

    quality = TransferMatchQuality.LIKELY_TRANSFER_MATCH
    evidence.append("same_user_opposite_direction_equal_amount")

    if out_leg.reference and in_leg.reference and out_leg.reference == in_leg.reference:
        evidence.append("matching_reference")
        quality = TransferMatchQuality.EXACT_TRANSFER_MATCH

    paired_nature = infer_paired_transfer_nature(out_leg, in_leg)
    if paired_nature == TransactionNature.CREDIT_CARD_PAYMENT:
        evidence.append("credit_card_payment_pair")
        quality = TransferMatchQuality.EXACT_TRANSFER_MATCH
    elif paired_nature == TransactionNature.INVESTMENT_TRANSFER:
        evidence.append("investment_transfer_pair")
        if quality == TransferMatchQuality.LIKELY_TRANSFER_MATCH:
            quality = TransferMatchQuality.EXACT_TRANSFER_MATCH

    if day_delta == 0:
        evidence.append("same_day")
    elif day_delta <= 1:
        evidence.append("next_day_settlement")

    dest_hint = match_account_name(in_leg.account_name, known_accounts)
    if _account_hint_in_narration(out_leg.narration, in_leg.account_name):
        evidence.append("destination_account_hint")
        quality = TransferMatchQuality.EXACT_TRANSFER_MATCH

    if not _transfer_like(out_leg) and not _transfer_like(in_leg):
        if quality == TransferMatchQuality.LIKELY_TRANSFER_MATCH:
            return TransferMatchQuality.POSSIBLE_TRANSFER, evidence + ["weak_transfer_narration"]

    return quality, evidence


def match_internal_transfers(
    legs: list[TransferLeg],
    *,
    known_account_names: set[str],
    auto_link_likely: bool = True,
) -> tuple[list[TransferPairMatch], list[TransferLeg]]:
    """Pair import/ledger legs. POSSIBLE_TRANSFER is never auto-linked."""
    outflows = [l for l in legs if l.is_outflow and not l.matched]
    inflows = [l for l in legs if not l.is_outflow and not l.matched]
    pairs: list[TransferPairMatch] = []

    candidates: list[tuple[int, TransferPairMatch]] = []

    for out_leg in outflows:
        for in_leg in inflows:
            quality, evidence = _score_pair(out_leg, in_leg, known_accounts=known_account_names)
            if quality == TransferMatchQuality.NOT_TRANSFER:
                continue
            rank = {TransferMatchQuality.EXACT_TRANSFER_MATCH: 3, TransferMatchQuality.LIKELY_TRANSFER_MATCH: 2, TransferMatchQuality.POSSIBLE_TRANSFER: 1}[quality]
            paired_nature = infer_paired_transfer_nature(out_leg, in_leg).value
            candidates.append(
                (
                    rank,
                    TransferPairMatch(
                        quality=quality,
                        out_leg=out_leg,
                        in_leg=in_leg,
                        evidence=evidence,
                        paired_nature=paired_nature,
                    ),
                )
            )

    candidates.sort(key=lambda x: (-x[0], x[1].out_leg.index, x[1].in_leg.index))
    used_out: set[int] = set()
    used_in: set[int] = set()

    for rank, pair in candidates:
        if pair.out_leg.index in used_out or pair.in_leg.index in used_in:
            continue
        if pair.quality == TransferMatchQuality.POSSIBLE_TRANSFER:
            continue
        if pair.quality == TransferMatchQuality.LIKELY_TRANSFER_MATCH and not auto_link_likely:
            pair.requires_confirmation = True
        pair.out_leg.matched = True
        pair.in_leg.matched = True
        used_out.add(pair.out_leg.index)
        used_in.add(pair.in_leg.index)
        pairs.append(pair)

    # Surface POSSIBLE as unmatched hints only (not in pairs list for auto apply)
    pending_one_sided = [l for l in legs if l.is_outflow and not l.matched and _transfer_like(l)]
    return pairs, pending_one_sided


def apply_transfer_matches_to_preview(
    preview_rows: list[dict[str, Any]],
    pairs: list[TransferPairMatch],
    *,
    pending_one_sided: list[TransferLeg],
    account_name_to_id: dict[str, str],
) -> dict[str, int]:
    stats = {"transfer_pairs_linked": 0, "pending_one_sided": len(pending_one_sided)}
    for pair in pairs:
        if pair.requires_confirmation:
            continue
        for leg, counterpart, role in (
            (pair.out_leg, pair.in_leg, "out"),
            (pair.in_leg, pair.out_leg, "in"),
        ):
            idx = leg.index
            if idx < 0 or idx >= len(preview_rows):
                continue
            counterpart_name = counterpart.account_name
            row = preview_rows[idx]
            row["type"] = "transfer"
            row["transaction_nature"] = pair.paired_nature
            row["to_account_name"] = counterpart_name
            row["to_account_id"] = account_name_to_id.get(counterpart_name.lower())
            cp_index = counterpart.index if counterpart.index >= 0 else None
            row["transfer"] = {
                "match_quality": pair.quality.value,
                "group_key": pair.group_key,
                "counterpart_index": cp_index,
                "leg_role": role,
                "evidence": pair.evidence,
                "requires_confirmation": pair.requires_confirmation,
            }
        stats["transfer_pairs_linked"] += 1

    for leg in pending_one_sided:
        if leg.index >= len(preview_rows):
            continue
        row = preview_rows[leg.index]
        row["type"] = "transfer"
        row["transaction_nature"] = pending_one_sided_nature(leg).value
        row["transfer"] = {
            "match_quality": "PENDING_ONE_SIDED",
            "status": "pending_counterpart",
            "evidence": ["one_sided_transfer_narration"],
            "requires_confirmation": True,
        }
        stats["pending_one_sided"] += 0  # already counted

    return stats


def leg_from_existing_transaction(
    tx,
    *,
    user_id: str,
    account_name_by_id: dict[str, str],
    account_type_by_id: dict[str, str] | None = None,
) -> TransferLeg | None:
    """Build a leg from committed ledger row for counterpart matching."""
    if str(tx.user_id) != str(user_id):
        return None
    acc_name = account_name_by_id.get(str(tx.account_id), "Account")
    type_by_id = account_type_by_id or {}
    is_out = tx.type == "transfer" or tx.transaction_nature in (
        TransactionNature.INTERNAL_TRANSFER.value,
        TransactionNature.INVESTMENT_TRANSFER.value,
        TransactionNature.CREDIT_CARD_PAYMENT.value,
    )
    if tx.type == "income":
        is_out = False
    elif tx.type == "expense":
        is_out = True
    return TransferLeg(
        index=-1,
        user_id=user_id,
        account_name=acc_name,
        account_id=str(tx.account_id) if tx.account_id else None,
        amount=round(float(tx.amount), 2),
        posting_date=tx.transaction_date,
        is_outflow=is_out,
        narration=str(tx.merchant or tx.description or ""),
        reference=extract_reference(str(tx.merchant or tx.description or "")),
        nature=str(tx.transaction_nature or "UNKNOWN"),
        account_type=type_by_id.get(str(tx.account_id), "bank"),
        existing_transaction_id=str(tx.id),
    )
