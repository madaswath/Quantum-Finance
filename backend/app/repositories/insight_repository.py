from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import UUID

from app.repositories.dashboard_repository import DashboardContext, DashboardRepository
from app.repositories.transaction_repository import TransactionRepository


@dataclass
class InsightContext:
    """Aggregated facts container — no owned tables, no business decisions."""

    dashboard: DashboardContext
    burn_rates: list[dict] = field(default_factory=list)

    @property
    def user_id(self) -> UUID:
        return self.dashboard.user_id

    @property
    def profile(self):
        return self.dashboard.profile

    @property
    def transactions(self):
        return self.dashboard.transactions

    @property
    def accounts(self) -> list:
        return self.dashboard.accounts

    @property
    def goals(self) -> list:
        return self.dashboard.goals

    @property
    def category_budgets(self) -> dict:
        return self.dashboard.category_budgets

    @property
    def as_of(self) -> datetime:
        return self.dashboard.as_of


class InsightRepository:
    """Analytical repository — aggregates profile, transactions, and burn rates."""

    def __init__(
        self,
        dashboard_repo: DashboardRepository,
        transaction_repo: TransactionRepository,
    ):
        self.dashboard_repo = dashboard_repo
        self.transaction_repo = transaction_repo

    async def load_context(self, user_id: UUID) -> InsightContext:
        dashboard = await self.dashboard_repo.load_context(user_id)
        burn_rates = await self.transaction_repo.burn_rates_by_user(user_id)
        return InsightContext(dashboard=dashboard, burn_rates=burn_rates)
