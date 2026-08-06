from dataclasses import dataclass, field
from datetime import datetime, timezone
from uuid import UUID

from app.models import Transaction, UserProfile
from app.repositories.transaction_repository import TransactionRepository
from app.repositories.user_repository import UserRepository


@dataclass
class DashboardContext:
    """Aggregated read model for dashboard analytics — no owned tables."""

    user_id: UUID
    profile: UserProfile | None
    transactions: list[Transaction] = field(default_factory=list)
    as_of: datetime = field(default_factory=lambda: datetime.now(timezone.utc))

    @property
    def user_name(self) -> str:
        if self.profile and self.profile.name:
            return self.profile.name
        return "there"

    @property
    def accounts(self) -> list:
        if self.profile and self.profile.accounts:
            return self.profile.accounts
        return []

    @property
    def goals(self) -> list:
        if self.profile and self.profile.goals:
            return self.profile.goals
        return []

    @property
    def category_budgets(self) -> dict:
        if self.profile and self.profile.category_budgets:
            return self.profile.category_budgets
        return {}


class DashboardRepository:
    """Analytical repository — aggregates profile + transactions for dashboard BI."""

    def __init__(
        self,
        user_repo: UserRepository,
        transaction_repo: TransactionRepository,
    ):
        self.user_repo = user_repo
        self.transaction_repo = transaction_repo

    async def load_context(self, user_id: UUID) -> DashboardContext:
        profile = await self.user_repo.get_profile_by_user_id(user_id)
        transactions = await self.transaction_repo.list_by_user(user_id)
        return DashboardContext(
            user_id=user_id,
            profile=profile,
            transactions=transactions,
        )
