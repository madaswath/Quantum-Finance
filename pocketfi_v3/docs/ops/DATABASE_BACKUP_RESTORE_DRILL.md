# PocketFi v3 — PostgreSQL Database Backup & Disaster Recovery (DR) Standard Operating Procedure (SOP)

**Document Version:** 3.0  
**Effective Date:** 2026-09-16  
**Classification:** Operational Security & Reliability

---

## 1. Overview & Recovery Objectives

This document establishes the official Standard Operating Procedure (SOP) for automated backups, integrity validation, and disaster recovery restore operations for the PocketFi v3 relational database engine (PostgreSQL 16+ / Supabase managed instance).

### Target Service Level Agreements (SLA)
- **Recovery Point Objective (RPO):** $\le 1\text{ hour}$ (Automated WAL archiving + hourly snapshot backups; max 1 hour transaction data loss during catastrophic cluster failure).
- **Recovery Time Objective (RTO):** $\le 15\text{ minutes}$ (Time from DR declaration to fully restored, verified database serving application traffic).

---

## 2. Architecture & Operational Security

1. **Zero Hardcoded Secrets:** All database credentials, hostnames, ports, and passwords MUST be supplied exclusively via environment variables (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DATABASE_URL`).
2. **Deterministic Dump Format:** Backups utilize PostgreSQL custom format (`-Fc`), which produces compressed, platform-independent archives with internal Table of Contents (TOC) for granular restoration.
3. **Cryptographic Checksums:** Every backup archive automatically computes and pairs a SHA256 checksum file (`.dump.sha256`) to detect data corruption or tampering prior to restore.
4. **Accidental Overwrite Guards:** The restore tooling (`scripts/db/restore.sh`) enforces guards that reject restore execution against database names containing `production`, `pocketfi_v3`, or `prod` unless explicitly overridden via `ALLOW_PROD_RESTORE=true`.

---

## 3. Step-by-Step Operational Procedure

### A. Backup Procedure
To initiate an ad-hoc or scheduled backup:

```bash
# Set environment variables (never commit credentials to repository)
export DB_HOST="localhost"           # or Supabase / GCP VM host
export DB_PORT="5432"
export DB_USER="postgres"
export DB_PASSWORD="<DB_PASSWORD>"   # passed via secret manager or env
export DB_NAME="pocketfi_v3"
export BACKUP_DIR="./backups"

# Execute backup script
./scripts/db/backup.sh
```

**What the backup script performs:**
1. Validates required environment variables and `pg_dump` availability.
2. Generates a timestamped archive: `${BACKUP_DIR}/${DB_NAME}_YYYYMMDD_HHMMSSZ.dump`.
3. Validates archive readability using `pg_restore -l`.
4. Computes SHA256 checksum into `${BACKUP_DIR}/${DB_NAME}_YYYYMMDD_HHMMSSZ.dump.sha256`.

---

### B. Backup Validation Procedure
Prior to any restore attempt or long-term archiving:

1. **TOC Validation:**
   ```bash
   pg_restore -l ./backups/<backup_file>.dump > /dev/null
   ```
2. **SHA256 Checksum Validation:**
   ```bash
   shasum -a 256 -c ./backups/<backup_file>.dump.sha256
   ```

---

### C. Restore Procedure
To restore a backup into a target database (e.g. sandbox, staging, or new production instance):

```bash
export DB_HOST="localhost"
export DB_PORT="5432"
export DB_USER="postgres"
export DB_PASSWORD="<DB_PASSWORD>"
export BACKUP_FILE="./backups/pocketfi_v3_20260916_120000Z.dump"
export TARGET_DB="pocketfi_restore_sandbox"
export CLEAN_TARGET="true"           # Drops & recreates target DB if it exists
export ALLOW_PROD_RESTORE="false"     # Set true ONLY if executing intentional live recovery

./scripts/db/restore.sh
```

---

### D. Schema Validation Procedure
Verify schema parity and migration consistency against Alembic head:

```bash
# 1. Connect to restored database and query Alembic version
psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${TARGET_DB}" -c "SELECT version_num FROM alembic_version;"

# 2. Verify all expected core tables exist
psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${TARGET_DB}" -c "
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema='public' 
ORDER BY table_name;
"
```

---

### E. Application Connectivity Procedure
Verify that the FastAPI backend and SQLAlchemy ORM engine can connect and execute queries against the restored target:

```bash
export DATABASE_URL="postgresql://${DB_USER}:${DB_PASSWORD}@${DB_HOST}:${DB_PORT}/${TARGET_DB}"

# Run backend health and migration check
cd backend
python -c "
from app.core.database import SessionLocal, engine
from sqlalchemy import text
db = SessionLocal()
res = db.execute(text('SELECT 1')).scalar()
print(f'Database connectivity verified: SELECT 1 -> {res}')
db.close()
"
```

---

### F. Data Integrity Verification
Verify foreign keys, record counts, and financial ledger balance invariants:

```sql
-- 1. Check user accounts count
SELECT count(*) FROM users;

-- 2. Check total financial account balances
SELECT count(*), SUM(balance) FROM accounts;

-- 3. Check transaction volume and net flow
SELECT count(*), SUM(amount) FROM transactions;

-- 4. Check active subscriptions
SELECT plan_tier, count(*) FROM user_subscriptions GROUP BY plan_tier;
```

---

### G. Cleanup & Resource Management
After successful verification or sandbox drills:
1. Retain backup dump files in secure, encrypted object storage (e.g. Google Cloud Storage or AWS S3 bucket with 30-day lifecycle rule).
2. Clean up temporary drill databases:
   ```bash
   psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d postgres -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
   ```

---

### H. RPO & RTO Measurement Protocol
- **RTO Measurement:** Measured as $T_{\text{restore\_complete}} - T_{\text{incident\_declaration}}$. Standard benchmark is $< 15$ seconds for small-to-mid databases ($< 10\text{ GB}$) and $< 10$ minutes for large scale databases ($> 100\text{ GB}$).
- **RPO Measurement:** Measured as the time difference between the timestamp of the latest valid backup/WAL segment and the incident time.

---

### I. Failure & Rollback Procedure
If a restore operation fails or data corruption is detected during validation:

1. **Immediate Abort:** Terminate active restore processes using `kill` or `pg_terminate_backend`.
2. **Log Inspection:** Inspect the restore log generated in `${BACKUP_DIR}/<dump_file>_restore_*.log`.
3. **Fallback to Previous Snapshot:** Select the previous contiguous snapshot (`N-1`) from the backup catalog.
4. **Schema Resynchronization:** Run `alembic upgrade head` to apply any missing forward migrations if restoring from an earlier snapshot.
5. **DNS / Traffic Hold:** Do NOT point production Caddy / API reverse proxies to the restored database until Section D, E, and F validation checks pass with 100% success.
