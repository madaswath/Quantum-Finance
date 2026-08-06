from app.services.insights.analyzers.budget_analyzer import analyze_budget
from app.services.insights.analyzers.cashflow_analyzer import analyze_cashflow
from app.services.insights.analyzers.goal_analyzer import analyze_goals
from app.services.insights.analyzers.portfolio_analyzer import analyze_portfolio
from app.services.insights.analyzers.subscription_analyzer import analyze_subscriptions
from app.services.insights.facts import InsightFacts
from app.schemas.insight import InsightSchema

ANALYZERS = [
    analyze_budget,
    analyze_goals,
    analyze_cashflow,
    analyze_portfolio,
    analyze_subscriptions,
]


def run_analyzers(facts: InsightFacts) -> list[InsightSchema]:
    insights: list[InsightSchema] = []
    for analyzer in ANALYZERS:
        insights.extend(analyzer(facts))
    return insights
