from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.core.config import settings
from app.core.database import engine, Base
from app.models.user import DeletedEmail  # noqa: F401 — register model for create_all
from app.api.v1 import auth, admin, ledger, parser, accounts, portfolio, goals, ai_advisor, budget, notifications, feedback, dashboard

# Auto-migrate schema updates for existing tables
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
    for stmt in _MIGRATIONS:
        try:
            with engine.begin() as conn:
                conn.execute(text(stmt))
        except Exception as stmt_err:
            print(f"Auto-migration skipped: {stmt_err}")
except Exception as e:
    print(f"Auto-migration notice: {e}")

# Auto-create all PostgreSQL tables if they don't exist
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Middleware setup
origins = [
    "http://localhost:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "*"
]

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
app.include_router(ai_advisor.router, prefix=settings.API_V1_STR)
app.include_router(budget.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(feedback.router, prefix=settings.API_V1_STR)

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
