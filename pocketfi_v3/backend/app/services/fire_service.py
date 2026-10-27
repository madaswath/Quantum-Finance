from app.schemas.finance import FIRESimulationRequest, FIRESimulationResponse
from app.services.monte_carlo_fire_service import yearly_net_cashflow


def calculate_fire_metrics(req: FIRESimulationRequest) -> FIRESimulationResponse:
    """Inflation-adjusted FIRE corpus, tiers, timeline, and projection chart."""
    years = max(1, req.target_retirement_age - req.current_age)

    annual_expense_today = req.current_annual_expense
    inflation_factor = (1 + (req.inflation_rate / 100.0)) ** years
    future_annual_expense = annual_expense_today * inflation_factor

    swr_multiplier = 100.0 / max(0.1, req.swr_rate)
    fire_number = round(future_annual_expense * swr_multiplier, 2)
    lean_fire_number = round(future_annual_expense * 20.0, 2)
    fat_fire_number = round(future_annual_expense * 50.0, 2)

    expected_return = req.expected_return_rate / 100.0
    coast_fire_number = round(
        fire_number / ((1 + expected_return) ** years) if expected_return > 0 else fire_number,
        2,
    )

    portfolio = req.current_portfolio_value
    cashflows = None
    if req.monthly_income > 0:
        cashflows = yearly_net_cashflow(
            years=max(years, 40),
            current_age=req.current_age,
            target_retirement_age=req.target_retirement_age,
            monthly_income=req.monthly_income,
            monthly_living_ex_emi=req.monthly_living_ex_emi,
            income_growth_rate=req.income_growth_rate,
            inflation_rate=req.inflation_rate,
            loans=list(req.loans or []),
        )
    projected_corpus = round(portfolio * ((1 + expected_return) ** years), 2)

    monthly_return = expected_return / 12.0
    total_months = years * 12
    shortfall = max(0.0, fire_number - projected_corpus)

    if monthly_return > 0 and total_months > 0:
        monthly_needed = (shortfall * monthly_return) / (((1 + monthly_return) ** total_months) - 1)
    else:
        monthly_needed = shortfall / max(1, total_months)

    # Estimate years to FIRE with monthly contributions
    corpus = portfolio
    target = fire_number
    months = 0
    contribution = req.monthly_investment
    if cashflows is not None:
        running = portfolio
        hit_year = None
        for year_idx, cashflow in enumerate(cashflows):
            if req.current_age + year_idx >= req.target_retirement_age:
                break
            running = running * (1 + expected_return) + cashflow
            if hit_year is None and running >= target:
                hit_year = year_idx + 1
        years_to_fire = float(hit_year) if hit_year is not None else float(years)
        projected_corpus = round(running, 2)
    else:
        while corpus < target and months < 600:
            corpus = corpus * (1 + (monthly_return if monthly_return > 0 else 0.005)) + contribution
            months += 1
        years_to_fire = round(months / 12.0, 1) if corpus >= target else float(years)

    chart = []
    running = portfolio
    for yr in range(0, years + 1):
        chart.append({"year": req.current_age + yr, "corpus": round(running, 2)})
        if yr < years:
            if cashflows is not None:
                running = running * (1 + expected_return) + cashflows[yr]
            else:
                for _ in range(12):
                    running = running * (1 + (monthly_return if monthly_return > 0 else 0.005)) + contribution

    is_fire_achievable = portfolio >= (annual_expense_today * swr_multiplier) or corpus >= target

    return FIRESimulationResponse(
        fire_number=fire_number,
        projected_corpus_at_retirement=projected_corpus,
        is_fire_achievable=is_fire_achievable,
        coast_fire_number=coast_fire_number,
        lean_fire_number=lean_fire_number,
        fat_fire_number=fat_fire_number,
        years_to_fire=years_to_fire,
        monthly_investment_needed=round(max(0.0, monthly_needed), 2),
        corpus_projection_chart=chart,
    )
