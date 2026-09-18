#!/usr/bin/env bash
# Check Clerk env shape and JWKS reachability (does not print secret values).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${1:-$ROOT/.env}"
if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing env file: $ENV_FILE" >&2
  exit 1
fi

# shellcheck disable=SC1090
set -a
source "$ENV_FILE"
set +a

echo "==> Clerk env check ($(basename "$ENV_FILE"))"

check_key() {
  local name=$1 val=$2
  if [[ -z "$val" ]]; then
    echo "  FAIL $name: empty"
    return 1
  fi
  if [[ "$val" == *"REPLACE"* ]] || [[ "$val" == *"CLERK_PUBLISHABLE_KEY="* ]]; then
    echo "  FAIL $name: placeholder or malformed value"
    return 1
  fi
  if [[ "$val" != pk_live_* && "$val" != pk_test_* ]]; then
    echo "  FAIL $name: must start with pk_live_ or pk_test_"
    return 1
  fi
  if [[ ${#val} -lt 40 ]]; then
    echo "  WARN $name: only ${#val} chars (custom-domain keys can be short; if Clerk UI errors, copy full key from API keys)"
  else
    echo "  OK   $name: length ${#val}"
  fi
}

check_key "CLERK_PUBLISHABLE_KEY" "${CLERK_PUBLISHABLE_KEY:-}"
check_key "VITE_CLERK_PUBLISHABLE_KEY" "${VITE_CLERK_PUBLISHABLE_KEY:-}"

if [[ "${CLERK_PUBLISHABLE_KEY:-}" != "${VITE_CLERK_PUBLISHABLE_KEY:-}" ]]; then
  echo "  FAIL VITE_CLERK_PUBLISHABLE_KEY must equal CLERK_PUBLISHABLE_KEY"
else
  echo "  OK   publishable keys match"
fi

if [[ -z "${CLERK_SECRET_KEY:-}" ]]; then
  echo "  FAIL CLERK_SECRET_KEY: empty"
elif [[ "${CLERK_PUBLISHABLE_KEY:-}" == pk_live_* && "${CLERK_SECRET_KEY:-}" != sk_live_* ]]; then
  echo "  FAIL CLERK_SECRET_KEY must be sk_live_* when publishable is pk_live_*"
elif [[ "${CLERK_PUBLISHABLE_KEY:-}" == pk_test_* && "${CLERK_SECRET_KEY:-}" != sk_test_* ]]; then
  echo "  FAIL CLERK_SECRET_KEY must be sk_test_* when publishable is pk_test_*"
else
  echo "  OK   secret key prefix matches publishable"
fi

if [[ -z "${CLERK_ISSUER:-}" ]]; then
  echo "  FAIL CLERK_ISSUER: empty (required for backend JWT verification)"
else
  echo "  OK   CLERK_ISSUER set (${#CLERK_ISSUER} chars)"
  jwks=""
  if [[ -n "${CLERK_JWKS_URL:-}" ]]; then
    jwks="$CLERK_JWKS_URL"
  elif [[ -n "${CLERK_PUBLISHABLE_KEY:-}" ]]; then
    jwks="$(python3 - <<'PY'
import os, base64
pk = os.environ.get("CLERK_PUBLISHABLE_KEY", "")
parts = pk.split("_")
if len(parts) >= 3:
    raw = parts[2]
    padded = raw + "=" * (-len(raw) % 4)
    host = base64.b64decode(padded).decode().rstrip("$")
    print(f"https://{host}/.well-known/jwks.json")
PY
)"
  fi
  if [[ -z "$jwks" ]]; then
    jwks="${CLERK_ISSUER%/}/.well-known/jwks.json"
  fi
  if curl -sf --max-time 8 "$jwks" | head -c 20 >/dev/null; then
    echo "  OK   JWKS reachable (FAPI / issuer)"
  else
    echo "  FAIL JWKS not reachable: $jwks"
    echo "       For clerk.pocketfi.in: verify DNS CNAME + SSL in Clerk Dashboard → Domains"
  fi
fi

echo "==> Done"
