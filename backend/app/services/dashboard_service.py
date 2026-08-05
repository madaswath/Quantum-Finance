from collections import defaultdict
from datetime import datetime, timezone
from decimal import Decimal

from app.models import User
from app.repositories.transaction_repository import TransactionRepository
from app.repositories.user_repository import UserRepository
from app.schemas.dashboard import ArthurInsightSchema, DashboardBriefingResponse


def _greeting_for_hour(hour: int) -> str:
    if hour < 12:
        return "Good morning"
    if hour < 17:
        return "Good afternoon"
    return "Good evening"


def _net_worth_from_accounts(accounts: list | None) -> Decimal:
    if not accounts:
        return Decimal("0")
    assets = Decimal("0")
    liabilities = Decimal("0")
    for account in accounts:
        balance = Decimal(str(account.get("startingBalance") or account.get("starting_balance") or 0))
        category = account.get("category") or ""
        if category == "Liabilities":
            liabilities += abs(balance)
        else:
            assets += max(Decimal("0"), balance)
    return assets - liabilities


def _month_key(dt: datetime) -> tuple[int, int]:
    return dt.year, dt.month


class DashboardService:
    def __init__(self, user_repo: UserRepository, transaction_repo: TransactionRepository):
        self.user_repo = user_repo
        self.transaction_repo = transaction_repo

    async def get_briefing(self, user: User) -> DashboardBriefingResponse:
        profile = await self.user_repo.get_profile_by_user_id(user.id)
        transactions = await self.transaction_repo.list_by_user(user.id)

        now = datetime.now(timezone.utc)
        user_name = profile.name if profile and profile.name else "there"
        accounts = profile.accounts if profile and profile.accounts else []
        net_worth = _net_worth_from_accounts(accounts)

        this_month = _month_key(now)
        last_month_date = datetime(now.year, now.month, 1, tzinfo=timezone.utc)
        if last_month_date.month == 1:
            prev_month = (last_month_date.year - 1, 12)
        else:
            prev_month = (last_month_date.year, last_month_date.month - 1)

        this_income = Decimal("0")
        this_expense = Decimal("0")
        prev_income = Decimal("0")
        prev_expense = Decimal("0")
        today_spent = Decimal("0")
        category_this: dict[str, Decimal] = defaultdict(lambda: Decimal("0"))
        category_prev: dict[str, Decimal] = defaultdict(lambda: Decimal("0"))

        for tx in transactions:
            period = tx.period
            if period.tzinfo is None:
                period = period.replace(tzinfo=timezone.utc)
            amount = Decimal(str(tx.amount))
            month = _month_key(period)

            if tx.flow_direction == "Income":
                if month == this_month:
                    this_income += amount
                elif month == prev_month:
                    prev_income += amount
            elif tx.flow_direction == "Exp.":
                if month == this_month:
                    this_expense += amount
                    category_this[tx.category] += amount
                elif month == prev_month:
                    prev_expense += amount
                    category_prev[tx.category] += amount

                if period.date() == now.date():
                    today_spent += amount

        this_net_flow = this_income - this_expense
        prev_net_flow = prev_income - prev_expense
        net_worth_change_month = this_net_flow - prev_net_flow

        if net_worth_change_month > 0:
            direction = "up"
        elif net_worth_change_month < 0:
            direction = "down"
        else:
            direction = "flat"

        savings_rate = 0.0
        if this_income > 0:
            savings_rate = float(max(Decimal("0"), (this_income - this_expense) / this_income * 100))

        primary_goal_name = None
        primary_goal_progress = None
        goals = profile.goals if profile and profile.goals else []
        if goals:
            goal = goals[0]
            primary_goal_name = goal.get("target")
            required = Decimal(str(goal.get("amount_required_today") or goal.get("amount") or 0))
            available = Decimal(str(goal.get("amount_available_today") or 0))
            if required > 0:
                primary_goal_progress = float(min(Decimal("100"), (available / required) * 100))

        category_budgets = profile.category_budgets if profile and profile.category_budgets else {}
        total_budget = sum(Decimal(str(v)) for v in category_budgets.values()) if category_budgets else Decimal("0")
        remaining_budget = max(Decimal("0"), total_budget - this_expense) if total_budget > 0 else Decimal("0")

        insights: list[ArthurInsightSchema] = []

        if savings_rate > 0:
            insights.append(
                ArthurInsightSchema(
                    id="savings-rate",
                    title="Savings momentum",
                    message=(
                        f"Your savings rate this month is {round(savings_rate)}%. "
                        f"{'You are building wealth steadily.' if savings_rate >= 20 else 'Consider increasing savings if your goals allow.'}"
                    ),
                    severity="success" if savings_rate >= 20 else "info",
                    action_label="View Goals",
                    action_route="/goals",
                )
            )

        top_increase_category = None
        top_increase_pct = 0.0
        for category, amount in category_this.items():
            prev_amount = category_prev.get(category, Decimal("0"))
            if prev_amount > 0 and amount > prev_amount:
                pct = float((amount - prev_amount) / prev_amount * 100)
                if pct > top_increase_pct:
                    top_increase_pct = pct
                    top_increase_category = category

        if top_increase_category and top_increase_pct >= 10:
            diff = category_this[top_increase_category] - category_prev.get(top_increase_category, Decimal("0"))
            insights.append(
                ArthurInsightSchema(
                    id="category-spike",
                    title="Spending shift detected",
                    message=(
                        f"You spent ₹{diff:,.0f} more on {top_increase_category} this month than last month "
                        f"({round(top_increase_pct)}% increase). If that's intentional, no action is needed."
                    ),
                    severity="warning",
                    action_label="Review Budget",
                    action_route="/budgets",
                )
            )

        potential_savings = Decimal("0")
        for category, budget in category_budgets.items():
            budget_amount = Decimal(str(budget))
            spent = category_this.get(category, Decimal("0"))
            if budget_amount > 0 and spent > budget_amount:
                over = spent - budget_amount
                potential_savings += over
                used_pct = float(spent / budget_amount * 100)
                if used_pct >= 80:
                    insights.append(
                        ArthurInsightSchema(
                            id=f"budget-{category}",
                            title="Budget alert",
                            message=(
                                f"{category} has used {round(used_pct)}% of its monthly limit "
                                f"(₹{spent:,.0f} of ₹{budget_amount:,.0f})."
                            ),
                            severity="warning",
                            action_label="Adjust Budget",
                            action_route="/budgets",
                        )
                    )

        if primary_goal_progress is not None and primary_goal_name:
            insights.append(
                ArthurInsightSchema(
                    id="goal-progress",
                    title="Goal progress",
                    message=(
                        f"You're {round(primary_goal_progress)}% toward {primary_goal_name}. "
                        "Staying consistent with your plan keeps you on track."
                    ),
                    severity="success" if primary_goal_progress >= 50 else "info",
                    action_label="View Goals",
                    action_route="/goals",
                )
            )

        if not insights:
            insights.append(
                ArthurInsightSchema(
                    id="welcome",
                    title="Arthur is watching",
                    message="Add transactions and goals to unlock personalized insights tailored to your finances.",
                    severity="info",
                    action_label="Ask Arthur",
                    action_route="/arthur",
                )
            )

        if potential_savings <= 0 and top_increase_category:
            potential_savings = max(Decimal("500"), category_this.get(top_increase_category, Decimal("0")) * Decimal("0.1"))

        return DashboardBriefingResponse(
            greeting=_greeting_for_hour(now.hour),
            user_name=user_name,
            net_worth=net_worth,
            net_worth_change_month=abs(net_worth_change_month),
            net_worth_change_direction=direction,
            savings_rate=round(savings_rate, 1),
            primary_goal_name=primary_goal_name,
            primary_goal_progress=round(primary_goal_progress, 1) if primary_goal_progress is not None else None,
            arthur_insight_count=len(insights),
            potential_monthly_savings=potential_savings.quantize(Decimal("0.01")),
            insights=insights[:5],
            today_spent=today_spent,
            remaining_budget=remaining_budget,
        )
