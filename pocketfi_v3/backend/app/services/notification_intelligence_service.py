"""Intelligent in-app notifications derived from the Financial Intelligence Engine."""

from __future__ import annotations

from datetime import date

from sqlalchemy.orm import Session

from app.models.finance import Notification
from app.services.financial_intelligence_engine import build_financial_intelligence


def _has_recent_notification(db: Session, user_id: str, ntype: str, marker: str) -> bool:
    return (
        db.query(Notification)
        .filter(
            Notification.user_id == user_id,
            Notification.type == ntype,
            Notification.message.like(f"{marker}|%"),
            Notification.status == "pending",
        )
        .first()
        is not None
    )


def _event_prefix(source_event_id: str | None) -> str:
    if source_event_id:
        return f"evt:{source_event_id}|"
    return ""


def evaluate_intelligent_notifications(
    db: Session,
    user_id: str,
    *,
    source_event_id: str | None = None,
) -> int:
    """Create contextual notifications from intelligence analysis. Returns count created."""
    intel = build_financial_intelligence(db, user_id)
    created = 0
    month_key = date.today().strftime("%Y-%m")
    prefix = _event_prefix(source_event_id)

    for alert in intel.get("analysis", {}).get("budget_pressure", [])[:2]:
        marker = f"{prefix}budget:{alert['category']}:{month_key}"
        if _has_recent_notification(db, user_id, "budget_intelligence", marker):
            continue
        over = alert.get("over_pct", 0)
        db.add(
            Notification(
                user_id=user_id,
                title=f"{alert['category']} budget update",
                message=(
                    f"{marker}|You've spent ₹{alert['spent']:,.0f} of your ₹{alert['allocated']:,.0f} "
                    f"{alert['category']} budget ({over}% over). Most of the increase happened this month."
                ),
                type="budget_intelligence",
                status="pending",
            )
        )
        created += 1

    fire = intel.get("metrics", {})
    fire_marker = f"{prefix}fire:{month_key}"
    if not _has_recent_notification(db, user_id, "fire_intelligence", fire_marker):
        years = fire.get("fire_years_to_target")
        if years is not None:
            db.add(
                Notification(
                    user_id=user_id,
                    title="FIRE projection snapshot",
                    message=(
                        f"{fire_marker}|Your projected FIRE timeline is ~{years} years with target corpus "
                        f"₹{fire.get('fire_number', 0):,.0f}. Open Goals to adjust SIP assumptions."
                    ),
                    type="fire_intelligence",
                    status="pending",
                )
            )
            created += 1

    for item in intel.get("needs_attention", [])[:2]:
        if item.get("type") != "goal_risk":
            continue
        marker = f"{prefix}goal:{item.get('title')}:{month_key}"
        if _has_recent_notification(db, user_id, "goal_intelligence", marker):
            continue
        db.add(
            Notification(
                user_id=user_id,
                title="Goal needs attention",
                message=(
                    f"{marker}|{item.get('title')} is behind plan ({item.get('value')}). "
                    f"Target pace: {item.get('target')}."
                ),
                type="goal_intelligence",
                status="pending",
            )
        )
        created += 1

    if created:
        db.commit()
    return created
