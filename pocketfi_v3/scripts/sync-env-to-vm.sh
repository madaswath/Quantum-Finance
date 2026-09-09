#!/usr/bin/env bash
# Upload pocketfi_v3/.env to the production VM (run from Cloud Shell or laptop).
set -euo pipefail

GCP_INSTANCE="${GCP_INSTANCE:-pocket}"
GCP_ZONE="${GCP_ZONE:-asia-south1-c}"
GCP_PROJECT="${GCP_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"
USE_IAP="${USE_IAP:-1}"
REPO_DIR="${REPO_DIR:-}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="${1:-$REPO_ROOT/.env}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing .env at: $ENV_FILE" >&2
  echo "Create it from .env.example or pass a path: ./scripts/sync-env-to-vm.sh /path/to/.env" >&2
  exit 1
fi

REMOTE_BASE="${REPO_DIR:-\$HOME/Quantum-Finance}"
REMOTE_DEST="${GCP_INSTANCE}:${REMOTE_BASE}/pocketfi_v3/.env"

echo "==> Uploading $ENV_FILE to ${REMOTE_DEST}"

SCP=(gcloud compute scp "$ENV_FILE" "$REMOTE_DEST" --zone="$GCP_ZONE")
if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
  SCP+=(--project="$GCP_PROJECT")
fi
if [[ "$USE_IAP" == "1" ]]; then
  SCP+=(--tunnel-through-iap)
fi

"${SCP[@]}"
echo "==> Done. Run ./scripts/deploy-gcp.sh to deploy."
