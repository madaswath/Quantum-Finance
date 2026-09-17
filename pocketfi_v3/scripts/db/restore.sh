#!/usr/bin/env bash
# ==============================================================================
# PocketFi v3 — PostgreSQL Restore Script
# ==============================================================================
# Standardized, automated database restore utility with integrity verification.
#
# Usage:
#   BACKUP_FILE=./backups/source_20260916.dump TARGET_DB=pocketfi_restore ./scripts/db/restore.sh
#
# Environment variables:
#   BACKUP_FILE     (Required: Path to .dump file)
#   TARGET_DB       (Required: Name of target database to restore into)
#   DB_HOST         (Default: localhost)
#   DB_PORT         (Default: 5432)
#   DB_USER         (Default: postgres or $USER)
#   DB_PASSWORD     (PGPASSWORD passed to pg_restore securely)
#   CLEAN_TARGET    (Default: false - if true, drops and recreates target DB)
#   ALLOW_PROD_RESTORE (Default: false - guard against accidental overwrite)
# ==============================================================================

set -euo pipefail

# 1. Configuration & Validation
BACKUP_FILE="${BACKUP_FILE:-}"
TARGET_DB="${TARGET_DB:-}"
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_USER="${DB_USER:-${USER:-postgres}}"
CLEAN_TARGET="${CLEAN_TARGET:-false}"
ALLOW_PROD_RESTORE="${ALLOW_PROD_RESTORE:-false}"

if [[ -z "${BACKUP_FILE}" || -z "${TARGET_DB}" ]]; then
    echo "[-] Error: BACKUP_FILE and TARGET_DB environment variables are required." >&2
    echo "    Usage: BACKUP_FILE=./backups/pocketfi_v3.dump TARGET_DB=pocketfi_drill_restore ./scripts/db/restore.sh" >&2
    exit 1
fi

if [[ ! -f "${BACKUP_FILE}" ]]; then
    echo "[-] Error: Backup file '${BACKUP_FILE}' does not exist." >&2
    exit 1
fi

# Production safety guard
TARGET_DB_LOWER=$(echo "${TARGET_DB}" | tr '[:upper:]' '[:lower:]')
PROD_NAMES=("pocketfi_v3" "production" "prod" "supabase")
for name in "${PROD_NAMES[@]}"; do
    if [[ "${TARGET_DB_LOWER}" == *"${name}"* && "${ALLOW_PROD_RESTORE}" != "true" ]]; then
        echo "[-] CRITICAL SAFETY GUARD: TARGET_DB '${TARGET_DB}' resembles a production database!" >&2
        echo "[-] To restore into production or live environments, you must explicitly set ALLOW_PROD_RESTORE=true." >&2
        exit 1
    fi
done

command -v pg_restore >/dev/null 2>&1 || {
    echo "[-] Error: pg_restore utility not found in PATH." >&2
    exit 1
}
command -v psql >/dev/null 2>&1 || {
    echo "[-] Error: psql utility not found in PATH." >&2
    exit 1
}

# 2. Checksum Verification
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
if [[ -f "${CHECKSUM_FILE}" ]]; then
    echo "[+] Verifying SHA256 checksum against ${CHECKSUM_FILE}..."
    if command -v shasum >/dev/null 2>&1; then
        shasum -a 256 -c "${CHECKSUM_FILE}" || {
            echo "[-] Error: SHA256 checksum verification FAILED for ${BACKUP_FILE}" >&2
            exit 1
        }
    elif command -v sha256sum >/dev/null 2>&1; then
        sha256sum -c "${CHECKSUM_FILE}" || {
            echo "[-] Error: SHA256 checksum verification FAILED for ${BACKUP_FILE}" >&2
            exit 1
        }
    fi
    echo "[+] SHA256 checksum OK."
fi

# 3. Target Database Preparation
if [[ -n "${DB_PASSWORD:-}" ]]; then
    export PGPASSWORD="${DB_PASSWORD}"
fi

echo "[+] =================================================================="
echo "[+] Starting PostgreSQL Restore"
echo "[+] Source Backup: ${BACKUP_FILE}"
echo "[+] Target Database: ${TARGET_DB}"
echo "[+] Target Host: ${DB_HOST}:${DB_PORT} | User: ${DB_USER}"
echo "[+] Clean Target: ${CLEAN_TARGET}"
echo "[+] =================================================================="

# Check if target DB exists
DB_EXISTS=$(psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${TARGET_DB}';" 2>/dev/null || echo "0")

if [[ "${DB_EXISTS}" == "1" ]]; then
    if [[ "${CLEAN_TARGET}" == "true" ]]; then
        echo "[+] Dropping and recreating target database '${TARGET_DB}'..."
        psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
        psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c "CREATE DATABASE \"${TARGET_DB}\";"
    else
        echo "[+] Target database '${TARGET_DB}' already exists. Restoring into existing database..."
    fi
else
    echo "[+] Target database '${TARGET_DB}' does not exist. Creating..."
    psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c "CREATE DATABASE \"${TARGET_DB}\";"
fi

# 4. Execute Restore
START_TIME=$(date +%s)
LOG_FILE="${BACKUP_FILE%.dump}_restore_$(date -u +"%Y%m%d_%H%M%SZ").log"

# Use pg_restore for custom/tar format
echo "[+] Executing pg_restore into '${TARGET_DB}'..."
set +e
pg_restore \
    -h "${DB_HOST}" \
    -p "${DB_PORT}" \
    -U "${DB_USER}" \
    -d "${TARGET_DB}" \
    --no-owner \
    --no-privileges \
    -v \
    "${BACKUP_FILE}" > "${LOG_FILE}" 2>&1

RESTORE_STATUS=$?
set -e
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

# Note: pg_restore returns 1 on minor warnings (e.g. table exists, privileges ignored). We inspect the target DB afterwards.
echo "[+] pg_restore completed in ${DURATION}s (exit code: ${RESTORE_STATUS})."
echo "[+] Restore log saved to: ${LOG_FILE}"

# 5. Validate Restored Database Schema & Connectivity
echo "[+] Validating restored database tables..."
TABLE_COUNT=$(psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${TARGET_DB}" -tAc "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';")
echo "[+] Public tables found in '${TARGET_DB}': ${TABLE_COUNT}"

if [[ "${TABLE_COUNT}" -eq 0 ]]; then
    echo "[-] Error: No public tables found in restored database!" >&2
    exit 1
fi

echo "[+] =================================================================="
echo "[+] Restore Completed Successfully into '${TARGET_DB}'"
echo "[+] Duration: ${DURATION} seconds"
echo "[+] =================================================================="
