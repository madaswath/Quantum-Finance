import os
import sys
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool
from fastapi.testclient import TestClient

# Ensure backend root is on sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import app.models  # noqa: F401 - Register all models with Base.metadata
from app.core.database import Base, get_db
from main import app

# Shared In-Memory SQLite Engine with cache=shared & StaticPool so data persists across session closes
test_engine = create_engine(
    "sqlite:///file:pocketfitestdb?mode=memory&cache=shared&uri=true",
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
Base.metadata.create_all(bind=test_engine)
TestSessionLocal = sessionmaker(bind=test_engine, autoflush=False, autocommit=False)


def get_test_db():
    db = TestSessionLocal()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = get_test_db


@pytest.fixture(autouse=True)
def ensure_db_schema():
    Base.metadata.create_all(bind=test_engine)
    app.dependency_overrides[get_db] = get_test_db
    yield
