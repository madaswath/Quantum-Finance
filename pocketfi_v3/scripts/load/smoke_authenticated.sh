#!/usr/bin/env bash
set -euo pipefail

BASE="${POCKETFI_BASE_URL:-http://localhost:3000}"
API="${POCKETFI_API_URL:-${BASE%/}/api/v1}"

if [[ -z "${POCKETFI_SESSION_COOKIE:-}" ]]; then
  echo "Set POCKETFI_SESSION_COOKIE (HttpOnly session from browser devtools) to run authenticated smoke."
  exit 1
fi

echo "== Authenticated smoke: $API"

curl -sf -H "Cookie: ${POCKETFI_SESSION_COOKIE}" \
  "${API}/ledger/transactions?limit=5" | head -c 400
echo ""
echo "OK  ledger read"
