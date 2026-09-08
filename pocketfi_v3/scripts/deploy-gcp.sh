#!/usr/bin/env bash
# Deploy PocketFi v2 to a GCP Compute Engine VM via SSH.
# Usage:
#   export GCP_HOST=34.x.x.x
#   export GCP_USER=ubuntu          # optional
#   export BRANCH=feature/pocketfi-v2
#   ./scripts/deploy-gcp.sh

set -euo pipefail

GCP_HOST="${GCP_HOST:?Set GCP_HOST to your VM external IP (e.g. 8.234.71.117)}"
GCP_USER="${GCP_USER:-$USER}"
BRANCH="${BRANCH:-feature/pocketfi-v2}"
REPO_DIR="${REPO_DIR:-~/Quantum-Finance}"
SSH_KEY="${SSH_KEY:-}"

SSH_OPTS=()
if [[ -n "$SSH_KEY" ]]; then
  SSH_OPTS+=(-i "$SSH_KEY")
fi

echo "==> Deploying branch ${BRANCH} to ${GCP_USER}@${GCP_HOST}"

ssh "${SSH_OPTS[@]}" "${GCP_USER}@${GCP_HOST}" bash -s <<EOF
set -euo pipefail
if [[ ! -d ${REPO_DIR}/.git ]]; then
  git clone https://github.com/Madaswath/Quantum-Finance.git ${REPO_DIR}
fi
cd ${REPO_DIR}
git fetch origin
git checkout ${BRANCH}
git pull origin ${BRANCH}
cd pocketfi_v2
if [[ ! -f .env ]]; then
  echo "Missing pocketfi_v2/.env on VM. Copy from .env.example and fill secrets."
  exit 1
fi
docker compose pull db 2>/dev/null || true
docker compose up -d --build
docker compose ps
EOF

echo "==> Done. Production: https://pocketfi.in  (direct IP: http://${GCP_HOST}:3000)"
