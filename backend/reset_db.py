import asyncio
import os
from app.database import engine, AsyncSessionLocal
from app.models import Base, User, UserProfile
from app.routes.auth import get_password_hash
from sqlalchemy import text

async def reset():
    # 1. Truncate/Drop all tables cleanly
    async with engine.begin() as conn:
        print("Wiping all existing database tables...")
        try:
            # We drop all tables to clear all old structures and data
            await conn.run_sync(Base.metadata.drop_all)
            await conn.run_sync(Base.metadata.create_all)
            print("Successfully wiped and recreated database tables!")
        except Exception as e:
            print(f"Error recreating tables: {e}")
            
    # 2. Run schema column migrations
    print("Applying custom startup migrations...")
    from sqlalchemy import text
    # Run user column migrations in separate transactions
    for query in [
        "ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT TRUE",
        "ALTER TABLE users ADD COLUMN otp_code VARCHAR(10) NULL",
        "ALTER TABLE users ADD COLUMN otp_expires_at TIMESTAMP WITH TIME ZONE NULL"
    ]:
        try:
            async with engine.begin() as conn:
                await conn.execute(text(query))
        except Exception:
            pass

    # Run user_profiles column migrations in separate transactions
    columns_to_add = [
        ("subscription_tier", "VARCHAR(50) DEFAULT 'Free'"),
        ("wallet_balance", "NUMERIC(12, 2) DEFAULT 0.00"),
        ("current_theme", "VARCHAR(50) DEFAULT 'cyberpunk-slate'"),
        ("layout_density", "VARCHAR(20) DEFAULT 'cozy'"),
        ("current_language", "VARCHAR(10) DEFAULT 'en'"),
        ("category_budgets", "JSON NULL"),
        ("starting_balances", "JSON NULL"),
        ("accounts", "JSON NULL"),
        ("is_onboarded", "BOOLEAN DEFAULT FALSE"),
        ("custom_categories", "JSON NULL")
    ]
    for col, col_type in columns_to_add:
        try:
            async with engine.begin() as conn:
                await conn.execute(text(f"ALTER TABLE user_profiles ADD COLUMN {col} {col_type}"))
        except Exception:
            pass

    # 3. Seed the single admin user: madaswath@gmail.com
    async with AsyncSessionLocal() as session:
        print("Seeding new admin user: madaswath@gmail.com...")
        # Check if user already exists (safety fallback)
        from sqlalchemy import select
        res = await session.execute(select(User).filter(User.email == "madaswath@gmail.com"))
        existing_user = res.scalars().first()
        
        if not existing_user:
            admin_user = User(
                email="madaswath@gmail.com",
                hashed_password=get_password_hash("madaswath123"),
                is_active=True
            )
            session.add(admin_user)
            await session.commit()
            await session.refresh(admin_user)
            
            admin_profile = UserProfile(
                user_id=admin_user.id,
                name="Madaswath Admin",
                subscription_tier="Pro",
                is_premium=True,
                wallet_balance=500.00
            )
            session.add(admin_profile)
            await session.commit()
            print("Admin user 'madaswath@gmail.com' successfully seeded (Password: madaswath123)!")
        else:
            print("Admin user 'madaswath@gmail.com' already exists.")

if __name__ == "__main__":
    asyncio.run(reset())
