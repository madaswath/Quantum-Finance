from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import settings
from app.api.v1 import auth, admin, ledger, parser, accounts, portfolio, goals, fire, ai_advisor, budget, notifications, feedback, dashboard, billing, account_data, analytics

from sqlalchemy import text
from app.core.database import engine, Base
from app.models.user import DeletedEmail  # noqa: F401 — register model

# Automatic schema bootstrap & migrations on boot
_MIGRATIONS = [
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS dob VARCHAR;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS place VARCHAR;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS occupation VARCHAR;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS organisation VARCHAR;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS monthly_take_home DOUBLE PRECISION DEFAULT 350000.0;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS planned_retirement_age DOUBLE PRECISION DEFAULT 60.0;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS status VARCHAR DEFAULT 'active';",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS password_hash VARCHAR;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS plan_tier VARCHAR DEFAULT 'free';",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS founder_member BOOLEAN DEFAULT FALSE;",
    "ALTER TABLE profiles ADD COLUMN IF NOT EXISTS onboarding_completed_at TIMESTAMPTZ;",
    "ALTER TABLE accounts ADD COLUMN IF NOT EXISTS opening_balance NUMERIC(15, 2) DEFAULT 0.00;",
    "ALTER TABLE accounts ADD COLUMN IF NOT EXISTS balance_as_of DATE;",
    "ALTER TABLE accounts ADD COLUMN IF NOT EXISTS currency VARCHAR DEFAULT 'INR';",
    "ALTER TABLE accounts ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;",
    "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS subcategory TEXT;",
    "ALTER TABLE transactions ADD COLUMN IF NOT EXISTS to_account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;",
    "ALTER TABLE assets ADD COLUMN IF NOT EXISTS interest_rate NUMERIC(5, 2) DEFAULT 0.00;",
    "ALTER TABLE assets ADD COLUMN IF NOT EXISTS start_date DATE;",
    "ALTER TABLE assets ADD COLUMN IF NOT EXISTS accrued_interest NUMERIC(15, 2) DEFAULT 0.00;",
    "ALTER TABLE assets ADD COLUMN IF NOT EXISTS held_in_account_id UUID;",
    "ALTER TABLE recurring_entries ADD COLUMN IF NOT EXISTS account_id UUID;",
    "ALTER TABLE liabilities ADD COLUMN IF NOT EXISTS start_date DATE;",
    "ALTER TABLE liabilities ADD COLUMN IF NOT EXISTS due_date DATE;",
    "ALTER TABLE liabilities ADD COLUMN IF NOT EXISTS first_emi_date DATE;",
    "ALTER TABLE liabilities ADD COLUMN IF NOT EXISTS lender_bank VARCHAR;",
    "ALTER TABLE liabilities ADD COLUMN IF NOT EXISTS loan_account_no VARCHAR;",
    "ALTER TABLE liabilities ADD COLUMN IF NOT EXISTS currency VARCHAR DEFAULT 'INR';",
    "ALTER TABLE assets DROP CONSTRAINT IF EXISTS assets_asset_class_check;",
    "ALTER TABLE liabilities DROP CONSTRAINT IF EXISTS liabilities_liability_type_check;",
    "ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_type_check;",
    "ALTER TABLE profiles DROP CONSTRAINT IF EXISTS profiles_type_check;",
    (
        "CREATE TABLE IF NOT EXISTS deleted_emails ("
        "email VARCHAR PRIMARY KEY, deleted_at TIMESTAMPTZ DEFAULT NOW()"
        ");"
    ),
    (
        "CREATE TABLE IF NOT EXISTS taxonomy_overrides ("
        "id UUID PRIMARY KEY, "
        "user_id VARCHAR NOT NULL, "
        "category_type VARCHAR NOT NULL, "
        "main_key VARCHAR NOT NULL, "
        "subcategory VARCHAR, "
        "operation VARCHAR NOT NULL, "
        "value VARCHAR, "
        "created_at TIMESTAMPTZ DEFAULT NOW()"
        ");"
    ),
]

try:
    with engine.begin() as conn:
        for stmt in _MIGRATIONS:
            conn.execute(text(stmt))
    Base.metadata.create_all(bind=engine)
except Exception as e:
    print(f"Auto-migration notice: {e}")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Middleware setup
# CORS — FRONTEND_URL from .env plus local dev origins
_origins = {
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "https://pocketfi.in",
    "https://www.pocketfi.in",
    "http://pocketfi.in",
    "http://www.pocketfi.in",
}
if settings.FRONTEND_URL:
    _fe = settings.FRONTEND_URL.rstrip("/")
    _origins.add(_fe)
    if _fe.startswith("https://"):
        _origins.add(_fe.replace("https://", "http://", 1))
origins = sorted(_origins)

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Router Registrations
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)
app.include_router(ledger.router, prefix=settings.API_V1_STR)
app.include_router(parser.router, prefix=settings.API_V1_STR)
app.include_router(accounts.router, prefix=settings.API_V1_STR)
app.include_router(portfolio.router, prefix=settings.API_V1_STR)
app.include_router(goals.router, prefix=settings.API_V1_STR)
app.include_router(fire.router, prefix=settings.API_V1_STR)
app.include_router(ai_advisor.router, prefix=settings.API_V1_STR)
app.include_router(budget.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(feedback.router, prefix=settings.API_V1_STR)
app.include_router(billing.router, prefix=settings.API_V1_STR)
app.include_router(account_data.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "app": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "OPERATIONAL",
        "docs": "/docs"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
