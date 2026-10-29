"""Lock the sync driver and the transaction-pooler engine options.

The driver is psycopg2. psycopg 3 would need prepare_threshold=None on a
transaction pooler. These tests never open a connection.
"""

from sqlalchemy import create_engine
from sqlalchemy.pool import NullPool

from app.core.database import prepare_sync_database


def test_session_mode_on_localhost_keeps_a_queue_pool_and_skips_ssl():
    url, kwargs = prepare_sync_database("postgresql://postgres:postgres@localhost:5432/pocketfi_v2")
    assert url.startswith("postgresql+psycopg2://")
    assert "sslmode=" not in url
    assert "poolclass" not in kwargs
    assert kwargs["pool_pre_ping"] is True
    engine = create_engine(url, **kwargs)
    try:
        assert engine.dialect.driver == "psycopg2"
    finally:
        engine.dispose()


def test_transaction_pooler_uses_nullpool_ssl_and_does_not_set_psycopg3_prepare_threshold():
    url, kwargs = prepare_sync_database(
        "postgresql://app.example:secret@pooler.example:6543/postgres"
    )
    assert url.startswith("postgresql+psycopg2://")
    assert "sslmode=require" in url
    assert kwargs["poolclass"] is NullPool
    assert "prepare_threshold" not in kwargs["connect_args"]
    engine = create_engine(url, **kwargs)
    try:
        assert engine.dialect.driver == "psycopg2"
        assert isinstance(engine.pool, NullPool)
    finally:
        engine.dispose()


def test_compose_db_host_is_treated_as_local():
    url, kwargs = prepare_sync_database("postgresql://postgres:postgres@db:5432/pocketfi_v2")
    assert "sslmode=" not in url
    assert "poolclass" not in kwargs
