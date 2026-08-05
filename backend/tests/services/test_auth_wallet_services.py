import asyncio
from decimal import Decimal
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.exceptions.auth import DuplicateEmailError, InvalidCredentialsError
from app.exceptions.wallet import InsufficientBalanceError, ProfileNotFoundError
from app.models import User, UserProfile
from app.schemas.auth import LoginRequest, UserCreate
from app.schemas.wallet import SubscriptionPurchaseRequest, WalletCreditRequest
from app.services.auth_service import AuthService
from app.services.wallet_service import WalletService


def run(coro):
    return asyncio.run(coro)


@pytest.fixture
def user_repo():
    return AsyncMock()


@pytest.fixture
def wallet_repo():
    return AsyncMock()


def test_register_user_raises_duplicate_email(user_repo):
    user_repo.get_by_email.return_value = User(email="taken@example.com")
    service = AuthService(user_repo)

    with pytest.raises(DuplicateEmailError):
        run(service.register_user(UserCreate(email="taken@example.com", password="secret12")))


def test_login_user_raises_invalid_credentials(user_repo):
    user_repo.get_by_email.return_value = None
    service = AuthService(user_repo)

    with pytest.raises(InvalidCredentialsError):
        run(service.login_user(LoginRequest(email="missing@example.com", password="secret12")))


def test_credit_wallet_raises_when_profile_missing(user_repo, wallet_repo):
    user_repo.get_profile_by_user_id.return_value = None
    service = WalletService(wallet_repo, user_repo)
    user = User(id=uuid4(), email="user@example.com")

    with pytest.raises(ProfileNotFoundError):
        run(service.credit_wallet(user, WalletCreditRequest(amount=Decimal("100"))))


def test_purchase_subscription_raises_insufficient_balance(user_repo, wallet_repo):
    profile = UserProfile(user_id=uuid4(), wallet_balance=10)
    user_repo.get_profile_by_user_id.return_value = profile
    service = WalletService(wallet_repo, user_repo)
    user = User(id=profile.user_id, email="user@example.com")

    with pytest.raises(InsufficientBalanceError):
        run(service.purchase_subscription(user, SubscriptionPurchaseRequest(tier="Plus")))
