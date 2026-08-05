import asyncio

from app.database import AsyncSessionLocal, Base, engine
from app.models import User, UserProfile
from app.services.auth_service import get_password_hash
from sqlalchemy import select


async def reset():
    import app.models  # noqa: F401

    async with engine.begin() as conn:
        print("Wiping all existing database tables...")
        try:
            await conn.run_sync(Base.metadata.drop_all)
            await conn.run_sync(Base.metadata.create_all)
            print("Successfully wiped and recreated database tables!")
        except Exception as e:
            print(f"Error recreating tables: {e}")

    async with AsyncSessionLocal() as session:
        print("Seeding new admin user: madaswath@gmail.com...")
        res = await session.execute(select(User).filter(User.email == "madaswath@gmail.com"))
        existing_user = res.scalars().first()

        if not existing_user:
            admin_user = User(
                email="madaswath@gmail.com",
                hashed_password=get_password_hash("madaswath123"),
                is_active=True,
            )
            session.add(admin_user)
            await session.commit()
            await session.refresh(admin_user)

            admin_profile = UserProfile(
                user_id=admin_user.id,
                name="Madaswath Admin",
                subscription_tier="Pro",
                is_premium=True,
                wallet_balance=500.00,
            )
            session.add(admin_profile)
            await session.commit()
            print("Admin user 'madaswath@gmail.com' successfully seeded (Password: madaswath123)!")
        else:
            print("Admin user 'madaswath@gmail.com' already exists.")


if __name__ == "__main__":
    asyncio.run(reset())
