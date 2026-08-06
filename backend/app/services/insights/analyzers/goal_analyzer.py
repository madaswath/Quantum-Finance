from datetime import datetime, timezone
from decimal import Decimal

from app.schemas.insight import InsightActionSchema, InsightSchema
from app.services.insights.facts import InsightFacts


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _goal_progress(goal: dict) -> tuple[float, Decimal, Decimal]:
    required = Decimal(str(goal.get("amount_required_today") or goal.get("amount") or 0))
    available = Decimal(str(goal.get("amount_available_today") or 0))
    if required <= 0:
        return 0.0, required, available
    pct = float(min(Decimal("100"), (available / required) * 100))
    return pct, required, available


def analyze_goals(facts: InsightFacts) -> list[InsightSchema]:
    insights: list[InsightSchema] = []
    goals = facts.ctx.goals

    for goal in goals:
        name = goal.get("target") or "Goal"
        slug = name.lower().replace(" ", "-")
        progress, required, available = _goal_progress(goal)
        remaining = max(Decimal("0"), required - available)

        if progress >= 100:
            insights.append(
                InsightSchema(
                    id=f"goal-completed-{slug}",
                    type="GoalCompleted",
                    category="Goal",
                    severity="success",
                    title=f"{name} achieved!",
                    description=f"You've reached your {name} target of ₹{required:,.0f}.",
                    summary=f"{name} completed",
                    score=95,
                    confidence=1.0,
                    actions=[InsightActionSchema(label="Celebrate", route="/goals")],
                    tags=["goal", slug, "milestone"],
                    created_at=_now(),
                )
            )
        elif progress >= 75:
            insights.append(
                InsightSchema(
                    id=f"goal-milestone-{slug}",
                    type="GoalMilestone",
                    category="Goal",
                    severity="success",
                    title=f"{name} milestone",
                    description=f"You're {round(progress)}% toward {name} — only ₹{remaining:,.0f} to go.",
                    summary=f"{name} at {round(progress)}%",
                    score=70,
                    confidence=1.0,
                    actions=[InsightActionSchema(label="View Goals", route="/goals")],
                    tags=["goal", slug, "milestone"],
                    created_at=_now(),
                )
            )
        elif progress < 25 and required > Decimal("0"):
            timeline = goal.get("timeline") or goal.get("years_left")
            timeline_hint = f" ({timeline})" if timeline else ""
            insights.append(
                InsightSchema(
                    id=f"goal-risk-{slug}",
                    type="GoalRisk",
                    category="Goal",
                    severity="medium",
                    title=f"{name} needs attention",
                    description=(
                        f"You're only {round(progress)}% toward {name}{timeline_hint}. "
                        f"Consider increasing monthly contributions."
                    ),
                    summary=f"{name} at risk",
                    score=65,
                    confidence=0.9,
                    actions=[
                        InsightActionSchema(label="Increase SIP", route="/goals"),
                        InsightActionSchema(label="Ask Arthur", route="/arthur"),
                    ],
                    tags=["goal", slug, "risk"],
                    created_at=_now(),
                )
            )
        elif progress >= 25:
            insights.append(
                InsightSchema(
                    id=f"goal-progress-{slug}",
                    type="GoalMilestone",
                    category="Goal",
                    severity="info",
                    title=f"{name} progress",
                    description=f"You're {round(progress)}% toward {name}.",
                    summary=f"{name} on track",
                    score=50,
                    confidence=1.0,
                    actions=[InsightActionSchema(label="View Goals", route="/goals")],
                    tags=["goal", slug],
                    created_at=_now(),
                )
            )

    return insights
