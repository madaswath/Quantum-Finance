import json

from app.models import User, UserProfile
from app.repositories.user_repository import UserRepository
from app.schemas.wallet import UserProfileResponse, UserProfileUpdate


class UserProfileService:
    def __init__(self, user_repo: UserRepository):
        self.user_repo = user_repo

    async def get_profile(self, user: User) -> UserProfile:
        profile = await self.user_repo.get_profile_by_user_id(user.id)
        if not profile:
            profile = UserProfile(
                user_id=user.id,
                name="",
                age=None,
                income=None,
                goals=[],
            )
            return await self.user_repo.create_profile(profile)
        return profile

    async def update_profile(self, user: User, profile_data: UserProfileUpdate) -> UserProfile:
        profile = await self.user_repo.get_profile_by_user_id(user.id)
        if not profile:
            profile = UserProfile(user_id=user.id)
            self.user_repo.add(profile)

        if profile_data.name is not None:
            profile.name = profile_data.name
        if profile_data.age is not None:
            profile.age = profile_data.age
        if profile_data.income is not None:
            profile.income = profile_data.income
        if profile_data.goals is not None:
            profile.goals = [json.loads(goal.model_dump_json()) for goal in profile_data.goals]
        if profile_data.is_premium is not None:
            profile.is_premium = profile_data.is_premium
        if profile_data.is_onboarded is not None:
            profile.is_onboarded = profile_data.is_onboarded
        if profile_data.subscription_tier is not None:
            profile.subscription_tier = profile_data.subscription_tier
        if profile_data.wallet_balance is not None:
            profile.wallet_balance = profile_data.wallet_balance
        if profile_data.current_theme is not None:
            profile.current_theme = profile_data.current_theme
        if profile_data.layout_density is not None:
            profile.layout_density = profile_data.layout_density
        if profile_data.current_language is not None:
            profile.current_language = profile_data.current_language
        if profile_data.category_budgets is not None:
            profile.category_budgets = profile_data.category_budgets
        if profile_data.starting_balances is not None:
            profile.starting_balances = profile_data.starting_balances
        if profile_data.accounts is not None:
            profile.accounts = profile_data.accounts
        if profile_data.custom_categories is not None:
            profile.custom_categories = profile_data.custom_categories

        return await self.user_repo.save_profile(profile)
