#!/usr/bin/env bash
# Upload a local env file to a VM (legacy / bootstrap).
# CI deploy uses deploy-tested-images.sh → Secret Manager pocketfi-uat-env | pocketfi-production-env.
# Prefer updating secrets in GCP; use this only when seeding a VM before secrets exist.
# DEPLOY_TARGET=uat selects ~/.pocketfi-secrets/.env.uat; production selects .env.production there.
# Override the directory with POCKETFI_SECRETS_DIR. Do not read these files from the repo.
set -euo pipefail

DEPLOY_TARGET="${DEPLOY_TARGET:-production}"
GCP_INSTANCE="${GCP_INSTANCE:-pocket}"
GCP_ZONE="${GCP_ZONE:-asia-south1-c}"
GCP_PROJECT="${GCP_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"
USE_IAP="${USE_IAP:-1}"
REPO_DIR="${REPO_DIR:-}"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

case "$DEPLOY_TARGET" in
  uat)
    DEFAULT_ENV_FILE="${POCKETFI_SECRETS_DIR:-$HOME/.pocketfi-secrets}/.env.uat"
    REMOTE_ENV_NAME=".env.uat"
    ;;
  production)
    DEFAULT_ENV_FILE="${POCKETFI_SECRETS_DIR:-$HOME/.pocketfi-secrets}/.env.production"
    REMOTE_ENV_NAME=".env.production"
    ;;
  *)
    echo "DEPLOY_TARGET must be 'uat' or 'production', got: $DEPLOY_TARGET" >&2
    exit 1
    ;;
esac

if [[ -n "${1:-}" ]]; then
  ENV_FILE="$1"
else
  ENV_FILE="$DEFAULT_ENV_FILE"
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "Missing env file at: $ENV_FILE" >&2
  echo "Create $(basename "$DEFAULT_ENV_FILE") from its safe example, or pass a path:" >&2
  echo "  DEPLOY_TARGET=$DEPLOY_TARGET ./scripts/sync-env-to-vm.sh /path/to/$(basename "$DEFAULT_ENV_FILE")" >&2
  exit 1
fi

# gcloud compute scp does not expand $HOME on the remote; use ~ (same as deploy-gcp.sh).
if [[ -n "$REPO_DIR" ]]; then
  REMOTE_BASE="$REPO_DIR"
else
  REMOTE_BASE="~/Quantum-Finance"
fi
REMOTE_POCKETFI="${REMOTE_BASE}/pocketfi_v3"
REMOTE_ENV="${GCP_INSTANCE}:${REMOTE_POCKETFI}/${REMOTE_ENV_NAME}"

echo "==> Uploading $ENV_FILE to ${REMOTE_ENV}"

SSH=(gcloud compute ssh "$GCP_INSTANCE" --zone="$GCP_ZONE")
if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
  SSH+=(--project="$GCP_PROJECT")
fi
if [[ "$USE_IAP" == "1" ]]; then
  SSH+=(--tunnel-through-iap)
fi
SSH+=(--)
echo "==> Ensuring ${REMOTE_POCKETFI} exists on VM"
"${SSH[@]}" "mkdir -p ${REMOTE_POCKETFI}"

SCP=(gcloud compute scp "$ENV_FILE" "$REMOTE_ENV" --zone="$GCP_ZONE")
if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
  SCP+=(--project="$GCP_PROJECT")
fi
if [[ "$USE_IAP" == "1" ]]; then
  SCP+=(--tunnel-through-iap)
fi

"${SCP[@]}"

echo "==> Copying ${REMOTE_ENV_NAME} → .env on VM"
"${SSH[@]}" "cd ${REMOTE_POCKETFI} && cp ${REMOTE_ENV_NAME} .env"

echo "==> Done. Run ./scripts/deploy-gcp.sh to deploy."
