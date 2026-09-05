import math
from app.schemas.finance import FIRESimulationRequest, FIRESimulationResponse

def calculate_fire_metrics(req: FIRESimulationRequest) -> FIRESimulationResponse:
    """
    Computes inflation-adjusted FIRE corpus requirement, timeline, and recommended monthly SIP.
    """
    years = max(1, req.target_retirement_age - req.current_age)
    
    # Annual Expense inflated to retirement year
    annual_expense_today = req.current_monthly_expense * 12
    inflation_factor = (1 + (req.expected_inflation_rate / 100.0)) ** years
    future_annual_expense = annual_expense_today * inflation_factor

    # FIRE Target Corpus based on Safe Withdrawal Rate (SWR 4% = 25x future annual expense)
    fire_multiplier = 100.0 / req.safe_withdrawal_rate
    fire_number = round(future_annual_expense * fire_multiplier, 2)

    # Future value of current net worth
    net_worth_fv = req.current_net_worth * ((1 + (req.expected_return_rate / 100.0)) ** years)

    # Shortfall corpus needed via monthly investments
    shortfall = max(0.0, fire_number - net_worth_fv)
    
    # Monthly compounding rate
    monthly_return = (req.expected_return_rate / 100.0) / 12.0
    total_months = years * 12

    if monthly_return > 0 and total_months > 0:
        recommended_sip = (shortfall * monthly_return) / (((1 + monthly_return) ** total_months) - 1)
    else:
        recommended_sip = shortfall / max(1, total_months)

    fire_ready = req.current_net_worth >= (annual_expense_today * fire_multiplier)

    return FIRESimulationResponse(
        fire_number=round(fire_number, 2),
        years_to_fire=years,
        projected_corpus_at_retirement=round(net_worth_fv, 2),
        fire_ready=fire_ready,
        recommended_monthly_investment=round(max(0.0, recommended_sip), 2)
    )
