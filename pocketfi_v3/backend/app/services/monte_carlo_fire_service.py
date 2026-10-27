"""Monte Carlo FIRE simulation engine — stochastic portfolio paths with percentile outputs."""

from __future__ import annotations

import math
import random
import time

import numpy as np
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from app.schemas.finance import (
    MonteCarloFireAssumptions,
    MonteCarloFireRequest,
    MonteCarloFireResponse,
    PercentileStats,
    YearlyDistributionPoint,
)

ASSUMPTION_PRESETS: dict[str, dict[str, float]] = {
    "conservative": {"expected_return_rate": 8.0, "volatility": 10.0},
    "balanced": {"expected_return_rate": 10.0, "volatility": 15.0},
    "aggressive": {"expected_return_rate": 12.0, "volatility": 20.0},
}

DISCLAIMER = (
    "These simulations are estimates based on assumptions and historical-style return "
    "variability, not guarantees of future investment performance."
)


@dataclass(frozen=True)
class ResolvedAssumptions:
    expected_return_rate: float
    volatility: float
    inflation_rate: float
    swr_rate: float
    simulation_count: int
    simulation_horizon_years: int
    preset: str | None


def _clamp(value: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, value))


def _percentile(sorted_vals: list[float], p: float) -> float:
    if not sorted_vals:
        return 0.0
    if len(sorted_vals) == 1:
        return sorted_vals[0]
    k = (len(sorted_vals) - 1) * (p / 100.0)
    f = math.floor(k)
    c = math.ceil(k)
    if f == c:
        return sorted_vals[int(k)]
    return sorted_vals[f] * (c - k) + sorted_vals[c] * (k - f)


def _percentile_stats(values: list[float]) -> PercentileStats:
    if not values:
        return PercentileStats()
    ordered = sorted(values)
    return PercentileStats(
        p10=round(_percentile(ordered, 10), 2),
        p25=round(_percentile(ordered, 25), 2),
        p50=round(_percentile(ordered, 50), 2),
        p75=round(_percentile(ordered, 75), 2),
        p90=round(_percentile(ordered, 90), 2),
    )


def _percentile_stats_years(values: list[int]) -> PercentileStats:
    if not values:
        return PercentileStats()
    ordered = sorted(float(v) for v in values)
    return PercentileStats(
        p10=int(round(_percentile(ordered, 10))),
        p25=int(round(_percentile(ordered, 25))),
        p50=int(round(_percentile(ordered, 50))),
        p75=int(round(_percentile(ordered, 75))),
        p90=int(round(_percentile(ordered, 90))),
    )


def resolve_assumptions(req: MonteCarloFireRequest) -> ResolvedAssumptions:
    nested = req.assumptions
    preset_name = (nested.preset if nested and nested.preset else req.preset) or None
    preset_values = ASSUMPTION_PRESETS.get(preset_name or "", {})

    expected_return_rate = _clamp(
        nested.expected_return_rate if nested else req.expected_return_rate,
        0.0,
        30.0,
    )
    volatility = _clamp(
        nested.volatility if nested else req.volatility,
        0.0,
        50.0,
    )
    inflation_rate = _clamp(
        nested.inflation_rate if nested else req.inflation_rate,
        0.0,
        20.0,
    )
    swr_rate = _clamp(
        nested.swr_rate if nested else req.swr_rate,
        2.0,
        8.0,
    )
    simulation_count = int(
        _clamp(
            nested.simulation_count if nested else req.simulation_count,
            100,
            10000,
        )
    )

    if preset_values:
        expected_return_rate = preset_values["expected_return_rate"]
        volatility = preset_values["volatility"]

    years_to_retire = max(1, req.target_retirement_age - req.current_age)
    default_horizon = years_to_retire + 30
    horizon_raw = (
        nested.simulation_horizon_years
        if nested and nested.simulation_horizon_years is not None
        else req.simulation_horizon_years
    )
    simulation_horizon_years = int(
        _clamp(float(horizon_raw if horizon_raw is not None else default_horizon), float(years_to_retire), 80.0)
    )

    return ResolvedAssumptions(
        expected_return_rate=expected_return_rate,
        volatility=volatility,
        inflation_rate=inflation_rate,
        swr_rate=swr_rate,
        simulation_count=simulation_count,
        simulation_horizon_years=simulation_horizon_years,
        preset=preset_name,
    )


def compute_fire_target(
    *,
    current_annual_expense: float,
    inflation_rate_pct: float,
    swr_rate_pct: float,
    years_to_retire: int,
) -> float:
    inflation = inflation_rate_pct / 100.0
    future_annual_expense = current_annual_expense * ((1 + inflation) ** years_to_retire)
    swr_multiplier = 100.0 / max(0.1, swr_rate_pct)
    return max(0.0, future_annual_expense * swr_multiplier)


def yearly_net_cashflow(
    *,
    years: int,
    current_age: int,
    target_retirement_age: int,
    monthly_income: float,
    monthly_living_ex_emi: float,
    income_growth_rate: float,
    inflation_rate: float,
    loans: list[Any],
) -> list[float]:
    """Income rises each working year. Term loans pay EMI until the balance is gone.
    Interest loans, such as a jewel loan, accrue simple interest and are repaid at the end of their term.
    """
    balances = [max(0.0, float(getattr(loan, "outstanding", 0) or 0)) for loan in loans]
    principals = list(balances)
    rates = [max(0.0, float(getattr(loan, "annual_interest_rate", 0) or 0)) / 100.0 / 12.0 for loan in loans]
    emis = [max(0.0, float(getattr(loan, "monthly_emi", 0) or 0)) for loan in loans]
    kinds = [str(getattr(loan, "kind", "term") or "term") for loan in loans]
    months_left = [max(0, int(getattr(loan, "months_remaining", 0) or 0)) for loan in loans]
    initial_term_months = list(months_left)
    accrued = [0.0 for _ in loans]
    for balance, rate, emi, kind, remaining in zip(balances, rates, emis, kinds, months_left):
        if balance <= 1:
            continue
        if kind == "interest":
            if rate <= 0 or remaining <= 0:
                raise ValueError(
                    "A jewel or gold loan needs an interest rate and the date it ends."
                )
            continue
        if emi <= 0 or (remaining <= 0 and emi <= balance * rate + 0.5):
            raise ValueError(
                "A term loan needs an EMI. Without a tenure, the EMI also has to cover the interest."
            )

    hike = income_growth_rate / 100.0
    inflation = inflation_rate / 100.0
    cashflows: list[float] = []
    for year_idx in range(years):
        working = (current_age + year_idx) < target_retirement_age
        income_annual = monthly_income * ((1 + hike) ** year_idx) * 12.0 if working else 0.0
        living_annual = monthly_living_ex_emi * ((1 + inflation) ** year_idx) * 12.0
        paid = 0.0
        for _month in range(12):
            for index, balance in enumerate(balances):
                if balance <= 1:
                    balances[index] = 0.0
                    continue
                if kinds[index] == "interest":
                    if months_left[index] <= 0:
                        continue
                    accrued[index] += principals[index] * rates[index]
                    months_left[index] -= 1
                    if months_left[index] == 0:
                        paid += balances[index] + accrued[index]
                        balances[index] = 0.0
                        accrued[index] = 0.0
                    continue
                limited = initial_term_months[index] > 0
                if limited and months_left[index] <= 0:
                    balances[index] = 0.0
                    continue
                interest = balance * rates[index]
                pay = min(emis[index], balance + interest)
                balances[index] = max(0.0, balance - (pay - interest))
                paid += pay
                if limited:
                    months_left[index] -= 1
                    if months_left[index] <= 0:
                        balances[index] = 0.0
        cashflows.append((income_annual - living_annual - paid) if working else -(living_annual + paid))
    return cashflows


def sample_annual_return(rng: random.Random, expected_return: float, volatility: float) -> float:
    """Log-normal annual return; inputs are decimals (0.10 = 10%)."""
    if volatility <= 0:
        return expected_return
    sigma = volatility
    mu = math.log(1 + expected_return) - 0.5 * sigma * sigma
    log_r = rng.gauss(mu, sigma)
    annual = math.exp(log_r) - 1.0
    return _clamp(annual, -0.95, 1.5)


def simulate_single_path(
    *,
    rng: random.Random,
    current_age: int,
    target_retirement_age: int,
    current_annual_expense: float,
    current_portfolio_value: float,
    monthly_investment: float,
    expected_return: float,
    volatility: float,
    inflation: float,
    fire_target: float,
    horizon_years: int,
    base_calendar_year: int,
) -> dict[str, Any]:
    years_to_retire = max(0, target_retirement_age - current_age)
    annual_contribution = max(0.0, monthly_investment) * 12.0
    portfolio = max(0.0, current_portfolio_value)

    yearly_values: list[float] = [round(portfolio, 2)]
    fire_year: int | None = None
    reached_by_retirement = False
    portfolio_at_retirement = portfolio

    for year_idx in range(horizon_years):
        age = current_age + year_idx
        annual_return = sample_annual_return(rng, expected_return, volatility)
        portfolio = portfolio * (1 + annual_return)

        if age < target_retirement_age:
            portfolio += annual_contribution
        else:
            expense = current_annual_expense * ((1 + inflation) ** year_idx)
            portfolio -= expense

        portfolio = max(0.0, portfolio)
        yearly_values.append(round(portfolio, 2))

        if age < target_retirement_age and fire_year is None and portfolio >= fire_target:
            fire_year = base_calendar_year + year_idx + 1

        # Corpus at the end of the last working year, before retirement spending starts.
        if year_idx == years_to_retire - 1:
            portfolio_at_retirement = portfolio
            reached_by_retirement = portfolio >= fire_target

    survived_retirement = portfolio > 0.0

    return {
        "yearly_values": yearly_values,
        "fire_year": fire_year,
        "reached_by_retirement": reached_by_retirement,
        "portfolio_at_retirement": round(portfolio_at_retirement, 2),
        "survived_retirement": survived_retirement,
    }


def _simulate_paths_vectorized(
    *,
    seed: int | None,
    n_paths: int,
    current_age: int,
    target_retirement_age: int,
    current_annual_expense: float,
    current_portfolio_value: float,
    monthly_investment: float,
    expected_return: float,
    volatility: float,
    inflation: float,
    fire_target: float,
    horizon_years: int,
    base_calendar_year: int,
    net_cashflow: list[float] | None = None,
) -> dict[str, Any]:
    """Same accumulation/withdrawal model as simulate_single_path, across all paths at once."""
    rng = np.random.default_rng(seed)
    years_to_retire = max(0, target_retirement_age - current_age)
    annual_contribution = max(0.0, monthly_investment) * 12.0
    portfolio = np.empty((n_paths, horizon_years + 1), dtype=np.float64)
    portfolio[:, 0] = max(0.0, current_portfolio_value)

    if volatility <= 0:
        annual_returns = np.full((n_paths, horizon_years), expected_return, dtype=np.float64)
    else:
        mu = math.log(1 + expected_return) - 0.5 * volatility * volatility
        annual_returns = np.exp(rng.normal(mu, volatility, size=(n_paths, horizon_years))) - 1.0
        np.clip(annual_returns, -0.95, 1.5, out=annual_returns)

    inflation_factors = np.array(
        [(1 + inflation) ** year_idx for year_idx in range(horizon_years)],
        dtype=np.float64,
    )
    fire_year = np.full(n_paths, -1, dtype=np.int64)
    portfolio_at_retirement = np.full(n_paths, portfolio[:, 0], dtype=np.float64)
    reached = np.zeros(n_paths, dtype=bool)

    for year_idx in range(horizon_years):
        age = current_age + year_idx
        nxt = portfolio[:, year_idx] * (1.0 + annual_returns[:, year_idx])
        if net_cashflow is not None:
            nxt = nxt + net_cashflow[year_idx]
        elif age < target_retirement_age:
            nxt = nxt + annual_contribution
        else:
            nxt = nxt - current_annual_expense * inflation_factors[year_idx]
        np.maximum(nxt, 0.0, out=nxt)
        portfolio[:, year_idx + 1] = nxt
        if age < target_retirement_age:
            newly = (fire_year < 0) & (nxt >= fire_target)
            fire_year[newly] = base_calendar_year + year_idx + 1
        # Corpus at the end of the last working year, before retirement spending starts.
        if year_idx == years_to_retire - 1:
            portfolio_at_retirement = nxt.copy()
            reached = nxt >= fire_target

    return {
        "portfolio": portfolio,
        "fire_years": fire_year[fire_year >= 0].astype(int).tolist(),
        "portfolios_at_retirement": portfolio_at_retirement.tolist(),
        "success_count": int(reached.sum()),
        "survival_count": int((portfolio[:, -1] > 0.0).sum()),
    }


def run_monte_carlo_core(req: MonteCarloFireRequest) -> dict[str, Any]:
    if req.target_retirement_age <= req.current_age:
        raise ValueError("Target retirement age must be greater than current age.")

    assumptions = resolve_assumptions(req)
    started = time.perf_counter()

    years_to_retire = req.target_retirement_age - req.current_age
    horizon = assumptions.simulation_horizon_years
    base_calendar_year = datetime.now().year

    fire_target = compute_fire_target(
        current_annual_expense=max(0.0, req.current_annual_expense),
        inflation_rate_pct=assumptions.inflation_rate,
        swr_rate_pct=assumptions.swr_rate,
        years_to_retire=years_to_retire,
    )

    expected_return = assumptions.expected_return_rate / 100.0
    volatility = assumptions.volatility / 100.0
    inflation = assumptions.inflation_rate / 100.0
    net_cashflow = None
    if req.monthly_income > 0:
        net_cashflow = yearly_net_cashflow(
            years=horizon,
            current_age=req.current_age,
            target_retirement_age=req.target_retirement_age,
            monthly_income=req.monthly_income,
            monthly_living_ex_emi=req.monthly_living_ex_emi,
            income_growth_rate=req.income_growth_rate,
            inflation_rate=assumptions.inflation_rate,
            loans=list(req.loans or []),
        )

    paths = _simulate_paths_vectorized(
        seed=req.random_seed,
        n_paths=assumptions.simulation_count,
        current_age=req.current_age,
        target_retirement_age=req.target_retirement_age,
        current_annual_expense=max(0.0, req.current_annual_expense),
        current_portfolio_value=max(0.0, req.current_portfolio_value),
        monthly_investment=max(0.0, req.monthly_investment),
        expected_return=expected_return,
        volatility=volatility,
        inflation=inflation,
        fire_target=fire_target,
        horizon_years=horizon,
        base_calendar_year=base_calendar_year,
        net_cashflow=net_cashflow,
    )
    portfolio = paths["portfolio"]
    fire_years = paths["fire_years"]
    portfolios_at_retirement = paths["portfolios_at_retirement"]
    success_count = paths["success_count"]
    survival_count = paths["survival_count"]

    percentiles = np.percentile(portfolio, [10, 25, 50, 75, 90], axis=0)
    yearly_distribution: list[YearlyDistributionPoint] = []
    for idx in range(horizon + 1):
        stats = PercentileStats(
            p10=round(float(percentiles[0, idx]), 2),
            p25=round(float(percentiles[1, idx]), 2),
            p50=round(float(percentiles[2, idx]), 2),
            p75=round(float(percentiles[3, idx]), 2),
            p90=round(float(percentiles[4, idx]), 2),
        )
        yearly_distribution.append(
            YearlyDistributionPoint(
                year=base_calendar_year + idx,
                age=req.current_age + idx,
                p10=stats.p10 or 0.0,
                p25=stats.p25 or 0.0,
                p50=stats.p50 or 0.0,
                p75=stats.p75 or 0.0,
                p90=stats.p90 or 0.0,
            )
        )

    sims = assumptions.simulation_count
    success_probability = round(success_count / sims, 4) if sims else 0.0
    retirement_survival_probability = round(survival_count / sims, 4) if sims else 0.0
    runtime_ms = round((time.perf_counter() - started) * 1000, 2)

    response_assumptions = MonteCarloFireAssumptions(
        expected_return_rate=assumptions.expected_return_rate,
        volatility=assumptions.volatility,
        inflation_rate=assumptions.inflation_rate,
        swr_rate=assumptions.swr_rate,
        simulation_count=assumptions.simulation_count,
        simulation_horizon_years=assumptions.simulation_horizon_years,
        preset=assumptions.preset,
    )

    fire_year_stats = _percentile_stats_years(fire_years)
    portfolio_stats = _percentile_stats(portfolios_at_retirement)

    return {
        "success_probability": success_probability,
        "fire_year": fire_year_stats,
        "portfolio_at_fire": portfolio_stats,
        "retirement_survival_probability": retirement_survival_probability,
        "fire_number": round(fire_target, 2),
        "simulations": sims,
        "runtime_ms": runtime_ms,
        "assumptions": response_assumptions,
        "yearly_distribution": yearly_distribution,
    }


def run_monte_carlo_fire(req: MonteCarloFireRequest) -> MonteCarloFireResponse:
    core = run_monte_carlo_core(req)
    assumptions = resolve_assumptions(req)
    arthur_take = build_arthur_take(
        req=req,
        assumptions=assumptions,
        success_probability=core["success_probability"],
        fire_year_p50=core["fire_year"].p50,
        fire_target=core["fire_number"],
        rng_seed=(req.random_seed or 0) + 17,
    )
    return MonteCarloFireResponse(
        **core,
        arthur_take=arthur_take,
        disclaimer=DISCLAIMER,
    )


def build_arthur_take(
    *,
    req: MonteCarloFireRequest,
    assumptions: ResolvedAssumptions,
    success_probability: float,
    fire_year_p50: int | None,
    fire_target: float,
    rng_seed: int,
) -> str:
    pct = int(round(success_probability * 100))
    year_text = str(fire_year_p50) if fire_year_p50 else "your target retirement year"

    opening = (
        f"Your current plan has a {pct}% probability of reaching FIRE by {year_text} "
        f"under the current assumptions."
    )

    candidates: list[tuple[str, MonteCarloFireRequest, str]] = []

    if req.monthly_investment >= 0:
        sip_req = req.model_copy(
            update={"monthly_investment": req.monthly_investment + 10_000, "random_seed": rng_seed}
        )
        candidates.append(("sip_10k", sip_req, "Increase monthly investment by ₹10,000"))

    later_req = req.model_copy(
        update={
            "target_retirement_age": min(100, req.target_retirement_age + 2),
            "random_seed": rng_seed + 1,
        }
    )
    if later_req.target_retirement_age > req.current_age:
        candidates.append(("retire_later", later_req, "Retire 2 years later"))

    if req.current_annual_expense > 0:
        expense_req = req.model_copy(
            update={
                "current_annual_expense": req.current_annual_expense * 0.9,
                "random_seed": rng_seed + 2,
            }
        )
        candidates.append(("lower_expense", expense_req, "Reduce current expenses by 10%"))

    best_label = ""
    best_delta = 0.0
    best_prob = success_probability
    best_year = fire_year_p50

    for _, candidate_req, label in candidates:
        probe = run_monte_carlo_probe(candidate_req, simulation_count=min(800, assumptions.simulation_count))
        delta = probe["success_probability"] - success_probability
        if delta > best_delta:
            best_delta = delta
            best_prob = probe["success_probability"]
            best_year = probe["fire_year_p50"]
            best_label = label

    if best_delta >= 0.03 and best_label:
        new_pct = int(round(best_prob * 100))
        year_note = f" and expected FIRE year to {best_year}" if best_year else ""
        return (
            f"{opening} The most actionable lever in a quick scenario scan is to {best_label.lower()} — "
            f"that raises simulated success probability to ~{new_pct}%{year_note}."
        )

    if success_probability < 0.7 and fire_target > req.current_portfolio_value:
        gap_ratio = fire_target / max(1.0, req.current_portfolio_value)
        return (
            f"{opening} Focus on closing the corpus gap ({gap_ratio:.1f}x current portfolio) "
            "through higher monthly investments or a slightly later retirement date."
        )

    return opening


def run_monte_carlo_probe(req: MonteCarloFireRequest, *, simulation_count: int) -> dict[str, Any]:
    """Lightweight probe for Arthur scenario comparison."""
    probe_req = req.model_copy(update={"simulation_count": simulation_count})
    if probe_req.assumptions:
        probe_req = probe_req.model_copy(
            update={
                "assumptions": probe_req.assumptions.model_copy(
                    update={"simulation_count": simulation_count}
                )
            }
        )
    core = run_monte_carlo_core(probe_req)
    return {
        "success_probability": core["success_probability"],
        "fire_year_p50": core["fire_year"].p50,
    }
