from uuid import UUID

from sqlalchemy import delete, func, select, text

from app.config import settings
from app.models import LLMUsage, SubscriptionPayment, Transaction, User, UserProfile
from app.repositories.base import BaseRepository
from app.schemas.admin_platform import (
    PlatformEconomicsResponse,
    PlatformProvidersResponse,
    ProviderConnectionStatus,
    UserEconomicsRow,
)


class AdminPlatformRepository(BaseRepository):
    USD_TO_INR = 83.0

    async def get_database_size_bytes(self) -> int:
        result = await self.session.execute(text("SELECT pg_database_size(current_database())"))
        return int(result.scalar() or 0)

    async def list_llm_usage_by_user(self) -> dict[UUID, dict]:
        stmt = (
            select(
                LLMUsage.user_id,
                func.count(LLMUsage.id),
                func.coalesce(func.sum(LLMUsage.total_tokens), 0),
                func.coalesce(func.sum(LLMUsage.cost), 0),
            )
            .group_by(LLMUsage.user_id)
        )
        rows = await self.session.execute(stmt)
        return {
            row[0]: {
                "sessions": int(row[1] or 0),
                "tokens": int(row[2] or 0),
                "cost_usd": float(row[3] or 0),
            }
            for row in rows.all()
        }

    async def list_payments_by_user(self) -> dict[UUID, float]:
        stmt = (
            select(
                SubscriptionPayment.user_id,
                func.coalesce(func.sum(SubscriptionPayment.amount), 0),
            )
            .group_by(SubscriptionPayment.user_id)
        )
        rows = await self.session.execute(stmt)
        return {row[0]: float(row[1] or 0) for row in rows.all()}

    async def list_profile_storage_bytes(self) -> dict[UUID, int]:
        stmt = text(
            """
            SELECT user_id,
              COALESCE(pg_column_size(accounts), 0)
              + COALESCE(pg_column_size(goals), 0)
              + COALESCE(pg_column_size(custom_categories), 0)
              + COALESCE(pg_column_size(category_budgets), 0) AS bytes
            FROM user_profiles
            """
        )
        rows = await self.session.execute(stmt)
        return {row[0]: int(row[1] or 0) for row in rows.all()}

    async def reset_user_ledger(self, user_id: UUID) -> User | None:
        user = await self.session.get(User, user_id)
        if not user:
            return None
        profile = await self.session.execute(
            select(UserProfile).filter(UserProfile.user_id == user_id)
        )
        profile_row = profile.scalars().first()
        if profile_row:
            profile_row.accounts = []
            profile_row.goals = []
            profile_row.category_budgets = {}
            profile_row.starting_balances = {}
            self.add(profile_row)

        await self.session.execute(
            delete(Transaction).where(Transaction.user_id == user_id)
        )
        await self.commit()
        return user


class AdminPlatformService:
    def __init__(self, repo: AdminPlatformRepository):
        self.repo = repo

    async def get_platform_economics(self, users_with_tiers: list[tuple]) -> PlatformEconomicsResponse:
        llm_by_user = await self.repo.list_llm_usage_by_user()
        payments_by_user = await self.repo.list_payments_by_user()
        storage_by_user = await self.repo.list_profile_storage_bytes()
        db_bytes = await self.repo.get_database_size_bytes()

        user_rows: list[UserEconomicsRow] = []
        total_tokens = 0
        total_sessions = 0
        total_llm_usd = 0.0
        actual_revenue = sum(payments_by_user.values())

        for user, tier in users_with_tiers:
            usage = llm_by_user.get(user.id, {"sessions": 0, "tokens": 0, "cost_usd": 0.0})
            revenue = payments_by_user.get(user.id, 0.0)
            storage = storage_by_user.get(user.id, 0)
            llm_usd = usage["cost_usd"]
            llm_inr = llm_usd * AdminPlatformRepository.USD_TO_INR

            total_tokens += usage["tokens"]
            total_sessions += usage["sessions"]
            total_llm_usd += llm_usd

            user_rows.append(
                UserEconomicsRow(
                    user_id=user.id,
                    email=user.email,
                    subscription_tier=tier or "Free",
                    ai_sessions=usage["sessions"],
                    total_tokens=usage["tokens"],
                    llm_cost_usd=round(llm_usd, 6),
                    llm_cost_inr=round(llm_inr, 2),
                    revenue_inr=round(revenue, 2),
                    storage_bytes=storage,
                    net_margin_inr=round(revenue - llm_inr, 2),
                )
            )

        pro_users = sum(1 for _, tier in users_with_tiers if tier == "Pro")
        simulated_revenue = pro_users * 299.0
        total_revenue = max(actual_revenue, simulated_revenue)
        total_llm_inr = total_llm_usd * AdminPlatformRepository.USD_TO_INR

        providers = PlatformProvidersResponse(
            groq=ProviderConnectionStatus(
                connected=bool(settings.GROQ_API_KEY),
                source="Internal measurement (PocketFi llm_usages log)",
                message="🟢 LIVE — Request-level LLM token usage & costs measured internally. External Groq billing API connection deferred.",
            ),
            gcp=ProviderConnectionStatus(
                connected=False,
                source="Pending external billing export",
                message="🟡 PENDING — GCP project ID or external billing export API not connected.",
            ),
            supabase=ProviderConnectionStatus(
                connected=True,
                source="PostgreSQL catalog (pg_database_size)",
                message=f"🟢 LIVE (DB Footprint) — Database catalog footprint is {db_bytes:,} bytes. External Supabase cloud billing API deferred.",
            ),
        )

        return PlatformEconomicsResponse(
            total_revenue_inr=round(total_revenue, 2),
            actual_revenue_inr=round(actual_revenue, 2),
            simulated_revenue_inr=round(simulated_revenue, 2),
            total_llm_cost_usd=round(total_llm_usd, 6),
            total_llm_cost_inr=round(total_llm_inr, 2),
            total_tokens=total_tokens,
            total_ai_sessions=total_sessions,
            database_bytes=db_bytes,
            providers=providers,
            users=sorted(user_rows, key=lambda row: row.llm_cost_inr, reverse=True),
        )

    async def reset_user_ledger(self, user_id: UUID) -> User | None:
        return await self.repo.reset_user_ledger(user_id)
