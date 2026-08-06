from datetime import datetime, timezone
from decimal import Decimal

from app.schemas.insight import InsightActionSchema, InsightSchema
from app.services.insights.facts import InsightFacts


def _now() -> datetime:
    return datetime.now(timezone.utc)


def analyze_portfolio(facts: InsightFacts) -> list[InsightSchema]:
    insights: list[InsightSchema] = []
    accounts = facts.ctx.accounts

    if not accounts:
        return insights

    by_category: dict[str, Decimal] = {}
    for account in accounts:
        category = account.get("category") or "Other"
        balance = Decimal(str(account.get("startingBalance") or account.get("starting_balance") or 0))
        if category == "Liabilities":
            by_category[category] = by_category.get(category, Decimal("0")) + abs(balance)
        else:
            by_category[category] = by_category.get(category, Decimal("0")) + max(Decimal("0"), balance)

    total = sum(by_category.values())
    if total <= 0:
        return insights

    equity_pct = float(by_category.get("Investments", Decimal("0")) / total * 100)
    cash_pct = float((by_category.get("Cash", Decimal("0")) + by_category.get("Savings", Decimal("0"))) / total * 100)
    debt_pct = float(by_category.get("Liabilities", Decimal("0")) / total * 100)

    if equity_pct < 10 and facts.total_assets > Decimal("50000"):
        insights.append(
            InsightSchema(
                id="portfolio-low-equity",
                type="InvestmentReminder",
                category="Portfolio",
                severity="medium",
                title="Low investment allocation",
                description=(
                    f"Only {round(equity_pct)}% of your wealth is in investments. "
                    "Consider diversifying for long-term growth."
                ),
                summary="Under-invested portfolio",
                score=58,
                confidence=0.85,
                actions=[
                    InsightActionSchema(label="View Portfolio", route="/portfolio"),
                    InsightActionSchema(label="Ask Arthur", route="/arthur"),
                ],
                tags=["portfolio", "investments"],
                created_at=_now(),
            )
        )

    if cash_pct > 60 and facts.total_assets > Decimal("100000"):
        insights.append(
            InsightSchema(
                id="portfolio-cash-heavy",
                type="AllocationDrift",
                category="Portfolio",
                severity="low",
                title="Cash-heavy allocation",
                description=(
                    f"{round(cash_pct)}% of your net worth is in cash or savings. "
                    "Excess liquidity may miss growth opportunities."
                ),
                summary="High cash allocation",
                score=45,
                confidence=0.8,
                actions=[InsightActionSchema(label="View Portfolio", route="/portfolio")],
                tags=["portfolio", "cash", "allocation"],
                created_at=_now(),
            )
        )

    if debt_pct > 40:
        insights.append(
            InsightSchema(
                id="portfolio-high-debt",
                type="AllocationDrift",
                category="Portfolio",
                severity="high",
                title="High debt ratio",
                description=(
                    f"Liabilities represent {round(debt_pct)}% of total assets. "
                    "Prioritize debt reduction to improve financial health."
                ),
                summary="Elevated debt ratio",
                score=75,
                confidence=0.95,
                actions=[
                    InsightActionSchema(label="Review Finances", route="/finances"),
                    InsightActionSchema(label="Ask Arthur", route="/arthur"),
                ],
                tags=["portfolio", "debt", "risk"],
                created_at=_now(),
            )
        )

    categories_present = [c for c, v in by_category.items() if v > 0 and c != "Liabilities"]
    if len(categories_present) >= 3:
        insights.append(
            InsightSchema(
                id="portfolio-diversified",
                type="Diversification",
                category="Portfolio",
                severity="success",
                title="Well-diversified accounts",
                description=f"Your wealth spans {len(categories_present)} account categories — good diversification.",
                summary="Diversified allocation",
                score=40,
                confidence=0.9,
                actions=[InsightActionSchema(label="View Portfolio", route="/portfolio")],
                tags=["portfolio", "diversification", "positive"],
                created_at=_now(),
            )
        )

    return insights
