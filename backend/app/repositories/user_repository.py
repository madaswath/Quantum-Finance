from uuid import UUID

from sqlalchemy import func, select

from app.models import LLMUsage, User, UserProfile
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository):
    async def get_by_email(self, email: str) -> User | None:
        result = await self.session.execute(select(User).filter(User.email == email.lower()))
        return result.scalars().first()

    async def get_by_id(self, user_id: str | UUID) -> User | None:
        result = await self.session.execute(select(User).filter(User.id == user_id))
        return result.scalars().first()

    async def create_user(self, user: User) -> User:
        self.add(user)
        await self.flush()
        return user

    async def save_user(self, user: User) -> User:
        self.add(user)
        await self.commit()
        await self.refresh(user)
        return user

    async def get_profile_by_user_id(self, user_id) -> UserProfile | None:
        result = await self.session.execute(
            select(UserProfile).filter(
                UserProfile.user_id == user_id,
                UserProfile.is_deleted == False,
            )
        )
        return result.scalars().first()

    async def create_profile(self, profile: UserProfile) -> UserProfile:
        self.add(profile)
        await self.commit()
        await self.refresh(profile)
        return profile

    async def save_profile(self, profile: UserProfile) -> UserProfile:
        self.add(profile)
        await self.commit()
        await self.refresh(profile)
        return profile

    async def create_llm_usage(self, usage: LLMUsage) -> LLMUsage:
        self.add(usage)
        await self.commit()
        return usage

    async def count_users(self) -> int:
        result = await self.session.execute(select(func.count(User.id)))
        return result.scalar() or 0

    async def count_active_users(self) -> int:
        result = await self.session.execute(select(func.count(User.id)).filter(User.is_active == True))
        return result.scalar() or 0

    async def count_pro_subscribers(self) -> int:
        result = await self.session.execute(
            select(func.count(UserProfile.id)).filter(UserProfile.subscription_tier == "Pro")
        )
        return result.scalar() or 0

    async def list_users_with_tiers(self) -> list[tuple[User, str | None]]:
        stmt = select(User, UserProfile.subscription_tier).join(UserProfile, isouter=True)
        result = await self.session.execute(stmt)
        return [(row[0], row[1]) for row in result.all()]

    async def get_profile_by_user_uuid(self, user_id: UUID) -> UserProfile | None:
        result = await self.session.execute(select(UserProfile).filter(UserProfile.user_id == user_id))
        return result.scalars().first()
