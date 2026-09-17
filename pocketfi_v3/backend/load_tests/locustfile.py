"""Locust Load Testing Suite for PocketFi v3.
Implements representative weighted user journeys:
  - 40% Dashboard reads (/dashboard/summary, /dashboard/insights, /notifications)
  - 25% Ledger workloads (/ledger/transactions list, create, update)
  - 15% Portfolio / Goals / Budget (/portfolio/assets, /goals, /budget)
  - 10% Authentication & session (/auth/me)
  - 5%  FIRE calculations (/fire/monte-carlo, /fire/plan)
  - 5%  Arthur AI Advisor (/ai/arthur-chat with mock upstream)
"""

import os
import random
import uuid
from locust import HttpUser, task, between

# Test JWT token or fallback header
DEFAULT_TEST_TOKEN = os.getenv("LOAD_TEST_JWT", "")


class PocketFiStandardUser(HttpUser):
    wait_time = between(0.1, 0.5)

    def on_start(self):
        """Initialize user-specific credentials and headers."""
        self.user_index = random.randint(1, 100)
        self.user_id = f"loadtest_user_{self.user_index:03d}"
        
        # If token is provided in environment or pre-minted
        headers = {
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        }
        if DEFAULT_TEST_TOKEN:
            headers["Authorization"] = f"Bearer {DEFAULT_TEST_TOKEN}"
        self.client.headers.update(headers)

    # --------------------------------------------------------------------------
    # 40% — DASHBOARD READS
    # --------------------------------------------------------------------------
    @task(40)
    def dashboard_journey(self):
        """Read summary, insights, and notifications."""
        self.client.get("/api/v1/dashboard/summary?range=ytd", name="[Dashboard] GET summary")
        self.client.get("/api/v1/dashboard/insights", name="[Dashboard] GET insights")
        self.client.get("/api/v1/notifications/", name="[Dashboard] GET notifications")

    # --------------------------------------------------------------------------
    # 25% — LEDGER WORKLOADS
    # --------------------------------------------------------------------------
    @task(25)
    def ledger_journey(self):
        """List transactions, create a disposable transaction, and read again."""
        # 1. List transactions
        res = self.client.get("/api/v1/ledger/transactions?limit=20", name="[Ledger] GET transactions")
        
        # 2. Create transaction
        tx_payload = {
            "amount": round(random.uniform(50.0, 2500.0), 2),
            "type": "expense",
            "category": "Food & Dining",
            "subcategory": "Groceries",
            "merchant": f"Store #{random.randint(100, 999)}",
            "description": "Load test synthetic purchase",
            "transaction_date": "2026-09-16",
        }
        create_res = self.client.post("/api/v1/ledger/transactions", json=tx_payload, name="[Ledger] POST transaction")
        
        # 3. If created, fetch transaction detail
        if create_res.status_code == 200:
            created_data = create_res.json()
            tx_id = created_data.get("id")
            if tx_id:
                self.client.get(f"/api/v1/ledger/transactions/{tx_id}", name="[Ledger] GET single transaction")

    # --------------------------------------------------------------------------
    # 15% — PORTFOLIO, GOALS & BUDGET
    # --------------------------------------------------------------------------
    @task(15)
    def portfolio_goals_budget_journey(self):
        """Read accounts, assets, liabilities, goals, and budgets."""
        self.client.get("/api/v1/accounts/", name="[Portfolio] GET accounts")
        self.client.get("/api/v1/portfolio/assets", name="[Portfolio] GET assets")
        self.client.get("/api/v1/goals/", name="[Goals] GET goals")
        self.client.get("/api/v1/budget/", name="[Budget] GET budgets")

    # --------------------------------------------------------------------------
    # 10% — AUTHENTICATION & SESSION
    # --------------------------------------------------------------------------
    @task(10)
    def auth_session_journey(self):
        """Validate token and fetch profile state."""
        self.client.get("/api/v1/auth/me", name="[Auth] GET /auth/me")

    # --------------------------------------------------------------------------
    # 5% — FIRE CALCULATIONS (Deterministic & Monte Carlo)
    # --------------------------------------------------------------------------
    @task(5)
    def fire_calculation_journey(self):
        """Execute Monte Carlo stochastic simulation."""
        payload = {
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
        self.client.post("/api/v1/fire/monte-carlo", json=payload, name="[FIRE] POST monte-carlo")

    # --------------------------------------------------------------------------
    # 5% — ARTHUR AI ADVISOR (Stubbed / Mocked Provider)
    # --------------------------------------------------------------------------
    @task(5)
    def arthur_ai_journey(self):
        """Query Arthur AI advisor endpoint."""
        payload = {
            "prompt": "How can I optimize my monthly surplus for retirement?",
        }
        self.client.post("/api/v1/ai/arthur-chat", json=payload, name="[Arthur] POST arthur-chat")
