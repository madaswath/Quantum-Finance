from app.exceptions.wallet import InsufficientBalanceError, ProfileNotFoundError
from app.models import SubscriptionPayment, User, UserProfile, WalletTransaction
from app.repositories.user_repository import UserRepository
from app.repositories.wallet_repository import WalletRepository
from app.schemas.wallet import SubscriptionPurchaseRequest, WalletCreditRequest


class WalletService:
    def __init__(self, wallet_repo: WalletRepository, user_repo: UserRepository):
        self.wallet_repo = wallet_repo
        self.user_repo = user_repo

    async def credit_wallet(self, user: User, payload: WalletCreditRequest) -> UserProfile:
        profile = await self.user_repo.get_profile_by_user_id(user.id)
        if not profile:
            raise ProfileNotFoundError()

        amount = payload.amount
        profile.wallet_balance = (profile.wallet_balance or 0) + amount

        transaction = WalletTransaction(
            user_id=user.id,
            amount=amount,
            transaction_type="credit",
            description=f"Credited ₹{amount} to wallet.",
        )
        await self.wallet_repo.create_wallet_transaction(transaction)
        await self.wallet_repo.commit_wallet_changes()
        await self.wallet_repo.refresh_profile(profile)
        return profile

    async def purchase_subscription(self, user: User, payload: SubscriptionPurchaseRequest) -> UserProfile:
        profile = await self.user_repo.get_profile_by_user_id(user.id)
        if not profile:
            raise ProfileNotFoundError()

        tier = payload.tier
        cost = 99 if tier == "Plus" else 199

        if (profile.wallet_balance or 0) < cost:
            raise InsufficientBalanceError(tier, cost, profile.wallet_balance)

        profile.wallet_balance -= cost
        profile.subscription_tier = tier
        profile.is_premium = True

        tx = WalletTransaction(
            user_id=user.id,
            amount=-cost,
            transaction_type="purchase",
            description=f"Purchased {tier} Subscription plan.",
        )
        payment = SubscriptionPayment(
            user_id=user.id,
            amount=cost,
            tier=tier,
            status="success",
        )
        await self.wallet_repo.create_wallet_transaction(tx)
        await self.wallet_repo.create_subscription_payment(payment)
        await self.wallet_repo.commit_wallet_changes()
        await self.wallet_repo.refresh_profile(profile)
        return profile
