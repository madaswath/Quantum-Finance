#!/usr/bin/env bash
# Deploy PocketFi v3 to a GCP Compute Engine VM.
#
# From Cloud Shell (recommended — uses gcloud + IAP, not public SSH):
#   export GCP_INSTANCE=pocket
#   export GCP_ZONE=asia-south1-c
#   ./scripts/deploy-gcp.sh
#
# Direct SSH (only if VM firewall allows tcp:22 from your IP):
#   export GCP_HOST=8.234.71.117
#   export GCP_USER=madaswath
#   USE_IAP=0 ./scripts/deploy-gcp.sh

set -euo pipefail

GCP_INSTANCE="${GCP_INSTANCE:-pocket}"
GCP_ZONE="${GCP_ZONE:-asia-south1-c}"
GCP_HOST="${GCP_HOST:-}"
GCP_USER="${GCP_USER:-$USER}"
BRANCH="${BRANCH:-pocketfi_v3}"
REPO_DIR="${REPO_DIR:-~/Quantum-Finance}"
SSH_KEY="${SSH_KEY:-}"
GCP_PROJECT="${GCP_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"
USE_IAP="${USE_IAP:-1}"

REMOTE_SCRIPT=$(cat <<EOF
set -euo pipefail
REPO_DIR="${REPO_DIR}"
BRANCH="${BRANCH}"
if [[ ! -d \${REPO_DIR}/.git ]]; then
  git clone https://github.com/madaswath/Quantum-Finance.git "\${REPO_DIR}"
fi
cd "\${REPO_DIR}"
git fetch origin
git checkout "\${BRANCH}"
git pull origin "\${BRANCH}"
cd pocketfi_v3
if [[ ! -f .env ]]; then
  echo "Missing pocketfi_v3/.env on VM. Copy from .env.example and fill secrets."
  exit 1
fi
chmod +x deploy/host-setup-debian.sh scripts/redeploy-fresh.sh scripts/verify-deploy.sh 2>/dev/null || true
if ! command -v caddy >/dev/null 2>&1; then
  sudo ./deploy/host-setup-debian.sh
fi
./scripts/redeploy-fresh.sh
EOF
)

run_remote() {
  if [[ $# -eq 0 ]]; then
    bash -s <<< "$REMOTE_SCRIPT"
  else
    "$@" bash -s <<< "$REMOTE_SCRIPT"
  fi
}

if command -v gcloud >/dev/null 2>&1 && [[ -n "$GCP_INSTANCE" && -z "$GCP_HOST" ]]; then
  echo "==> Deploying branch ${BRANCH} via gcloud compute ssh ${GCP_INSTANCE} (${GCP_ZONE})"
  GCLOUD=(gcloud compute ssh "$GCP_INSTANCE" --zone="$GCP_ZONE")
  if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
    GCLOUD+=(--project="$GCP_PROJECT")
  fi
  if [[ "$USE_IAP" == "1" ]]; then
    GCLOUD+=(--tunnel-through-iap)
  fi
  GCLOUD+=(--)
  run_remote "${GCLOUD[@]}"
elif [[ -n "$GCP_HOST" ]]; then
  echo "==> Deploying branch ${BRANCH} to ${GCP_USER}@${GCP_HOST} (direct SSH)"
  SSH_OPTS=()
  if [[ -n "$SSH_KEY" ]]; then
    SSH_OPTS+=(-i "$SSH_KEY")
  fi
  run_remote ssh "${SSH_OPTS[@]}" "${GCP_USER}@${GCP_HOST}"
else
  echo "Set GCP_INSTANCE + GCP_ZONE (Cloud Shell) or GCP_HOST (direct SSH)." >&2
  exit 1
fi

echo "==> Done. Production: https://pocketfi.in"
