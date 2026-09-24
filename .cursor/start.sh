#!/usr/bin/env bash
# PocketFi v3 — Cloud Agent per-boot start (idempotent).
# Reconciles the local Postgres service and ensures the DB exists and is migrated.
# App servers themselves run as tmux terminals (see environment.json).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$REPO_ROOT/pocketfi_v3/backend"

echo "==> Ensuring Postgres cluster is running"
sudo pg_ctlcluster 16 main start 2>/dev/null || true
for _ in $(seq 1 30); do
  if sudo -u postgres pg_isready -q; then break; fi
  sleep 1
done

echo "==> Ensuring database and migrations are up to date"
sudo -u postgres psql -tc "SELECT 1 FROM pg_database WHERE datname='pocketfi_v3'" | grep -q 1 \
  || sudo -u postgres psql -c "CREATE DATABASE pocketfi_v3;" >/dev/null
if [ -d "$BACKEND_DIR/.venv" ]; then
  # shellcheck disable=SC1091
  source "$BACKEND_DIR/.venv/bin/activate"
  ( cd "$BACKEND_DIR" && python -m alembic upgrade head ) || true
fi

echo "==> Start reconciliation complete."
