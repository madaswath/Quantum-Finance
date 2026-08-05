from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select, update

from app.models import CategorizationRule, Transaction
from app.repositories.base import BaseRepository


class TransactionRepository(BaseRepository):
    async def list_by_user(self, user_id) -> list[Transaction]:
        result = await self.session.execute(
            select(Transaction)
            .filter(Transaction.user_id == user_id, Transaction.is_deleted == False)
            .order_by(Transaction.period.desc())
        )
        return result.scalars().all()

    async def get_by_id_for_user(self, tx_id: str | UUID, user_id) -> Transaction | None:
        result = await self.session.execute(
            select(Transaction).where(
                Transaction.id == tx_id,
                Transaction.user_id == user_id,
                Transaction.is_deleted == False,
            )
        )
        return result.scalar_one_or_none()

    async def create(self, transaction: Transaction) -> Transaction:
        self.add(transaction)
        await self.commit()
        await self.refresh(transaction)
        return transaction

    async def create_many(self, transactions: list[Transaction]) -> list[Transaction]:
        for transaction in transactions:
            self.add(transaction)
        await self.commit()
        for transaction in transactions:
            await self.refresh(transaction)
        return transactions

    async def save(self, transaction: Transaction) -> Transaction:
        self.add(transaction)
        await self.commit()
        await self.refresh(transaction)
        return transaction

    async def soft_delete(self, transaction: Transaction, deleted_at: datetime) -> None:
        transaction.is_deleted = True
        transaction.deleted_at = deleted_at
        await self.commit()

    async def list_recent_by_user(self, user_id, limit: int = 20) -> list[Transaction]:
        result = await self.session.execute(
            select(Transaction)
            .filter(Transaction.user_id == user_id, Transaction.is_deleted == False)
            .order_by(Transaction.period.desc())
            .limit(limit)
        )
        return result.scalars().all()

    async def burn_rates_by_user(self, user_id) -> list[dict]:
        result = await self.session.execute(
            select(Transaction.category, func.sum(Transaction.amount).label("total"))
            .filter(
                Transaction.user_id == user_id,
                Transaction.flow_direction == "Exp.",
                Transaction.is_deleted == False,
            )
            .group_by(Transaction.category)
        )
        return [{"category": row[0], "amount": float(row[1])} for row in result.all()]

    async def batch_soft_delete(self, user_id, ids: list[str], deleted_at: datetime) -> None:
        stmt = (
            update(Transaction)
            .where(Transaction.id.in_(ids), Transaction.user_id == user_id)
            .values(is_deleted=True, deleted_at=deleted_at)
        )
        await self.session.execute(stmt)
        await self.commit()

    async def batch_update(self, user_id, ids: list[str], update_data: dict[str, Any]) -> None:
        stmt = (
            update(Transaction)
            .where(
                Transaction.id.in_(ids),
                Transaction.user_id == user_id,
                Transaction.is_deleted == False,
            )
            .values(**update_data)
        )
        await self.session.execute(stmt)
        await self.commit()

    async def list_categorization_rules(self, user_id) -> list[CategorizationRule]:
        result = await self.session.execute(
            select(CategorizationRule)
            .filter(CategorizationRule.user_id == user_id, CategorizationRule.is_deleted == False)
            .order_by(CategorizationRule.created_at.desc())
        )
        return result.scalars().all()

    async def get_categorization_rule_by_keyword(self, user_id, keyword: str) -> CategorizationRule | None:
        result = await self.session.execute(
            select(CategorizationRule).filter(
                CategorizationRule.user_id == user_id,
                CategorizationRule.keyword == keyword,
                CategorizationRule.is_deleted == False,
            )
        )
        return result.scalars().first()

    async def get_categorization_rule_by_id(self, rule_id: str | UUID, user_id) -> CategorizationRule | None:
        result = await self.session.execute(
            select(CategorizationRule).filter(
                CategorizationRule.id == rule_id,
                CategorizationRule.user_id == user_id,
                CategorizationRule.is_deleted == False,
            )
        )
        return result.scalars().first()

    async def save_categorization_rule(self, rule: CategorizationRule) -> CategorizationRule:
        self.add(rule)
        await self.commit()
        await self.refresh(rule)
        return rule

    async def soft_delete_categorization_rule(self, rule: CategorizationRule, deleted_at: datetime) -> None:
        rule.is_deleted = True
        rule.deleted_at = deleted_at
        await self.commit()
