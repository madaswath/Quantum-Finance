#!/usr/bin/env bash
# Promote CI-built GHCR images to a VM — no docker compose build on the host.
#
# Usage (on UAT or production VM):
#   ./scripts/deploy-tested-images.sh <git-sha> <uat|production>
#
# Requires: .env.uat (UAT) or .env.production (production) → .env,
# and Docker logged in to ghcr.io (or GHCR_TOKEN).
set -euo pipefail

RELEASE_SHA="${1:?RELEASE_SHA (full git commit) required}"
TARGET="${2:?target required: uat or production}"

case "$TARGET" in
  uat|production) ;;
  *)
    echo "ERROR: target must be 'uat' or 'production', got: $TARGET" >&2
    exit 1
    ;;
esac

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
GIT_ROOT="$(cd "$REPO_ROOT/.." && pwd)"
# shellcheck source=lib/docker-compose.sh
source "$REPO_ROOT/scripts/lib/docker-compose.sh"
# shellcheck source=lib/free-port.sh
source "$REPO_ROOT/scripts/lib/free-port.sh"
# shellcheck source=lib/ghcr-images.sh
source "$REPO_ROOT/scripts/lib/ghcr-images.sh"

cd "$GIT_ROOT"
if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "ERROR: $GIT_ROOT is not a git repository." >&2
  exit 1
fi

echo "==> Verify release commit ${RELEASE_SHA}"
git fetch origin --quiet
if ! git cat-file -e "${RELEASE_SHA}^{commit}" 2>/dev/null; then
  echo "ERROR: commit ${RELEASE_SHA} not found after git fetch." >&2
  exit 1
fi

echo "==> Checkout deploy metadata at ${RELEASE_SHA}"
git checkout --force "$RELEASE_SHA"
cd "$REPO_ROOT"

ENV_SOURCE_FILE=".env.production"
if [[ "$TARGET" == "uat" ]]; then
  ENV_SOURCE_FILE=".env.uat"
fi

if [[ -f "$ENV_SOURCE_FILE" ]]; then
  echo "==> Applying ${ENV_SOURCE_FILE} → .env"
  cp "$ENV_SOURCE_FILE" .env
else
  echo "ERROR: missing ${ENV_SOURCE_FILE} in $REPO_ROOT for target '${TARGET}'" >&2
  echo "       Refusing to fall back to another environment file." >&2
  exit 1
fi

ensure_docker_compose
resolve_pocketfi_images "$RELEASE_SHA" "$TARGET"

echo "==> Target: $TARGET"
echo "    backend:  $POCKETFI_BACKEND_IMAGE"
echo "    frontend: $POCKETFI_FRONTEND_IMAGE"
echo "    worker:   same as backend (entrypoint worker.py)"

if [[ -n "${GHCR_TOKEN:-}" ]]; then
  ghcr_user="${GHCR_USER:-${POCKETFI_GHCR_USER:-github-actions}}"
  echo "$GHCR_TOKEN" | docker login ghcr.io -u "$ghcr_user" --password-stdin
fi

echo "==> Pull immutable images (no build)"
export POCKETFI_BACKEND_IMAGE POCKETFI_FRONTEND_IMAGE
docker_compose pull backend worker frontend

echo "==> Stop application containers (database volume preserved)"
docker_compose stop backend worker frontend 2>/dev/null || true
free_listening_port 3000

echo "==> Database migrations (Postgres healthy → Alembic head)"
"$REPO_ROOT/scripts/run-alembic-migrate.sh"

echo "==> Start stack (--no-build)"
docker_compose up -d --no-build --remove-orphans

echo "==> Wait for health checks"
deadline=$((SECONDS + 180))
backend_ok=0
frontend_ok=0
worker_ok=0
while (( SECONDS < deadline )); do
  if curl -sf http://127.0.0.1:8000/health/ready >/dev/null 2>&1; then
    backend_ok=1
  fi
  if curl -sf http://127.0.0.1:3000/health >/dev/null 2>&1; then
    frontend_ok=1
  fi
  if docker_compose ps worker 2>/dev/null | grep -q '(healthy)'; then
    worker_ok=1
  elif docker_compose exec -T worker python scripts/worker_healthcheck.py >/dev/null 2>&1; then
    worker_ok=1
  fi
  if [[ "$backend_ok" -eq 1 && "$frontend_ok" -eq 1 && "$worker_ok" -eq 1 ]]; then
    break
  fi
  sleep 3
done

fail=0
if [[ "$backend_ok" -ne 1 ]]; then
  echo "FAIL backend /health/ready" >&2
  fail=1
fi
if [[ "$frontend_ok" -ne 1 ]]; then
  echo "FAIL frontend /health" >&2
  fail=1
fi
if [[ "$worker_ok" -ne 1 ]]; then
  echo "FAIL worker healthcheck" >&2
  fail=1
fi

curl -sf http://127.0.0.1:8000/health >/dev/null || { echo "FAIL /health" >&2; fail=1; }
curl -sf http://127.0.0.1:8000/api/v1/health >/dev/null || { echo "FAIL /api/v1/health" >&2; fail=1; }
curl -sf -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/app/login | grep -q '^200$' || {
  echo "FAIL /app/login" >&2
  fail=1
}

PUBLIC_HOST="pocketfi.in"
if [[ "$TARGET" == "uat" ]]; then
  PUBLIC_HOST="uat.pocketfi.in"
fi
if command -v caddy >/dev/null 2>&1 && sudo systemctl is-active --quiet caddy 2>/dev/null; then
  if curl -sf -o /dev/null --max-time 20 "https://${PUBLIC_HOST}/" 2>/dev/null; then
    echo "OK  https://${PUBLIC_HOST}/"
  else
    echo "WARN https://${PUBLIC_HOST}/ not reachable (DNS/TLS may still be propagating)" >&2
  fi
fi

echo "==> Alembic revision"
docker_compose run --rm --no-deps --entrypoint "python" backend -m alembic current || true

echo "==> Image digests"
docker image inspect --format '{{.RepoDigests}}' "$POCKETFI_BACKEND_IMAGE" 2>/dev/null || true
docker image inspect --format '{{.RepoDigests}}' "$POCKETFI_FRONTEND_IMAGE" 2>/dev/null || true

docker_compose ps

if [[ "$fail" -ne 0 ]]; then
  echo "ERROR: deploy verification failed for ${RELEASE_SHA} (${TARGET})" >&2
  exit 1
fi

echo "==> Deploy succeeded: ${TARGET} @ ${RELEASE_SHA}"
