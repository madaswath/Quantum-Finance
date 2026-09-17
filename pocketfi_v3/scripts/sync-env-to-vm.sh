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

if [[ -n "${1:-}" ]]; then
  ENV_FILE="$1"
elif [[ -f "$REPO_ROOT/.env.production" ]]; then
  ENV_FILE="$REPO_ROOT/.env.production"
else
  ENV_FILE="$REPO_ROOT/.env"
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing env file at: $ENV_FILE" >&2
  echo "Create .env.production from .env.production.example, or pass a path:" >&2
  echo "  ./scripts/sync-env-to-vm.sh /path/to/.env.production" >&2
  exit 1
fi

REMOTE_BASE="${REPO_DIR:-\$HOME/Quantum-Finance}"
REMOTE_PROD="${GCP_INSTANCE}:${REMOTE_BASE}/pocketfi_v3/.env.production"

echo "==> Uploading $ENV_FILE to ${REMOTE_PROD}"

SCP=(gcloud compute scp "$ENV_FILE" "$REMOTE_PROD" --zone="$GCP_ZONE")
if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
  SCP+=(--project="$GCP_PROJECT")
fi
if [[ "$USE_IAP" == "1" ]]; then
  SCP+=(--tunnel-through-iap)
fi

"${SCP[@]}"

echo "==> Copying .env.production → .env on VM"
SSH=(gcloud compute ssh "$GCP_INSTANCE" --zone="$GCP_ZONE")
if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
  SSH+=(--project="$GCP_PROJECT")
fi
if [[ "$USE_IAP" == "1" ]]; then
  SSH+=(--tunnel-through-iap)
fi
SSH+=(--)
"${SSH[@]}" "cd ${REMOTE_BASE}/pocketfi_v3 && cp .env.production .env"

echo "==> Done. Run ./scripts/deploy-gcp.sh to deploy."
