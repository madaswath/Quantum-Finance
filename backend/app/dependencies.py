from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import User
from app.repositories.support_repository import SupportRepository
from app.repositories.transaction_repository import TransactionRepository
from app.repositories.user_repository import UserRepository
from app.repositories.wallet_repository import WalletRepository
from app.services.advisor_service import AdvisorService
from app.services.auth_service import AuthService
from app.services.support_service import SupportService
from app.services.transaction_service import TransactionService
from app.services.user_profile_service import UserProfileService
from app.services.wallet_service import WalletService


def get_user_repository(db: AsyncSession = Depends(get_db)) -> UserRepository:
    return UserRepository(db)


def get_transaction_repository(db: AsyncSession = Depends(get_db)) -> TransactionRepository:
    return TransactionRepository(db)


def get_wallet_repository(db: AsyncSession = Depends(get_db)) -> WalletRepository:
    return WalletRepository(db)


def get_support_repository(db: AsyncSession = Depends(get_db)) -> SupportRepository:
    return SupportRepository(db)


def get_auth_service(user_repo: UserRepository = Depends(get_user_repository)) -> AuthService:
    return AuthService(user_repo)


def get_transaction_service(
    transaction_repo: TransactionRepository = Depends(get_transaction_repository),
) -> TransactionService:
    return TransactionService(transaction_repo)


def get_wallet_service(
    wallet_repo: WalletRepository = Depends(get_wallet_repository),
    user_repo: UserRepository = Depends(get_user_repository),
) -> WalletService:
    return WalletService(wallet_repo, user_repo)


def get_advisor_service(
    user_repo: UserRepository = Depends(get_user_repository),
    transaction_repo: TransactionRepository = Depends(get_transaction_repository),
) -> AdvisorService:
    return AdvisorService(user_repo, transaction_repo)


def get_support_service(
    support_repo: SupportRepository = Depends(get_support_repository),
) -> SupportService:
    return SupportService(support_repo)


def get_user_profile_service(
    user_repo: UserRepository = Depends(get_user_repository),
) -> UserProfileService:
    return UserProfileService(user_repo)


def get_dashboard_service(
    user_repo: UserRepository = Depends(get_user_repository),
    transaction_repo: TransactionRepository = Depends(get_transaction_repository),
) -> "DashboardService":
    from app.services.dashboard_service import DashboardService

    return DashboardService(user_repo, transaction_repo)


async def get_current_user(
    request: Request,
    auth_service: AuthService = Depends(get_auth_service),
) -> User:
    return await auth_service.get_current_user(request)
