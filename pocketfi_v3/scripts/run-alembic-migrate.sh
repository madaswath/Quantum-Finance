#!/usr/bin/env bash
# Apply Alembic migrations once per deploy — after Postgres is healthy, before API/worker start.
# Usage (on VM or staging host with .env configured):
#   cd pocketfi_v3 && ./scripts/run-alembic-migrate.sh
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=lib/docker-compose.sh
source "$REPO_ROOT/scripts/lib/docker-compose.sh"

cd "$REPO_ROOT"

if [[ ! -f .env ]]; then
  echo "Missing .env in $REPO_ROOT — set DATABASE_URL before running migrations." >&2
  exit 1
fi

ensure_docker_compose

echo "==> Start PostgreSQL (if not running)"
docker_compose up -d db

echo "==> Wait for PostgreSQL"
ready=0
for _ in $(seq 1 60); do
  if docker_compose exec -T db sh -c 'pg_isready -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-postgres}"' >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 2
done
if [[ "$ready" -ne 1 ]]; then
  echo "ERROR: PostgreSQL did not become ready within 120s." >&2
  docker_compose logs db --tail 50 >&2 || true
  exit 1
fi

echo "==> Alembic upgrade head (single orchestrated run)"
docker_compose run --rm --no-deps \
  --entrypoint "python" \
  backend \
  -m alembic upgrade head

echo "==> Database schema at Alembic head."
