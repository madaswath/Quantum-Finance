#!/usr/bin/env bash
set -euo pipefail

BASE="${1:-http://localhost:3000}"
API="${POCKETFI_API_URL:-${BASE%/}/api/v1}"

echo "== PocketFi public smoke: BASE=$BASE API=$API"

curl -sf "${BASE}/health" >/dev/null && echo "OK  frontend /health"

if curl -sf "http://127.0.0.1:8000/health/live" >/dev/null 2>&1; then
  curl -sf "http://127.0.0.1:8000/health/ready" | head -c 200
  echo ""
  echo "OK  backend ready (localhost:8000)"
else
  curl -sf "${API%/}/../health/live" >/dev/null 2>&1 || curl -sf "${BASE%/}/api/v1/health" >/dev/null
  echo "OK  API liveness (via proxy)"
fi

echo "Smoke complete."
