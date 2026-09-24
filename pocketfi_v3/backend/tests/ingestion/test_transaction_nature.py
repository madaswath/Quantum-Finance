"""Stage 5 — transaction nature classification."""

from __future__ import annotations

from app.services.ingestion.nature_engine import classify_import_transaction_nature
from app.services.ingestion.transaction_nature import (
    TransactionNature,
    classify_transaction_nature_deterministic,
    ledger_type_from_nature,
)


def test_salary_income():
    r = classify_transaction_nature_deterministic(narration="SALARY ACME CORP PAYROLL")
    assert r.nature == TransactionNature.INCOME
    assert r.confidence == "HIGH"


def test_interest_income():
    r = classify_transaction_nature_deterministic(narration="INTEREST CREDITED", raw_direction="Income", credit_val=120.0)
    assert r.nature == TransactionNature.INCOME


def test_refund():
    r = classify_transaction_nature_deterministic(narration="REFUND AMAZON ORDER", credit_val=500.0)
    assert r.nature == TransactionNature.REFUND


def test_restaurant_expense():
    r = classify_transaction_nature_deterministic(narration="UPI-SWIGGY-BANGALORE", debit_val=250.0)
    assert r.nature == TransactionNature.EXPENSE


def test_atm_withdrawal():
    r = classify_transaction_nature_deterministic(narration="ATM CASH WITHDRAWAL", debit_val=2000.0)
    assert r.nature == TransactionNature.EXPENSE


def test_upi_debit_expense():
    r = classify_transaction_nature_deterministic(narration="UPI-ZOMATO-PAY", debit_val=400.0)
    assert r.nature == TransactionNature.EXPENSE


def test_own_account_transfer():
    r = classify_import_transaction_nature(
        narration="NEFT TO SELF SBI",
        debit_val=20000.0,
        known_account_names={"HDFC Savings", "SBI Current"},
        source_account_name="HDFC Savings",
        raw_category="SBI Current",
    )
    assert r.nature == TransactionNature.INTERNAL_TRANSFER


def test_credit_card_payment():
    r = classify_transaction_nature_deterministic(narration="CREDIT CARD PAYMENT", debit_val=15000.0)
    assert r.nature == TransactionNature.CREDIT_CARD_PAYMENT
    assert ledger_type_from_nature(r.nature) == "transfer"


def test_broker_funding():
    r = classify_transaction_nature_deterministic(narration="TRANSFER TO ZERODHA", debit_val=50000.0)
    assert r.nature == TransactionNature.INVESTMENT_TRANSFER


def test_stock_purchase():
    r = classify_transaction_nature_deterministic(narration="BUY RELIANCE 10 @ NSE", debit_val=25000.0)
    assert r.nature == TransactionNature.INVESTMENT_TRANSACTION


def test_emi_loan():
    r = classify_transaction_nature_deterministic(narration="HOME LOAN EMI", debit_val=32000.0)
    assert r.nature == TransactionNature.LOAN_PAYMENT


def test_ambiguous_debit_unknown():
    r = classify_transaction_nature_deterministic(narration="MISC DEBIT ADJ", debit_val=100.0)
    assert r.nature == TransactionNature.UNKNOWN
    assert r.requires_review is True


def test_dividend_income():
    r = classify_transaction_nature_deterministic(narration="DIVIDEND CREDIT HDFC BANK", credit_val=90.0)
    assert r.nature == TransactionNature.INCOME


def test_jev_not_called_when_deterministic_high(monkeypatch):
    called = {"n": 0}

    def _fake_jev(**kwargs):
        called["n"] += 1
        return None

    from app.services.ingestion import jev_nature_classify

    monkeypatch.setattr(jev_nature_classify, "classify_nature_with_jev", _fake_jev)
    classify_import_transaction_nature(narration="SALARY MARCH", credit_val=80000.0)
    assert called["n"] == 0
