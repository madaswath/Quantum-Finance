import asyncio
from datetime import datetime, timezone
from decimal import Decimal
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.exceptions.transaction import TransactionNotFoundError
from app.models import Transaction, User
from app.schemas.transaction import TransactionCreate
from app.services.transaction_service import TransactionService


def run(coro):
    return asyncio.run(coro)


@pytest.fixture
def transaction_repo():
    return AsyncMock()


def test_update_transaction_raises_when_missing(transaction_repo):
    transaction_repo.get_by_id_for_user.return_value = None
    service = TransactionService(transaction_repo)
    user = User(id=uuid4(), email="user@example.com")
    tx_data = TransactionCreate(
        period=datetime.now(timezone.utc),
        account_source="Cash",
        category="Food",
        amount=Decimal("10.00"),
        flow_direction="Exp.",
    )

    with pytest.raises(TransactionNotFoundError):
        run(service.update_transaction(user, str(uuid4()), tx_data))


def test_list_transactions_delegates_to_repository(transaction_repo):
    expected = [Transaction(id=uuid4(), user_id=uuid4())]
    transaction_repo.list_by_user.return_value = expected
    service = TransactionService(transaction_repo)
    user = User(id=uuid4(), email="user@example.com")

    result = run(service.list_transactions(user))

    assert result == expected
    transaction_repo.list_by_user.assert_awaited_once_with(user.id)
