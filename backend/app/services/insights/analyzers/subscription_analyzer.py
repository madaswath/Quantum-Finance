from datetime import datetime, timezone

from app.schemas.insight import InsightActionSchema, InsightSchema
from app.services.insights.facts import InsightFacts


def _now() -> datetime:
    return datetime.now(timezone.utc)


_SUBSCRIPTION_CATEGORIES = {"subscription", "subscriptions", "entertainment", "software", "streaming"}


def analyze_subscriptions(facts: InsightFacts) -> list[InsightSchema]:
    insights: list[InsightSchema] = []
    recurring = facts.recurring_charges

    seen_amounts: dict[int, list[str]] = {}
    for charge in recurring:
        amount_key = int(charge["amount"])
        seen_amounts.setdefault(amount_key, []).append(charge["category"])

    for amount_key, categories in seen_amounts.items():
        if len(categories) >= 2:
            insights.append(
                InsightSchema(
                    id=f"subscription-duplicate-{amount_key}",
                    type="DuplicateSubscription",
                    category="Subscription",
                    severity="medium",
                    title="Possible duplicate charges",
                    description=(
                        f"₹{amount_key:,} appears across {len(categories)} categories "
                        f"({', '.join(categories[:3])}). Review for duplicates."
                    ),
                    summary="Duplicate subscription pattern",
                    score=62,
                    confidence=0.7,
                    actions=[InsightActionSchema(label="Review Transactions", route="/finances")],
                    tags=["subscription", "duplicate"],
                    created_at=_now(),
                )
            )

    subscription_recurring = [
        c for c in recurring
        if any(sub in c["category"].lower() for sub in _SUBSCRIPTION_CATEGORIES)
        or c["months_active"] >= 3
    ]

    total_monthly = sum(c["amount"] for c in subscription_recurring)
    if total_monthly > 0 and len(subscription_recurring) >= 2:
        insights.append(
            InsightSchema(
                id="subscription-renewal-upcoming",
                type="RenewalUpcoming",
                category="Subscription",
                severity="info",
                title="Recurring charges active",
                description=(
                    f"You have {len(subscription_recurring)} recurring charges totaling "
                    f"₹{total_monthly:,.0f}/month. Review for unused services."
                ),
                summary=f"₹{total_monthly:,.0f}/mo in recurring charges",
                score=50,
                confidence=0.85,
                actions=[InsightActionSchema(label="Review Subscriptions", route="/finances")],
                tags=["subscription", "recurring"],
                created_at=_now(),
            )
        )

    for charge in subscription_recurring[:3]:
        if charge["months_active"] >= 4 and charge["amount"] > 500:
            cat = charge["category"]
            slug = cat.lower().replace(" ", "-")
            insights.append(
                InsightSchema(
                    id=f"subscription-unused-{slug}-{int(charge['amount'])}",
                    type="UnusedSubscription",
                    category="Subscription",
                    severity="low",
                    title=f"Review {cat} subscription",
                    description=(
                        f"₹{charge['amount']:,.0f}/month to {cat} has been active "
                        f"for {charge['months_active']} months. Confirm it's still needed."
                    ),
                    summary=f"Long-running {cat} charge",
                    score=42,
                    confidence=0.6,
                    actions=[InsightActionSchema(label="Review Transactions", route="/finances")],
                    tags=["subscription", slug],
                    created_at=_now(),
                )
            )

    return insights
