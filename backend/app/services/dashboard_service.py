from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from decimal import Decimal

from app.models import User
from app.repositories.dashboard_repository import DashboardContext, DashboardRepository
from app.schemas.dashboard import (
    ArthurInsightSchema,
    CashFlowPointSchema,
    DashboardBriefingResponse,
    DashboardSummaryResponse,
    DashboardTrendsResponse,
    DashboardWidgetSchema,
    DashboardWidgetsResponse,
    FinancialHealthResponse,
    GoalSummarySchema,
    HealthDimensionSchema,
    MonthlySnapshotResponse,
    NetWorthPointSchema,
    RecommendationSchema,
)
from app.services.insights.insight_service import InsightService, to_arthur_insight


def _greeting_for_hour(hour: int) -> str:
    if hour < 12:
        return "Good morning"
    if hour < 17:
        return "Good afternoon"
    return "Good evening"


def _month_key(dt: datetime) -> tuple[int, int]:
    return dt.year, dt.month


def _prev_month(year: int, month: int) -> tuple[int, int]:
    if month == 1:
        return year - 1, 12
    return year, month - 1


def _net_worth_from_accounts(accounts: list) -> tuple[Decimal, Decimal, Decimal]:
    assets = Decimal("0")
    liabilities = Decimal("0")
    for account in accounts:
        balance = Decimal(str(account.get("startingBalance") or account.get("starting_balance") or 0))
        category = account.get("category") or ""
        if category == "Liabilities":
            liabilities += abs(balance)
        else:
            assets += max(Decimal("0"), balance)
    return assets - liabilities, assets, liabilities


@dataclass
class MonthlyStats:
    income: Decimal
    expense: Decimal
    today_spent: Decimal
    category_this: dict[str, Decimal]
    category_prev: dict[str, Decimal]


def _compute_monthly_stats(ctx: DashboardContext) -> tuple[MonthlyStats, MonthlyStats, tuple[int, int], tuple[int, int]]:
    now = ctx.as_of
    this_month = _month_key(now)
    prev_month = _prev_month(now.year, now.month)

    this = MonthlyStats(Decimal("0"), Decimal("0"), Decimal("0"), defaultdict(lambda: Decimal("0")), defaultdict(lambda: Decimal("0")))
    prev = MonthlyStats(Decimal("0"), Decimal("0"), Decimal("0"), defaultdict(lambda: Decimal("0")), defaultdict(lambda: Decimal("0")))

    for tx in ctx.transactions:
        period = tx.period
        if period.tzinfo is None:
            period = period.replace(tzinfo=timezone.utc)
        amount = Decimal(str(tx.amount))
        month = _month_key(period)

        if tx.flow_direction == "Income":
            if month == this_month:
                this.income += amount
            elif month == prev_month:
                prev.income += amount
        elif tx.flow_direction == "Exp.":
            if month == this_month:
                this.expense += amount
                this.category_this[tx.category] += amount
            elif month == prev_month:
                prev.expense += amount
                prev.category_prev[tx.category] += amount
            if period.date() == now.date():
                this.today_spent += amount

    return this, prev, this_month, prev_month


def _savings_rate(income: Decimal, expense: Decimal) -> float:
    if income <= 0:
        return 0.0
    return float(max(Decimal("0"), (income - expense) / income * 100))


def _build_insights(
    ctx: DashboardContext,
    this: MonthlyStats,
    prev: MonthlyStats,
    savings_rate: float,
    primary_goal_name: str | None,
    primary_goal_progress: float | None,
) -> list[ArthurInsightSchema]:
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
    for category, amount in this.category_this.items():
        prev_amount = prev.category_prev.get(category, Decimal("0"))
        if prev_amount > 0 and amount > prev_amount:
            pct = float((amount - prev_amount) / prev_amount * 100)
            if pct > top_increase_pct:
                top_increase_pct = pct
                top_increase_category = category

    if top_increase_category and top_increase_pct >= 10:
        diff = this.category_this[top_increase_category] - prev.category_prev.get(top_increase_category, Decimal("0"))
        insights.append(
            ArthurInsightSchema(
                id="category-spike",
                title="Spending shift detected",
                message=(
                    f"You spent ₹{diff:,.0f} more on {top_increase_category} this month than last month "
                    f"({round(top_increase_pct)}% increase)."
                ),
                severity="warning",
                action_label="Review Finances",
                action_route="/finances",
            )
        )

    budgets = ctx.category_budgets
    for category, budget in budgets.items():
        budget_amount = Decimal(str(budget))
        spent = this.category_this.get(category, Decimal("0"))
        if budget_amount > 0 and spent > budget_amount * Decimal("0.8"):
            used_pct = float(spent / budget_amount * 100)
            insights.append(
                ArthurInsightSchema(
                    id=f"budget-{category}",
                    title="Budget alert",
                    message=f"{category} has used {round(used_pct)}% of its monthly limit.",
                    severity="warning",
                    action_label="Adjust Budget",
                    action_route="/finances",
                )
            )

    if primary_goal_progress is not None and primary_goal_name:
        insights.append(
            ArthurInsightSchema(
                id="goal-progress",
                title="Goal progress",
                message=f"You're {round(primary_goal_progress)}% toward {primary_goal_name}.",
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
                message="Add transactions and goals to unlock personalized insights.",
                severity="info",
                action_label="Ask Arthur",
                action_route="/arthur",
            )
        )

    return insights[:5]


def _health_dimensions(
    ctx: DashboardContext,
    this: MonthlyStats,
    savings_rate: float,
    goals: list,
) -> list[HealthDimensionSchema]:
    net_worth, assets, liabilities = _net_worth_from_accounts(ctx.accounts)
    debt_ratio = float(liabilities / assets * 100) if assets > 0 else 0.0
    debt_score = max(0, int(100 - debt_ratio * 1.2))

    liquid = sum(
        max(Decimal("0"), Decimal(str(a.get("startingBalance") or 0)))
        for a in ctx.accounts
        if (a.get("category") or "") in ("Cash", "Savings")
    )
    avg_expense = this.expense if this.expense > 0 else Decimal("1")
    ef_months = float(liquid / avg_expense) if avg_expense > 0 else 0.0
    ef_score = min(100, int((ef_months / 6) * 100))

    budgets = ctx.category_budgets
    under = 0
    total = 0
    for category, limit in budgets.items():
        limit_amt = Decimal(str(limit))
        if limit_amt <= 0:
            continue
        total += 1
        if this.category_this.get(category, Decimal("0")) <= limit_amt:
            under += 1
    budget_score = int((under / total) * 100) if total else 70

    goal_score = 50
    if goals:
        progress_vals = []
        for goal in goals:
            required = Decimal(str(goal.get("amount_required_today") or goal.get("amount") or 0))
            available = Decimal(str(goal.get("amount_available_today") or 0))
            if required > 0:
                progress_vals.append(float(min(Decimal("100"), (available / required) * 100)))
        if progress_vals:
            goal_score = int(sum(progress_vals) / len(progress_vals))

    savings_score = min(100, int(savings_rate * 2.5))

    return [
        HealthDimensionSchema(key="savings", label="Savings", score=savings_score, icon="savings", hint=f"{round(savings_rate)}% savings rate"),
        HealthDimensionSchema(key="debt", label="Debt", score=debt_score, icon="credit_card", hint=f"{round(debt_ratio)}% debt ratio"),
        HealthDimensionSchema(key="emergency", label="Emergency Fund", score=ef_score, icon="shield", hint=f"{ef_months:.1f} months covered"),
        HealthDimensionSchema(key="spending", label="Spending", score=budget_score, icon="receipt_long", hint="Budget adherence"),
        HealthDimensionSchema(key="goals", label="Goal Progress", score=goal_score, icon="flag", hint=f"{len(goals)} active goals"),
    ]


class DashboardService:
    def __init__(self, dashboard_repo: DashboardRepository, insight_service: InsightService):
        self.dashboard_repo = dashboard_repo
        self.insight_service = insight_service

    async def _context(self, user: User) -> DashboardContext:
        return await self.dashboard_repo.load_context(user.id)

    async def get_summary(self, user: User) -> DashboardSummaryResponse:
        ctx = await self._context(user)
        this, _, _, _ = _compute_monthly_stats(ctx)
        net_worth, assets, liabilities = _net_worth_from_accounts(ctx.accounts)
        savings = this.income - this.expense
        return DashboardSummaryResponse(
            net_worth=net_worth,
            total_assets=assets,
            total_liabilities=liabilities,
            monthly_income=this.income,
            monthly_expenses=this.expense,
            monthly_savings=savings,
            savings_rate=round(_savings_rate(this.income, this.expense), 1),
            transaction_count=len(ctx.transactions),
            goal_count=len(ctx.goals),
        )

    async def get_briefing(self, user: User) -> DashboardBriefingResponse:
        ctx = await self._context(user)
        this, prev, _, _ = _compute_monthly_stats(ctx)
        net_worth, _, _ = _net_worth_from_accounts(ctx.accounts)

        this_net = this.income - this.expense
        prev_net = prev.income - prev.expense
        change = this_net - prev_net
        if change > 0:
            direction = "up"
        elif change < 0:
            direction = "down"
        else:
            direction = "flat"

        savings_rate = _savings_rate(this.income, this.expense)

        primary_goal_name = None
        primary_goal_progress = None
        if ctx.goals:
            goal = ctx.goals[0]
            primary_goal_name = goal.get("target")
            required = Decimal(str(goal.get("amount_required_today") or goal.get("amount") or 0))
            available = Decimal(str(goal.get("amount_available_today") or 0))
            if required > 0:
                primary_goal_progress = float(min(Decimal("100"), (available / required) * 100))

        budgets = ctx.category_budgets
        total_budget = sum(Decimal(str(v)) for v in budgets.values()) if budgets else Decimal("0")
        remaining_budget = max(Decimal("0"), total_budget - this.expense) if total_budget > 0 else Decimal("0")

        insight_response = await self.insight_service.get_insights(user)
        insights = [to_arthur_insight(i) for i in insight_response.insights[:5]]
        if not insights:
            insights = _build_insights(ctx, this, prev, savings_rate, primary_goal_name, primary_goal_progress)
        recommendations = [
            RecommendationSchema(**insight.model_dump()) for insight in insights[:3]
        ]
        highlights = [insight.message for insight in insights[:3]]

        potential_savings = Decimal("0")
        for category, budget in budgets.items():
            spent = this.category_this.get(category, Decimal("0"))
            budget_amount = Decimal(str(budget))
            if budget_amount > 0 and spent > budget_amount:
                potential_savings += spent - budget_amount

        health = await self.get_health(user)
        return DashboardBriefingResponse(
            greeting=_greeting_for_hour(ctx.as_of.hour),
            user_name=ctx.user_name,
            health_score=health.score,
            net_worth=net_worth,
            change=abs(change),
            change_direction=direction,
            savings_rate=round(savings_rate, 1),
            highlights=highlights,
            recommendations=recommendations,
            insights=insights,
            today_spent=this.today_spent,
            remaining_budget=remaining_budget,
            primary_goal_name=primary_goal_name,
            primary_goal_progress=round(primary_goal_progress, 1) if primary_goal_progress is not None else None,
            potential_monthly_savings=potential_savings.quantize(Decimal("0.01")),
        )

    async def get_health(self, user: User) -> FinancialHealthResponse:
        ctx = await self._context(user)
        this, _, _, _ = _compute_monthly_stats(ctx)
        savings_rate = _savings_rate(this.income, this.expense)
        dimensions = _health_dimensions(ctx, this, savings_rate, ctx.goals)
        score = round(sum(d.score for d in dimensions) / len(dimensions)) if dimensions else 0
        return FinancialHealthResponse(score=score, dimensions=dimensions)

    async def get_trends(self, user: User, months: int = 6) -> DashboardTrendsResponse:
        ctx = await self._context(user)
        now = ctx.as_of
        net_worth, _, _ = _net_worth_from_accounts(ctx.accounts)

        monthly_net: list[Decimal] = []
        cash_flow: list[CashFlowPointSchema] = []
        net_worth_points: list[NetWorthPointSchema] = []

        for i in range(months - 1, -1, -1):
            d = datetime(now.year, now.month, 1, tzinfo=timezone.utc)
            month_offset = i
            year = d.year
            month = d.month - month_offset
            while month <= 0:
                month += 12
                year -= 1
            target = (year, month)

            income = Decimal("0")
            expense = Decimal("0")
            for tx in ctx.transactions:
                period = tx.period
                if period.tzinfo is None:
                    period = period.replace(tzinfo=timezone.utc)
                if _month_key(period) != target:
                    continue
                amount = Decimal(str(tx.amount))
                if tx.flow_direction == "Income":
                    income += amount
                elif tx.flow_direction == "Exp.":
                    expense += amount

            label = datetime(year, month, 1).strftime("%b")
            cash_flow.append(CashFlowPointSchema(label=label, income=income, expense=expense))
            monthly_net.append(income - expense)

        running = net_worth
        for i in range(months - 1, -1, -1):
            label = cash_flow[i].label if i < len(cash_flow) else ""
            net_worth_points.insert(0, NetWorthPointSchema(label=label, value=max(Decimal("0"), running)))
            if i > 0:
                running -= monthly_net[i]

        return DashboardTrendsResponse(
            net_worth=net_worth_points,
            cash_flow=list(reversed(cash_flow)),
            months=months,
        )

    async def get_widgets(self, user: User) -> DashboardWidgetsResponse:
        ctx = await self._context(user)
        widgets = [
            DashboardWidgetSchema(id="briefing", type="arthur", title="Daily Briefing", order=0),
            DashboardWidgetSchema(id="net-worth", type="metric", title="Net Worth", order=1),
            DashboardWidgetSchema(id="health", type="health", title="Financial Health", order=2),
            DashboardWidgetSchema(id="cash-flow", type="chart", title="Cash Flow", order=3),
            DashboardWidgetSchema(id="goals", type="goals", title="Goals", order=4, enabled=len(ctx.goals) > 0),
            DashboardWidgetSchema(id="budget", type="budget", title="Budget Usage", order=5, enabled=bool(ctx.category_budgets)),
        ]
        return DashboardWidgetsResponse(widgets=widgets)

    async def get_monthly_review(self, user: User) -> MonthlySnapshotResponse:
        ctx = await self._context(user)
        now = ctx.as_of
        prev = _prev_month(now.year, now.month)
        label = datetime(prev[0], prev[1], 1).strftime("%B %Y")

        income = Decimal("0")
        expenses = Decimal("0")
        exp_by_cat: dict[str, Decimal] = defaultdict(lambda: Decimal("0"))
        count = 0

        for tx in ctx.transactions:
            period = tx.period
            if period.tzinfo is None:
                period = period.replace(tzinfo=timezone.utc)
            if _month_key(period) != prev:
                continue
            count += 1
            amount = Decimal(str(tx.amount))
            if tx.flow_direction == "Income":
                income += amount
            elif tx.flow_direction == "Exp.":
                expenses += amount
                exp_by_cat[tx.category] += amount

        savings = income - expenses
        rate = _savings_rate(income, expenses)
        top_cat = None
        top_amt = None
        if exp_by_cat:
            top_cat, top_amt = max(exp_by_cat.items(), key=lambda x: x[1])

        if count == 0:
            summary = "Keep logging transactions to unlock your monthly AI summary."
        elif rate >= 20:
            summary = f"Strong month — you saved {rate:.0f}% of income. Consider directing extra savings toward your top goal."
        elif rate < 10:
            summary = f"Spending was elevated last month. Review {top_cat or 'discretionary'} categories to recover your savings rhythm."
        else:
            summary = f"Steady month with a {rate:.0f}% savings rate and ₹{max(Decimal('0'), savings):,.0f} saved."

        return MonthlySnapshotResponse(
            label=label,
            income=income,
            expenses=expenses,
            savings=savings,
            savings_rate=round(rate, 1),
            transaction_count=count,
            top_expense_category=top_cat,
            top_expense_amount=top_amt,
            ai_summary=summary,
        )

    def goal_summaries(self, ctx: DashboardContext) -> list[GoalSummarySchema]:
        summaries: list[GoalSummarySchema] = []
        for goal in ctx.goals:
            required = Decimal(str(goal.get("amount_required_today") or goal.get("amount") or 0))
            available = Decimal(str(goal.get("amount_available_today") or 0))
            pct = float(min(Decimal("100"), (available / required) * 100)) if required > 0 else 0.0
            summaries.append(
                GoalSummarySchema(
                    name=goal.get("target") or "Goal",
                    target_amount=required,
                    saved_amount=available,
                    progress_pct=round(pct, 1),
                    timeline=goal.get("timeline"),
                )
            )
        return summaries
