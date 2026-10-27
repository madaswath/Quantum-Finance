"""Fail CI when a new user_id table is missing from the DPDP erasure registry."""

import app.models  # noqa: F401 — register every table on Base.metadata
from app.core.database import Base
from app.services.erasure_service import EXEMPTED_USER_TABLES, REGISTERED_ERASURE_TABLES


def test_all_user_id_tables_covered_in_erasure():
    discovered = {
        name
        for name, table in Base.metadata.tables.items()
        if "user_id" in table.columns
    }
    uncovered = discovered - REGISTERED_ERASURE_TABLES - EXEMPTED_USER_TABLES
    assert not uncovered, (
        f"DPDP compliance failure: tables carrying user_id missing from erasure: {sorted(uncovered)}"
    )
    unknown = REGISTERED_ERASURE_TABLES - discovered
    assert not unknown, f"Erasure registry names tables that do not exist: {sorted(unknown)}"
    overlap = REGISTERED_ERASURE_TABLES & EXEMPTED_USER_TABLES
    assert not overlap, f"A table cannot be both erased and exempt: {sorted(overlap)}"
