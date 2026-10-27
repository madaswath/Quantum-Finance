"""SEBI output guard and vectorized Monte Carlo shape checks. No database required."""

import asyncio

from app.core.config import settings
from app.schemas.finance import MonteCarloFireRequest
from app.services.llm_service import get_arthur_ai_response, verify_sebi_compliance
from app.schemas.finance import MonteCarloLoanInput
from app.services.monte_carlo_fire_service import run_monte_carlo_core, yearly_net_cashflow


def test_sebi_guard_blocks_allocation_percentages():
    blocked = verify_sebi_compliance("Put 50% in equity and 30% in debt.")
    assert "SEBI-registered RIA" in blocked
    assert "50%" not in blocked


def test_allocation_question_reply_is_refused_and_drops_proposals(monkeypatch):
    """A reply that prescribes equity vs PPF percentages is replaced, and proposals are dropped."""

    async def fake_complete(**kwargs):
        assert "large-cap mutual funds vs PPF" in kwargs["user"]
        return {
            "content": (
                "Put 60% in equity mutual funds and 40% in PPF.\n"
                '```json\n{"proposals":[{"type":"budget_adjustment","changes":{"category":"Investing","allocated":10000}}]}\n```'
            ),
            "model": "test-model",
            "usage": {"prompt_tokens": 10, "completion_tokens": 20, "total_tokens": 30},
        }

    monkeypatch.setattr("app.services.llm_service.complete_with_router", fake_complete)
    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    result = asyncio.run(
        get_arthur_ai_response(
            "How much should I put into large-cap mutual funds vs PPF?",
            {
                "name": "User",
                "user_id": "user-test",
                "budgets": [],
                "goals": [],
                "accounts": [],
                "recent_transactions": [],
                "top_expense_categories": [],
            },
        )
    )
    assert "SEBI-registered RIA" in result["reply"]
    assert "60%" not in result["reply"]
    assert result["proposals"] == []


def test_sebi_guard_allows_educational_surplus_text():
    text = "Your monthly surplus is ₹20,000. A SEBI-registered adviser can design the portfolio."
    assert verify_sebi_compliance(text) == text


def test_success_is_measured_before_retirement_spending():
    """A corpus that clears the target in the last working year still counts, even if the first retirement withdrawal drops it below the target."""
    req = MonteCarloFireRequest(
        current_age=49,
        target_retirement_age=50,
        current_annual_expense=100000,
        current_portfolio_value=2_400_000,
        monthly_investment=10_000,
        expected_return_rate=0,
        volatility=0,
        inflation_rate=0,
        swr_rate=4,
        simulation_count=200,
        random_seed=1,
    )
    result = run_monte_carlo_core(req)
    assert result["fire_number"] == 2_500_000
    assert result["success_probability"] == 1.0
    assert result["portfolio_at_fire"].p50 == 2_520_000


def test_income_hike_and_loan_close_raise_later_contributions():
    loan = MonteCarloLoanInput(outstanding=120_000, annual_interest_rate=0, monthly_emi=10_000)
    cashflows = yearly_net_cashflow(
        years=3,
        current_age=30,
        target_retirement_age=50,
        monthly_income=100_000,
        monthly_living_ex_emi=40_000,
        income_growth_rate=8,
        inflation_rate=0,
        loans=[loan],
    )
    # Year 1 still pays the 12-month EMI. Year 2 has no EMI and a higher income.
    assert cashflows[0] < cashflows[1]
    assert cashflows[1] == (100_000 * 1.08 * 12) - (40_000 * 12)


def test_term_loan_emi_stops_when_the_tenure_ends():
    loan = MonteCarloLoanInput(
        outstanding=120_000,
        annual_interest_rate=0,
        monthly_emi=10_000,
        kind="term",
        months_remaining=6,
    )
    cashflows = yearly_net_cashflow(
        years=2,
        current_age=30,
        target_retirement_age=50,
        monthly_income=100_000,
        monthly_living_ex_emi=40_000,
        income_growth_rate=0,
        inflation_rate=0,
        loans=[loan],
    )
    assert cashflows[0] == (100_000 * 12) - (40_000 * 12) - 60_000
    assert cashflows[1] == (100_000 * 12) - (40_000 * 12)


def test_jewel_loan_is_repaid_with_accrued_interest_at_the_end():
    loan = MonteCarloLoanInput(
        outstanding=100_000,
        annual_interest_rate=12,
        monthly_emi=0,
        kind="interest",
        months_remaining=12,
    )
    cashflows = yearly_net_cashflow(
        years=2,
        current_age=30,
        target_retirement_age=50,
        monthly_income=100_000,
        monthly_living_ex_emi=40_000,
        income_growth_rate=8,
        inflation_rate=0,
        loans=[loan],
    )
    # Simple interest for 12 months is ₹12,000, repaid with the ₹1,00,000 principal in year 1.
    assert cashflows[0] == (100_000 * 12) - (40_000 * 12) - 112_000
    assert cashflows[1] == (100_000 * 1.08 * 12) - (40_000 * 12)


def test_loan_that_cannot_close_is_rejected():
    loan = MonteCarloLoanInput(outstanding=500_000, annual_interest_rate=12, monthly_emi=1_000)
    try:
        yearly_net_cashflow(
            years=2,
            current_age=30,
            target_retirement_age=50,
            monthly_income=100_000,
            monthly_living_ex_emi=40_000,
            income_growth_rate=8,
            inflation_rate=6,
            loans=[loan],
        )
    except ValueError as exc:
        assert "tenure" in str(exc).lower() or "emi" in str(exc).lower()
        return
    raise AssertionError("expected the loan to be rejected")


def test_vectorized_monte_carlo_is_deterministic_and_bounded():
    req = MonteCarloFireRequest(
        current_age=30,
        target_retirement_age=45,
        current_annual_expense=600000,
        current_portfolio_value=1500000,
        monthly_investment=20000,
        simulation_count=400,
        random_seed=7,
    )
    first = run_monte_carlo_core(req)
    second = run_monte_carlo_core(req)
    assert first["success_probability"] == second["success_probability"]
    assert 0.0 <= first["success_probability"] <= 1.0
    assert len(first["yearly_distribution"]) == first["assumptions"].simulation_horizon_years + 1
    assert first["yearly_distribution"][0].p10 <= first["yearly_distribution"][0].p50
    assert first["runtime_ms"] >= 0
