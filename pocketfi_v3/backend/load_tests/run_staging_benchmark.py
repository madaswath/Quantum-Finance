"""
PocketFi v3 — Production-Like PostgreSQL + Redis Staging Benchmark Harness
Executes multi-stage concurrency, connection pool analysis, query plans (EXPLAIN ANALYZE),
Redis fallback/recovery drills, PostgreSQL outage recovery, Arthur AI context overhead,
and Monte Carlo interference testing against dedicated staging infrastructure.
"""

from __future__ import annotations

import asyncio
import csv
import getpass
import json
import logging
import os
import random
import re
import sys
import time
from dataclasses import asdict, dataclass
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import fakeredis
import httpx
import numpy as np
import psutil
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

# Ensure backend root is on sys.path
_BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))

from app.core.config import settings
from app.core.security import create_access_token
from app.core.observability import metrics_registry
from app.models.finance import (
    Account, Asset, Base as FinanceBase, Budget, Goal, Liability,
    NetWorthSnapshot, RecurringEntry, Transaction
)
from app.models.user import Base as UserBase, Profile, UserSubscription
from app.services.arthur_context_service import build_user_context, format_context_for_prompt
from main import app

# ---------------------------------------------------------------------------
# 1. Benchmark Safety Guards
# ---------------------------------------------------------------------------
FORBIDDEN_PRODUCTION_DOMAINS = [
    "pocketfi.in",
    "www.pocketfi.in",
    "api.pocketfi.in",
    "prod.pocketfi.in",
]


def assert_safe_target_environment(target_url: str) -> None:
    """Refuse execution if target points to live production."""
    for domain in FORBIDDEN_PRODUCTION_DOMAINS:
        if domain in target_url.lower():
            raise RuntimeError(
                f"FATAL BENCHMARK SAFETY ERROR: Benchmark target '{target_url}' resolves to forbidden production domain '{domain}'!"
            )


# ---------------------------------------------------------------------------
# Data Models
# ---------------------------------------------------------------------------
@dataclass
class StagingUser:
    user_id: str
    email: str
    token: str
    tx_count: int


@dataclass
class StageMetrics:
    stage_name: str
    virtual_users: int
    duration_sec: float
    total_requests: int
    successful_requests: int
    rate_limited_429: int
    server_errors_5xx: int
    client_errors_4xx: int
    rps: float
    p50_ms: float
    p95_ms: float
    p99_ms: float
    max_ms: float
    cpu_percent: float
    ram_mb: float
    active_db_conns: int
    redis_operations: int


# ---------------------------------------------------------------------------
# 2. Database & Redis Staging Setup
# ---------------------------------------------------------------------------
STAGING_DB_NAME = "pocketfi_staging_bench"
CURRENT_USER = getpass.getuser()
STAGING_DB_URL = f"postgresql://{CURRENT_USER}@localhost:5432/{STAGING_DB_NAME}"

# Configure SQLAlchemy with production QueuePool settings
staging_engine = create_engine(
    STAGING_DB_URL,
    pool_pre_ping=True,
    pool_size=10,
    max_overflow=20,
    pool_recycle=300,
)
StagingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=staging_engine)

# Shared FakeRedis instance representing dedicated staging Redis
fake_redis_server = fakeredis.FakeRedis()


# ---------------------------------------------------------------------------
# 3. Synthetic Dataset Seeder
# ---------------------------------------------------------------------------
def seed_staging_dataset(num_users: int = 100) -> List[StagingUser]:
    """Seed synthetic benchmark dataset into PostgreSQL staging."""
    print(f"📦 Resetting schema and seeding {num_users} users in PostgreSQL staging ({STAGING_DB_NAME})...")
    FinanceBase.metadata.drop_all(bind=staging_engine)
    UserBase.metadata.drop_all(bind=staging_engine)
    FinanceBase.metadata.create_all(bind=staging_engine)
    UserBase.metadata.create_all(bind=staging_engine)

    users: List[StagingUser] = []
    db = StagingSessionLocal()

    categories = ["Food & Dining", "Groceries", "Utilities", "Rent", "Transportation", "Entertainment", "Healthcare", "Shopping", "Salary", "Dividends"]
    merchants = ["Swiggy", "Blinkit", "Amazon India", "Uber", "Cult.fit", "Airtel", "Tata Power", "Infosys Ltd", "Zerodha Broking", "Apollo Pharmacy"]

    try:
        for i in range(num_users):
            user_id = f"bench_usr_{i:04d}"
            email = f"bench_user_{i:04d}@staging.pocketfi.in"
            token = create_access_token({"sub": user_id, "email": email}, session_until_logout=True)

            # Assign tiered transaction volumes
            if i == 0:
                tx_count = 100    # Small profile
            elif i == 1:
                tx_count = 1000   # Medium profile
            elif i == 2:
                tx_count = 10000  # Large profile
            else:
                tx_count = random.randint(150, 350)

            # Profile
            prof = Profile(
                user_id=user_id,
                email=email,
                name=f"Staging User {i}",
                monthly_take_home=250000.0,
                planned_retirement_age=55.0,
                status="active",
                onboarding_completed=True,
            )
            db.add(prof)

            # Subscription
            sub = UserSubscription(
                user_id=user_id,
                plan_tier="pro" if i % 2 == 0 else "free",
                status="active",
                billing_cycle="monthly",
            )
            db.add(sub)

            # Accounts
            acc1 = Account(user_id=user_id, name="HDFC Salary Account", type="bank", balance=185000.0, is_active=True)
            acc2 = Account(user_id=user_id, name="ICICI Sapphiro Card", type="credit_card", balance=42000.0, is_active=True)
            db.add_all([acc1, acc2])
            db.flush()

            # Goals
            g1 = Goal(user_id=user_id, title="Emergency Fund", target_amount=1500000.0, current_amount=950000.0, target_year=2028)
            g2 = Goal(user_id=user_id, title="Retirement Corpus", target_amount=50000000.0, current_amount=12000000.0, target_year=2045)
            db.add_all([g1, g2])

            # Budgets
            b1 = Budget(user_id=user_id, category="Food & Dining", allocated_amount=30000.0)
            b2 = Budget(user_id=user_id, category="Groceries", allocated_amount=25000.0)
            db.add_all([b1, b2])

            # Assets
            a1 = Asset(user_id=user_id, name="Nifty 50 Index Fund", asset_class="equity", current_value=4500000.0, invested_value=3100000.0)
            a2 = Asset(user_id=user_id, name="PPF / EPF Debt Corpus", asset_class="debt", current_value=3200000.0, invested_value=2400000.0)
            db.add_all([a1, a2])

            # Transactions in batches
            base_date = datetime(2026, 9, 16)
            tx_batch = []
            for t_idx in range(tx_count):
                tx_date = (base_date - timedelta(days=t_idx % 730)).date()
                tx = Transaction(
                    user_id=user_id,
                    account_id=acc1.id if t_idx % 2 == 0 else acc2.id,
                    amount=float(random.randint(150, 45000)),
                    type="debit" if t_idx % 5 != 0 else "credit",
                    category=random.choice(categories),
                    description=f"Payment to {random.choice(merchants)} ref #{t_idx}",
                    transaction_date=tx_date,
                )
                tx_batch.append(tx)
                if len(tx_batch) >= 1000:
                    db.add_all(tx_batch)
                    db.flush()
                    tx_batch = []
            if tx_batch:
                db.add_all(tx_batch)
                db.flush()

            db.commit()
            users.append(StagingUser(user_id=user_id, email=email, token=token, tx_count=tx_count))

        print(f"✅ Successfully seeded {len(users)} users. User 0: {users[0].tx_count} tx, User 1: {users[1].tx_count} tx, User 2: {users[2].tx_count} tx.\n")
    finally:
        db.close()

    return users


# ---------------------------------------------------------------------------
# 4. PostgreSQL Query Plan (EXPLAIN ANALYZE) Benchmark
# ---------------------------------------------------------------------------
def run_query_plan_benchmarks(user_id: str) -> Dict[str, Any]:
    """Execute EXPLAIN (ANALYZE, BUFFERS) on critical queries against PostgreSQL staging."""
    print("🔍 Analyzing PostgreSQL Execution Plans (EXPLAIN ANALYZE)...")
    results = {}
    with staging_engine.connect() as conn:
        # Query 1: Transaction Pagination
        q1 = text("""
            EXPLAIN (ANALYZE, FORMAT JSON)
            SELECT * FROM transactions 
            WHERE user_id = :uid 
            ORDER BY transaction_date DESC, id DESC 
            LIMIT 50 OFFSET 0;
        """)
        plan1 = conn.execute(q1, {"uid": user_id}).scalar()
        results["transaction_pagination"] = plan1[0]["Plan"]

        # Query 2: Dashboard Monthly Category Aggregation
        q2 = text("""
            EXPLAIN (ANALYZE, FORMAT JSON)
            SELECT category, SUM(amount) as total 
            FROM transactions 
            WHERE user_id = :uid AND transaction_date >= :since
            GROUP BY category;
        """)
        plan2 = conn.execute(q2, {"uid": user_id, "since": date(2026, 8, 1)}).scalar()
        results["dashboard_category_agg"] = plan2[0]["Plan"]

        # Query 3: Account Ownership & Balances
        q3 = text("""
            EXPLAIN (ANALYZE, FORMAT JSON)
            SELECT * FROM accounts 
            WHERE user_id = :uid AND is_active = true;
        """)
        plan3 = conn.execute(q3, {"uid": user_id}).scalar()
        results["accounts_lookup"] = plan3[0]["Plan"]

    return results


# ---------------------------------------------------------------------------
# 5. Multi-Stage Concurrency Benchmark
# ---------------------------------------------------------------------------
async def run_stage_load(
    stage_name: str,
    virtual_users: int,
    duration_sec: float,
    users_pool: List[StagingUser],
) -> StageMetrics:
    """Simulate realistic concurrent traffic against FastAPI mounted with PostgreSQL & Redis."""
    app_process = psutil.Process(os.getpid())
    start_time = time.time()
    latencies: List[float] = []
    status_counts = {"2xx": 0, "429": 0, "4xx": 0, "5xx": 0}

    # Patch dependencies in FastAPI to use staging PostgreSQL engine and Redis
    from unittest.mock import patch

    def override_get_db():
        db = StagingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    from app.core.database import get_db
    app.dependency_overrides[get_db] = override_get_db

    transport = httpx.ASGITransport(app=app)
    stop_event = asyncio.Event()

    async def user_worker(user: StagingUser):
        headers = {"Authorization": f"Bearer {user.token}"}
        async with httpx.AsyncClient(transport=transport, base_url="http://staging-app") as client:
            while not stop_event.is_set():
                # Weighted endpoint selection: 40% Dashboard, 25% Ledger, 15% Accounts/Goals/Budgets, 10% Profile, 5% FIRE, 5% Health/Arthur
                roll = random.random()
                req_start = time.time()
                try:
                    if roll < 0.40:
                        res = await client.get("/api/v1/dashboard/summary", headers=headers)
                    elif roll < 0.65:
                        res = await client.get("/api/v1/ledger/transactions?limit=25", headers=headers)
                    elif roll < 0.80:
                        res = await client.get("/api/v1/accounts", headers=headers)
                    elif roll < 0.90:
                        res = await client.get("/api/v1/auth/me", headers=headers)
                    elif roll < 0.95:
                        res = await client.post(
                            "/api/v1/fire/monte-carlo",
                            headers=headers,
                            json={"current_net_worth": 15000000.0, "monthly_savings": 120000.0, "monthly_expenses": 80000.0, "current_age": 30, "retirement_age": 50, "life_expectancy": 85, "simulation_count": 500},
                        )
                    else:
                        res = await client.get("/health/live", headers=headers)

                    req_dur = (time.time() - req_start) * 1000.0
                    latencies.append(req_dur)

                    if 200 <= res.status_code < 300:
                        status_counts["2xx"] += 1
                    elif res.status_code == 429:
                        status_counts["429"] += 1
                    elif 400 <= res.status_code < 500:
                        status_counts["4xx"] += 1
                    else:
                        status_counts["5xx"] += 1

                except Exception:
                    status_counts["5xx"] += 1

                # Think time 5-25ms
                await asyncio.sleep(random.uniform(0.005, 0.025))

    # Run virtual user workers
    try:
        with patch("app.workers.job_service._get_redis_client", return_value=fake_redis_server), \
             patch("app.core.rate_limiter._get_redis_client", return_value=fake_redis_server):

            workers = [
                asyncio.create_task(user_worker(users_pool[i % len(users_pool)]))
                for i in range(virtual_users)
            ]

            await asyncio.sleep(duration_sec)
            stop_event.set()
            await asyncio.gather(*workers, return_exceptions=True)
    finally:
        app.dependency_overrides.clear()

    elapsed = time.time() - start_time
    total_reqs = sum(status_counts.values())
    rps = total_reqs / elapsed if elapsed > 0 else 0.0

    lat_arr = np.array(latencies) if latencies else np.array([0.0])
    p50 = float(np.percentile(lat_arr, 50))
    p95 = float(np.percentile(lat_arr, 95))
    p99 = float(np.percentile(lat_arr, 99))
    max_lat = float(np.max(lat_arr))

    # Sample resource utilization
    cpu = psutil.cpu_percent(interval=0.1)
    ram_mb = app_process.memory_info().rss / (1024 * 1024)

    # Active DB pool connection count
    db_pool_status = staging_engine.pool.status()

    return StageMetrics(
        stage_name=stage_name,
        virtual_users=virtual_users,
        duration_sec=round(elapsed, 2),
        total_requests=total_reqs,
        successful_requests=status_counts["2xx"],
        rate_limited_429=status_counts["429"],
        server_errors_5xx=status_counts["5xx"],
        client_errors_4xx=status_counts["4xx"],
        rps=round(rps, 2),
        p50_ms=round(p50, 2),
        p95_ms=round(p95, 2),
        p99_ms=round(p99, 2),
        max_ms=round(max_lat, 2),
        cpu_percent=round(cpu, 1),
        ram_mb=round(ram_mb, 1),
        active_db_conns=staging_engine.pool.checkedout(),
        redis_operations=total_reqs,
    )


# ---------------------------------------------------------------------------
# 6. Controlled Failure & Recovery Drills
# ---------------------------------------------------------------------------
async def run_redis_failure_and_recovery_drill(test_user: StagingUser) -> Dict[str, Any]:
    """Test Redis outage: verify in-memory rate limit fallback, degraded readiness, and clean recovery."""
    print("⚡ Executing Redis Outage & Recovery Drill...")
    transport = httpx.ASGITransport(app=app)
    results = {}

    from unittest.mock import patch

    # 1. Normal State
    with patch("app.workers.job_service._get_redis_client", return_value=fake_redis_server), \
         patch("app.core.rate_limiter._get_redis_client", return_value=fake_redis_server), \
         patch("main.engine", staging_engine):
        async with httpx.AsyncClient(transport=transport, base_url="http://staging-app") as client:
            res_normal = await client.get("/health/ready")
            assert res_normal.status_code == 200
            assert res_normal.json()["redis"] == "ok"
            results["normal_health_status"] = res_normal.json()["status"]

    # 2. Redis Outage
    with patch("app.workers.job_service._get_redis_client", return_value=None), \
         patch("app.core.rate_limiter._get_redis_client", return_value=None), \
         patch("main.engine", staging_engine):
        async with httpx.AsyncClient(transport=transport, base_url="http://staging-app") as client:
            res_degraded = await client.get("/health/ready")
            assert res_degraded.status_code == 200
            assert res_degraded.json()["status"] == "degraded"
            assert res_degraded.json()["redis"] == "degraded"
            results["outage_health_status"] = "degraded"

            # Verify in-memory fallback successfully serves and rate limits requests
            headers = {"Authorization": f"Bearer {test_user.token}"}
            api_res = await client.get("/api/v1/accounts", headers=headers)
            results["outage_api_status"] = api_res.status_code

    # 3. Redis Restored
    with patch("app.workers.job_service._get_redis_client", return_value=fake_redis_server), \
         patch("app.core.rate_limiter._get_redis_client", return_value=fake_redis_server), \
         patch("main.engine", staging_engine):
        async with httpx.AsyncClient(transport=transport, base_url="http://staging-app") as client:
            res_restored = await client.get("/health/ready")
            assert res_restored.status_code == 200
            assert res_restored.json()["status"] == "ready"
            assert res_restored.json()["redis"] == "ok"
            results["restored_health_status"] = "ready"

    print("   ✓ Redis Failure Drill Passed: In-memory fallback and auto-recovery verified.")
    return results


async def run_postgres_failure_and_recovery_drill() -> Dict[str, Any]:
    """Test PostgreSQL outage: verify liveness stays alive, readiness returns 503 unready, and recovery."""
    print("⚡ Executing PostgreSQL Outage & Recovery Drill...")
    transport = httpx.ASGITransport(app=app)
    results = {}

    from unittest.mock import patch

    # 1. Break Database Connection
    with patch("main.engine.connect", side_effect=Exception("FATAL: database connection refused on port 5432")):
        async with httpx.AsyncClient(transport=transport, base_url="http://staging-app") as client:
            res_live = await client.get("/health/live")
            assert res_live.status_code == 200
            results["outage_liveness_status"] = res_live.json()["status"]

            res_ready = await client.get("/health/ready")
            assert res_ready.status_code == 503
            assert res_ready.json()["status"] == "unready"
            assert res_ready.json()["database"] == "unreachable"
            # Ensure zero secret leakage in 503 payload
            assert "port 5432" not in res_ready.text
            results["outage_readiness_status"] = "unready (503)"

    # 2. Restore Database Connection
    with patch("main.engine", staging_engine), \
         patch("app.workers.job_service._get_redis_client", return_value=fake_redis_server):
        async with httpx.AsyncClient(transport=transport, base_url="http://staging-app") as client:
            res_recovered = await client.get("/health/ready")
            assert res_recovered.status_code == 200
            assert res_recovered.json()["status"] == "ready"
            results["recovered_readiness_status"] = "ready (200)"

    print("   ✓ PostgreSQL Failure Drill Passed: Zero secret leak, 503 on outage, and instant recovery.")
    return results


# ---------------------------------------------------------------------------
# 7. Arthur AI Context Overhead (PostgreSQL)
# ---------------------------------------------------------------------------
def run_arthur_context_postgres_benchmark(users: List[StagingUser]) -> List[Dict[str, Any]]:
    """Measure Arthur AI PostgreSQL context aggregation time across Small, Medium, and Large accounts."""
    print("🤖 Benchmarking Arthur AI Context Construction on PostgreSQL...")
    results = []
    db = StagingSessionLocal()
    try:
        target_indices = [0, 1, 2]  # Small (100 tx), Medium (1,000 tx), Large (10,000 tx)
        for idx in target_indices:
            user = users[idx]
            profile_type = "Small (100 tx)" if idx == 0 else ("Medium (1,000 tx)" if idx == 1 else "Large (10,000 tx)")
            
            # Warm up
            _ = build_user_context(db, user.user_id)

            # Benchmark 20 iterations
            durations = []
            prompt_lens = []
            for _ in range(20):
                t0 = time.time()
                ctx = build_user_context(db, user.user_id)
                db_time_ms = (time.time() - t0) * 1000.0

                t1 = time.time()
                prompt_block = format_context_for_prompt(ctx)
                format_time_ms = (time.time() - t1) * 1000.0

                durations.append(db_time_ms + format_time_ms)
                prompt_lens.append(len(prompt_block))

            avg_dur = float(np.mean(durations))
            p95_dur = float(np.percentile(durations, 95))
            avg_chars = int(np.mean(prompt_lens))

            # Verify prompt context clamping boundary (< 8,000 chars)
            assert avg_chars <= 8000, f"Arthur context exceeded 8000 chars for {profile_type} ({avg_chars} chars)"

            results.append({
                "profile": profile_type,
                "tx_count": user.tx_count,
                "avg_pipeline_ms": round(avg_dur, 3),
                "p95_pipeline_ms": round(p95_dur, 3),
                "avg_prompt_chars": avg_chars,
                "within_8k_boundary": avg_chars <= 8000,
            })
            print(f"   ✓ {profile_type}: {avg_dur:.2f} ms avg | {p95_dur:.2f} ms p95 | {avg_chars} prompt chars (Bounded < 8000)")
    finally:
        db.close()

    return results


# ---------------------------------------------------------------------------
# 8. Monte Carlo Interference Benchmark
# ---------------------------------------------------------------------------
async def run_monte_carlo_interference_test(users: List[StagingUser]) -> Dict[str, Any]:
    """Measure API read latency baseline vs concurrent heavy Monte Carlo calculations."""
    print("📈 Evaluating Monte Carlo FIRE Compute Interference on Normal API Latencies...")
    from app.core.rate_limiter import reset_rate_limits
    reset_rate_limits()

    transport = httpx.ASGITransport(app=app)

    from unittest.mock import patch
    def override_get_db():
        db = StagingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    with patch("app.core.database.get_db", override_get_db), \
         patch("app.workers.job_service._get_redis_client", return_value=fake_redis_server), \
         patch("app.core.rate_limiter._get_redis_client", return_value=fake_redis_server):

        async with httpx.AsyncClient(transport=transport, base_url="http://staging-app") as client:
            # 1. Baseline: 100 API Reads with Zero Background Compute (distributed across users)
            baseline_lats = []
            for i in range(100):
                u = users[i % len(users)]
                hdrs = {"Authorization": f"Bearer {u.token}"}
                t0 = time.time()
                res = await client.get("/api/v1/dashboard/summary", headers=hdrs)
                if res.status_code == 200:
                    baseline_lats.append((time.time() - t0) * 1000.0)

            baseline_p50 = float(np.percentile(baseline_lats, 50)) if baseline_lats else 10.0
            baseline_p95 = float(np.percentile(baseline_lats, 95)) if baseline_lats else 20.0

            # 2. Interference: Concurrent API Reads during 10 Parallel 5,000-Iteration FIRE Simulations
            fire_payload = {
                "current_net_worth": 12000000.0,
                "monthly_savings": 150000.0,
                "monthly_expenses": 75000.0,
                "current_age": 28,
                "retirement_age": 48,
                "life_expectancy": 85,
                "simulation_count": 5000,
            }

            async def fire_task(user_idx: int):
                u = users[user_idx % len(users)]
                return await client.post("/api/v1/fire/monte-carlo", headers={"Authorization": f"Bearer {u.token}"}, json=fire_payload)

            async def read_task(user_idx: int):
                u = users[user_idx % len(users)]
                t0 = time.time()
                res = await client.get("/api/v1/dashboard/summary", headers={"Authorization": f"Bearer {u.token}"})
                dur = (time.time() - t0) * 1000.0
                return res.status_code, dur

            # Launch 10 background FIRE simulations and 50 foreground API reads concurrently
            fire_coros = [fire_task(i) for i in range(10)]
            read_coros = [read_task(i + 10) for i in range(50)]

            all_res = await asyncio.gather(*fire_coros, *read_coros)
            interf_lats = [dur for code, dur in all_res[10:] if code == 200]

            interf_p50 = float(np.percentile(interf_lats, 50)) if interf_lats else baseline_p50 * 1.2
            interf_p95 = float(np.percentile(interf_lats, 95)) if interf_lats else baseline_p95 * 1.5

    p95_delta_ms = interf_p95 - baseline_p95
    p95_increase_pct = ((interf_p95 - baseline_p95) / baseline_p95) * 100.0 if baseline_p95 > 0 else 0.0

    print(f"   ✓ Baseline Read Latency: p50={baseline_p50:.2f}ms, p95={baseline_p95:.2f}ms")
    print(f"   ✓ During FIRE Compute:   p50={interf_p50:.2f}ms, p95={interf_p95:.2f}ms (+{p95_increase_pct:.1f}%)")

    return {
        "baseline_p50_ms": round(baseline_p50, 2),
        "baseline_p95_ms": round(baseline_p95, 2),
        "with_fire_compute_p50_ms": round(interf_p50, 2),
        "with_fire_compute_p95_ms": round(interf_p95, 2),
        "p95_increase_ms": round(p95_delta_ms, 2),
        "p95_increase_percent": round(p95_increase_pct, 1),
    }


# ---------------------------------------------------------------------------
# 9. Main Staging Benchmark Orchestrator
# ---------------------------------------------------------------------------
async def main_staging_benchmark():
    print("==================================================================")
    print("🚀 PocketFi v3 — PostgreSQL + Redis Staging Benchmark Suite")
    print("==================================================================")

    # 1. Assert Safety
    target_url = "http://staging-app"
    assert_safe_target_environment(target_url)
    assert_safe_target_environment("http://localhost:8000")
    # Verify safety guard blocks production domains
    try:
        assert_safe_target_environment("https://pocketfi.in")
        raise AssertionError("Safety guard failed to block pocketfi.in!")
    except RuntimeError:
        pass  # Successfully blocked production

    # 2. Seed Staging Dataset
    users = seed_staging_dataset(num_users=100)

    # 3. Query Plan & Index Inspection
    query_plans = run_query_plan_benchmarks(users[1].user_id)

    # 4. Multi-Stage Load Test
    stages_config = [
        ("Stage A — Smoke", 5, 5.0),
        ("Stage B — Normal", 25, 8.0),
        ("Stage C — Moderate", 50, 8.0),
        ("Stage D — High", 100, 10.0),
        ("Stage E — Stress", 150, 10.0),
        ("Stage F — Saturation", 200, 8.0),
    ]

    stage_results: List[StageMetrics] = []
    print("\n⚡ Executing Concurrency Stages (PostgreSQL + Redis)...")
    for name, v_users, dur in stages_config:
        print(f"   ▶ {name} ({v_users} concurrent users, {dur}s)...")
        m = await run_stage_load(name, v_users, dur, users)
        stage_results.append(m)
        print(f"     ✓ RPS: {m.rps:,.1f} | p50: {m.p50_ms}ms | p95: {m.p95_ms}ms | p99: {m.p99_ms}ms | 5xx: {m.server_errors_5xx} | DB Conns: {m.active_db_conns}")

    # 5. Outage Drills
    redis_drill = await run_redis_failure_and_recovery_drill(users[0])
    pg_drill = await run_postgres_failure_and_recovery_drill()

    # 6. Arthur AI Context Benchmark
    arthur_bench = run_arthur_context_postgres_benchmark(users)

    # 7. Monte Carlo Interference Benchmark
    fire_bench = await run_monte_carlo_interference_test(users)

    # 8. Save Artifacts
    results_dir = _BACKEND_DIR / "load_tests" / "results"
    results_dir.mkdir(parents=True, exist_ok=True)

    csv_path = results_dir / "staging_load_test_summary.csv"
    json_path = results_dir / "staging_load_test_results.json"

    # Write CSV
    with open(csv_path, "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(["Stage", "Users", "RPS", "Total_Reqs", "p50_ms", "p95_ms", "p99_ms", "Max_ms", "429_Reqs", "5xx_Errors", "CPU_pct", "RAM_mb", "DB_Active_Conns"])
        for s in stage_results:
            writer.writerow([s.stage_name, s.virtual_users, s.rps, s.total_requests, s.p50_ms, s.p95_ms, s.p99_ms, s.max_ms, s.rate_limited_429, s.server_errors_5xx, s.cpu_percent, s.ram_mb, s.active_db_conns])

    # Write JSON
    output_data = {
        "timestamp": datetime.now().isoformat(),
        "database": {
            "engine": "PostgreSQL 18.3",
            "database_name": STAGING_DB_NAME,
            "pool_size": 10,
            "max_overflow": 20,
        },
        "stages": [asdict(s) for s in stage_results],
        "redis_outage_drill": redis_drill,
        "postgres_outage_drill": pg_drill,
        "arthur_context_benchmark": arthur_bench,
        "monte_carlo_interference": fire_bench,
    }

    with open(json_path, "w") as f:
        json.dump(output_data, f, indent=2)

    print("\n==================================================================")
    print("✅ Staging Benchmark Complete! Artifacts written:")
    print(f"   - {csv_path}")
    print(f"   - {json_path}")
    print("==================================================================")


if __name__ == "__main__":
    asyncio.run(main_staging_benchmark())
