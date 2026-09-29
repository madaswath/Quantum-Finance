#!/usr/bin/env python3
"""Compare schemas produced by schema.sql vs Alembic migrations."""

from __future__ import annotations

import argparse
import os
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

from sqlalchemy import MetaData, create_engine, inspect, text


BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backend"))
SCHEMA_SQL = os.path.join(os.path.dirname(__file__), "schema.sql")


@dataclass
class ColumnSig:
    name: str
    type: str
    nullable: bool
    default: str | None


@dataclass
class ForeignKeySig:
    constrained_columns: tuple[str, ...]
    referred_table: str
    referred_columns: tuple[str, ...]
    options: frozenset[tuple[str, str]]


@dataclass
class TableSig:
    columns: tuple[ColumnSig, ...]
    primary_key: tuple[str, ...]
    foreign_keys: tuple[ForeignKeySig, ...]
    unique_constraints: tuple[tuple[str, ...], ...]
    indexes: tuple[tuple[str, ...], ...]


def normalize_db_url(db_url: str) -> str:
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)
    return db_url


def normalize_sqlalchemy_url(db_url: str) -> str:
    db_url = normalize_db_url(db_url)
    if db_url.startswith("postgresql://") and "+psycopg2" not in db_url:
        db_url = db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
    return db_url


def admin_url_for(db_url: str) -> str:
    parsed = urlparse(db_url)
    db_name = (parsed.path or "/").lstrip("/")
    return db_url.replace(f"/{db_name}", "/postgres", 1)


def create_database(db_url: str) -> None:
    parsed = urlparse(db_url)
    db_name = (parsed.path or "/").lstrip("/")
    admin_engine = create_engine(normalize_sqlalchemy_url(admin_url_for(db_url)), isolation_level="AUTOCOMMIT")
    with admin_engine.connect() as conn:
        conn.execute(text(f'DROP DATABASE IF EXISTS "{db_name}"'))
        conn.execute(text(f'CREATE DATABASE "{db_name}"'))


def apply_schema_sql(db_url: str) -> None:
    env = os.environ.copy()
    env["PGPASSWORD"] = urlparse(db_url).password or ""
    subprocess.run(
        ["psql", db_url, "-v", "ON_ERROR_STOP=1", "-f", SCHEMA_SQL],
        check=True,
        env=env,
    )


def apply_alembic(db_url: str) -> None:
    env = os.environ.copy()
    env["DATABASE_URL"] = db_url
    subprocess.run(
        [sys.executable, "-m", "alembic", "upgrade", "head"],
        cwd=BACKEND_DIR,
        check=True,
        env=env,
    )


def table_signature(engine, table_name: str) -> TableSig:
    inspector = inspect(engine)
    columns = []
    for col in inspector.get_columns(table_name):
        default = col.get("default")
        default_str = str(default) if default is not None else None
        columns.append(
            ColumnSig(
                name=col["name"],
                type=str(col["type"]),
                nullable=bool(col.get("nullable", True)),
                default=default_str,
            )
        )
    columns.sort(key=lambda c: c.name)

    pk = tuple(inspector.get_pk_constraint(table_name).get("constrained_columns") or ())

    foreign_keys = []
    for fk in inspector.get_foreign_keys(table_name):
        options = frozenset((k, str(v)) for k, v in (fk.get("options") or {}).items())
        foreign_keys.append(
            ForeignKeySig(
                constrained_columns=tuple(fk.get("constrained_columns") or ()),
                referred_table=fk.get("referred_table") or "",
                referred_columns=tuple(fk.get("referred_columns") or ()),
                options=options,
            )
        )
    foreign_keys.sort(key=lambda fk: (fk.constrained_columns, fk.referred_table))

    uniques = tuple(
        sorted(tuple(u.get("column_names") or ()) for u in inspector.get_unique_constraints(table_name))
    )
    indexes = tuple(
        sorted(
            tuple(idx.get("column_names") or ())
            for idx in inspector.get_indexes(table_name)
            if not idx.get("unique")
        )
    )

    return TableSig(
        columns=tuple(columns),
        primary_key=pk,
        foreign_keys=tuple(foreign_keys),
        unique_constraints=uniques,
        indexes=indexes,
    )


def full_signature(engine) -> dict[str, TableSig]:
    inspector = inspect(engine)
    tables = [
        name
        for name in inspector.get_table_names()
        if name not in {"alembic_version"}
    ]
    return {name: table_signature(engine, name) for name in sorted(tables)}


def compare_signatures(left: dict[str, TableSig], right: dict[str, TableSig], left_name: str, right_name: str) -> list[str]:
    errors: list[str] = []
    left_tables = set(left)
    right_tables = set(right)

    for missing in sorted(left_tables - right_tables):
        errors.append(f"Missing table in {right_name}: {missing}")
    for extra in sorted(right_tables - left_tables):
        errors.append(f"Extra table in {right_name}: {extra}")

    for table in sorted(left_tables & right_tables):
        lsig = left[table]
        rsig = right[table]

        lcols = {c.name: c for c in lsig.columns}
        rcols = {c.name: c for c in rsig.columns}
        for col in sorted(set(lcols) - set(rcols)):
            errors.append(f"{table}: missing column in {right_name}: {col}")
        for col in sorted(set(rcols) - set(lcols)):
            errors.append(f"{table}: extra column in {right_name}: {col}")
        for col in sorted(set(lcols) & set(rcols)):
            lc, rc = lcols[col], rcols[col]
            if lc.type.split("(")[0] != rc.type.split("(")[0]:
                errors.append(f"{table}.{col}: type mismatch ({left_name}={lc.type}, {right_name}={rc.type})")
            if lc.nullable != rc.nullable:
                errors.append(
                    f"{table}.{col}: nullability mismatch ({left_name}={lc.nullable}, {right_name}={rc.nullable})"
                )

        if lsig.primary_key != rsig.primary_key:
            errors.append(f"{table}: primary key mismatch ({left_name}={lsig.primary_key}, {right_name}={rsig.primary_key})")

        if lsig.foreign_keys != rsig.foreign_keys:
            errors.append(f"{table}: foreign key mismatch between {left_name} and {right_name}")

        if lsig.unique_constraints != rsig.unique_constraints:
            errors.append(f"{table}: unique constraint mismatch between {left_name} and {right_name}")

        if lsig.indexes != rsig.indexes:
            errors.append(f"{table}: index mismatch between {left_name} and {right_name}")

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate schema.sql vs Alembic equivalence")
    parser.add_argument(
        "--base-url",
        default=os.environ.get("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/postgres"),
        help="PostgreSQL admin/base connection URL",
    )
    args = parser.parse_args()

    base_url = normalize_db_url(args.base_url)
    parsed = urlparse(base_url)
    host = parsed.hostname or "localhost"
    port = parsed.port or 5432
    user = parsed.username or "postgres"
    password = parsed.password or "postgres"

    schema_db = f"{(parsed.path or '/postgres').lstrip('/')}_schema_sql"
    alembic_db = f"{(parsed.path or '/postgres').lstrip('/')}_alembic"

    schema_url = f"postgresql://{user}:{password}@{host}:{port}/{schema_db}"
    alembic_url = f"postgresql://{user}:{password}@{host}:{port}/{alembic_db}"

    print("Creating temporary databases...")
    create_database(schema_url)
    create_database(alembic_url)

    print("Applying schema.sql...")
    apply_schema_sql(schema_url)

    print("Applying Alembic migrations...")
    apply_alembic(alembic_url)

    schema_engine = create_engine(normalize_sqlalchemy_url(schema_url))
    alembic_engine = create_engine(normalize_sqlalchemy_url(alembic_url))

    print("Comparing schemas...")
    schema_sig = full_signature(schema_engine)
    alembic_sig = full_signature(alembic_engine)

    errors = compare_signatures(schema_sig, alembic_sig, "schema.sql", "alembic")
    if errors:
        print("Schema drift detected:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print(f"OK: {len(schema_sig)} tables are equivalent between schema.sql and Alembic.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
