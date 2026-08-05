from uuid import UUID

from sqlalchemy import func, select

from app.models import SupportTicket, User
from app.repositories.base import BaseRepository


class SupportRepository(BaseRepository):
    async def create_ticket(self, ticket: SupportTicket) -> SupportTicket:
        self.add(ticket)
        await self.commit()
        await self.refresh(ticket)
        return ticket

    async def list_by_user(self, user_id) -> list[SupportTicket]:
        result = await self.session.execute(
            select(SupportTicket)
            .filter(SupportTicket.user_id == user_id)
            .order_by(SupportTicket.created_at.desc())
        )
        return result.scalars().all()

    async def get_by_id(self, ticket_id: UUID) -> SupportTicket | None:
        result = await self.session.execute(select(SupportTicket).filter(SupportTicket.id == ticket_id))
        return result.scalars().first()

    async def save_ticket(self, ticket: SupportTicket) -> SupportTicket:
        self.add(ticket)
        await self.commit()
        return ticket

    async def count_all(self) -> int:
        result = await self.session.execute(select(func.count(SupportTicket.id)))
        return result.scalar() or 0

    async def list_all_with_user_email(self) -> list[tuple[SupportTicket, str | None]]:
        stmt = select(SupportTicket, User.email).join(User, isouter=True)
        result = await self.session.execute(stmt)
        return [(row[0], row[1]) for row in result.all()]
