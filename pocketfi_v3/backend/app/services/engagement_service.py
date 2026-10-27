import json
import uuid
from datetime import date, datetime, timedelta, timezone
from typing import Optional, Dict, Any, List
from sqlalchemy.orm import Session
from sqlalchemy import func

from app.models.engagement import UserEngagementState, XPLedgerEntry, DailyQuest, WeeklyRecap
from app.models.finance import Transaction, Budget, Account, NetWorthSnapshot
from app.models.user import Profile
from app.services.onboarding_service import parse_onboarding_state, ONBOARDING_STEPS
from app.data.trivia_questions import pick_daily_trivia

MAX_DAILY_XP_CAP = 100
XP_PER_LEVEL = 100
CREDITS_TARGET = 100
XP_MILESTONE = 1000
MILESTONE_CREDITS_BONUS = 100

LEVEL_TITLES = [
    "Money Rookie",
    "Budget Builder",
    "Wealth Architect",
    "FIRE Navigator",
    "Financial Sovereign",
    "Portfolio Strategist",
    "Wealth Master",
    "Independence Planner",
    "Legacy Builder",
    "Financial Sovereign II",
]


def _calculate_level(total_xp: int) -> tuple[int, str, int, int]:
    """100 XP per level; level 1 = 0–99 XP, level 2 = 100–199, etc."""
    level = max(1, (total_xp // XP_PER_LEVEL) + 1)
    base_xp = (level - 1) * XP_PER_LEVEL
    next_xp = level * XP_PER_LEVEL
    title_idx = min(level - 1, len(LEVEL_TITLES) - 1)
    return level, LEVEL_TITLES[title_idx], base_xp, next_xp


def get_or_create_engagement_state(db: Session, user_id: str) -> UserEngagementState:
    """Retrieve or initialize engagement profile for user."""
    state = db.query(UserEngagementState).filter(UserEngagementState.user_id == user_id).first()
    if not state:
        state = UserEngagementState(
            user_id=user_id,
            total_xp=0,
            level=1,
            level_title="Money Rookie",
            current_streak=0,
            longest_streak=0,
            last_activity_date=None,
            streak_paused=False,
            streak_saves_available=2,
        )
        db.add(state)
        db.commit()
        db.refresh(state)
    return state


def award_xp(
    db: Session,
    user_id: str,
    activity_type: str,
    xp_amount: int,
    idempotency_key: Optional[str] = None,
    metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Award non-monetary XP with idempotency and daily earning caps.
    """
    if idempotency_key:
        existing = (
            db.query(XPLedgerEntry)
            .filter(XPLedgerEntry.idempotency_key == idempotency_key)
            .first()
        )
        if existing:
            state = get_or_create_engagement_state(db, user_id)
            lvl, title, base, next_target = _calculate_level(state.total_xp)
            return {
                "awarded": 0,
                "already_claimed": True,
                "total_xp": state.total_xp,
                "level": state.level,
                "level_title": state.level_title,
                "next_level_xp": next_target,
            }

    today = date.today()
    # Check daily XP earned today
    today_earned = (
        db.query(func.coalesce(func.sum(XPLedgerEntry.xp_amount), 0))
        .filter(
            XPLedgerEntry.user_id == user_id,
            func.date(XPLedgerEntry.created_at) == today,
        )
        .scalar()
        or 0
    )

    remaining_cap = max(0, MAX_DAILY_XP_CAP - int(today_earned))
    effective_xp = min(xp_amount, remaining_cap)
    daily_cap_now_reached = (remaining_cap - effective_xp) <= 0

    state = get_or_create_engagement_state(db, user_id)

    if effective_xp > 0:
        entry = XPLedgerEntry(
            user_id=user_id,
            activity_type=activity_type,
            xp_amount=effective_xp,
            idempotency_key=idempotency_key,
            metadata_json=json.dumps(metadata or {}, default=str),
        )
        db.add(entry)
        state.total_xp += effective_xp

        lvl, title, base, next_target = _calculate_level(state.total_xp)
        state.level = lvl
        state.level_title = title
        db.commit()
        db.refresh(state)
    else:
        lvl, title, base, next_target = _calculate_level(state.total_xp)

    milestone = maybe_award_xp_milestone_credits(db, user_id) if effective_xp > 0 else {"milestone_awarded": False}

    return {
        "awarded": effective_xp,
        "already_claimed": False,
        "daily_cap_reached": daily_cap_now_reached,
        "total_xp": state.total_xp,
        "level": state.level,
        "level_title": state.level_title,
        "next_level_xp": next_target,
        "milestone_awarded": milestone.get("milestone_awarded", False),
        "credit_points": milestone.get("credit_points", state.credit_points),
    }


def _engagement_progress_payload(state: UserEngagementState) -> Dict[str, Any]:
    lvl, title, base, next_target = _calculate_level(state.total_xp)
    xp_to_milestone = max(0, XP_MILESTONE - state.total_xp)
    return {
        "total_xp": state.total_xp,
        "level": lvl,
        "level_title": title,
        "level_base_xp": base,
        "next_level_xp": next_target,
        "xp_per_level": XP_PER_LEVEL,
        "current_streak": state.current_streak,
        "longest_streak": state.longest_streak,
        "streak_paused": state.streak_paused,
        "streak_saves_available": state.streak_saves_available,
        "credit_points": state.credit_points,
        "credits_target": CREDITS_TARGET,
        "total_credits_earned": state.total_credits_earned,
        "credits_cycles_completed": state.credits_cycles_completed,
        "xp_milestone": XP_MILESTONE,
        "xp_to_milestone": xp_to_milestone,
        "milestone_1000_xp_claimed": state.milestone_1000_xp_claimed,
    }


def award_credits(
    db: Session,
    user_id: str,
    amount: int,
    *,
    idempotency_key: str,
    activity_type: str = "profile_task",
    metadata: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """Award credit points toward 100-credit cycles; auto-complete cycle at target."""
    if amount <= 0:
        state = get_or_create_engagement_state(db, user_id)
        return {"credits_awarded": 0, "cycle_completed": False, **_engagement_progress_payload(state)}

    existing = (
        db.query(XPLedgerEntry)
        .filter(XPLedgerEntry.idempotency_key == idempotency_key)
        .first()
    )
    state = get_or_create_engagement_state(db, user_id)
    if existing:
        return {"credits_awarded": 0, "already_claimed": True, "cycle_completed": False, **_engagement_progress_payload(state)}

    state.credit_points = min(CREDITS_TARGET, int(state.credit_points or 0) + amount)
    state.total_credits_earned = int(state.total_credits_earned or 0) + amount
    cycle_completed = False
    bonus_xp = 0

    if state.credit_points >= CREDITS_TARGET:
        state.credit_points = 0
        state.credits_cycles_completed = int(state.credits_cycles_completed or 0) + 1
        cycle_completed = True
        bonus_xp = 50
        award_xp(
            db=db,
            user_id=user_id,
            activity_type="credits_cycle_bonus",
            xp_amount=bonus_xp,
            idempotency_key=f"{idempotency_key}:cycle_bonus",
            metadata={"cycle": state.credits_cycles_completed},
        )

    entry = XPLedgerEntry(
        user_id=user_id,
        activity_type=activity_type,
        xp_amount=0,
        idempotency_key=idempotency_key,
        metadata_json=json.dumps({"credits": amount, **(metadata or {})}, default=str),
    )
    db.add(entry)
    db.commit()
    db.refresh(state)

    payload = _engagement_progress_payload(state)
    payload.update({"credits_awarded": amount, "cycle_completed": cycle_completed, "cycle_bonus_xp": bonus_xp})
    return payload


def maybe_award_xp_milestone_credits(db: Session, user_id: str) -> Dict[str, Any]:
    """One-time 100 credit bonus when user crosses 1000 total XP."""
    state = get_or_create_engagement_state(db, user_id)
    if state.total_xp < XP_MILESTONE or state.milestone_1000_xp_claimed:
        return {"milestone_awarded": False, **_engagement_progress_payload(state)}

    state.milestone_1000_xp_claimed = True
    db.commit()
    res = award_credits(
        db=db,
        user_id=user_id,
        amount=MILESTONE_CREDITS_BONUS,
        idempotency_key=f"xp_milestone_{XP_MILESTONE}_{user_id}",
        activity_type="xp_milestone",
        metadata={"milestone_xp": XP_MILESTONE},
    )
    res["milestone_awarded"] = True
    return res


def update_daily_streak(db: Session, user_id: str, activity_date: Optional[date] = None) -> Dict[str, Any]:
    """
    Advance or protect daily active streak.
    Pauses rather than wipes progress on missed days; utilizes streak saves when available.
    """
    today = activity_date or date.today()
    state = get_or_create_engagement_state(db, user_id)

    last_date = state.last_activity_date
    streak_saved = False
    streak_bonus_xp = 0

    if last_date is None:
        state.current_streak = 1
        state.longest_streak = 1
        state.streak_paused = False
    elif last_date == today:
        # Already logged activity today
        pass
    elif last_date == today - timedelta(days=1):
        # Consecutive day!
        state.current_streak += 1
        state.streak_paused = False
        if state.current_streak > state.longest_streak:
            state.longest_streak = state.current_streak

        # 7-day milestone reward
        if state.current_streak % 7 == 0:
            streak_bonus_xp = 35
            award_xp(
                db=db,
                user_id=user_id,
                activity_type="streak_bonus",
                xp_amount=streak_bonus_xp,
                idempotency_key=f"streak_7d_{user_id}_{today}_{state.current_streak}",
                metadata={"streak": state.current_streak},
            )
            # Award an earned streak save every 7-day streak
            state.streak_saves_available = min(5, state.streak_saves_available + 1)
    else:
        # Missed 1 or more days
        days_missed = (today - last_date).days
        if days_missed == 2 and state.streak_saves_available > 0:
            # Consume 1 streak save to keep streak active
            state.streak_saves_available -= 1
            state.current_streak += 1
            state.streak_paused = False
            streak_saved = True
        else:
            # Pause streak gently; start fresh streak without wiping total XP/level
            state.current_streak = 1
            state.streak_paused = True

    state.last_activity_date = today
    db.commit()
    db.refresh(state)

    return {
        "current_streak": state.current_streak,
        "longest_streak": state.longest_streak,
        "streak_saves_available": state.streak_saves_available,
        "streak_saved": streak_saved,
        "streak_bonus_xp": streak_bonus_xp,
        "streak_paused": state.streak_paused,
    }


def get_daily_quest(db: Session, user_id: str, quest_date: Optional[date] = None) -> DailyQuest:
    """Retrieve today's action card or dynamically generate a contextual 30–90 second task."""
    today = quest_date or date.today()
    quest = (
        db.query(DailyQuest)
        .filter(DailyQuest.user_id == user_id, DailyQuest.quest_date == today)
        .first()
    )
    if quest:
        return quest

    # Generate contextual quest based on user data
    # Rotation of useful actions
    day_of_week = today.weekday()
    quest_templates = [
        ("review_transactions", "Review Yesterday's Ledger", "Verify your recent transactions and ensure categories are clean.", "/ledger", 25),
        ("check_budget", "Check Monthly Budget Caps", "See how your spending compares to your monthly 50/30/20 budget allocations.", "/app/budget", 20),
        ("verify_accounts", "Reconcile Account Balances", "Run a quick check on your bank and wallet balances.", "/app/assets", 20),
        ("learn_bite", "Complete a 60s Money Lesson", "Read today's practical finance guide and test your knowledge.", "/app/overview", 30),
        ("review_goals", "Inspect Your Financial Goals", "Review your emergency fund and retirement SIP milestones.", "/app/goals", 20),
        ("daily_checkin", "Daily Financial Pulse Check", "Take 30 seconds to review your net worth and upcoming bills.", "/app/overview", 20),
        ("money_date", "Weekly Money Date", "Review your weekly financial recap and celebrate your progress.", "/app/overview", 35),
    ]

    q_type, title, desc, route, xp = quest_templates[day_of_week % len(quest_templates)]

    quest = DailyQuest(
        user_id=user_id,
        quest_date=today,
        quest_type=q_type,
        title=title,
        description=desc,
        action_route=route,
        xp_reward=xp,
        completed=False,
    )
    db.add(quest)
    db.commit()
    db.refresh(quest)
    return quest


def complete_daily_quest(db: Session, user_id: str, quest_id: str) -> Dict[str, Any]:
    """Complete quest, award XP idempotently, and progress streak."""
    try:
        q_uuid = uuid.UUID(str(quest_id))
    except (ValueError, TypeError):
        return {"status": "error", "message": "Invalid quest ID"}

    quest = db.query(DailyQuest).filter(DailyQuest.id == q_uuid, DailyQuest.user_id == user_id).first()
    if not quest:
        return {"status": "error", "message": "Quest not found"}

    if quest.completed:
        state = get_or_create_engagement_state(db, user_id)
        return {
            "status": "already_completed",
            "quest_id": str(quest.id),
            "xp_rewarded": 0,
            "total_xp": state.total_xp,
            "current_streak": state.current_streak,
        }

    quest.completed = True
    quest.completed_at = datetime.now(timezone.utc)

    # Award quest XP
    xp_res = award_xp(
        db=db,
        user_id=user_id,
        activity_type="daily_quest",
        xp_amount=int(quest.xp_reward or 20),
        idempotency_key=f"quest_{quest.id}",
        metadata={"quest_type": quest.quest_type, "quest_title": quest.title},
    )

    # Progress daily streak
    streak_res = update_daily_streak(db, user_id)
    db.commit()

    return {
        "status": "completed",
        "quest_id": str(quest.id),
        "title": quest.title,
        "xp_rewarded": xp_res["awarded"],
        "total_xp": xp_res["total_xp"],
        "level": xp_res["level"],
        "level_title": xp_res["level_title"],
        "streak": streak_res,
    }


def get_or_generate_weekly_recap(db: Session, user_id: str) -> WeeklyRecap:
    """Aggregate past 7 days into a clean 'Money Date' weekly recap."""
    today = date.today()
    week_start = today - timedelta(days=7)
    week_end = today

    recap = (
        db.query(WeeklyRecap)
        .filter(
            WeeklyRecap.user_id == user_id,
            WeeklyRecap.week_start_date == week_start,
        )
        .first()
    )
    if recap:
        return recap

    # Aggregate 7-day stats
    income_total = (
        db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "income",
            Transaction.transaction_date >= week_start,
            Transaction.transaction_date <= week_end,
        )
        .scalar()
        or 0.0
    )

    expense_total = (
        db.query(func.coalesce(func.sum(Transaction.amount), 0.0))
        .filter(
            Transaction.user_id == user_id,
            Transaction.type == "expense",
            Transaction.transaction_date >= week_start,
            Transaction.transaction_date <= week_end,
        )
        .scalar()
        or 0.0
    )

    tx_count = (
        db.query(Transaction)
        .filter(
            Transaction.user_id == user_id,
            Transaction.transaction_date >= week_start,
            Transaction.transaction_date <= week_end,
        )
        .count()
    )

    savings = max(0.0, float(income_total) - float(expense_total))
    savings_rate = round((savings / float(income_total) * 100), 1) if float(income_total) > 0 else 0.0

    summary_data = {
        "period": f"{week_start.strftime('%b %d')} - {week_end.strftime('%b %d, %Y')}",
        "income_total": float(income_total),
        "expense_total": float(expense_total),
        "savings_total": savings,
        "savings_rate_pct": savings_rate,
        "transaction_count": tx_count,
        "insights": [
            f"You recorded {tx_count} transactions over the past 7 days.",
            f"Total outflows were ₹{float(expense_total):,.0f} against inflows of ₹{float(income_total):,.0f}.",
            "Completing your weekly Money Date keeps you aligned with your long-term FIRE trajectory.",
        ],
    }

    recap = WeeklyRecap(
        user_id=user_id,
        week_start_date=week_start,
        week_end_date=week_end,
        summary_json=json.dumps(summary_data, default=str),
        is_reviewed=False,
    )
    db.add(recap)
    db.commit()
    db.refresh(recap)
    return recap


def review_weekly_recap(db: Session, user_id: str, recap_id: str) -> Dict[str, Any]:
    """Mark weekly recap reviewed and award Money Date bonus XP."""
    try:
        r_uuid = uuid.UUID(str(recap_id))
    except (ValueError, TypeError):
        return {"status": "error", "message": "Invalid recap ID"}

    recap = db.query(WeeklyRecap).filter(WeeklyRecap.id == r_uuid, WeeklyRecap.user_id == user_id).first()
    if not recap:
        return {"status": "error", "message": "Weekly recap not found"}

    if recap.is_reviewed:
        state = get_or_create_engagement_state(db, user_id)
        return {
            "status": "already_reviewed",
            "recap_id": str(recap.id),
            "xp_awarded": 0,
            "total_xp": state.total_xp,
        }

    recap.is_reviewed = True
    recap.reviewed_at = datetime.now(timezone.utc)

    xp_res = award_xp(
        db=db,
        user_id=user_id,
        activity_type="weekly_recap",
        xp_amount=50,
        idempotency_key=f"recap_{recap.id}",
        metadata={"period": f"{recap.week_start_date} to {recap.week_end_date}"},
    )
    db.commit()

    return {
        "status": "reviewed",
        "recap_id": str(recap.id),
        "xp_awarded": xp_res["awarded"],
        "total_xp": xp_res["total_xp"],
        "level": xp_res["level"],
        "level_title": xp_res["level_title"],
    }


DAILY_FINANCIAL_ADVICE: list[str] = [
    "Pay yourself first: automate savings on salary day before discretionary spending.",
    "Track every expense for one week — awareness alone often cuts wasteful spending by 10–15%.",
    "Keep 3–6 months of essential expenses in liquid accounts before chasing high-risk returns.",
    "Review subscriptions quarterly; unused recurring charges silently drain long-term wealth.",
    "Use the 50/30/20 split as a starting point, then adjust for your city and debt obligations.",
    "Never invest emergency-fund money in equities — liquidity beats return for safety reserves.",
    "Compare loan prepayment vs investing: if loan rate exceeds expected after-tax return, prepay first.",
    "Rebalance portfolio allocation at least once a year instead of reacting to daily market noise.",
    "Name your goals with amounts and dates — vague goals rarely get funded consistently.",
    "Before a large purchase, wait 48 hours. Impulse control protects compounding.",
]


def _daily_advice_index(user_id: str, day: date) -> int:
    seed = f"advice:{user_id}:{day.isoformat()}"
    return int(hash(seed) & 0x7FFFFFFF) % len(DAILY_FINANCIAL_ADVICE)


PLAN_CATALOG = {
    "free": {
        "label": "Free",
        "price": "₹0",
        "highlights": ["Ledger, budget, and goals", "2 goals, earn up to 2 more", "5 statement uploads/mo"],
    },
    "pro": {
        "label": "Pro",
        "tier": "pro",
        "price_monthly": "₹69",
        "price_quarterly": "₹149",
        "price_semiannual": "₹299",
        "price_annual": "₹499",
        "highlights": ["Unlimited goals and imports", "500 Arthur messages/mo", "Monte Carlo FIRE and AI scenarios"],
    },
}


PROFILE_TASK_DEFS: list[dict[str, Any]] = [
    {
        "id": "complete_profile",
        "title": "Complete your profile",
        "description": "Finish onboarding profile basics.",
        "action_route": "/app/settings",
        "xp_reward": 25,
        "credit_reward": 15,
    },
    {
        "id": "add_first_account",
        "title": "Add your first account",
        "description": "Connect a bank, wallet, or investment account.",
        "action_route": "/app/assets",
        "xp_reward": 30,
        "credit_reward": 20,
    },
    {
        "id": "log_first_transaction",
        "title": "Log your first transaction",
        "description": "Record income or expense in the ledger.",
        "action_route": "/app/ledger",
        "xp_reward": 25,
        "credit_reward": 15,
    },
    {
        "id": "log_transaction_today",
        "title": "Log a transaction today",
        "description": "Keep your ledger fresh with today's activity.",
        "action_route": "/app/ledger",
        "xp_reward": 15,
        "credit_reward": 10,
    },
    {
        "id": "set_budget",
        "title": "Set a budget category",
        "description": "Create at least one budget allocation.",
        "action_route": "/app/budget",
        "xp_reward": 20,
        "credit_reward": 12,
    },
    {
        "id": "create_goal",
        "title": "Create a financial goal",
        "description": "Define what you're building toward.",
        "action_route": "/app/goals",
        "xp_reward": 25,
        "credit_reward": 15,
    },
]


def _task_claimed(db: Session, user_id: str, task_id: str) -> bool:
    key = f"profile_task_{task_id}_{user_id}"
    return (
        db.query(XPLedgerEntry)
        .filter(XPLedgerEntry.idempotency_key == key)
        .first()
        is not None
    )


def _evaluate_profile_task(db: Session, user_id: str, task_id: str) -> bool:
    today = date.today()
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if task_id == "complete_profile":
        if profile and profile.onboarding_completed:
            return True
        if profile and profile.onboarding_state:
            state = parse_onboarding_state(profile.onboarding_state)
            return bool(state.get("steps_completed", {}).get("profile"))
        return False
    if task_id == "add_first_account":
        return db.query(Account).filter(Account.user_id == user_id).count() > 0
    if task_id == "log_first_transaction":
        return db.query(Transaction).filter(Transaction.user_id == user_id).count() > 0
    if task_id == "log_transaction_today":
        return (
            db.query(Transaction)
            .filter(
                Transaction.user_id == user_id,
                Transaction.transaction_date == today,
            )
            .count()
            > 0
        )
    if task_id == "set_budget":
        return db.query(Budget).filter(Budget.user_id == user_id).count() > 0
    if task_id == "create_goal":
        from app.models.finance import Goal

        return db.query(Goal).filter(Goal.user_id == user_id).count() > 0
    return False


def get_profile_tasks(db: Session, user_id: str) -> List[Dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for task in PROFILE_TASK_DEFS:
        completed = _evaluate_profile_task(db, user_id, task["id"])
        claimed = _task_claimed(db, user_id, task["id"])
        items.append(
            {
                **task,
                "completed": completed,
                "claimed": claimed,
                "claimable": completed and not claimed,
            }
        )
    return items


def claim_profile_task(db: Session, user_id: str, task_id: str) -> Dict[str, Any]:
    task = next((t for t in PROFILE_TASK_DEFS if t["id"] == task_id), None)
    if not task:
        return {"status": "error", "message": "Unknown task"}

    if not _evaluate_profile_task(db, user_id, task_id):
        return {"status": "error", "message": "Task requirements not met yet"}

    idempotency_key = f"profile_task_{task_id}_{user_id}"
    if _task_claimed(db, user_id, task_id):
        state = get_or_create_engagement_state(db, user_id)
        return {"status": "already_claimed", **_engagement_progress_payload(state)}

    xp_res = award_xp(
        db=db,
        user_id=user_id,
        activity_type="profile_task",
        xp_amount=int(task["xp_reward"]),
        idempotency_key=idempotency_key,
        metadata={"task_id": task_id},
    )
    credit_res = award_credits(
        db=db,
        user_id=user_id,
        amount=int(task["credit_reward"]),
        idempotency_key=f"{idempotency_key}:credits",
        activity_type="profile_task_credits",
        metadata={"task_id": task_id},
    )
    return {
        "status": "claimed",
        "task_id": task_id,
        "xp": xp_res,
        "credits": credit_res,
    }


def get_dashboard_engagement(db: Session, user_id: str, user_name: Optional[str] = None) -> Dict[str, Any]:
    state = get_or_create_engagement_state(db, user_id)
    maybe_award_xp_milestone_credits(db, user_id)
    db.refresh(state)
    today = date.today()
    quest = get_daily_quest(db, user_id, today)
    trivia = _daily_trivia_for_user(db, user_id, today)
    trivia_answered = (
        db.query(XPLedgerEntry)
        .filter(XPLedgerEntry.idempotency_key == f"daily_trivia_{user_id}_{today.isoformat()}")
        .first()
        is not None
    )
    hour = datetime.now().hour
    if hour < 12:
        greeting = "Good morning"
    elif hour < 17:
        greeting = "Good afternoon"
    else:
        greeting = "Good evening"

    from app.core.entitlements import earned_access_snapshot

    return {
        "welcome": {
            "greeting": greeting,
            "name": user_name or "there",
            "message": "See today's portfolio move, answer trivia, and finish the mission to earn XP.",
        },
        "engagement": _engagement_progress_payload(state),
        "earned_access": earned_access_snapshot(db, user_id),
        "portfolio_pulse": build_portfolio_pulse(db, user_id),
        "daily_quest": {
            "id": str(quest.id),
            "title": quest.title,
            "description": quest.description,
            "xp_reward": quest.xp_reward,
            "action_route": quest.action_route,
            "completed": quest.completed,
        },
        "daily_trivia": {
            "question": trivia["question"],
            "options": trivia["options"],
            "difficulty": trivia.get("difficulty", "beginner"),
            "already_answered": trivia_answered,
        },
        "profile_tasks": get_profile_tasks(db, user_id),
        "plans": PLAN_CATALOG,
    }


def _daily_trivia_for_user(db: Session, user_id: str, day: date) -> dict[str, Any]:
    state = get_or_create_engagement_state(db, user_id)
    lvl, _, _, _ = _calculate_level(state.total_xp)
    return pick_daily_trivia(user_id, day.isoformat(), lvl)


PULSE_FLAT_RUPEES = 1.0


def pulse_direction(change: float | None) -> str | None:
    if change is None:
        return None
    if abs(change) < PULSE_FLAT_RUPEES:
        return "flat"
    return "up" if change > 0 else "down"


def _pulse_key(user_id: str, day: date) -> str:
    return f"daily_pulse_{user_id}_{day.isoformat()}"


def _pulse_entry(db: Session, user_id: str, day: date) -> XPLedgerEntry | None:
    return (
        db.query(XPLedgerEntry)
        .filter(XPLedgerEntry.idempotency_key == _pulse_key(user_id, day))
        .first()
    )


def _pulse_meta(entry: XPLedgerEntry | None) -> dict[str, Any]:
    if not entry or not entry.metadata_json:
        return {}
    try:
        parsed = json.loads(entry.metadata_json)
    except (TypeError, ValueError):
        return {}
    return parsed if isinstance(parsed, dict) else {}


def build_portfolio_pulse(db: Session, user_id: str) -> dict[str, Any]:
    """Today's net worth against the previous saved day. Records today's snapshot."""
    from app.services.snapshot_service import record_net_worth_snapshot

    today = date.today()
    previous = (
        db.query(NetWorthSnapshot)
        .filter(NetWorthSnapshot.user_id == user_id, NetWorthSnapshot.snapshot_date < today)
        .order_by(NetWorthSnapshot.snapshot_date.desc())
        .first()
    )
    current = record_net_worth_snapshot(db, user_id)
    net = float(current.net_worth or 0) if current else 0.0
    prior = float(previous.net_worth or 0) if previous else None
    change = None if prior is None else round(net - prior, 2)
    entry = _pulse_entry(db, user_id, today)
    meta = _pulse_meta(entry)
    return {
        "net_worth": round(net, 2),
        "total_assets": round(float(current.total_assets or 0), 2) if current else 0.0,
        "total_liabilities": round(float(current.total_liabilities or 0), 2) if current else 0.0,
        "previous_net_worth": None if prior is None else round(prior, 2),
        "previous_date": previous.snapshot_date.isoformat() if previous else None,
        "change": change,
        "direction": pulse_direction(change),
        "can_call": previous is not None,
        "already_called": entry is not None,
        "called_direction": meta.get("called"),
        "correct": meta.get("correct"),
        "xp_awarded": int(entry.xp_amount or 0) if entry else 0,
    }


def submit_portfolio_call(db: Session, user_id: str, called: str) -> dict[str, Any]:
    """Guess whether net worth rose, fell, or held since the last check-in."""
    if called not in {"up", "down", "flat"}:
        return {"status": "error", "message": "Call up, down, or flat."}
    pulse = build_portfolio_pulse(db, user_id)
    if not pulse["can_call"]:
        return {"status": "no_baseline", "portfolio_pulse": pulse}
    if pulse["already_called"]:
        return {"status": "already_called", "portfolio_pulse": pulse}

    correct = called == pulse["direction"]
    today = date.today()
    xp_res = award_xp(
        db=db,
        user_id=user_id,
        activity_type="daily_pulse",
        xp_amount=20 if correct else 8,
        idempotency_key=_pulse_key(user_id, today),
        metadata={
            "called": called,
            "correct": correct,
            "direction": pulse["direction"],
            "change": pulse["change"],
        },
    )
    credit_res = award_credits(
        db=db,
        user_id=user_id,
        amount=3 if correct else 1,
        idempotency_key=f"daily_pulse_credits_{user_id}_{today.isoformat()}",
        activity_type="daily_pulse_credits",
        metadata={"correct": correct},
    )
    revealed = build_portfolio_pulse(db, user_id)
    return {
        "status": "called",
        "correct": correct,
        "xp": xp_res,
        "credits": credit_res,
        "portfolio_pulse": revealed,
    }


def process_daily_checkin(db: Session, user_id: str) -> Dict[str, Any]:
    """Record daily login, advance streak, and return trivia + advice for today."""
    today = date.today()
    streak = update_daily_streak(db, user_id)
    trivia = _daily_trivia_for_user(db, user_id, today)
    advice_idx = _daily_advice_index(user_id, today)
    idempotency_key = f"daily_trivia_{user_id}_{today.isoformat()}"
    already_answered = (
        db.query(XPLedgerEntry)
        .filter(XPLedgerEntry.idempotency_key == idempotency_key)
        .first()
        is not None
    )

    from app.core.entitlements import earned_access_snapshot

    state = get_or_create_engagement_state(db, user_id)
    maybe_award_xp_milestone_credits(db, user_id)
    db.refresh(state)
    progress = _engagement_progress_payload(state)
    quest = get_daily_quest(db, user_id, today)

    return {
        "date": today.isoformat(),
        "streak": streak,
        "engagement": progress,
        "earned_access": earned_access_snapshot(db, user_id),
        "portfolio_pulse": build_portfolio_pulse(db, user_id),
        "daily_advice": {
            "text": DAILY_FINANCIAL_ADVICE[advice_idx],
            "category": "daily_tip",
        },
        "daily_trivia": {
            "question_id": f"trivia_{today.isoformat()}_{trivia.get('difficulty')}_{trivia.get('pool_index', 0)}",
            "question": trivia["question"],
            "options": trivia["options"],
            "difficulty": trivia.get("difficulty", "beginner"),
            "already_answered": already_answered,
        },
        "daily_quest": {
            "id": str(quest.id),
            "title": quest.title,
            "description": quest.description,
            "xp_reward": quest.xp_reward,
            "action_route": quest.action_route,
            "completed": quest.completed,
        },
        "plans": PLAN_CATALOG,
    }


def submit_daily_trivia(
    db: Session,
    user_id: str,
    *,
    selected_index: int,
) -> Dict[str, Any]:
    today = date.today()
    trivia = _daily_trivia_for_user(db, user_id, today)
    correct = int(selected_index) == int(trivia["correct_index"])
    xp_amount = 20 if correct else 8
    xp_res = award_xp(
        db=db,
        user_id=user_id,
        activity_type="daily_trivia",
        xp_amount=xp_amount,
        idempotency_key=f"daily_trivia_{user_id}_{today.isoformat()}",
        metadata={
            "correct": correct,
            "difficulty": trivia.get("difficulty"),
            "question_id": f"trivia_{today.isoformat()}",
        },
    )
    credit_res = award_credits(
        db=db,
        user_id=user_id,
        amount=5 if correct else 2,
        idempotency_key=f"daily_trivia_credits_{user_id}_{today.isoformat()}",
        activity_type="daily_trivia_credits",
        metadata={"correct": correct},
    )
    streak = update_daily_streak(db, user_id)
    return {
        "correct": correct,
        "correct_index": trivia["correct_index"],
        "explanation": trivia["explanation"],
        "difficulty": trivia.get("difficulty"),
        "xp": xp_res,
        "credits": credit_res,
        "streak": streak,
    }
