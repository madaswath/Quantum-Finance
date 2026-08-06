from collections import defaultdict
from dataclasses import dataclass, field
from datetime import datetime, timezone
from decimal import Decimal

from app.repositories.insight_repository import InsightContext


def _month_key(dt: datetime) -> tuple[int, int]:
    return dt.year, dt.month


def _prev_month(year: int, month: int) -> tuple[int, int]:
    if month == 1:
        return year - 1, 12
    return year, month - 1


@dataclass
class MonthlyStats:
    income: Decimal
    expense: Decimal
    today_spent: Decimal
    category_this: dict[str, Decimal] = field(default_factory=lambda: defaultdict(Decimal))
    category_prev: dict[str, Decimal] = field(default_factory=lambda: defaultdict(Decimal))


@dataclass
class InsightFacts:
    """Computed facts from aggregated data — no insight decisions."""

    ctx: InsightContext
    this_month: MonthlyStats
    prev_month: MonthlyStats
    savings_rate: float
    net_worth: Decimal
    total_assets: Decimal
    total_liabilities: Decimal
    liquid_assets: Decimal
    emergency_fund_months: float
    top_expense_category: str | None
    top_expense_amount: Decimal
    recurring_charges: list[dict]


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


def _compute_monthly_stats(ctx: InsightContext) -> tuple[MonthlyStats, MonthlyStats]:
    now = ctx.as_of
    this_month = _month_key(now)
    prev_month = _prev_month(now.year, now.month)

    this = MonthlyStats(Decimal("0"), Decimal("0"), Decimal("0"))
    prev = MonthlyStats(Decimal("0"), Decimal("0"), Decimal("0"))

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

    return this, prev


def _savings_rate(income: Decimal, expense: Decimal) -> float:
    if income <= 0:
        return 0.0
    return float(max(Decimal("0"), (income - expense) / income * 100))


def _detect_recurring_charges(ctx: InsightContext) -> list[dict]:
    """Detect likely recurring expenses from repeated category+amount patterns."""
    by_key: dict[str, list[tuple[int, int, Decimal]]] = defaultdict(list)

    for tx in ctx.transactions:
        if tx.flow_direction != "Exp.":
            continue
        period = tx.period
        if period.tzinfo is None:
            period = period.replace(tzinfo=timezone.utc)
        amount = Decimal(str(tx.amount))
        key = f"{tx.category}|{int(amount)}"
        by_key[key].append((period.year, period.month, amount))

    recurring: list[dict] = []
    for key, occurrences in by_key.items():
        if len(occurrences) < 2:
            continue
        category = key.split("|")[0]
        amount = occurrences[-1][2]
        months = {(_month_key(datetime(y, m, 1, tzinfo=timezone.utc))) for y, m, _ in occurrences}
        if len(months) >= 2:
            recurring.append(
                {
                    "category": category,
                    "amount": amount,
                    "occurrence_count": len(occurrences),
                    "months_active": len(months),
                }
            )

    return sorted(recurring, key=lambda r: r["amount"], reverse=True)


def build_facts(ctx: InsightContext) -> InsightFacts:
    this, prev = _compute_monthly_stats(ctx)
    savings_rate = _savings_rate(this.income, this.expense)
    net_worth, assets, liabilities = _net_worth_from_accounts(ctx.accounts)

    liquid = sum(
        max(Decimal("0"), Decimal(str(a.get("startingBalance") or a.get("starting_balance") or 0)))
        for a in ctx.accounts
        if (a.get("category") or "") in ("Cash", "Savings")
    )
    avg_expense = this.expense if this.expense > 0 else Decimal("1")
    ef_months = float(liquid / avg_expense) if avg_expense > 0 else 0.0

    top_cat = None
    top_amt = Decimal("0")
    if this.category_this:
        top_cat, top_amt = max(this.category_this.items(), key=lambda x: x[1])

    return InsightFacts(
        ctx=ctx,
        this_month=this,
        prev_month=prev,
        savings_rate=savings_rate,
        net_worth=net_worth,
        total_assets=assets,
        total_liabilities=liabilities,
        liquid_assets=liquid,
        emergency_fund_months=ef_months,
        top_expense_category=top_cat,
        top_expense_amount=top_amt,
        recurring_charges=_detect_recurring_charges(ctx),
    )
