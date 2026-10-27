#!/usr/bin/env bash
# Resolve GHCR image references for immutable deploys (sourced, not executed).

ghcr_normalize_owner() {
  echo "$1" | tr '[:upper:]' '[:lower:]'
}

# POCKETFI_GHCR_OWNER defaults to github.com/org/repo style owner path (lowercase).
resolve_pocketfi_images() {
  local release_sha="$1"
  local target="$2"
  local owner="${POCKETFI_GHCR_OWNER:-}"

  if [[ -z "$owner" ]]; then
    owner="$(ghcr_normalize_owner "${POCKETFI_GITHUB_REPOSITORY:-madaswath/quantum-finance}")"
  else
    owner="$(ghcr_normalize_owner "$owner")"
  fi

  local registry="${POCKETFI_GHCR_REGISTRY:-ghcr.io/${owner}}"
  registry="${registry%/}"

  export POCKETFI_BACKEND_IMAGE="${registry}/pocketfi-v3-backend:${release_sha}"

  local frontend_suffix="prod"
  if [[ "$target" == "uat" ]]; then
    frontend_suffix="uat"
  fi
  export POCKETFI_FRONTEND_IMAGE="${registry}/pocketfi-v3-frontend:${release_sha}-${frontend_suffix}"
}
