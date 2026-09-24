"""Stage 6 — internal transfer matching."""

from __future__ import annotations

from datetime import date

from app.services.ingestion.transfer_matcher import (
    TransferLeg,
    TransferMatchQuality,
    _score_pair,
    apply_transfer_matches_to_preview,
    match_internal_transfers,
)


def _leg(
    index: int,
    account: str,
    amount: float,
    *,
    outflow: bool,
    day: date,
    narration: str = "",
    reference: str | None = None,
    nature: str = "INTERNAL_TRANSFER",
) -> TransferLeg:
    return TransferLeg(
        index=index,
        user_id="user_a",
        account_name=account,
        account_id=f"id-{account}",
        amount=amount,
        posting_date=day,
        is_outflow=outflow,
        narration=narration,
        reference=reference,
        nature=nature,
    )


def test_exact_same_day_transfer():
    out_leg = _leg(0, "HDFC", 20000, outflow=True, day=date(2024, 1, 1), narration="NEFT TO SBI")
    in_leg = _leg(1, "SBI", 20000, outflow=False, day=date(2024, 1, 1), narration="NEFT FROM HDFC")
    q, ev = _score_pair(out_leg, in_leg, known_accounts={"HDFC", "SBI"})
    assert q == TransferMatchQuality.EXACT_TRANSFER_MATCH
    assert "same_day" in ev


def test_next_day_settlement():
    out_leg = _leg(0, "HDFC", 5000, outflow=True, day=date(2024, 1, 1))
    in_leg = _leg(1, "SBI", 5000, outflow=False, day=date(2024, 1, 2))
    q, _ = _score_pair(out_leg, in_leg, known_accounts={"HDFC", "SBI"})
    assert q in (TransferMatchQuality.EXACT_TRANSFER_MATCH, TransferMatchQuality.LIKELY_TRANSFER_MATCH)


def test_matching_utr():
    ref = "HDFCN12345678901"
    out_leg = _leg(0, "HDFC", 1000, outflow=True, day=date(2024, 1, 1), reference=ref, narration=f"NEFT REF {ref}")
    in_leg = _leg(1, "SBI", 1000, outflow=False, day=date(2024, 1, 1), reference=ref)
    q, ev = _score_pair(out_leg, in_leg, known_accounts={"HDFC", "SBI"})
    assert q == TransferMatchQuality.EXACT_TRANSFER_MATCH
    assert "matching_reference" in ev


def test_cross_user_rejection():
    out_leg = _leg(0, "HDFC", 1000, outflow=True, day=date(2024, 1, 1))
    in_leg = _leg(1, "SBI", 1000, outflow=False, day=date(2024, 1, 1))
    in_leg.user_id = "user_b"
    q, ev = _score_pair(out_leg, in_leg, known_accounts={"HDFC", "SBI"})
    assert q == TransferMatchQuality.NOT_TRANSFER
    assert "cross_user_rejected" in ev


def test_same_amount_unrelated_not_auto_linked():
    out_leg = _leg(0, "HDFC", 999, outflow=True, day=date(2024, 1, 1), narration="UPI SWIGGY", nature="EXPENSE")
    in_leg = _leg(1, "SBI", 999, outflow=False, day=date(2024, 1, 1), narration="UPI ZOMATO", nature="EXPENSE")
    pairs, _ = match_internal_transfers([out_leg, in_leg], known_account_names={"HDFC", "SBI"})
    assert pairs == []


def test_pair_links_preview_rows():
    out_leg = _leg(0, "HDFC", 20000, outflow=True, day=date(2024, 1, 1), narration="NEFT TO SBI")
    in_leg = _leg(1, "SBI", 20000, outflow=False, day=date(2024, 1, 1), narration="NEFT FROM HDFC")
    pairs, _ = match_internal_transfers([out_leg, in_leg], known_account_names={"HDFC", "SBI"})
    preview = [
        {"source": "HDFC", "amount": 20000, "merchant": "NEFT TO SBI"},
        {"source": "SBI", "amount": 20000, "merchant": "NEFT FROM HDFC"},
    ]
    stats = apply_transfer_matches_to_preview(preview, pairs, pending_one_sided=[], account_name_to_id={"hdfc": "1", "sbi": "2"})
    assert stats["transfer_pairs_linked"] == 1
    assert preview[0]["type"] == "transfer"
    assert preview[0]["transaction_nature"] == "INTERNAL_TRANSFER"
    assert preview[1]["type"] == "transfer"


def test_one_sided_transfer_pending():
    out_leg = _leg(0, "HDFC", 15000, outflow=True, day=date(2024, 1, 1), narration="NEFT TO SELF SBI 7392")
    pairs, pending = match_internal_transfers([out_leg], known_account_names={"HDFC", "SBI"})
    assert pairs == []
    assert len(pending) == 1
    preview = [{"source": "HDFC", "amount": 15000, "merchant": out_leg.narration}]
    apply_transfer_matches_to_preview(preview, pairs, pending_one_sided=pending, account_name_to_id={"hdfc": "1"})
    assert preview[0]["transfer"]["status"] == "pending_counterpart"
