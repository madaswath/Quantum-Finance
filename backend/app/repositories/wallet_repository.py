from uuid import UUID

from sqlalchemy import func, select

from app.models import SubscriptionPayment, WalletTransaction
from app.repositories.base import BaseRepository


class WalletRepository(BaseRepository):
    async def create_wallet_transaction(self, transaction: WalletTransaction) -> WalletTransaction:
        self.add(transaction)
        return transaction

    async def create_subscription_payment(self, payment: SubscriptionPayment) -> SubscriptionPayment:
        self.add(payment)
        return payment

    async def commit_wallet_changes(self) -> None:
        await self.commit()

    async def refresh_profile(self, profile) -> None:
        await self.refresh(profile)

    async def sum_subscription_payments(self) -> float:
        result = await self.session.execute(select(func.sum(SubscriptionPayment.amount)))
        return float(result.scalar() or 0.0)

    async def sum_llm_cost(self) -> float:
        from app.models import LLMUsage

        result = await self.session.execute(select(func.sum(LLMUsage.cost)))
        return float(result.scalar() or 0.0)

    async def sum_llm_tokens(self) -> int:
        from app.models import LLMUsage

        result = await self.session.execute(select(func.sum(LLMUsage.total_tokens)))
        return result.scalar() or 0
