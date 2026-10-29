#!/usr/bin/env bash
set -euo pipefail

if ! command -v pg_isready >/dev/null 2>&1; then
  echo "PostgreSQL client tools not found; skipping database startup."
  exit 0
fi

if ! pg_isready -q 2>/dev/null; then
  sudo service postgresql start
  for _ in $(seq 1 30); do
    if pg_isready -q; then
      break
    fi
    sleep 1
  done
fi

if ! pg_isready -q; then
  echo "PostgreSQL did not become ready."
  exit 1
fi

sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname = 'quantum_wealth'" | grep -q 1 || \
  sudo -u postgres psql -c "CREATE DATABASE quantum_wealth;"
sudo -u postgres psql -c "ALTER USER postgres WITH PASSWORD 'app_production_pass';" 2>/dev/null || true

export DATABASE_URL="${DATABASE_URL:-postgresql+asyncpg://postgres:app_production_pass@localhost:5432/quantum_wealth}"
cd /workspace/backend
.venv/bin/python -c "
import asyncio
from app.database import engine
from app.models import Base

async def main():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

asyncio.run(main())
"
