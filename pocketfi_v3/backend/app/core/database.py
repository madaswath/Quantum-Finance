from urllib.parse import urlparse

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base
from sqlalchemy.pool import NullPool

from app.core.config import normalize_sync_database_url, settings

# Sync driver is psycopg2 (see normalize_sync_database_url). psycopg2 does not
# use server-side prepared statements unless code asks for a server-side cursor.
# prepare_threshold is a psycopg 3 / psycopg[binary] option and is intentionally
# absent. Port 6543 is the Supabase transaction pooler: NullPool avoids a second
# pool, and sslmode=require is added for any non-local host.


def prepare_sync_database(db_url: str) -> tuple[str, dict]:
    db_url = normalize_sync_database_url(db_url)
    parsed = urlparse(db_url)
    host = (parsed.hostname or "").lower()
    port = parsed.port
    use_transaction_pooler = port == 6543
    local_hosts = {"", "localhost", "127.0.0.1", "db"}
    is_local = host in local_hosts
    if "sslmode=" not in db_url and not is_local and host:
        sep = "&" if "?" in db_url else "?"
        db_url = f"{db_url}{sep}sslmode=require"
    if use_transaction_pooler:
        return db_url, {
            "poolclass": NullPool,
            "connect_args": {"connect_timeout": 10},
        }
    connect_args = {"connect_timeout": 10} if not is_local and host else {}
    return db_url, {
        "pool_pre_ping": True,
        "pool_size": 10,
        "max_overflow": 20,
        "pool_recycle": 300,
        "connect_args": connect_args,
    }


db_url, _engine_kwargs = prepare_sync_database(settings.DATABASE_URL)
engine = create_engine(db_url, **_engine_kwargs)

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
