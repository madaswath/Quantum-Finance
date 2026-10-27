"""Stage 7 — credit-card payments and investment transfer pairing."""

from __future__ import annotations

from datetime import date

from app.services.ingestion.special_transfer import paired_transfer_nature
from app.services.ingestion.transaction_nature import (
    TransactionNature,
    classify_transaction_nature_deterministic,
)
from app.services.ingestion.transfer_matcher import (
    TransferLeg,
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
    nature: str = "UNKNOWN",
    account_type: str = "bank",
) -> TransferLeg:
    return TransferLeg(
        index=index,
        user_id="u1",
        account_name=account,
        account_id=f"id-{account}",
        amount=amount,
        posting_date=day,
        is_outflow=outflow,
        narration=narration,
        nature=nature,
        account_type=account_type,
    )


def test_credit_card_purchase_is_expense():
    r = classify_transaction_nature_deterministic(
        narration="POS AMAZON IN",
        debit_val=4999.0,
        source_account_type="credit_card",
    )
    assert r.nature == TransactionNature.EXPENSE
    assert "credit_card_purchase" in r.evidence


def test_credit_card_payment_credit_on_statement():
    r = classify_transaction_nature_deterministic(
        narration="PAYMENT RECEIVED - THANK YOU",
        credit_val=25000.0,
        source_account_type="credit_card",
    )
    assert r.nature == TransactionNature.CREDIT_CARD_PAYMENT


def test_bank_cc_pair_nature():
    assert (
        paired_transfer_nature(out_account_type="bank", in_account_type="credit_card")
        == TransactionNature.CREDIT_CARD_PAYMENT
    )


def test_bank_broker_pair_nature():
    assert (
        paired_transfer_nature(out_account_type="bank", in_account_type="broker")
        == TransactionNature.INVESTMENT_TRANSFER
    )


def test_bank_to_credit_card_payment_linked():
    out_leg = _leg(
        0,
        "HDFC Savings",
        18000,
        outflow=True,
        day=date(2024, 3, 1),
        narration="BILL DESK CC PAYMENT",
        nature="CREDIT_CARD_PAYMENT",
        account_type="bank",
    )
    in_leg = _leg(
        1,
        "HDFC Regalia",
        18000,
        outflow=False,
        day=date(2024, 3, 1),
        narration="PAYMENT RECEIVED",
        nature="CREDIT_CARD_PAYMENT",
        account_type="credit_card",
    )
    pairs, _ = match_internal_transfers(
        [out_leg, in_leg],
        known_account_names={"HDFC Savings", "HDFC Regalia"},
    )
    assert len(pairs) == 1
    assert pairs[0].paired_nature == TransactionNature.CREDIT_CARD_PAYMENT.value
    preview = [
        {"source": "HDFC Savings", "amount": 18000},
        {"source": "HDFC Regalia", "amount": 18000},
    ]
    apply_transfer_matches_to_preview(
        preview,
        pairs,
        pending_one_sided=[],
        account_name_to_id={"hdfc savings": "1", "hdfc regalia": "2"},
    )
    assert preview[0]["transaction_nature"] == "CREDIT_CARD_PAYMENT"
    assert preview[1]["transaction_nature"] == "CREDIT_CARD_PAYMENT"


def test_bank_to_zerodha_investment_transfer_linked():
    out_leg = _leg(
        0,
        "ICICI Bank",
        50000,
        outflow=True,
        day=date(2024, 4, 10),
        narration="NEFT TO ZERODHA",
        nature="INVESTMENT_TRANSFER",
        account_type="bank",
    )
    in_leg = _leg(
        1,
        "Zerodha",
        50000,
        outflow=False,
        day=date(2024, 4, 10),
        narration="FUNDS ADDED",
        nature="INVESTMENT_TRANSFER",
        account_type="broker",
    )
    pairs, _ = match_internal_transfers([out_leg, in_leg], known_account_names={"ICICI Bank", "Zerodha"})
    assert len(pairs) == 1
    assert pairs[0].paired_nature == "INVESTMENT_TRANSFER"


def test_same_amount_buy_on_bank_not_paired_with_expense():
    out_leg = _leg(
        0,
        "HDFC",
        25000,
        outflow=True,
        day=date(2024, 5, 1),
        narration="UPI BUY GROCERIES",
        nature="EXPENSE",
        account_type="bank",
    )
    in_leg = _leg(
        1,
        "SBI",
        25000,
        outflow=False,
        day=date(2024, 5, 1),
        narration="SALARY CREDIT",
        nature="INCOME",
        account_type="bank",
    )
    pairs, _ = match_internal_transfers([out_leg, in_leg], known_account_names={"HDFC", "SBI"})
    assert pairs == []
