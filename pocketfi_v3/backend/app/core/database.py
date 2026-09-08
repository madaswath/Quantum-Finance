from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import NullPool
from app.core.config import settings

# Convert async postgresql driver string to standard sync driver for SQLAlchemy
db_url = settings.DATABASE_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql://", 1)
if db_url.startswith("postgresql+asyncpg://"):
    db_url = db_url.replace("postgresql+asyncpg://", "postgresql://", 1)

# Supabase transaction pooler (port 6543) already pools connections — use NullPool
# to avoid double-pooling and prepared-statement issues with PgBouncer.
_use_supabase_pooler = "pooler.supabase.com" in db_url and ":6543" in db_url
_is_supabase_direct = ".supabase.co" in db_url and not _use_supabase_pooler

if "sslmode=" not in db_url and (_use_supabase_pooler or _is_supabase_direct):
    sep = "&" if "?" in db_url else "?"
    db_url = f"{db_url}{sep}sslmode=require"

if _use_supabase_pooler:
    engine = create_engine(
        db_url,
        poolclass=NullPool,
        connect_args={"connect_timeout": 10},
    )
else:
    connect_args = {"connect_timeout": 10} if _is_supabase_direct else {}
    engine = create_engine(
        db_url,
        pool_pre_ping=True,
        pool_size=10,
        max_overflow=20,
        pool_recycle=300,
        connect_args=connect_args,
    )

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()

