from fastapi import FastAPI
import os
from fastapi.middleware.cors import CORSMiddleware
from app.routes import auth, transactions, advisor

app = FastAPI(
    title="Quantum Wealth Financial Super-App API",
    description="Fiduciary Private Ledger & AI Diagnostic Service Engine",
    version="1.0.0"
)

# CORS configuration for seamless client integrations
frontend_url = os.getenv("FRONTEND_URL", "http://localhost:3000")
allowed_origins = [
    frontend_url,
    "http://localhost",
    "capacitor://localhost",
    "http://localhost:4200", # Angular default dev port
    "http://localhost:3000"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_origin_regex="https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    from app.database import engine
    from app.models import Base
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        
    from sqlalchemy import text
    for query in [
        "ALTER TABLE users ADD COLUMN is_active BOOLEAN DEFAULT TRUE",
        "ALTER TABLE users ADD COLUMN otp_code VARCHAR(10) NULL",
        "ALTER TABLE users ADD COLUMN otp_expires_at TIMESTAMP WITH TIME ZONE NULL",
        "ALTER TABLE users ADD COLUMN is_admin BOOLEAN DEFAULT FALSE"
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


# Mount Routes
from app.routes import auth, transactions, advisor, categorization_rules, user_profiles, wallet, admin, feedback

app.include_router(auth.router, prefix="/api")
app.include_router(transactions.router, prefix="/api")
app.include_router(advisor.router, prefix="/api")
app.include_router(categorization_rules.router, prefix="/api")
app.include_router(user_profiles.router, prefix="/api")
app.include_router(wallet.router, prefix="/api")
app.include_router(admin.router, prefix="/api/admin")
app.include_router(feedback.router, prefix="/api")

@app.get("/")
def read_root():
    return {
        "status": "Online",
        "service": "Quantum Wealth Financial API Engine",
        "documentation": "/docs"
    }
