import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.schemas.finance import MonteCarloFireRequest
from app.services.monte_carlo_fire_service import run_monte_carlo_core, sample_annual_return
import random


def test_seeded_simulation_is_reproducible():
    payload = MonteCarloFireRequest(
        current_age=30,
        target_retirement_age=50,
        current_annual_expense=600_000,
        current_portfolio_value=2_500_000,
        monthly_investment=50_000,
        expected_return_rate=10.0,
        volatility=15.0,
        inflation_rate=6.0,
        swr_rate=4.0,
        simulation_count=500,
        random_seed=42,
    )
    first = run_monte_carlo_core(payload)
    second = run_monte_carlo_core(payload)
    assert first["success_probability"] == second["success_probability"]
    assert first["fire_year"].p50 == second["fire_year"].p50
    assert first["yearly_distribution"][0].p50 == second["yearly_distribution"][0].p50


def test_extreme_inputs_do_not_crash():
    payload = MonteCarloFireRequest(
        current_age=55,
        target_retirement_age=60,
        current_annual_expense=0,
        current_portfolio_value=0,
        monthly_investment=0,
        expected_return_rate=30.0,
        volatility=50.0,
        inflation_rate=20.0,
        swr_rate=2.0,
        simulation_count=100,
        random_seed=7,
    )
    result = run_monte_carlo_core(payload)
    assert 0.0 <= result["success_probability"] <= 1.0
    assert 0.0 <= result["retirement_survival_probability"] <= 1.0
    assert len(result["yearly_distribution"]) > 0


def test_log_normal_returns_stay_bounded():
    rng = random.Random(99)
    samples = [sample_annual_return(rng, 0.10, 0.15) for _ in range(1000)]
    assert all(-0.95 <= s <= 1.5 for s in samples)


if __name__ == "__main__":
    test_seeded_simulation_is_reproducible()
    test_extreme_inputs_do_not_crash()
    test_log_normal_returns_stay_bounded()
    print("monte_carlo_fire tests passed")
