# PocketFi Database Schema

PocketFi uses a single canonical database contract shared across three artifacts:

```text
SQLAlchemy models (app/models/)
        │
        ├── Alembic migrations (backend/alembic/)  ← authoritative for existing DBs
        │
        └── db/schema.sql                        ← greenfield bootstrap snapshot
```

## Greenfield bootstrap (`schema.sql`)

Use for Docker first init, local empty databases, or disaster recovery:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f db/schema.sql
cd backend && alembic stamp head
```

`schema.sql` is **create-only** (no `DROP TABLE`). It represents the current canonical schema as of the header revision marker.

Regenerate after model changes:

```bash
python db/generate_schema_sql.py
```

Then create a new Alembic revision for incremental changes:

```bash
cd backend
alembic revision --autogenerate -m "describe change"
alembic upgrade head
```

## Existing databases (Alembic)

Alembic is the migration authority for databases that already contain data:

```bash
cd backend
alembic upgrade head
```

If your database was previously maintained by legacy `main.py` startup patches and already matches the current models, you can mark it as migrated without rerunning DDL:

```bash
cd backend
alembic stamp head
```

## Dev reset from models

```bash
python db/reset_db.py
cd backend && alembic stamp head
```

## Schema equivalence check

Validates that `schema.sql` and Alembic produce equivalent schemas:

```bash
python db/validate_schema.py --base-url postgresql://postgres:postgres@localhost:5432/postgres
```

Requires local PostgreSQL + `psql`.

## Legacy compatibility

The initial Alembic revision (`20260905_0001`) includes temporary compatibility steps:

- Renames legacy `snapshots` → `net_worth_snapshots` when needed
- Drops obsolete CHECK constraints from older schema.sql versions

These are safe no-ops on greenfield databases.

## Production safety

- Never use destructive DDL (`DROP TABLE`, `DROP INDEX`) in routine migrations without an explicit backup plan.
- `schema.sql` is for greenfield creation only.
- Alembic revisions move existing databases forward incrementally.
