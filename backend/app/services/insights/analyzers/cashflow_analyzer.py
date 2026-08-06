from datetime import datetime, timezone
from decimal import Decimal

from app.schemas.insight import InsightActionSchema, InsightSchema
from app.services.insights.facts import InsightFacts


def _now() -> datetime:
    return datetime.now(timezone.utc)


def analyze_cashflow(facts: InsightFacts) -> list[InsightSchema]:
    insights: list[InsightSchema] = []
    this = facts.this_month
    prev = facts.prev_month

    if facts.savings_rate >= 20:
        insights.append(
            InsightSchema(
                id="cashflow-savings-momentum",
                type="CashflowTrend",
                category="Cashflow",
                severity="success",
                title="Savings momentum",
                description=(
                    f"Your savings rate this month is {round(facts.savings_rate)}%. "
                    "You are building wealth steadily."
                ),
                summary=f"{round(facts.savings_rate)}% savings rate",
                score=60,
                confidence=1.0,
                actions=[InsightActionSchema(label="View Goals", route="/goals")],
                tags=["cashflow", "savings", "positive"],
                created_at=_now(),
            )
        )
    elif facts.savings_rate > 0 and facts.savings_rate < 10:
        insights.append(
            InsightSchema(
                id="cashflow-low-savings",
                type="CashflowTrend",
                category="Cashflow",
                severity="medium",
                title="Savings rate is low",
                description=(
                    f"Your savings rate is {round(facts.savings_rate)}% this month. "
                    "Review discretionary spending to protect your goals."
                ),
                summary="Low savings rate",
                score=72,
                confidence=1.0,
                actions=[InsightActionSchema(label="Review Finances", route="/finances")],
                tags=["cashflow", "savings", "risk"],
                created_at=_now(),
            )
        )

    if prev.income > 0 and this.income > prev.income:
        increase_pct = float((this.income - prev.income) / prev.income * 100)
        if increase_pct >= 5:
            insights.append(
                InsightSchema(
                    id="cashflow-income-increase",
                    type="IncomeIncrease",
                    category="Cashflow",
                    severity="success",
                    title="Income increased",
                    description=(
                        f"Income rose {round(increase_pct)}% vs last month "
                        f"(₹{this.income - prev.income:,.0f} more)."
                    ),
                    summary="Income up this month",
                    score=55,
                    confidence=1.0,
                    actions=[InsightActionSchema(label="Allocate Surplus", route="/goals")],
                    tags=["cashflow", "income", "positive"],
                    created_at=_now(),
                )
            )

    top_increase_category = None
    top_increase_pct = 0.0
    top_diff = Decimal("0")
    for category, amount in this.category_this.items():
        prev_amount = prev.category_prev.get(category, Decimal("0"))
        if prev_amount > 0 and amount > prev_amount:
            pct = float((amount - prev_amount) / prev_amount * 100)
            if pct > top_increase_pct:
                top_increase_pct = pct
                top_increase_category = category
                top_diff = amount - prev_amount

    if top_increase_category and top_increase_pct >= 10:
        severity = "high" if top_increase_pct >= 25 else "medium"
        insights.append(
            InsightSchema(
                id=f"expense-spike-{top_increase_category.lower().replace(' ', '-')}",
                type="ExpenseSpike",
                category="Cashflow",
                severity=severity,
                title="Spending shift detected",
                description=(
                    f"You spent ₹{top_diff:,.0f} more on {top_increase_category} this month "
                    f"({round(top_increase_pct)}% increase vs last month)."
                ),
                summary=f"{top_increase_category} spending up {round(top_increase_pct)}%",
                score=min(100, int(top_increase_pct)),
                confidence=0.95,
                actions=[
                    InsightActionSchema(label="Review Finances", route="/finances"),
                    InsightActionSchema(label="Adjust Budget", route="/finances"),
                ],
                tags=["cashflow", "spending", top_increase_category.lower()],
                created_at=_now(),
            )
        )

    if facts.emergency_fund_months < 3 and facts.this_month.expense > 0:
        insights.append(
            InsightSchema(
                id="cashflow-emergency-fund-low",
                type="CashflowTrend",
                category="Cashflow",
                severity="high",
                title="Emergency fund is thin",
                description=(
                    f"Liquid savings cover only {facts.emergency_fund_months:.1f} months of expenses. "
                    "Target at least 3–6 months for stability."
                ),
                summary="Low emergency fund coverage",
                score=80,
                confidence=0.9,
                actions=[
                    InsightActionSchema(label="Build Emergency Fund", route="/goals"),
                    InsightActionSchema(label="Ask Arthur", route="/arthur"),
                ],
                tags=["cashflow", "emergency", "risk"],
                created_at=_now(),
            )
        )

    return insights
