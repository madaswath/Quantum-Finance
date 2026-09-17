#!/usr/bin/env bash
# ==============================================================================
# PocketFi v3 — Production Instant Rollback Script
# ==============================================================================
# Reverts Caddy reverse proxy upstream to the previous known-good release slot.
# ==============================================================================
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO_ROOT"

LOCK_FILE="/tmp/pocketfi_deploy.lock"
SLOT_STATE_FILE="/tmp/pocketfi_active_slot"
DEPLOY_LOG="$REPO_ROOT/deployments.log"

exec 200>"$LOCK_FILE"
if ! flock -n 200; then
  echo "❌ ROLLBACK LOCKED: A deployment or rollback operation is currently in progress." >&2
  exit 1
fi

echo "=================================================================="
echo "⏪ PocketFi v3 — Executing Production Instant Rollback"
echo "=================================================================="
echo "Timestamp: $(date -u +"%Y-%m-%dT%H:%M:%SZ")"

# 1. Determine Current Active Slot
CURRENT_SLOT="green"
if [[ -f "$SLOT_STATE_FILE" ]]; then
  CURRENT_SLOT="$(cat "$SLOT_STATE_FILE")"
fi

if [[ "$CURRENT_SLOT" == "green" ]]; then
  ROLLBACK_SLOT="blue"
  ROLLBACK_PORT=3001
else
  ROLLBACK_SLOT="green"
  ROLLBACK_PORT=3002
fi

echo "==> Rolling back from '$CURRENT_SLOT' to previous known-good slot '$ROLLBACK_SLOT' (Port :$ROLLBACK_PORT)..."

# 2. Switch Caddy Reverse Proxy
if command -v caddy >/dev/null 2>&1; then
  sudo sed -i "s/reverse_proxy 127.0.0.1:.*/reverse_proxy 127.0.0.1:${ROLLBACK_PORT}/" /etc/caddy/Caddyfile 2>/dev/null || true
  sudo systemctl reload caddy || sudo systemctl restart caddy
  echo "    Caddy reverse proxy reloaded."
fi

# 3. Update Slot State & Log Rollback
echo "$ROLLBACK_SLOT" > "$SLOT_STATE_FILE"
echo "[$(date -u +"%Y-%m-%dT%H:%M:%SZ")] ROLLBACK_EXECUTED from=$CURRENT_SLOT to=$ROLLBACK_SLOT" >> "$DEPLOY_LOG"

echo "=================================================================="
echo "✅ ROLLBACK COMPLETE: Traffic reverted to slot '$ROLLBACK_SLOT'."
echo "=================================================================="
