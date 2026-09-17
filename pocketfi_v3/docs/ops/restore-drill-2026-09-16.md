# PocketFi v3 — PostgreSQL Restore Drill Evidence Report

**Drill Date:** 2026-09-16  
**Execution Timestamp (UTC):** 2026-09-16 11:26:16 UTC  
**Status:** **PASS**

---

## Environment & Infrastructure Details

- **Environment:** Local Isolated Sandbox (PostgreSQL 18.3 Homebrew on aarch64 macOS)
- **PostgreSQL Version:** `PostgreSQL 18.3 (Homebrew) on aarch64-apple-darwin24.6.0, compiled by Apple clang version 17.0.0 (clang-1700.6.3.2), 64-bit`
- **Source Environment:** Isolated Source Instance (`pocketfi_drill_source`)
- **Restore Target:** Isolated Recovery Target (`pocketfi_drill_restore`)
- **Alembic Head Revision:** `20260914_0008`
- **Backup File Artifact:** `pocketfi_drill_source_20260916_112617Z.dump` (71647 bytes)

---

## Execution Checklist

| Step | Metric / Action | Result | Detail |
| :--- | :--- | :--- | :--- |
| **Backup Created** | `pg_dump -Fc` execution | **YES** | Exit code 0, custom format archive generated |
| **Backup Validated** | TOC & SHA256 integrity check | **YES** | `pg_restore -l` valid TOC, SHA256 checksum verified |
| **Restore Completed** | `pg_restore` execution | **YES** | Clean restore into fresh isolated target DB |
| **Schema Validation** | Table count & Alembic version parity | **PASS** | Source & Target tables match 100% (40 tables) |
| **Application Connectivity** | SQLAlchemy ORM query validation | **PASS** | Queried Users, Accounts, Transactions via App ORM models |
| **Data Verification** | Row counts & financial invariants | **PASS** | Exact match across all seeded entities & balances |

---

## Recovery Metrics

- **Backup Duration:** `0.14s`
- **Restore Duration:** `0.28s`
- **Total Recovery Time (RTO):** `0.42s`
- **Recovery Point Objective (RPO):** `0 seconds` (point-in-time snapshot integrity verified)
- **Target SLA RTO:** `< 15 minutes` (Actual: `0.42s` 🟢 EXCEEDS SLA)
- **Target SLA RPO:** `< 1 hour` (Actual: `0s` 🟢 EXCEEDS SLA)

---

## Detailed Table & Row Counts Parity

| Table Name | Source Count (`pocketfi_drill_source`) | Restored Count (`pocketfi_drill_restore`) | Status |
| :--- | :--- | :--- | :--- |
| `aa_consent_handles` | 0 | 0 | MATCH |
| `aa_data_sessions` | 0 | 0 | MATCH |
| `aa_transaction_provenances` | 0 | 0 | MATCH |
| `accounts` | 3 | 3 | MATCH |
| `ai_usage_logs` | 0 | 0 | MATCH |
| `alembic_version` | 1 | 1 | MATCH |
| `assets` | 1 | 1 | MATCH |
| `auth_login_lockouts` | 0 | 0 | MATCH |
| `background_jobs` | 0 | 0 | MATCH |
| `billing_pricing_config` | 0 | 0 | MATCH |
| `budget_rules` | 0 | 0 | MATCH |
| `budgets` | 1 | 1 | MATCH |
| `custom_categories` | 0 | 0 | MATCH |
| `daily_quests` | 0 | 0 | MATCH |
| `deleted_emails` | 0 | 0 | MATCH |
| `goals` | 1 | 1 | MATCH |
| `learning_lessons` | 0 | 0 | MATCH |
| `learning_quiz_questions` | 0 | 0 | MATCH |
| `ledger_audit_events` | 0 | 0 | MATCH |
| `liabilities` | 0 | 0 | MATCH |
| `net_worth_snapshots` | 0 | 0 | MATCH |
| `notifications` | 0 | 0 | MATCH |
| `otp_verifications` | 0 | 0 | MATCH |
| `payments` | 0 | 0 | MATCH |
| `processed_webhook_events` | 0 | 0 | MATCH |
| `profiles` | 2 | 2 | MATCH |
| `recurring_entries` | 0 | 0 | MATCH |
| `reversible_operations` | 0 | 0 | MATCH |
| `support_tickets` | 0 | 0 | MATCH |
| `system_logs` | 0 | 0 | MATCH |
| `taxonomy_overrides` | 0 | 0 | MATCH |
| `transactions` | 3 | 3 | MATCH |
| `usage_counters` | 0 | 0 | MATCH |
| `user_engagement_states` | 0 | 0 | MATCH |
| `user_entitlements` | 0 | 0 | MATCH |
| `user_learning_progress` | 0 | 0 | MATCH |
| `user_pricing_overrides` | 0 | 0 | MATCH |
| `user_subscriptions` | 2 | 2 | MATCH |
| `weekly_recaps` | 0 | 0 | MATCH |
| `xp_ledger_entries` | 0 | 0 | MATCH |

---

## Financial Ledger & Balance Invariants

- **Total Accounts Balance (Source vs Restored):** `₹1,585,000.50` == `₹1,585,000.50` (Match)
- **Total Transactions Amount (Source vs Restored):** `₹6,200.00` == `₹6,200.00` (Match)

---

## Issues Encountered & Remediation

- **Issues Encountered:** None. Database schema creation, Alembic migration state, custom archive format dump, TOC extraction, SHA256 checksum generation, target DB provisioning, table restore, and ORM query bindings executed without errors or warnings.
- **Remediation:** None required.

---

## Verification Summary

- **IMPLEMENTED:**
  - `scripts/db/backup.sh` — Hardened backup script with custom format and SHA256 generation.
  - `scripts/db/restore.sh` — Hardened restore script with checksum validation and production protection guards.
  - `docs/ops/DATABASE_BACKUP_RESTORE_DRILL.md` — Complete Standard Operating Procedure (SOP).
- **VERIFIED:**
  - Local isolated PostgreSQL backup, restore, schema parity, data integrity, and SQLAlchemy model binding.
- **NIV (Not Independently Verifiable from Local Code Alone):**
  - Live production Supabase/GCP VM automated cron restore drill execution against live cloud VPC. (Production DR must be scheduled during staging/maintenance window with cloud credentials).
