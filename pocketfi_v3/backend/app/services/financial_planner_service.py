import math
from typing import List, Dict

def calculate_master_financial_plan(
    monthly_inflows: float,
    monthly_outflows: float,
    current_age: int,
    retire_age: int,
    current_net_worth: float,
    liquid_assets: float,
    goals: List[dict]
) -> dict:
    """
    Implements exact Master Financial Planner logic from Master Financial Planner Tool.xlsx.
    """
    # 1. Monthly Surplus & Emergency Fund Check
    monthly_surplus = max(0.0, monthly_inflows - monthly_outflows)
    required_emergency_fund = monthly_outflows * 6.0
    emergency_fund_adequate = liquid_assets >= required_emergency_fund

    # 2. FIRE Multi-Tier Calculation
    years_to_retire = max(1, retire_age - current_age)
    yearly_expenses_today = monthly_outflows * 12.0
    general_inflation = 0.06
    yearly_expenses_retire = yearly_expenses_today * ((1 + general_inflation) ** years_to_retire)

    lean_fire = round(yearly_expenses_retire * 20.0, 2)
    standard_fire = round(yearly_expenses_retire * 25.0, 2)
    fat_fire = round(yearly_expenses_retire * 50.0, 2)

    # Coast FIRE: Amount needed today growing at 12% expected long-term return to reach Standard FIRE
    expected_longterm_return = 0.12
    coast_fire = round(standard_fire / ((1 + expected_longterm_return) ** years_to_retire), 2)

    # 3. Goals Processing & Time-Horizon Asset Allocation Matrix
    processed_goals = []
    total_required_monthly_sip = 0.0
    current_year = 2026

    short_term_sip = 0.0  # < 3 yrs, 7% return
    medium_term_sip = 0.0 # 3-6 yrs, 9% return
    long_term_sip = 0.0   # > 6 yrs, 12% return

    for g in goals:
        years_left = max(1, int(g.get("target_year", 2030)) - current_year)
        
        # Time-Horizon Auto-Classification
        if years_left < 3:
            horizon = "Short Term"
            exp_return = 0.07
            equity_pct, debt_pct, gold_pct = 10, 70, 20
        elif years_left <= 6:
            horizon = "Medium Term"
            exp_return = 0.09
            equity_pct, debt_pct, gold_pct = 40, 40, 20
        else:
            horizon = "Long Term"
            exp_return = 0.12
            equity_pct, debt_pct, gold_pct = 65, 20, 15

        target_today = float(g.get("target_amount", 0.0))
        avail_today = float(g.get("current_amount", 0.0))
        goal_inflation = float(g.get("inflation_rate", 6.0)) / 100.0

        # Future Value Target adjusted for goal-specific inflation
        future_target = target_today * ((1 + goal_inflation) ** years_left)
        avail_fv = avail_today * ((1 + exp_return) ** years_left)
        net_shortfall = max(0.0, future_target - avail_fv)

        # Monthly compounding SIP formula
        monthly_return = exp_return / 12.0
        total_months = years_left * 12
        if monthly_return > 0 and total_months > 0:
            required_sip = (net_shortfall * monthly_return) / (((1 + monthly_return) ** total_months) - 1)
        else:
            required_sip = net_shortfall / max(1, total_months)

        required_sip = round(max(0.0, required_sip), 2)
        total_required_monthly_sip += required_sip

        if horizon == "Short Term":
            short_term_sip += required_sip
        elif horizon == "Medium Term":
            medium_term_sip += required_sip
        else:
            long_term_sip += required_sip

        pct_achieved = min(100.0, round((avail_today / max(1.0, target_today)) * 100.0, 1))

        processed_goals.append({
            "id": str(g.get("id", "")),
            "title": g.get("title", "Goal"),
            "target_year": int(g.get("target_year", 2030)),
            "time_horizon": horizon,
            "years_left": years_left,
            "target_amount_today": target_today,
            "current_amount_today": avail_today,
            "future_inflated_target": round(future_target, 2),
            "percentage_achieved": pct_achieved,
            "required_monthly_sip": required_sip,
            "asset_allocation": {
                "equity_pct": equity_pct,
                "debt_pct": debt_pct,
                "gold_pct": gold_pct,
                "expected_return_pct": round(exp_return * 100, 1)
            }
        })

    # 4. Surplus vs. SIP Readiness Score & Fiduciary Insights
    readiness_score = round(min(100.0, (monthly_surplus / max(1.0, total_required_monthly_sip)) * 100.0), 1)
    surplus_diff = monthly_surplus - total_required_monthly_sip

    if surplus_diff >= 0:
        insight = (
            f"Excellent Fiduciary Status! Your monthly surplus (₹{monthly_surplus:,.2f}) completely covers "
            f"your required monthly goal investments (₹{total_required_monthly_sip:,.2f}) with an extra ₹{surplus_diff:,.2f} "
            f"available to accelerate your FIRE timeline."
        )
    else:
        insight = (
            f"Surplus Deficit Warning! Your current monthly surplus (₹{monthly_surplus:,.2f}) is short by "
            f"₹{abs(surplus_diff):,.2f} needed to hit all target goal completion dates. Consider optimizing category budgets "
            f"or extending non-essential goal timelines."
        )

    return {
        "cashflow_summary": {
            "monthly_inflows": monthly_inflows,
            "monthly_outflows": monthly_outflows,
            "monthly_surplus": monthly_surplus,
            "total_required_monthly_sip": round(total_required_monthly_sip, 2),
            "surplus_diff": round(surplus_diff, 2),
            "readiness_score_pct": readiness_score,
            "emergency_fund_adequate": emergency_fund_adequate,
            "required_emergency_fund": round(required_emergency_fund, 2)
        },
        "fire_tiers": {
            "years_to_retire": years_to_retire,
            "lean_fire": lean_fire,
            "standard_fire": standard_fire,
            "fat_fire": fat_fire,
            "coast_fire": coast_fire,
            "retire_age": retire_age
        },
        "asset_allocation_summary": {
            "short_term_sip": round(short_term_sip, 2),
            "medium_term_sip": round(medium_term_sip, 2),
            "long_term_sip": round(long_term_sip, 2)
        },
        "processed_goals": processed_goals,
        "fiduciary_insight": insight
    }
