from sqlalchemy.ext.asyncio import AsyncSession


class BaseRepository:
    def __init__(self, session: AsyncSession):
        self.session = session

    async def commit(self) -> None:
        await self.session.commit()

    async def refresh(self, instance) -> None:
        await self.session.refresh(instance)

    async def flush(self) -> None:
        await self.session.flush()

    def add(self, instance) -> None:
        self.session.add(instance)
