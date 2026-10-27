#!/usr/bin/env bash
# Quick post-deploy checks — run on the production VM.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

fail=0
check() {
  local label="$1"
  shift
  if "$@"; then
    echo "OK  $label"
  else
    echo "FAIL $label" >&2
    fail=1
  fi
}

check "backend /health" curl -sf http://127.0.0.1:8000/health >/dev/null
check "backend /api/v1/health" curl -sf http://127.0.0.1:8000/api/v1/health >/dev/null
check "frontend :3000" curl -sf -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/ | grep -q '^200$'
check "public site /" curl -sf http://127.0.0.1:3000/ | grep -qi 'pocketfi\|finance'
check "app route /app/login" curl -sf -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/app/login | grep -q '^200$'

if command -v caddy >/dev/null 2>&1 && sudo systemctl is-active --quiet caddy; then
  check "caddy active" true
  check "https pocketfi.in" curl -sf -o /dev/null --max-time 15 https://pocketfi.in/
else
  echo "SKIP HTTPS (Caddy not running)"
fi

VM_IP="$(curl -sf -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip 2>/dev/null || true)"
DNS_IP="$(dig +short pocketfi.in A 2>/dev/null | tail -1 || true)"
if [[ -n "$VM_IP" && -n "$DNS_IP" && "$VM_IP" != "$DNS_IP" ]]; then
  echo "WARN DNS pocketfi.in ($DNS_IP) != VM IP ($VM_IP) — old site may still be served" >&2
  fail=1
fi

exit "$fail"
