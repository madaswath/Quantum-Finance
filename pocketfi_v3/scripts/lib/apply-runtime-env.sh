#!/usr/bin/env bash
# Resolve pocketfi_v3/.env for deploy: Secret Manager on GCE, optional local file off-VM.
#
# Secret IDs (override with POCKETFI_ENV_SECRET):
#   uat          → pocketfi-uat-env
#   production   → pocketfi-production-env
#
# Local fallback (non-GCE only): .env.uat / .env.production, or POCKETFI_ENV_FILE.
set -euo pipefail

_pocketfi_on_gce() {
  curl -sf -H "Metadata-Flavor: Google" --max-time 2 \
    http://metadata.google.internal/computeMetadata/v1/instance/id >/dev/null 2>&1
}

_pocketfi_gcp_project() {
  if [[ -n "${POCKETFI_GCP_PROJECT:-}" ]]; then
    echo "$POCKETFI_GCP_PROJECT"
    return 0
  fi
  if [[ -n "${GCP_PROJECT:-}" ]]; then
    echo "$GCP_PROJECT"
    return 0
  fi
  if _pocketfi_on_gce; then
    curl -sf -H "Metadata-Flavor: Google" --max-time 2 \
      http://metadata.google.internal/computeMetadata/v1/project/project-id 2>/dev/null || true
    return 0
  fi
  if command -v gcloud >/dev/null 2>&1; then
    gcloud config get-value project 2>/dev/null | grep -v '^(unset)$' || true
  fi
}

_pocketfi_secret_id_for_target() {
  local target="$1"
  if [[ -n "${POCKETFI_ENV_SECRET:-}" ]]; then
    echo "$POCKETFI_ENV_SECRET"
    return 0
  fi
  case "$target" in
    uat) echo "pocketfi-uat-env" ;;
    production) echo "pocketfi-production-env" ;;
    *)
      echo "ERROR: unknown deploy target: $target" >&2
      return 1
      ;;
  esac
}

_pocketfi_validate_dotenv_file() {
  local file="$1"
  local line_num=0
  local line
  while IFS= read -r line || [[ -n "$line" ]]; do
    line_num=$((line_num + 1))
    [[ -z "${line//[[:space:]]/}" ]] && continue
    [[ "$line" =~ ^[[:space:]]*# ]] && continue
    if [[ ! "$line" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; then
      echo "ERROR: invalid env line ${line_num} (expected NAME=value or # comment)" >&2
      return 1
    fi
  done < "$file"
}

_pocketfi_install_env_file() {
  local src="$1"
  local dest="$2"
  _pocketfi_validate_dotenv_file "$src"
  umask 077
  install -m 600 "$src" "$dest"
}

_pocketfi_fetch_secret_to_file() {
  local secret_id="$1"
  local project="$2"
  local dest="$3"
  if command -v gcloud >/dev/null 2>&1; then
    gcloud secrets versions access latest \
      --secret="$secret_id" \
      --project="$project" >"$dest"
    return $?
  fi
  if ! _pocketfi_on_gce; then
    return 1
  fi
  if ! command -v curl >/dev/null 2>&1 || ! command -v python3 >/dev/null 2>&1; then
    return 1
  fi
  local token url
  token="$(
    curl -sf -H "Metadata-Flavor: Google" \
      "http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token" \
      | python3 -c "import json,sys; print(json.load(sys.stdin)['access_token'])"
  )"
  url="https://secretmanager.googleapis.com/v1/projects/${project}/secrets/${secret_id}/versions/latest:access"
  curl -sf -H "Authorization: Bearer ${token}" "$url" \
    | python3 -c "import json,sys,base64; print(base64.b64decode(json.load(sys.stdin)['payload']['data']).decode(), end='')" \
    >"$dest"
}

_pocketfi_apply_env_from_secret_manager() {
  local target="$1"
  local repo_root="$2"
  local env_path="$3"
  local secret_id project secret_tmp
  local _pf_trap_int _pf_trap_term _pf_trap_return

  secret_id="$(_pocketfi_secret_id_for_target "$target")"
  project="$(_pocketfi_gcp_project)"
  if [[ -z "$project" ]]; then
    echo "ERROR: could not resolve GCP project (set POCKETFI_GCP_PROJECT)" >&2
    return 1
  fi

  secret_tmp="$(mktemp "${repo_root}/.env.secret.XXXXXX")"
  chmod 600 "$secret_tmp"

  _pf_trap_int="$(trap -p INT)"
  _pf_trap_term="$(trap -p TERM)"
  _pf_trap_return="$(trap -p RETURN)"

  _pocketfi_rm_secret_tmp() {
    [[ -n "${secret_tmp:-}" && -f "$secret_tmp" ]] && rm -f "$secret_tmp"
    secret_tmp=""
  }

  _pocketfi_restore_secret_traps() {
    if [[ -n "${_pf_trap_int:-}" ]]; then eval "$_pf_trap_int"; else trap - INT; fi
    if [[ -n "${_pf_trap_term:-}" ]]; then eval "$_pf_trap_term"; else trap - TERM; fi
    if [[ -n "${_pf_trap_return:-}" ]]; then eval "$_pf_trap_return"; else trap - RETURN; fi
  }

  _pocketfi_secret_tmp_finish() {
    _pocketfi_rm_secret_tmp
    _pocketfi_restore_secret_traps
  }

  _pocketfi_secret_tmp_interrupted() {
    local exit_code="$1"
    _pocketfi_rm_secret_tmp
    _pocketfi_restore_secret_traps
    exit "$exit_code"
  }

  trap '_pocketfi_secret_tmp_interrupted 130' INT
  trap '_pocketfi_secret_tmp_interrupted 143' TERM
  trap _pocketfi_secret_tmp_finish RETURN

  echo "==> Fetching Secret Manager ${secret_id} (project ${project}) → .env"
  if ! _pocketfi_fetch_secret_to_file "$secret_id" "$project" "$secret_tmp"; then
    echo "ERROR: Secret Manager access failed for ${secret_id} (project ${project})" >&2
    echo "       Ensure the VM service account has secretAccessor on that secret." >&2
    return 1
  fi

  if ! _pocketfi_install_env_file "$secret_tmp" "$env_path"; then
    return 1
  fi

  _pocketfi_rm_secret_tmp
  return 0
}

# apply_runtime_env <uat|production> <repo_root>
# Writes <repo_root>/.env (mode 600).
apply_runtime_env() {
  local target="${1:?target required: uat or production}"
  local repo_root="${2:?repo_root required}"
  local env_path="${repo_root}/.env"
  local local_env_file=".env.production"
  if [[ "$target" == "uat" ]]; then
    local_env_file=".env.uat"
  fi

  if _pocketfi_on_gce; then
    if [[ -n "${POCKETFI_ENV_FILE:-}" ]]; then
      echo "ERROR: POCKETFI_ENV_FILE is not allowed on GCE (use Secret Manager)" >&2
      return 1
    fi
    if [[ "${POCKETFI_USE_LOCAL_ENV:-}" == "1" ]]; then
      echo "ERROR: POCKETFI_USE_LOCAL_ENV is not allowed on GCE (use Secret Manager)" >&2
      return 1
    fi
    _pocketfi_apply_env_from_secret_manager "$target" "$repo_root" "$env_path"
    return $?
  fi

  if [[ -n "${POCKETFI_ENV_FILE:-}" && -f "${POCKETFI_ENV_FILE}" ]]; then
    echo "==> Applying POCKETFI_ENV_FILE → .env"
    _pocketfi_install_env_file "$POCKETFI_ENV_FILE" "$env_path"
    return 0
  fi

  if [[ "${POCKETFI_USE_LOCAL_ENV:-}" == "1" ]]; then
    if [[ ! -f "${repo_root}/${local_env_file}" ]]; then
      echo "ERROR: POCKETFI_USE_LOCAL_ENV=1 but missing ${repo_root}/${local_env_file}" >&2
      return 1
    fi
    echo "==> Applying ${local_env_file} → .env (POCKETFI_USE_LOCAL_ENV=1)"
    _pocketfi_install_env_file "${repo_root}/${local_env_file}" "$env_path"
    return 0
  fi

  local secret_id project
  secret_id="$(_pocketfi_secret_id_for_target "$target")"
  project="$(_pocketfi_gcp_project)"
  if [[ -n "$project" ]] && command -v gcloud >/dev/null 2>&1; then
    if _pocketfi_apply_env_from_secret_manager "$target" "$repo_root" "$env_path"; then
      return 0
    fi
    echo "WARN: Secret Manager access failed; trying local env file if present" >&2
  fi

  if [[ -f "${repo_root}/${local_env_file}" ]]; then
    echo "==> Applying ${local_env_file} → .env (local fallback; not on GCE)"
    _pocketfi_install_env_file "${repo_root}/${local_env_file}" "$env_path"
    return 0
  fi

  echo "ERROR: no runtime env source for target '${target}'." >&2
  echo "       On VMs: attach the UAT/production SA and store env in ${secret_id}." >&2
  echo "       Off-VM: set POCKETFI_USE_LOCAL_ENV=1 and create ${local_env_file}, or POCKETFI_ENV_FILE." >&2
  return 1
}
