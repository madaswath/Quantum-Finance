"""Credit-card payment and investment transfer pairing (account-type aware)."""

from __future__ import annotations

from typing import Any

from app.services.ingestion.transaction_nature import TransactionNature

TransferLegLike = Any

_CASH_BANK_TYPES = frozenset({"bank", "cash", "wallet", "other", ""})
_EXPENSE_LIKE_NATURES = frozenset(
    {
        TransactionNature.EXPENSE.value,
        TransactionNature.INVESTMENT_TRANSACTION.value,
        TransactionNature.LOAN_PAYMENT.value,
    }
)
_INVEST_TRADE_IN_NARRATION = ("buy ", "sell ", "sip", "mutual fund", "mf purchase", "equity")


def normalize_account_type(account_type: str | None) -> str:
    t = (account_type or "bank").strip().lower()
    if t == "credit_card":
        return "credit_card"
    if t == "broker":
        return "broker"
    if t in _CASH_BANK_TYPES:
        return "cash_bank"
    return "other"


def paired_transfer_nature(
    *,
    out_account_type: str | None,
    in_account_type: str | None,
) -> TransactionNature:
    out_kind = normalize_account_type(out_account_type)
    in_kind = normalize_account_type(in_account_type)
    if {out_kind, in_kind} == {"cash_bank", "credit_card"}:
        return TransactionNature.CREDIT_CARD_PAYMENT
    if {out_kind, in_kind} == {"cash_bank", "broker"}:
        return TransactionNature.INVESTMENT_TRANSFER
    return TransactionNature.INTERNAL_TRANSFER


def infer_paired_transfer_nature(out_leg: TransferLegLike, in_leg: TransferLegLike) -> TransactionNature:
    by_accounts = paired_transfer_nature(
        out_account_type=out_leg.account_type,
        in_account_type=in_leg.account_type,
    )
    if by_accounts != TransactionNature.INTERNAL_TRANSFER:
        return by_accounts
    if out_leg.nature == TransactionNature.CREDIT_CARD_PAYMENT.value or in_leg.nature == TransactionNature.CREDIT_CARD_PAYMENT.value:
        return TransactionNature.CREDIT_CARD_PAYMENT
    if out_leg.nature == TransactionNature.INVESTMENT_TRANSFER.value or in_leg.nature == TransactionNature.INVESTMENT_TRANSFER.value:
        return TransactionNature.INVESTMENT_TRANSFER
    return TransactionNature.INTERNAL_TRANSFER


def should_reject_false_transfer_pair(out_leg: TransferLegLike, in_leg: TransferLegLike) -> tuple[bool, str]:
    """Block same-amount unrelated legs and misleading bank 'BUY' narrations."""
    if out_leg.nature in _EXPENSE_LIKE_NATURES and in_leg.nature in _EXPENSE_LIKE_NATURES:
        return True, "both_legs_expense_like"

    out_text = (out_leg.narration or "").lower()
    in_text = (in_leg.narration or "").lower()
    out_kind = normalize_account_type(out_leg.account_type)
    in_kind = normalize_account_type(in_leg.account_type)

    if out_leg.nature == TransactionNature.EXPENSE.value and in_leg.nature == TransactionNature.EXPENSE.value:
        return True, "dual_expense_nature"

    if out_leg.nature == TransactionNature.EXPENSE.value and out_kind == "cash_bank" and in_kind == "cash_bank":
        return True, "unrelated_bank_expense_same_amount"

    if any(term in out_text for term in _INVEST_TRADE_IN_NARRATION) and in_kind != "broker":
        return True, "invest_trade_narration_without_broker_leg"

    if any(term in in_text for term in _INVEST_TRADE_IN_NARRATION) and out_kind != "broker":
        return True, "invest_trade_narration_without_broker_leg"

    if out_kind == "credit_card" and in_kind == "credit_card":
        return True, "credit_card_to_credit_card"

    return False, ""


def pending_one_sided_nature(leg: TransferLegLike) -> TransactionNature:
    if leg.nature in (
        TransactionNature.CREDIT_CARD_PAYMENT.value,
        TransactionNature.INVESTMENT_TRANSFER.value,
    ):
        return TransactionNature(leg.nature)
    kind = normalize_account_type(leg.account_type)
    text = (leg.narration or "").lower()
    if kind == "credit_card" and not leg.is_outflow:
        return TransactionNature.CREDIT_CARD_PAYMENT
    if kind == "broker" and leg.is_outflow and any(k in text for k in ("zerodha", "groww", "upstox", "payin", "funds")):
        return TransactionNature.INVESTMENT_TRANSFER
    if kind == "cash_bank" and leg.is_outflow and any(k in text for k in ("credit card", "card payment", "cc payment")):
        return TransactionNature.CREDIT_CARD_PAYMENT
    if kind == "cash_bank" and leg.is_outflow and any(k in text for k in ("zerodha", "groww", "upstox", "broker")):
        return TransactionNature.INVESTMENT_TRANSFER
    return TransactionNature.INTERNAL_TRANSFER
