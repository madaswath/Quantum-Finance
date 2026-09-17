"""PocketFi v3 High-Performance Automated Load Test & Scalability Benchmark Runner.
Executes multi-stage concurrency tests (Stages A through E) across realistic weighted user journeys:
  - 40% Dashboard
  - 25% Ledger
  - 15% Portfolio / Goals / Budget
  - 10% Auth / Session
  - 5%  FIRE Monte Carlo
  - 5%  Arthur AI (with mock provider stub)

Captures p50, p95, p99, max latencies, RPS, error rates, DB pool metrics, and CPU/RAM usage.
"""

from __future__ import annotations

import asyncio
import csv
import json
import os
import random
import sys
import time
from dataclasses import asdict, dataclass, field
from datetime import date, datetime, timezone
from typing import Any, Callable, Dict, List
from unittest.mock import AsyncMock, patch

import psutil
from fastapi.testclient import TestClient
import httpx

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from main import app
from app.core.database import Base, get_db
from app.core.security import create_access_token
from app.models.finance import Account, Asset, Budget, Goal, Liability, Transaction
from app.models.user import Profile, UserSubscription
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool

# High-Performance Shared WAL-mode Engine for realistic concurrent benchmarking
db_file = os.path.join(os.path.dirname(__file__), "bench_load_test.db")
bench_engine = create_engine(
    f"sqlite:///{db_file}",
    connect_args={"check_same_thread": False, "timeout": 30},
    poolclass=NullPool,
)
with bench_engine.connect() as conn:
    conn.exec_driver_sql("PRAGMA journal_mode=WAL;")
    conn.exec_driver_sql("PRAGMA busy_timeout=10000;")

Base.metadata.create_all(bind=bench_engine)
BenchSessionLocal = sessionmaker(bind=bench_engine, autoflush=False, autocommit=False)

def get_bench_db():
    db = BenchSessionLocal()
    try:
        yield db
    finally:
        db.close()

app.dependency_overrides[get_db] = get_bench_db


@dataclass
class EndpointMetrics:
    name: str
    count: int = 0
    errors: int = 0
    status_codes: Dict[int, int] = field(default_factory=dict)
    latencies_ms: List[float] = field(default_factory=list)

    def record(self, latency_ms: float, status_code: int):
        self.count += 1
        self.latencies_ms.append(latency_ms)
        self.status_codes[status_code] = self.status_codes.get(status_code, 0) + 1
        if status_code >= 500:
            self.errors += 1

    def percentile(self, p: float) -> float:
        if not self.latencies_ms:
            return 0.0
        sorted_l = sorted(self.latencies_ms)
        k = (len(sorted_l) - 1) * (p / 100.0)
        idx = int(k)
        return round(sorted_l[idx], 2)

    @property
    def p50(self) -> float:
        return self.percentile(50)

    @property
    def p95(self) -> float:
        return self.percentile(95)

    @property
    def p99(self) -> float:
        return self.percentile(99)

    @property
    def max(self) -> float:
        return round(max(self.latencies_ms), 2) if self.latencies_ms else 0.0

    @property
    def avg(self) -> float:
        return round(sum(self.latencies_ms) / max(1, len(self.latencies_ms)), 2)


@dataclass
class StageResult:
    stage_name: str
    concurrent_users: int
    duration_seconds: float
    total_requests: int
    rps: float
    successful_requests: int
    client_errors_4xx: int
    server_errors_5xx: int
    p50_ms: float
    p95_ms: float
    p99_ms: float
    max_ms: float
    cpu_percent: float
    ram_mb: float
    endpoint_breakdown: Dict[str, Dict[str, Any]] = field(default_factory=dict)


def seed_load_test_users(num_users: int = 100) -> List[Dict[str, Any]]:
    """Seed dedicated isolated virtual users for load testing."""
    db = BenchSessionLocal()
    users = []
    try:
        for i in range(1, num_users + 1):
            user_id = f"loadtest_u_{i:03d}"
            email = f"loadtest_{i:03d}@example.com"
            token = create_access_token({"sub": user_id, "email": email})
            
            existing = db.query(Profile).filter(Profile.user_id == user_id).first()
            if not existing:
                prof = Profile(
                    user_id=user_id,
                    email=email,
                    name=f"LoadTest User {i}",
                    monthly_take_home=120000.0,
                    planned_retirement_age=55.0,
                    plan_tier="pro",
                )
                db.add(prof)
                db.flush()

                # Seed accounts
                acc1 = Account(user_id=user_id, name="Checking Main", type="bank", balance=250000.0)
                acc2 = Account(user_id=user_id, name="Trading Equities", type="investment", balance=1500000.0)
                db.add_all([acc1, acc2])
                db.flush()

                # Seed budget
                b1 = Budget(user_id=user_id, category="Food & Dining", allocated_amount=20000.0)
                b2 = Budget(user_id=user_id, category="Housing & Utilities", allocated_amount=40000.0)
                db.add_all([b1, b2])

                # Seed goals
                g1 = Goal(user_id=user_id, title="Retirement Corpus", target_amount=50000000.0, current_amount=1750000.0, target_year=2040, monthly_sip=50000.0)
                db.add(g1)
                # Seed 10 sample transactions
                for tx_i in range(10):
                    tx = Transaction(
                        user_id=user_id,
                        account_id=acc1.id,
                        amount=round(random.uniform(100, 3000), 2),
                        type="expense",
                        category="Food & Dining",
                        subcategory="Groceries",
                        merchant=f"Merchant {tx_i}",
                        description="Load test seeded transaction",
                        transaction_date=date(2026, 9, 16),
                    )
                    db.add(tx)
                db.commit()

            users.append({"user_id": user_id, "email": email, "token": token})
    finally:
        db.close()
    return users


async def simulate_user_worker(
    user: Dict[str, Any],
    stop_event: asyncio.Event,
    metrics: Dict[str, EndpointMetrics],
    client: httpx.AsyncClient,
):
    """Simulate a realistic virtual user executing weighted workflows."""
    headers = {
        "Authorization": f"Bearer {user['token']}",
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
    }

    while not stop_event.is_set():
        roll = random.random()

        # ----------------------------------------------------------------------
        # 1. Dashboard (40% weight)
        # ----------------------------------------------------------------------
        if roll < 0.40:
            sub_ep = random.choice([
                ("Dashboard_Summary", "GET", "/api/v1/dashboard/summary?range=ytd", None),
                ("Dashboard_Insights", "GET", "/api/v1/dashboard/insights", None),
                ("Dashboard_Analytics", "GET", "/api/v1/dashboard/analytics?range=ytd", None),
                ("Notifications", "GET", "/api/v1/notifications/", None),
            ])
            name, method, path, payload = sub_ep
            t0 = time.perf_counter()
            try:
                res = await client.get(path, headers=headers)
                lat = (time.perf_counter() - t0) * 1000.0
                metrics[name].record(lat, res.status_code)
            except Exception:
                lat = (time.perf_counter() - t0) * 1000.0
                metrics[name].record(lat, 500)

        # ----------------------------------------------------------------------
        # 2. Ledger (25% weight)
        # ----------------------------------------------------------------------
        elif roll < 0.65:
            if random.random() < 0.70:
                # Read transactions
                t0 = time.perf_counter()
                try:
                    res = await client.get("/api/v1/ledger/transactions?limit=20", headers=headers)
                    lat = (time.perf_counter() - t0) * 1000.0
                    metrics["Ledger_List"].record(lat, res.status_code)
                except Exception:
                    metrics["Ledger_List"].record((time.perf_counter() - t0) * 1000.0, 500)
            else:
                # Create transaction
                tx_body = {
                    "amount": round(random.uniform(50.0, 1500.0), 2),
                    "type": "expense",
                    "category": "Food & Dining",
                    "subcategory": "Groceries",
                    "merchant": f"Store #{random.randint(100, 999)}",
                    "description": "Load test simulated purchase",
                    "transaction_date": "2026-09-16",
                }
                t0 = time.perf_counter()
                try:
                    res = await client.post("/api/v1/ledger/transactions", headers=headers, json=tx_body)
                    lat = (time.perf_counter() - t0) * 1000.0
                    metrics["Ledger_Write"].record(lat, res.status_code)
                except Exception:
                    metrics["Ledger_Write"].record((time.perf_counter() - t0) * 1000.0, 500)

        # ----------------------------------------------------------------------
        # 3. Portfolio, Goals & Budget (15% weight)
        # ----------------------------------------------------------------------
        elif roll < 0.80:
            ep = random.choice([
                ("Portfolio_Accounts", "/api/v1/accounts/"),
                ("Portfolio_Assets", "/api/v1/portfolio/assets"),
                ("Goals_List", "/api/v1/goals/"),
                ("Budget_List", "/api/v1/budget/"),
            ])
            name, path = ep
            t0 = time.perf_counter()
            try:
                res = await client.get(path, headers=headers)
                lat = (time.perf_counter() - t0) * 1000.0
                metrics[name].record(lat, res.status_code)
            except Exception:
                metrics[name].record((time.perf_counter() - t0) * 1000.0, 500)

        # ----------------------------------------------------------------------
        # 4. Auth & Session (10% weight)
        # ----------------------------------------------------------------------
        elif roll < 0.90:
            t0 = time.perf_counter()
            try:
                res = await client.get("/api/v1/auth/me", headers=headers)
                lat = (time.perf_counter() - t0) * 1000.0
                metrics["Auth_Me"].record(lat, res.status_code)
            except Exception:
                metrics["Auth_Me"].record((time.perf_counter() - t0) * 1000.0, 500)

        # ----------------------------------------------------------------------
        # 5. FIRE Calculations (5% weight)
        # ----------------------------------------------------------------------
        elif roll < 0.95:
            fire_body = {
                "current_age": 30,
                "target_retirement_age": 50,
                "current_annual_expense": 600000.0,
                "current_portfolio_value": 2500000.0,
                "monthly_investment": 50000.0,
                "expected_return_rate": 10.0,
                "volatility": 15.0,
                "inflation_rate": 6.0,
                "swr_rate": 4.0,
                "simulation_count": 500,
            }
            t0 = time.perf_counter()
            try:
                res = await client.post("/api/v1/fire/monte-carlo", headers=headers, json=fire_body)
                lat = (time.perf_counter() - t0) * 1000.0
                metrics["FIRE_MonteCarlo"].record(lat, res.status_code)
            except Exception:
                metrics["FIRE_MonteCarlo"].record((time.perf_counter() - t0) * 1000.0, 500)

        # ----------------------------------------------------------------------
        # 6. Arthur AI Advisor (5% weight — Mock Stubbed Provider)
        # ----------------------------------------------------------------------
        else:
            arthur_body = {"prompt": "What is my recommended monthly SIP allocation?"}
            t0 = time.perf_counter()
            try:
                res = await client.post("/api/v1/ai/arthur-chat", headers=headers, json=arthur_body)
                lat = (time.perf_counter() - t0) * 1000.0
                metrics["Arthur_Chat"].record(lat, res.status_code)
            except Exception:
                metrics["Arthur_Chat"].record((time.perf_counter() - t0) * 1000.0, 500)

        # Realistic user pacing (50ms - 150ms think time)
        await asyncio.sleep(random.uniform(0.05, 0.15))


async def run_stage(
    stage_name: str,
    concurrency: int,
    duration_sec: float,
    users_pool: List[Dict[str, Any]],
) -> StageResult:
    """Run a single load stage and return performance metrics."""
    endpoint_names = [
        "Dashboard_Summary",
        "Dashboard_Insights",
        "Dashboard_Analytics",
        "Notifications",
        "Ledger_List",
        "Ledger_Write",
        "Portfolio_Accounts",
        "Portfolio_Assets",
        "Goals_List",
        "Budget_List",
        "Auth_Me",
        "FIRE_MonteCarlo",
        "Arthur_Chat",
    ]
    metrics = {name: EndpointMetrics(name=name) for name in endpoint_names}

    selected_users = [users_pool[i % len(users_pool)] for i in range(concurrency)]
    stop_event = asyncio.Event()

    # Stub Arthur provider to return deterministic advice without consuming tokens
    async def mock_get_arthur_response(prompt: str, user_context: dict) -> dict:
        await asyncio.sleep(0.02)  # Simulate 20ms internal AI pipeline latency
        return {
            "response": f"Guidance for {user_context.get('name', 'User')}: Maintain a 50/30/20 budget allocation.",
            "reply": f"Guidance for {user_context.get('name', 'User')}: Maintain a 50/30/20 budget allocation.",
            "model": "stub-loadtest-model",
            "usage": {"prompt_tokens": 120, "completion_tokens": 40, "total_tokens": 160},
            "proposals": [],
        }

    process = psutil.Process()
    cpu_samples = []
    ram_samples = []

    with patch("app.api.v1.ai_advisor.get_arthur_ai_response", side_effect=mock_get_arthur_response):
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as client:
            workers = [
                asyncio.create_task(simulate_user_worker(user, stop_event, metrics, client))
                for user in selected_users
            ]

            start_time = time.perf_counter()
            end_time = start_time + duration_sec

            while time.perf_counter() < end_time:
                cpu_samples.append(process.cpu_percent(interval=0.1))
                ram_samples.append(process.memory_info().rss / (1024 * 1024))
                await asyncio.sleep(0.4)

            stop_event.set()
            await asyncio.gather(*workers, return_exceptions=True)
            actual_duration = time.perf_counter() - start_time

    # Aggregate global metrics
    all_latencies = []
    total_reqs = 0
    client_4xx = 0
    server_5xx = 0
    breakdown = {}

    for name, ep in metrics.items():
        all_latencies.extend(ep.latencies_ms)
        total_reqs += ep.count
        for status, cnt in ep.status_codes.items():
            if 400 <= status < 500:
                client_4xx += cnt
            elif status >= 500:
                server_5xx += cnt

        breakdown[name] = {
            "count": ep.count,
            "p50_ms": ep.p50,
            "p95_ms": ep.p95,
            "p99_ms": ep.p99,
            "max_ms": ep.max,
            "avg_ms": ep.avg,
            "errors_5xx": ep.errors,
        }

    all_sorted = sorted(all_latencies) if all_latencies else [0.0]
    p50_g = round(all_sorted[int((len(all_sorted) - 1) * 0.50)], 2)
    p95_g = round(all_sorted[int((len(all_sorted) - 1) * 0.95)], 2)
    p99_g = round(all_sorted[int((len(all_sorted) - 1) * 0.99)], 2)
    max_g = round(max(all_sorted), 2)
    rps = round(total_reqs / max(0.1, actual_duration), 2)

    return StageResult(
        stage_name=stage_name,
        concurrent_users=concurrency,
        duration_seconds=round(actual_duration, 2),
        total_requests=total_reqs,
        rps=rps,
        successful_requests=total_reqs - (client_4xx + server_5xx),
        client_errors_4xx=client_4xx,
        server_errors_5xx=server_5xx,
        p50_ms=p50_g,
        p95_ms=p95_g,
        p99_ms=p99_g,
        max_ms=max_g,
        cpu_percent=round(sum(cpu_samples) / max(1, len(cpu_samples)), 1),
        ram_mb=round(sum(ram_samples) / max(1, len(ram_samples)), 1),
        endpoint_breakdown=breakdown,
    )


async def execute_all_load_stages() -> List[StageResult]:
    """Execute Stage A through Stage E benchmarks sequentially."""
    print("==================================================================")
    print("PocketFi v3 — Production Load Testing & Scalability Baseline")
    print("==================================================================")
    print("Seeding test dataset (100 isolated virtual users)...")
    users = seed_load_test_users(100)
    print(f"Seeded {len(users)} virtual users with active portfolios & ledgers.\n")

    stages = [
        ("Stage A — Smoke", 5, 5.0),
        ("Stage B — Normal", 25, 8.0),
        ("Stage C — Moderate", 50, 8.0),
        ("Stage D — High", 100, 10.0),
        ("Stage E — Stress", 150, 10.0),
    ]

    results: List[StageResult] = []

    for name, users_cnt, dur in stages:
        print(f"▶ Executing {name} ({users_cnt} concurrent users, {dur}s)...")
        res = await run_stage(name, users_cnt, dur, users)
        results.append(res)
        print(f"   ✓ RPS: {res.rps:,.1f} | p50: {res.p50_ms}ms | p95: {res.p95_ms}ms | p99: {res.p99_ms}ms | 5xx: {res.server_errors_5xx}")
        await asyncio.sleep(1.0)  # Cool-off interval

    # Export to results/
    out_dir = os.path.join(os.path.dirname(__file__), "results")
    os.makedirs(out_dir, exist_ok=True)

    json_path = os.path.join(out_dir, "load_test_results.json")
    with open(json_path, "w") as f:
        json.dump([asdict(r) for r in results], f, indent=2)

    csv_path = os.path.join(out_dir, "load_test_summary.csv")
    with open(csv_path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow([
            "Stage", "Users", "RPS", "Total_Reqs", "p50_ms", "p95_ms", "p99_ms", "Max_ms", "5xx_Errors", "CPU_pct", "RAM_mb"
        ])
        for r in results:
            writer.writerow([
                r.stage_name, r.concurrent_users, r.rps, r.total_requests, r.p50_ms, r.p95_ms, r.p99_ms, r.max_ms, r.server_errors_5xx, r.cpu_percent, r.ram_mb
            ])

    print("\nSaved benchmark artifacts to:")
    print(f" - {json_path}")
    print(f" - {csv_path}")

    return results


if __name__ == "__main__":
    asyncio.run(execute_all_load_stages())
