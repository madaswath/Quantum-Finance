"""Transaction nature classification — runs before expense/income categorization."""

from __future__ import annotations

import re
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field

from app.services.ingestion.column_semantics import ConfidenceBand
from app.services.parser_service import match_account_name

ConfidenceBandNature = ConfidenceBand


class TransactionNature(str, Enum):
    INCOME = "INCOME"
    EXPENSE = "EXPENSE"
    INTERNAL_TRANSFER = "INTERNAL_TRANSFER"
    CREDIT_CARD_PAYMENT = "CREDIT_CARD_PAYMENT"
    INVESTMENT_TRANSFER = "INVESTMENT_TRANSFER"
    INVESTMENT_TRANSACTION = "INVESTMENT_TRANSACTION"
    LOAN_PAYMENT = "LOAN_PAYMENT"
    REFUND = "REFUND"
    UNKNOWN = "UNKNOWN"


JEV_NATURE_CHOICES = [n.value for n in TransactionNature if n != TransactionNature.UNKNOWN]

_TRANSFER_TERMS = (
    "neft",
    "imps",
    "rtgs",
    "upi",
    "transfer",
    "trf",
    "xfer",
    "sent to",
    "received from",
    "self",
    "own account",
)
_BROKER_TERMS = ("zerodha", "groww", "upstox", "angel one", "icici direct", "funds added", "payin")
_INVEST_TRADE_TERMS = ("buy ", "sell ", "sip", "mutual fund", "mf ", "dividend", "brokerage", "bse", "nse")
_CARD_PAYMENT_TERMS = ("credit card payment", "card payment", "cc payment", "payment received", "bill pay")
_LOAN_TERMS = ("emi", "loan repayment", "home loan", "personal loan", "mortgage")


class NatureClassification(BaseModel):
    nature: TransactionNature
    confidence: ConfidenceBandNature
    evidence: list[str] = Field(default_factory=list)
    requires_review: bool = False
    source: Literal["deterministic", "jev", "legacy_direction"] = "deterministic"


def _blob(*parts: str | None) -> str:
    return " ".join(p.strip().lower() for p in parts if p and str(p).strip())


def _is_credit_direction(raw_dir: str, *, debit_val: float, credit_val: float) -> bool | None:
    d = (raw_dir or "").lower()
    if credit_val > 0 and debit_val == 0:
        return True
    if debit_val > 0 and credit_val == 0:
        return False
    if any(k in d for k in ("income", "credit", "deposit", "cr")):
        return True
    if any(k in d for k in ("exp", "debit", "withdrawal", "dr")):
        return False
    return None


def _counterparty_is_owned_account(
    *,
    category: str | None,
    subcategory: str | None,
    known_account_names: set[str],
    source: str | None,
) -> bool:
    for field in (category, subcategory):
        matched = match_account_name(field or "", known_account_names)
        if matched and source and matched.lower() != source.lower():
            return True
    return False


def classify_transaction_nature_deterministic(
    *,
    narration: str | None,
    merchant: str | None = None,
    raw_direction: str | None = None,
    debit_val: float = 0.0,
    credit_val: float = 0.0,
    source_account_name: str | None = None,
    source_account_type: str | None = None,
    raw_category: str | None = None,
    raw_subcategory: str | None = None,
    known_account_names: set[str] | None = None,
) -> NatureClassification:
    known = known_account_names or set()
    text = _blob(narration, merchant, raw_category)
    is_credit = _is_credit_direction(raw_direction or "", debit_val=debit_val, credit_val=credit_val)
    acct_type = (source_account_type or "bank").lower()

    if acct_type == "credit_card":
        if is_credit is not False and any(k in text for k in _CARD_PAYMENT_TERMS):
            return NatureClassification(
                nature=TransactionNature.CREDIT_CARD_PAYMENT,
                confidence="HIGH",
                evidence=["credit_card_statement_payment_credit"],
            )
        if is_credit is not False and any(k in text for k in ("refund", "reversal", "chargeback")):
            return NatureClassification(
                nature=TransactionNature.REFUND,
                confidence="HIGH",
                evidence=["credit_card_refund"],
            )
        if is_credit is False or debit_val > 0:
            if any(k in text for k in ("fee", "finance charge", "late fee", "annual fee")):
                return NatureClassification(
                    nature=TransactionNature.EXPENSE,
                    confidence="MEDIUM",
                    evidence=["credit_card_fee"],
                )
            return NatureClassification(
                nature=TransactionNature.EXPENSE,
                confidence="HIGH" if text.strip() else "MEDIUM",
                evidence=["credit_card_purchase"],
            )

    if acct_type == "broker":
        if any(k in text for k in _INVEST_TRADE_TERMS):
            if "dividend" in text and is_credit is not False:
                return NatureClassification(
                    nature=TransactionNature.INCOME,
                    confidence="HIGH",
                    evidence=["broker_dividend"],
                )
            return NatureClassification(
                nature=TransactionNature.INVESTMENT_TRANSACTION,
                confidence="HIGH",
                evidence=["broker_trade_on_broker_account"],
            )
        if is_credit is not False and any(k in text for k in ("withdraw", "payout", "pay out", "redemption")):
            return NatureClassification(
                nature=TransactionNature.INVESTMENT_TRANSFER,
                confidence="MEDIUM",
                evidence=["broker_withdrawal_to_bank"],
            )
        if is_credit is False and any(k in text for k in _BROKER_TERMS):
            return NatureClassification(
                nature=TransactionNature.INVESTMENT_TRANSFER,
                confidence="MEDIUM",
                evidence=["broker_funding_on_broker_account"],
            )

    if any(k in text for k in ("salary", "payroll", "wage", "stipend")):
        return NatureClassification(
            nature=TransactionNature.INCOME,
            confidence="HIGH",
            evidence=["salary_pattern"],
        )
    if "interest" in text and is_credit is not False:
        return NatureClassification(
            nature=TransactionNature.INCOME,
            confidence="HIGH",
            evidence=["interest_credit"],
        )
    if any(k in text for k in ("refund", "reversal", "chargeback")) and is_credit is not False:
        return NatureClassification(
            nature=TransactionNature.REFUND,
            confidence="HIGH",
            evidence=["refund_pattern"],
        )

    if any(k in text for k in _CARD_PAYMENT_TERMS):
        return NatureClassification(
            nature=TransactionNature.CREDIT_CARD_PAYMENT,
            confidence="HIGH",
            evidence=["credit_card_payment_terms"],
        )

    if _counterparty_is_owned_account(
        category=raw_category,
        subcategory=raw_subcategory,
        known_account_names=known,
        source=source_account_name,
    ) or (
        any(k in text for k in _TRANSFER_TERMS)
        and any(k in text for k in ("self", "own", "to sb", "to hdfc", "to icici"))
    ):
        return NatureClassification(
            nature=TransactionNature.INTERNAL_TRANSFER,
            confidence="MEDIUM",
            evidence=["transfer_narration_or_owned_counterparty"],
        )

    if any(k in text for k in _BROKER_TERMS) and "buy" not in text and "sell" not in text:
        return NatureClassification(
            nature=TransactionNature.INVESTMENT_TRANSFER,
            confidence="MEDIUM",
            evidence=["broker_funding_terms"],
        )

    if any(k in text for k in _INVEST_TRADE_TERMS):
        nature = TransactionNature.INVESTMENT_TRANSACTION
        if "dividend" in text:
            return NatureClassification(nature=TransactionNature.INCOME, confidence="HIGH", evidence=["dividend"])
        return NatureClassification(nature=nature, confidence="MEDIUM", evidence=["investment_trade_terms"])

    if any(k in text for k in _LOAN_TERMS):
        return NatureClassification(
            nature=TransactionNature.LOAN_PAYMENT,
            confidence="MEDIUM",
            evidence=["loan_emi_terms"],
        )

    if is_credit is True:
        if re.search(r"\b(credited|received|deposit)\b", text):
            return NatureClassification(
                nature=TransactionNature.INCOME,
                confidence="MEDIUM",
                evidence=["credit_direction"],
            )

    if is_credit is False:
        if any(k in text for k in ("swiggy", "zomato", "restaurant", "amazon", "uber", "pos ", "upi-")):
            return NatureClassification(
                nature=TransactionNature.EXPENSE,
                confidence="HIGH",
                evidence=["merchant_expense_pattern"],
            )
        if "atm" in text or "cash withdrawal" in text:
            return NatureClassification(
                nature=TransactionNature.EXPENSE,
                confidence="MEDIUM",
                evidence=["atm_withdrawal"],
            )
        if any(k in text for k in ("fee", "charge", "gst", "maintenance")):
            return NatureClassification(
                nature=TransactionNature.EXPENSE,
                confidence="MEDIUM",
                evidence=["bank_fee"],
            )

    if is_credit is False and debit_val > 0 and not text.strip():
        return NatureClassification(
            nature=TransactionNature.UNKNOWN,
            confidence="REVIEW_REQUIRED",
            evidence=["debit_without_narration"],
            requires_review=True,
        )

    if is_credit is False:
        return NatureClassification(
            nature=TransactionNature.UNKNOWN,
            confidence="REVIEW_REQUIRED",
            evidence=["ambiguous_debit"],
            requires_review=True,
        )
    if is_credit is True:
        return NatureClassification(
            nature=TransactionNature.INCOME,
            confidence="LOW",
            evidence=["credit_without_specific_pattern"],
            requires_review=True,
        )

    return NatureClassification(
        nature=TransactionNature.UNKNOWN,
        confidence="REVIEW_REQUIRED",
        evidence=["insufficient_evidence"],
        requires_review=True,
    )


def ledger_type_from_nature(nature: TransactionNature) -> str:
    """Map nature to legacy Transaction.type (income | expense | transfer)."""
    if nature in (
        TransactionNature.INTERNAL_TRANSFER,
        TransactionNature.CREDIT_CARD_PAYMENT,
        TransactionNature.INVESTMENT_TRANSFER,
    ):
        return "transfer"
    if nature in (TransactionNature.INCOME, TransactionNature.REFUND):
        return "income"
    if nature in (
        TransactionNature.EXPENSE,
        TransactionNature.INVESTMENT_TRANSACTION,
        TransactionNature.LOAN_PAYMENT,
    ):
        return "expense"
    return "expense"


def should_apply_expense_income_category(nature: TransactionNature) -> bool:
    return nature in (
        TransactionNature.INCOME,
        TransactionNature.EXPENSE,
        TransactionNature.REFUND,
        TransactionNature.INVESTMENT_TRANSACTION,
        TransactionNature.LOAN_PAYMENT,
    )


def nature_public_dict(result: NatureClassification) -> dict:
    return {
        "nature": result.nature.value,
        "confidence": result.confidence,
        "evidence": result.evidence,
        "requires_review": result.requires_review,
        "source": result.source,
    }
