#!/usr/bin/env bash
# ==============================================================================
# PocketFi v3 — PostgreSQL Backup Script
# ==============================================================================
# Standardized, automated database backup utility with integrity verification.
# 
# Usage:
#   DB_NAME=pocketfi_v3 ./scripts/db/backup.sh
#
# Environment variables:
#   DB_HOST         (Default: localhost)
#   DB_PORT         (Default: 5432)
#   DB_USER         (Default: postgres or $USER)
#   DB_PASSWORD     (PGPASSWORD passed to pg_dump securely)
#   DB_NAME         (Required, e.g. pocketfi_v3)
#   BACKUP_DIR      (Default: ./backups)
#   BACKUP_FORMAT   (Default: c - custom compressed format)
# ==============================================================================

set -euo pipefail

# 1. Configuration & Validation
DB_HOST="${DB_HOST:-localhost}"
DB_PORT="${DB_PORT:-5432}"
DB_USER="${DB_USER:-${USER:-postgres}}"
DB_NAME="${DB_NAME:-}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
BACKUP_FORMAT="${BACKUP_FORMAT:-c}" # c = custom (compressed), d = directory, p = plain

if [[ -z "${DB_NAME}" ]]; then
    echo "[-] Error: DB_NAME environment variable is required." >&2
    echo "    Usage: DB_NAME=pocketfi_v3 DB_USER=postgres ./scripts/db/backup.sh" >&2
    exit 1
fi

command -v pg_dump >/dev/null 2>&1 || {
    echo "[-] Error: pg_dump utility not found in PATH." >&2
    exit 1
}

mkdir -p "${BACKUP_DIR}"

TIMESTAMP=$(date -u +"%Y%m%d_%H%M%SZ")
BACKUP_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.dump"
CHECKSUM_FILE="${BACKUP_FILE}.sha256"
LOG_FILE="${BACKUP_DIR}/${DB_NAME}_${TIMESTAMP}.log"

echo "[+] =================================================================="
echo "[+] Starting PostgreSQL Backup for: ${DB_NAME}"
echo "[+] Host: ${DB_HOST}:${DB_PORT} | User: ${DB_USER}"
echo "[+] Destination: ${BACKUP_FILE}"
echo "[+] Time (UTC): ${TIMESTAMP}"
echo "[+] =================================================================="

# 2. Execute pg_dump
START_TIME=$(date +%s)

if [[ -n "${DB_PASSWORD:-}" ]]; then
    export PGPASSWORD="${DB_PASSWORD}"
fi

pg_dump \
    -h "${DB_HOST}" \
    -p "${DB_PORT}" \
    -U "${DB_USER}" \
    -d "${DB_NAME}" \
    -F "${BACKUP_FORMAT}" \
    --no-owner \
    --no-privileges \
    -v \
    -f "${BACKUP_FILE}" > "${LOG_FILE}" 2>&1

DUMP_STATUS=$?
END_TIME=$(date +%s)
DURATION=$((END_TIME - START_TIME))

if [[ ${DUMP_STATUS} -ne 0 ]]; then
    echo "[-] Error: pg_dump failed with exit code ${DUMP_STATUS}." >&2
    echo "[-] View log file for details: ${LOG_FILE}" >&2
    exit ${DUMP_STATUS}
fi

# 3. Verify Backup File Integrity
if [[ ! -s "${BACKUP_FILE}" ]]; then
    echo "[-] Error: Backup file was created but is empty (0 bytes)." >&2
    exit 1
fi

FILE_SIZE=$(ls -lh "${BACKUP_FILE}" | awk '{print $5}')
echo "[+] Backup successfully created (${FILE_SIZE}) in ${DURATION}s."

# Check readability using pg_restore listing
pg_restore -l "${BACKUP_FILE}" > /dev/null 2>&1
RESTORE_LIST_STATUS=$?

if [[ ${RESTORE_LIST_STATUS} -ne 0 ]]; then
    echo "[-] Warning: Backup created but pg_restore -l header verification failed!" >&2
    exit 1
fi
echo "[+] Backup header verified via pg_restore listing (valid TOC)."

# Generate SHA256 checksum
if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
elif command -v sha256sum >/dev/null 2>&1; then
    sha256sum "${BACKUP_FILE}" > "${CHECKSUM_FILE}"
fi

if [[ -f "${CHECKSUM_FILE}" ]]; then
    echo "[+] Checksum generated: $(cat "${CHECKSUM_FILE}")"
fi

echo "[+] =================================================================="
echo "[+] Backup Completed Successfully: ${BACKUP_FILE}"
echo "[+] =================================================================="
