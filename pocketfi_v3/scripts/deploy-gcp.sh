#!/usr/bin/env bash
# Deploy PocketFi v3 to a GCP Compute Engine VM.
#
# From Cloud Shell (recommended — uses gcloud + IAP, not public SSH):
#   unset GCP_HOST
#   export GCP_INSTANCE=pocket
#   export GCP_ZONE=asia-south1-c
#   # Private repo: export GITHUB_TOKEN=github_pat_...
#   ./scripts/deploy-gcp.sh
#
# Upload .env only:
#   ./scripts/sync-env-to-vm.sh
#
# Direct SSH (only if VM firewall allows tcp:22 from your IP):
#   DEPLOY_VIA=ssh GCP_HOST=8.234.71.117 GCP_USER=madaswath ./scripts/deploy-gcp.sh

set -euo pipefail

GCP_INSTANCE="${GCP_INSTANCE:-pocket}"
GCP_ZONE="${GCP_ZONE:-asia-south1-c}"
GCP_HOST="${GCP_HOST:-}"
GCP_USER="${GCP_USER:-$USER}"
BRANCH="${BRANCH:-pocketfi_v3}"
REPO_DIR="${REPO_DIR:-}"
GIT_REPO="${GIT_REPO:-https://github.com/madaswath/Quantum-Finance.git}"
GITHUB_TOKEN="${GITHUB_TOKEN:-}"
SSH_KEY="${SSH_KEY:-}"
GCP_PROJECT="${GCP_PROJECT:-$(gcloud config get-value project 2>/dev/null || true)}"
USE_IAP="${USE_IAP:-1}"
DEPLOY_VIA="${DEPLOY_VIA:-gcloud}"

# Expand ~ for optional override passed to the VM.
DEPLOY_REPO_DIR=""
if [[ -n "$REPO_DIR" ]]; then
  DEPLOY_REPO_DIR="${REPO_DIR/#\~/$HOME}"
fi

# Embed token only when provided (private repo clone on VM).
CLONE_URL="$GIT_REPO"
if [[ -n "$GITHUB_TOKEN" ]]; then
  CLONE_URL="https://x-access-token:${GITHUB_TOKEN}@github.com/madaswath/Quantum-Finance.git"
fi

if [[ -n "$DEPLOY_REPO_DIR" ]]; then
  REPO_DIR_LINE="REPO_DIR=\"${DEPLOY_REPO_DIR}\""
else
  REPO_DIR_LINE='REPO_DIR="${HOME}/Quantum-Finance"'
fi

REMOTE_SCRIPT=$(cat <<EOF
set -euo pipefail
${REPO_DIR_LINE}
BRANCH="${BRANCH}"
CLONE_URL="${CLONE_URL}"

# Remove bad clone from earlier deploys that used a literal ~/ path.
if [[ -d "\${HOME}/~/Quantum-Finance" ]]; then
  rm -rf "\${HOME}/~/Quantum-Finance"
fi

if [[ ! -d "\${REPO_DIR}/.git" ]]; then
  mkdir -p "\$(dirname "\${REPO_DIR}")"
  echo "==> Cloning repository into \${REPO_DIR}"
  git clone "\${CLONE_URL}" "\${REPO_DIR}"
fi
cd "\${REPO_DIR}"
git fetch origin
git checkout "${BRANCH}"
git pull origin "${BRANCH}"
cd pocketfi_v3
if [[ -f .env.production ]]; then
  cp .env.production .env
fi
if [[ ! -f .env ]]; then
  echo "Missing pocketfi_v3/.env on VM."
  echo "From the laptop, upload the quarantined production env, then redeploy:"
  echo "  ./scripts/sync-env-to-vm.sh && ./scripts/deploy-gcp.sh"
  exit 1
fi
chmod +x deploy/host-setup-debian.sh scripts/redeploy-fresh.sh scripts/verify-deploy.sh 2>/dev/null || true
if ! command -v caddy >/dev/null 2>&1; then
  sudo ./deploy/host-setup-debian.sh
fi
./scripts/redeploy-fresh.sh
EOF
)

sync_env_to_vm() {
  local env_file secrets_dir
  secrets_dir="${POCKETFI_SECRETS_DIR:-$HOME/.pocketfi-secrets}"
  env_file="${POCKETFI_ENV_FILE:-$secrets_dir/.env.production}"
  if [[ ! -f "$env_file" ]]; then
    echo "ERROR: Production env file not found at $env_file" >&2
    echo "Keep it outside the repo (POCKETFI_SECRETS_DIR or POCKETFI_ENV_FILE). Do not put it back in the working tree." >&2
    return 1
  fi
  echo "==> Uploading $(basename "$env_file") to ${GCP_INSTANCE} (~/Quantum-Finance/pocketfi_v3/.env.production)"
  local remote_base="~/Quantum-Finance/pocketfi_v3"
  local scp=(gcloud compute scp "$env_file" "${GCP_INSTANCE}:${remote_base}/.env.production" --zone="$GCP_ZONE")
  if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
    scp+=(--project="$GCP_PROJECT")
  fi
  if [[ "$USE_IAP" == "1" ]]; then
    scp+=(--tunnel-through-iap)
  fi
  "${scp[@]}"
  local ssh=(gcloud compute ssh "$GCP_INSTANCE" --zone="$GCP_ZONE")
  if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
    ssh+=(--project="$GCP_PROJECT")
  fi
  if [[ "$USE_IAP" == "1" ]]; then
    ssh+=(--tunnel-through-iap)
  fi
  ssh+=(--)
  "${ssh[@]}" "cd ${remote_base} && cp .env.production .env"
}

run_remote() {
  if [[ $# -eq 0 ]]; then
    bash -s <<< "$REMOTE_SCRIPT"
  else
    "$@" bash -s <<< "$REMOTE_SCRIPT"
  fi
}

ensure_vm_running() {
  local describe=(gcloud compute instances describe "$GCP_INSTANCE" --zone="$GCP_ZONE" --format='value(status)')
  if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
    describe+=(--project="$GCP_PROJECT")
  fi
  local status
  status="$("${describe[@]}" 2>/dev/null || echo UNKNOWN)"
  if [[ "$status" == "TERMINATED" || "$status" == "STOPPED" ]]; then
    echo "==> VM ${GCP_INSTANCE} is ${status}. Starting..."
    local start=(gcloud compute instances start "$GCP_INSTANCE" --zone="$GCP_ZONE")
    if [[ -n "$GCP_PROJECT" && "$GCP_PROJECT" != "(unset)" ]]; then
      start+=(--project="$GCP_PROJECT")
    fi
    "${start[@]}"
    echo "==> Waiting 45s for boot..."
    sleep 45
  elif [[ "$status" != "RUNNING" ]]; then
    echo "WARN: VM status is ${status} (expected RUNNING)." >&2
  fi
}

if [[ "$DEPLOY_VIA" == "gcloud" ]] && command -v gcloud >/dev/null 2>&1; then
  if [[ -n "$GCP_HOST" ]]; then
    echo "NOTE: Ignoring GCP_HOST=${GCP_HOST}; using gcloud IAP to ${GCP_INSTANCE}. Unset GCP_HOST or set DEPLOY_VIA=ssh for direct SSH." >&2
  fi
  ensure_vm_running
  if [[ "${SYNC_ENV:-1}" == "1" ]]; then
    sync_env_to_vm
  fi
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
  echo "Set GCP_INSTANCE + GCP_ZONE (gcloud) or DEPLOY_VIA=ssh with GCP_HOST." >&2
  exit 1
fi

echo "==> Done. Production: https://pocketfi.in"
