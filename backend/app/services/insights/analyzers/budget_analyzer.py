from datetime import datetime, timezone
from decimal import Decimal

from app.schemas.insight import InsightActionSchema, InsightSchema
from app.services.insights.facts import InsightFacts


def _now() -> datetime:
    return datetime.now(timezone.utc)


def analyze_budget(facts: InsightFacts) -> list[InsightSchema]:
    insights: list[InsightSchema] = []
    this = facts.this_month
    prev = facts.prev_month
    budgets = facts.ctx.category_budgets

    for category, budget in budgets.items():
        budget_amount = Decimal(str(budget))
        spent = this.category_this.get(category, Decimal("0"))
        if budget_amount <= 0:
            continue

        used_pct = float(spent / budget_amount * 100)
        prev_spent = prev.category_prev.get(category, Decimal("0"))

        if spent > budget_amount:
            over = spent - budget_amount
            insights.append(
                InsightSchema(
                    id=f"budget-warning-{category.lower().replace(' ', '-')}",
                    type="BudgetWarning",
                    category="Budget",
                    severity="high",
                    title=f"{category} budget exceeded",
                    description=f"{category} has used {round(used_pct)}% of its monthly limit — ₹{over:,.0f} over budget.",
                    summary=f"Over budget on {category}",
                    score=min(100, int(used_pct)),
                    confidence=1.0,
                    actions=[
                        InsightActionSchema(label="Adjust Budget", route="/finances"),
                        InsightActionSchema(label="Review Transactions", route="/finances"),
                    ],
                    tags=["budget", category.lower()],
                    created_at=_now(),
                )
            )
        elif used_pct >= 80:
            insights.append(
                InsightSchema(
                    id=f"budget-warning-{category.lower().replace(' ', '-')}",
                    type="BudgetWarning",
                    category="Budget",
                    severity="medium",
                    title=f"{category} budget alert",
                    description=f"{category} has used {round(used_pct)}% of its monthly limit.",
                    summary=f"Approaching {category} budget limit",
                    score=int(used_pct * 0.9),
                    confidence=1.0,
                    actions=[InsightActionSchema(label="Adjust Budget", route="/finances")],
                    tags=["budget", category.lower()],
                    created_at=_now(),
                )
            )
        elif prev_spent > budget_amount and spent <= budget_amount:
            insights.append(
                InsightSchema(
                    id=f"budget-recovered-{category.lower().replace(' ', '-')}",
                    type="BudgetRecovered",
                    category="Budget",
                    severity="success",
                    title=f"{category} back on track",
                    description=f"You brought {category} spending back within budget this month.",
                    summary=f"{category} budget recovered",
                    score=55,
                    confidence=0.95,
                    actions=[InsightActionSchema(label="View Finances", route="/finances")],
                    tags=["budget", category.lower(), "positive"],
                    created_at=_now(),
                )
            )
        elif used_pct < 50 and budget_amount > Decimal("1000"):
            insights.append(
                InsightSchema(
                    id=f"budget-opportunity-{category.lower().replace(' ', '-')}",
                    type="BudgetOpportunity",
                    category="Budget",
                    severity="low",
                    title=f"Room in {category} budget",
                    description=(
                        f"You've only used {round(used_pct)}% of your {category} budget. "
                        f"Consider redirecting ₹{(budget_amount - spent):,.0f} toward savings."
                    ),
                    summary=f"Under-spending on {category}",
                    score=40,
                    confidence=0.85,
                    actions=[
                        InsightActionSchema(label="View Goals", route="/goals"),
                        InsightActionSchema(label="Increase SIP", route="/goals"),
                    ],
                    tags=["budget", category.lower(), "opportunity"],
                    created_at=_now(),
                )
            )

    return insights
