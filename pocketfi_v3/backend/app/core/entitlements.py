"""Plan tiers, feature gates, usage quotas, and structured paywall errors."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.finance import UsageCounter
from app.models.user import UserSubscription
from app.models.billing import UserEntitlement

PLAN_LIMITS: dict[str, dict[str, Any]] = {
    "free": {
        "accounts": 10,
        "credit_cards": 3,
        "wallets": 3,
        "assets": 10,
        "liabilities": 10,
        "goals": 2,
        "budgets": 7,
        "budget_subcategories_per_category": 3,
        "csv_imports_per_month": 5,
        "arthur_messages_per_month": 10,
        "data_exports_per_month": 1,
        "features": {
            "net_worth_history": False,
            "monte_carlo_fire": False,
            "monthly_review": False,
            "proactive_insights": False,
            "advanced_health_score": False,
            "advanced_portfolio": False,
            "budget_auto_allocate": False,
            "learning_center": True,
            "daily_quest": True,
            "arthur_pro_scenarios": False,
        },
    },
    "wealth": {
        "accounts": None,
        "credit_cards": None,
        "wallets": None,
        "assets": None,
        "liabilities": None,
        "goals": None,
        "budgets": None,
        "budget_subcategories_per_category": None,
        "csv_imports_per_month": None,
        "arthur_messages_per_month": 100,
        "data_exports_per_month": None,
        "features": {
            "net_worth_history": True,
            "monte_carlo_fire": True,
            "monthly_review": True,
            "proactive_insights": True,
            "advanced_health_score": True,
            "advanced_portfolio": True,
            "budget_auto_allocate": True,
            "learning_center": True,
            "daily_quest": True,
            "arthur_pro_scenarios": False,
        },
    },
    "pro": {
        "accounts": None,
        "credit_cards": None,
        "wallets": None,
        "assets": None,
        "liabilities": None,
        "goals": None,
        "budgets": None,
        "budget_subcategories_per_category": None,
        "csv_imports_per_month": None,
        "arthur_messages_per_month": 500,
        "data_exports_per_month": None,
        "features": {
            "net_worth_history": True,
            "monte_carlo_fire": True,
            "monthly_review": True,
            "proactive_insights": True,
            "advanced_health_score": True,
            "advanced_portfolio": True,
            "budget_auto_allocate": True,
            "learning_center": True,
            "daily_quest": True,
            "arthur_pro_scenarios": True,
            "ai_scenario_planning": True,
        },
    },
}

METRIC_FEATURE_MAP: dict[str, str] = {
    "accounts": "accounts",
    "credit_cards": "accounts",
    "wallets": "accounts",
    "goals": "goals",
    "assets": "portfolio",
    "liabilities": "portfolio",
    "budgets": "budgets",
    "csv_imports_per_month": "csv_import",
    "arthur_messages_per_month": "arthur_ai",
    "data_exports_per_month": "exports",
}

FEATURE_GATE_MAP: dict[str, str] = {
    "net_worth_history": "net_worth_history",
    "monte_carlo_fire": "monte_carlo_fire",
    "monthly_review": "monthly_review",
    "proactive_insights": "proactive_insights",
    "advanced_health_score": "advanced_health_score",
    "advanced_portfolio": "advanced_portfolio",
    "budget_auto_allocate": "budget_auto_allocate",
}


def _subscription_still_active(sub: UserSubscription | None) -> bool:
    if not sub or sub.plan_tier not in {"wealth", "pro"}:
        return False
    if sub.status in {"active", "trialing"}:
        if sub.current_period_end:
            end = sub.current_period_end
            if end.tzinfo is not None:
                end = end.replace(tzinfo=None)
            if datetime.utcnow() >= end:
                return False
        return True
    if sub.status == "cancelled" and sub.current_period_end:
        end = sub.current_period_end
        if end.tzinfo is not None:
            end = end.replace(tzinfo=None)
        return datetime.utcnow() < end
    return False


def _entitlement_still_active(db: Session, user_id: str) -> bool:
    row = db.query(UserEntitlement).filter(UserEntitlement.user_id == user_id).first()
    if not row or not row.premium:
        return False
    if row.lifetime or row.premium_until is None:
        return True
    end = row.premium_until
    if end.tzinfo is not None:
        end = end.replace(tzinfo=None)
    return datetime.utcnow() < end


def get_plan_tier(db: Session, user_id: str) -> str:
    ent = db.query(UserEntitlement).filter(UserEntitlement.user_id == user_id).first()
    if _entitlement_still_active(db, user_id):
        plan_code = (ent.plan_code or "").lower() if ent else ""
        if plan_code.startswith("pro_") or plan_code == "pro":
            return "pro"
        return "wealth"

    sub = db.query(UserSubscription).filter(UserSubscription.user_id == user_id).first()
    if _subscription_still_active(sub):
        tier = (sub.plan_tier or "wealth").lower()
        plan_id = (getattr(sub, "plan_id", None) or "").lower()
        if tier == "pro" or plan_id.startswith("pro_"):
            return "pro"
        return "wealth"
    return "free"


EARNED_GOAL_SLOTS_CAP = 2
EARNED_CSV_IMPORT_CAP = 2
MONTE_CARLO_PREVIEW_LEVEL = 8
EARNED_MONTE_CARLO_METRIC = "earned_monte_carlo_week"


def engagement_level_from_xp(total_xp: int) -> int:
    return max(1, (int(total_xp or 0) // 100) + 1)


def earned_csv_import_bonus(level: int) -> int:
    """Level 3 adds one statement upload a month. Level 5 adds a second. Cap is two."""
    bonus = 0
    if level >= 3:
        bonus += 1
    if level >= 5:
        bonus += 1
    return min(EARNED_CSV_IMPORT_CAP, bonus)


def _engagement_xp(db: Session, user_id: str) -> int:
    from app.models.engagement import UserEngagementState

    state = db.query(UserEngagementState).filter(UserEngagementState.user_id == user_id).first()
    if not state:
        return 0
    return int(state.total_xp or 0)


def _engagement_level(db: Session, user_id: str) -> int:
    return engagement_level_from_xp(_engagement_xp(db, user_id))


def week_period_key(day: date | None = None) -> str:
    current = day or date.today()
    iso = current.isocalendar()
    return f"{iso.year}-W{iso.week:02d}"


def earned_access_snapshot(db: Session, user_id: str) -> dict[str, Any]:
    level = _engagement_level(db, user_id)
    unlocked = level >= MONTE_CARLO_PREVIEW_LEVEL
    used = get_usage_count(db, user_id, EARNED_MONTE_CARLO_METRIC, week_period_key()) if unlocked else 0
    if level < 3:
        next_unlock = "Reach level 3 for one extra statement upload each month."
    elif level < 5:
        next_unlock = "Reach level 5 for a second extra statement upload each month."
    elif level < MONTE_CARLO_PREVIEW_LEVEL:
        next_unlock = "Reach level 8 for one FIRE simulation each week."
    else:
        next_unlock = "One FIRE simulation is open each week. Pro runs it on every visit to Goals."
    return {
        "level": level,
        "extra_statement_uploads": earned_csv_import_bonus(level),
        "next_unlock": next_unlock,
        "monte_carlo_weekly": {
            "unlocked": unlocked,
            "used": used,
            "limit": 1,
            "remaining": max(0, 1 - used) if unlocked else 0,
        },
    }


def try_consume_earned_monte_carlo(db: Session, user_id: str) -> bool:
    """Spend the weekly earned FIRE run. Pro access is handled by the caller."""
    if _engagement_level(db, user_id) < MONTE_CARLO_PREVIEW_LEVEL:
        return False
    period = week_period_key()
    used = get_usage_count(db, user_id, EARNED_MONTE_CARLO_METRIC, period)
    if used >= 1:
        return False
    row = (
        db.query(UsageCounter)
        .filter(
            UsageCounter.user_id == user_id,
            UsageCounter.metric == EARNED_MONTE_CARLO_METRIC,
            UsageCounter.period_key == period,
        )
        .first()
    )
    if not row:
        row = UsageCounter(
            user_id=user_id,
            metric=EARNED_MONTE_CARLO_METRIC,
            period_key=period,
            used_count=1,
        )
        db.add(row)
    else:
        row.used_count = int(row.used_count or 0) + 1
    db.commit()
    return True


def goal_slots_from_cycles(base: int | None, cycles_completed: int) -> int | None:
    """Each finished 100-credit cycle adds one goal on a capped plan, up to two extras."""
    if base is None:
        return None
    bonus = min(EARNED_GOAL_SLOTS_CAP, max(0, int(cycles_completed or 0)))
    return base + bonus


def _credit_cycles_completed(db: Session, user_id: str) -> int:
    from app.models.engagement import UserEngagementState

    state = db.query(UserEngagementState).filter(UserEngagementState.user_id == user_id).first()
    if not state:
        return 0
    return int(state.credits_cycles_completed or 0)


def effective_numeric_cap(db: Session, user_id: str, metric: str, cap: int | None) -> int | None:
    if metric != "goals":
        return cap
    return goal_slots_from_cycles(cap, _credit_cycles_completed(db, user_id))


def get_plan_limits(plan_tier: str) -> dict[str, Any]:
    return PLAN_LIMITS.get(plan_tier, PLAN_LIMITS["free"])


def current_period_key() -> str:
    today = date.today()
    return f"{today.year:04d}-{today.month:02d}"


def get_usage_count(db: Session, user_id: str, metric: str, period_key: str | None = None) -> int:
    key = period_key or current_period_key()
    row = (
        db.query(UsageCounter)
        .filter(
            UsageCounter.user_id == user_id,
            UsageCounter.metric == metric,
            UsageCounter.period_key == key,
        )
        .first()
    )
    return int(row.used_count or 0) if row else 0


def increment_usage(db: Session, user_id: str, metric: str, amount: int = 1) -> int:
    key = current_period_key()
    row = (
        db.query(UsageCounter)
        .filter(
            UsageCounter.user_id == user_id,
            UsageCounter.metric == metric,
            UsageCounter.period_key == key,
        )
        .first()
    )
    if not row:
        row = UsageCounter(user_id=user_id, metric=metric, period_key=key, used_count=amount)
        db.add(row)
    else:
        row.used_count = int(row.used_count or 0) + amount
    db.commit()
    db.refresh(row)
    return int(row.used_count or 0)


def build_paywall_error(
    *,
    code: str,
    message: str,
    feature: str,
    plan: str,
    required_plan: str = "wealth",
    limit: int | None = None,
    usage: int | None = None,
) -> dict[str, Any]:
    return {
        "error": {
            "code": code,
            "message": message,
            "feature": feature,
            "limit": limit,
            "usage": usage,
            "plan": plan,
            "required_plan": required_plan,
        }
    }


def raise_paywall(**kwargs: Any) -> None:
    raise HTTPException(status_code=402, detail=build_paywall_error(**kwargs))


def _default_limit_message(feature: str, usage: int, limit: int) -> str:
    messages = {
        "accounts": f"You've reached your account limit ({usage}/{limit}).",
        "goals": f"You've reached your goal limit ({usage}/{limit}).",
        "csv_import": f"You've used your monthly CSV import ({usage}/{limit}).",
        "exports": f"You've used your monthly data export ({usage}/{limit}).",
        "arthur_ai": f"You've used all {limit} free Arthur conversations this month.",
        "portfolio": f"You've reached your portfolio limit ({usage}/{limit}).",
        "budgets": f"You've reached your main category budget limit ({usage}/{limit}).",
    }
    return messages.get(feature, f"Plan limit reached ({usage}/{limit}).")


def _default_feature_message(feature: str) -> str:
    messages = {
        "net_worth_history": "Net worth history is available with PocketFi Pro.",
        "monte_carlo_fire": "Monte Carlo FIRE simulations are available with PocketFi Pro.",
        "monthly_review": "Monthly financial reviews are available with PocketFi Pro.",
        "proactive_insights": "Proactive AI insights are available with PocketFi Pro.",
        "advanced_health_score": "Advanced PocketFi Score breakdown is available with PocketFi Pro.",
        "advanced_portfolio": "Advanced portfolio analytics are available with PocketFi Pro.",
        "arthur_ai": "Arthur AI requires PocketFi Pro.",
        "csv_import": "Unlimited CSV imports are available with PocketFi Pro.",
        "exports": "Unlimited exports are available with PocketFi Pro.",
        "budget_auto_allocate": "50/30/20 Auto-Allocate is available with PocketFi Pro.",
    }
    return messages.get(feature, "This feature requires PocketFi Pro.")


def check_numeric_limit(
    db: Session,
    user_id: str,
    metric: str,
    current_count: int,
    *,
    feature: str | None = None,
    upgrade_message: str | None = None,
) -> None:
    tier = get_plan_tier(db, user_id)
    limits = get_plan_limits(tier)
    cap = effective_numeric_cap(db, user_id, metric, limits.get(metric))
    if cap is None:
        return
    if current_count >= cap:
        feature_key = feature or METRIC_FEATURE_MAP.get(metric, metric)
        message = upgrade_message or _default_limit_message(feature_key, current_count, cap)
        raise_paywall(
            code="PLAN_LIMIT_REACHED",
            message=message,
            feature=feature_key,
            limit=cap,
            usage=current_count,
            plan=tier,
        )


def check_usage_quota(
    db: Session,
    user_id: str,
    metric: str,
    *,
    feature: str | None = None,
    upgrade_message: str | None = None,
) -> None:
    tier = get_plan_tier(db, user_id)
    limits = get_plan_limits(tier)
    cap = limits.get(metric)
    if cap is None:
        return
    if metric == "csv_imports_per_month":
        cap = cap + earned_csv_import_bonus(_engagement_level(db, user_id))
    used = get_usage_count(db, user_id, metric)
    if used >= cap:
        feature_key = feature or METRIC_FEATURE_MAP.get(metric, metric)
        message = upgrade_message or _default_limit_message(feature_key, used, cap)
        code = "AI_CREDITS_EXHAUSTED" if feature_key == "arthur_ai" else "PLAN_LIMIT_REACHED"
        raise_paywall(
            code=code,
            message=message,
            feature=feature_key,
            limit=cap,
            usage=used,
            plan=tier,
        )


def require_feature(
    db: Session,
    user_id: str,
    feature: str,
    *,
    message: str | None = None,
) -> None:
    if has_feature(db, user_id, feature):
        return
    tier = get_plan_tier(db, user_id)
    feature_key = FEATURE_GATE_MAP.get(feature, feature)
    raise_paywall(
        code="FEATURE_REQUIRES_PLAN",
        message=message or _default_feature_message(feature_key),
        feature=feature_key,
        limit=None,
        usage=None,
        plan=tier,
    )


def consume_usage_quota(db: Session, user_id: str, metric: str) -> dict[str, Any]:
    check_usage_quota(db, user_id, metric)
    used = increment_usage(db, user_id, metric)
    tier = get_plan_tier(db, user_id)
    limits = dict(get_plan_limits(tier))
    cap = limits.get(metric)
    if metric == "csv_imports_per_month" and isinstance(cap, int):
        cap = cap + earned_csv_import_bonus(_engagement_level(db, user_id))
        limits["csv_imports_per_month"] = cap
    return {"metric": metric, "used": used, "limit": cap, "plan_tier": tier, "usage_percentage": _meter(metric, db, user_id, limits).get("usage_percentage")}


def has_feature(db: Session, user_id: str, feature: str) -> bool:
    tier = get_plan_tier(db, user_id)
    return bool(get_plan_limits(tier)["features"].get(feature, False))


def parse_budget_category(category: str) -> tuple[str, str | None]:
    if " - " in category:
        main, sub = category.split(" - ", 1)
        return main.strip(), sub.strip()
    return category.strip(), None


def check_budget_upsert_allowed(db: Session, user_id: str, category: str) -> None:
    """Enforce free-tier caps: 7 main categories, 3 subcategory caps per main."""
    from app.models.finance import Budget

    existing = (
        db.query(Budget)
        .filter(Budget.user_id == user_id, Budget.category == category)
        .first()
    )
    if existing:
        return

    tier = get_plan_tier(db, user_id)
    limits = get_plan_limits(tier)
    main_cap = limits.get("budgets")
    sub_cap = limits.get("budget_subcategories_per_category")
    if main_cap is None and sub_cap is None:
        return

    rows = db.query(Budget).filter(Budget.user_id == user_id).all()
    main_name, sub_name = parse_budget_category(category)

    if sub_name:
        if sub_cap is None:
            return
        used = sum(
            1
            for row in rows
            if " - " in row.category and parse_budget_category(row.category)[0] == main_name
        )
        if used >= sub_cap:
            raise_paywall(
                code="PLAN_LIMIT_REACHED",
                message=(
                    f"You've reached the subcategory cap for {main_name} "
                    f"({used}/{sub_cap}). Upgrade for unlimited subcategory budgets."
                ),
                feature="budgets",
                limit=sub_cap,
                usage=used,
                plan=tier,
            )
        return

    if main_cap is None:
        return
    used = sum(1 for row in rows if " - " not in row.category)
    if used >= main_cap:
        raise_paywall(
            code="PLAN_LIMIT_REACHED",
            message=(
                f"You've reached your main category budget limit ({used}/{main_cap}). "
                "Upgrade for unlimited categories."
            ),
            feature="budgets",
            limit=main_cap,
            usage=used,
            plan=tier,
        )


def _meter(metric: str, db: Session, user_id: str, limits: dict[str, Any]) -> dict[str, Any]:
    cap = limits.get(metric)
    used = get_usage_count(db, user_id, metric)
    feature = METRIC_FEATURE_MAP.get(metric, metric)
    usage_percentage = None
    if cap is not None and cap > 0:
        usage_percentage = min(100, int(round((used / cap) * 100)))
    return {
        "feature": feature,
        "used": used,
        "limit": cap,
        "unlimited": cap is None,
        "usage_percentage": usage_percentage,
    }


def get_entitlements_summary(db: Session, user_id: str) -> dict[str, Any]:
    tier = get_plan_tier(db, user_id)
    limits = dict(get_plan_limits(tier))
    if isinstance(limits.get("goals"), int):
        limits["goals"] = effective_numeric_cap(db, user_id, "goals", limits["goals"])
    if isinstance(limits.get("csv_imports_per_month"), int):
        limits["csv_imports_per_month"] = limits["csv_imports_per_month"] + earned_csv_import_bonus(
            _engagement_level(db, user_id)
        )
    earned = earned_access_snapshot(db, user_id)
    usage = {
        "arthur_messages_per_month": get_usage_count(db, user_id, "arthur_messages_per_month"),
        "csv_imports_per_month": get_usage_count(db, user_id, "csv_imports_per_month"),
        "data_exports_per_month": get_usage_count(db, user_id, "data_exports_per_month"),
    }
    meters = {
        "arthur_ai": _meter("arthur_messages_per_month", db, user_id, limits),
        "csv_import": _meter("csv_imports_per_month", db, user_id, limits),
        "exports": _meter("data_exports_per_month", db, user_id, limits),
    }
    return {
        "plan_tier": tier,
        "plan_label": {"free": "Free", "wealth": "Pro", "pro": "Pro"}.get(tier, tier),
        "premium": tier in {"wealth", "pro"},
        "is_pro": tier == "pro",
        "limits": limits,
        "usage": usage,
        "meters": meters,
        "features": limits.get("features", {}),
        "earned_access": earned,
    }
