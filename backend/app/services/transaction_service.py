import logging
from datetime import datetime
from typing import List

from app.exceptions.transaction import (
    CategorizationRuleNotFoundError,
    NoFieldsToUpdateError,
    TransactionNotFoundError,
)
from app.models import CategorizationRule, Transaction, User
from app.repositories.transaction_repository import TransactionRepository
from app.schemas.transaction import (
    BatchDeleteRequest,
    BatchTransactionRequest,
    BatchUpdateRequest,
    CategorizationRuleCreate,
    TransactionCreate,
)
from app.services.parser import parse_banking_sms
logger = logging.getLogger("app.transactions")


class TransactionService:
    def __init__(self, transaction_repo: TransactionRepository):
        self.transaction_repo = transaction_repo

    async def list_transactions(self, user: User) -> List[Transaction]:
        return await self.transaction_repo.list_by_user(user.id)

    async def create_transaction(self, user: User, tx_data: TransactionCreate) -> Transaction:
        new_tx = Transaction(
            user_id=user.id,
            period=tx_data.period,
            account_source=tx_data.account_source,
            category=tx_data.category,
            subcategory=tx_data.subcategory,
            note=tx_data.note,
            amount=tx_data.amount,
            flow_direction=tx_data.flow_direction,
        )
        return await self.transaction_repo.create(new_tx)

    async def update_transaction(self, user: User, tx_id: str, tx_data: TransactionCreate) -> Transaction:
        tx = await self.transaction_repo.get_by_id_for_user(tx_id, user.id)
        if not tx:
            raise TransactionNotFoundError()

        tx.period = tx_data.period
        tx.account_source = tx_data.account_source
        tx.category = tx_data.category
        tx.subcategory = tx_data.subcategory
        tx.note = tx_data.note
        tx.amount = tx_data.amount
        tx.flow_direction = tx_data.flow_direction

        saved = await self.transaction_repo.save(tx)
        logger.info(f"[BACKEND_LOG] Transaction {tx_id} updated successfully for user {user.email}")
        print(f"[BACKEND_LOG] Transaction {tx_id} updated successfully for user {user.email}")
        return saved

    async def delete_transaction(self, user: User, tx_id: str) -> None:
        tx = await self.transaction_repo.get_by_id_for_user(tx_id, user.id)
        if not tx:
            raise TransactionNotFoundError()

        await self.transaction_repo.soft_delete(tx, datetime.utcnow())
        logger.info(f"[BACKEND_LOG] Transaction {tx_id} deleted successfully for user {user.email}")
        print(f"[BACKEND_LOG] Transaction {tx_id} deleted successfully for user {user.email}")

    async def upload_batch_ledger(self, user: User, payload: BatchTransactionRequest) -> List[Transaction]:
        transactions = [
            Transaction(
                user_id=user.id,
                period=tx_data.period,
                account_source=tx_data.account_source,
                category=tx_data.category,
                subcategory=tx_data.subcategory,
                note=tx_data.note,
                amount=tx_data.amount,
                flow_direction=tx_data.flow_direction,
            )
            for tx_data in payload.transactions
        ]
        return await self.transaction_repo.create_many(transactions)

    async def parse_sms(self, user: User, text: str) -> dict:
        rules = await self.transaction_repo.list_categorization_rules(user.id)
        rules_dict = {rule.keyword: rule.category for rule in rules}
        return parse_banking_sms(text, rules_dict)

    async def get_burn_rates(self, user: User) -> list[dict]:
        return await self.transaction_repo.burn_rates_by_user(user.id)

    async def delete_batch_ledger(self, user: User, payload: BatchDeleteRequest) -> None:
        await self.transaction_repo.batch_soft_delete(user.id, payload.ids, datetime.utcnow())
        logger.info(f"[BACKEND_LOG] Batch delete successful for user {user.email}, ids: {payload.ids}")
        print(f"[BACKEND_LOG] Batch delete successful for user {user.email}, ids: {payload.ids}")

    async def update_batch_ledger(self, user: User, payload: BatchUpdateRequest) -> None:
        update_data = {}
        if payload.account_source is not None:
            update_data["account_source"] = payload.account_source
        if payload.category is not None:
            update_data["category"] = payload.category
        if payload.subcategory is not None:
            update_data["subcategory"] = payload.subcategory
        if payload.flow_direction is not None:
            update_data["flow_direction"] = payload.flow_direction

        if not update_data:
            raise NoFieldsToUpdateError()

        await self.transaction_repo.batch_update(user.id, payload.ids, update_data)
        logger.info(
            f"[BACKEND_LOG] Batch update successful for user {user.email}, ids: {payload.ids}, updates: {update_data}"
        )
        print(
            f"[BACKEND_LOG] Batch update successful for user {user.email}, ids: {payload.ids}, updates: {update_data}"
        )

    async def list_categorization_rules(self, user: User) -> list[CategorizationRule]:
        return await self.transaction_repo.list_categorization_rules(user.id)

    async def create_categorization_rule(
        self, user: User, rule_data: CategorizationRuleCreate
    ) -> CategorizationRule:
        existing_rule = await self.transaction_repo.get_categorization_rule_by_keyword(
            user.id, rule_data.keyword
        )
        if existing_rule:
            existing_rule.category = rule_data.category
            return await self.transaction_repo.save_categorization_rule(existing_rule)

        new_rule = CategorizationRule(
            user_id=user.id,
            keyword=rule_data.keyword,
            category=rule_data.category,
        )
        return await self.transaction_repo.save_categorization_rule(new_rule)

    async def delete_categorization_rule(self, user: User, rule_id: str) -> None:
        rule = await self.transaction_repo.get_categorization_rule_by_id(rule_id, user.id)
        if not rule:
            raise CategorizationRuleNotFoundError()
        await self.transaction_repo.soft_delete_categorization_rule(rule, datetime.utcnow())
