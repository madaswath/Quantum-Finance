"""Public vs authenticated calculator engines must match (known vectors)."""

from app.schemas.finance import FIRESimulationRequest
from app.schemas.public_calculators import SipCalculatorRequest
from app.services.calculator_service import calculate_public_fire, calculate_sip
from app.services.fire_service import calculate_fire_metrics


def test_fire_public_matches_authenticated_engine():
    req = FIRESimulationRequest(
        current_age=30,
        target_retirement_age=50,
        current_annual_expense=600_000,
        current_portfolio_value=2_500_000,
        monthly_investment=50_000,
        expected_return_rate=12.0,
        inflation_rate=6.0,
        swr_rate=4.0,
    )
    auth = calculate_fire_metrics(req)
    public = calculate_public_fire(req)
    assert public.fire_number == auth.fire_number
    assert public.years_to_fire == auth.years_to_fire
    assert public.monthly_investment_needed == auth.monthly_investment_needed


def test_sip_compounding_sanity():
    result = calculate_sip(
        SipCalculatorRequest(
            monthly_investment=10_000,
            expected_return_rate=12.0,
            investment_years=10,
            step_up_rate_pct=0.0,
        )
    )
    assert result.total_invested == 1_200_000
    assert result.estimated_corpus > result.total_invested
