from urllib.parse import urlparse

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import NullPool

from app.core.config import settings

# Convert async postgresql driver string to standard sync driver for SQLAlchemy
db_url = settings.DATABASE_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql://", 1)
if db_url.startswith("postgresql+asyncpg://"):
    db_url = db_url.replace("postgresql+asyncpg://", "postgresql://", 1)

parsed = urlparse(db_url)
host = (parsed.hostname or "").lower()
port = parsed.port

# Transaction poolers (common on port 6543) already pool connections — use NullPool
# to avoid double-pooling and prepared-statement issues with PgBouncer-style endpoints.
_use_transaction_pooler = port == 6543
_local_hosts = {"", "localhost", "127.0.0.1", "db"}
_is_local = host in _local_hosts

if "sslmode=" not in db_url and not _is_local and host:
    sep = "&" if "?" in db_url else "?"
    db_url = f"{db_url}{sep}sslmode=require"

if _use_transaction_pooler:
    engine = create_engine(
        db_url,
        poolclass=NullPool,
        connect_args={"connect_timeout": 10},
    )
else:
    connect_args = {"connect_timeout": 10} if not _is_local and host else {}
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
