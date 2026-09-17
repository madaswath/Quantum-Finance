"""Micro-benchmarks for compute-heavy subsystems:
  1. Monte Carlo FIRE Simulation Engine (CPU & scaling across simulation counts)
  2. Arthur AI Pipeline (Context extraction, PII scrubbing, XML prompt serialization)
"""

from __future__ import annotations

import json
import os
import sys
import time
from typing import Any, Dict, List

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from load_tests.run_load_test import BenchSessionLocal
from app.models.user import Profile
from app.services.arthur_context_service import build_user_context, format_context_for_prompt
from app.services.monte_carlo_fire_service import MonteCarloFireRequest, run_monte_carlo_fire


def benchmark_monte_carlo_scaling() -> List[Dict[str, Any]]:
    """Benchmark Monte Carlo simulation runtime across different iteration counts."""
    print("--- 1. Monte Carlo FIRE Simulation Scaling Benchmark ---")
    simulation_counts = [100, 500, 1000, 2500, 5000, 10000]
    results = []

    for count in simulation_counts:
        req = MonteCarloFireRequest(
            current_age=30,
            target_retirement_age=50,
            current_annual_expense=600000.0,
            current_portfolio_value=2500000.0,
            monthly_investment=50000.0,
            expected_return_rate=10.0,
            volatility=15.0,
            inflation_rate=6.0,
            swr_rate=4.0,
            simulation_count=count,
            random_seed=42,
        )

        t0 = time.perf_counter()
        resp = run_monte_carlo_fire(req)
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 2)

        record = {
            "simulation_count": count,
            "engine_runtime_ms": resp.runtime_ms,
            "total_elapsed_ms": elapsed_ms,
            "success_probability": resp.success_probability,
            "fire_target": resp.fire_number,
        }
        results.append(record)
        print(f"  Simulations: {count:6d} | Engine: {resp.runtime_ms:6.2f} ms | Total: {elapsed_ms:6.2f} ms | Success Prob: {resp.success_probability * 100:.1f}%")

    return results


def benchmark_arthur_context_pipeline() -> Dict[str, Any]:
    """Benchmark Arthur AI context generation and prompt formatting overhead."""
    print("\n--- 2. Arthur AI Context & Prompt Construction Overhead ---")
    db = BenchSessionLocal()
    try:
        # Find or create a test profile
        user_id = "loadtest_u_001"
        prof = db.query(Profile).filter(Profile.user_id == user_id).first()
        if not prof:
            prof = Profile(user_id=user_id, email="loadtest_001@example.com", name="Test Benchmark User", monthly_take_home=150000.0)
            db.add(prof)
            db.commit()

        # Measure 100 iterations of context extraction
        t0 = time.perf_counter()
        for _ in range(100):
            ctx = build_user_context(db, user_id)
        db_fetch_elapsed_ms = round(((time.perf_counter() - t0) / 100.0) * 1000.0, 3)

        # Measure 100 iterations of prompt serialization
        t0 = time.perf_counter()
        for _ in range(100):
            prompt_str = format_context_for_prompt(ctx)
        format_elapsed_ms = round(((time.perf_counter() - t0) / 100.0) * 1000.0, 3)

        result = {
            "db_context_fetch_ms": db_fetch_elapsed_ms,
            "prompt_xml_formatting_ms": format_elapsed_ms,
            "total_internal_pipeline_ms": round(db_fetch_elapsed_ms + format_elapsed_ms, 3),
            "prompt_length_chars": len(prompt_str),
        }
        print(f"  DB Context Fetch: {db_fetch_elapsed_ms:.3f} ms / call")
        print(f"  XML Prompt Formatting: {format_elapsed_ms:.3f} ms / call")
        print(f"  Total Internal Pipeline: {result['total_internal_pipeline_ms']:.3f} ms / call")
        print(f"  Generated Prompt Size: {result['prompt_length_chars']} chars")
        return result
    finally:
        db.close()


def run_all_micro_benchmarks():
    mc_results = benchmark_monte_carlo_scaling()
    arthur_results = benchmark_arthur_context_pipeline()

    out_dir = os.path.join(os.path.dirname(__file__), "results")
    os.makedirs(out_dir, exist_ok=True)
    out_file = os.path.join(out_dir, "micro_benchmarks.json")

    with open(out_file, "w") as f:
        json.dump({"monte_carlo_scaling": mc_results, "arthur_pipeline": arthur_results}, f, indent=2)

    print(f"\nSaved micro-benchmark metrics to {out_file}")


if __name__ == "__main__":
    run_all_micro_benchmarks()
