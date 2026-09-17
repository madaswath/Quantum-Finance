# PocketFi v3 — Workbook sheets by evaluator role

**Workbook file:** [PocketFi_v3_Launch_Testcases_FINAL.xlsx](./PocketFi_v3_Launch_Testcases_FINAL.xlsx) (same content as `PocketFi_v3_Launch_Evaluation_Workbook.xlsx`)  
**Source preserved:** `PocketFi_v3_UAT_Testcase_FINAL.xlsx` (repo root, gitignored) — all legacy UAT sheets copied forward.  
**Regenerate:** `python3 scripts/build_launch_evaluation_workbook.py` from `pocketfi_v3/`.

Also see sheet **`00_ROLE_SHEET_MATRIX`** inside the Excel file for the full mapping.

---

## Tester (QA / UAT)

**Focus:** Application UI, public website, mobile, journeys, usability, E2E from a user perspective.

| Sheet | Purpose |
|-------|---------|
| `04_TESTER_UAT` | Index of which legacy sheets to execute |
| `01_Login & Auth` | Signup, OTP, login, SSO |
| `02_Onboarding` | Wizard flows |
| `03_Dashboard` | Overview / home |
| `04_Portfolio` | Assets & liabilities UI |
| `05_Ledger` | Transactions |
| `06_Budget` | Budget UI |
| `07_Goals & FIRE` | Goals and FIRE UI |
| `08_Billing & Subscriptions` | Plans, upgrade, paywall UX |
| `09_Settings` | Profile and preferences |
| `10_Admin Console` | Admin UI (as test admin) |
| `11_Arthur AI` | Chat UX (not security adversarial) |
| `12_Layout & Nav` | Shell, mobile nav |
| `18_Website Home & Nav` | Public marketing site |
| `19_Website Content Pages` | Features, about, FAQ, etc. |
| `20_Website Pricing & Legal` | Pricing, legal |
| `21_Website SEO & Performance` | SEO/perf smoke (with Network) |
| `22_v3 App Routing` | Deep links / routing |
| `14_E2E Integration` | End-to-end scenarios |
| `05_FRONTEND_APPLICATION` | FE error states (401/402/403/429/5xx) — **shared with Developer** |

**Support only:** `28_DEFECT_CHANGES` (log defects), `29_GO_LIVE_SIGNOFF` (read-only until signoff meeting).

---

## Developer (Engineering)

**Focus:** API contracts, database state, tenant isolation, auth, financial fixtures, integrations.

| Sheet | Purpose |
|-------|---------|
| `06_BACKEND_API` | Auth negatives, validation, CORS, errors |
| `07_DATABASE_INTEGRITY` | Schema, FK, money, transactions |
| `08_AUTH_SESSION` | JWT, cookies, Clerk, revocation |
| `09_TENANT_RBAC` | Sample tenant + RBAC cases |
| `09b_TENANT_RBAC_FULL` | Full CRUD tenant matrix (Critical) |
| `10_API_SECURITY` | IDOR, mass assignment, adversarial API |
| `11_SUBSCRIPTION_PAYWALL` | Entitlements, 402, spoof plan |
| `12_PAYMENT_WEBHOOK` | Razorpay webhook security |
| `13_ARTHUR_AI_SECURITY` | Prompt injection, LLM vs auth |
| `14_FINANCIAL_CORRECTNESS` | Known input → known output |
| `15_CONCURRENCY_IDEMPOTENCY` | Races, duplicates |
| `16_RATE_LIMIT_ABUSE` | 429, quotas |
| `26_MIGRATION_SCHEMA` | Alembic head, upgrade path |
| `27_BACKGROUND_ASYNC` | Jobs, retries, idempotency |
| `24_ADMIN_AUDITABILITY` | Admin action audit trail |
| `13_Backend API` | Legacy API UAT from FINAL |
| `23_v3 Arthur & Security` | Legacy security UAT |

**Shared with Tester:** `05_FRONTEND_APPLICATION`, parts of `11_Arthur AI`.

---

## Business Analyst (Product / Launch)

**Focus:** Requirements traceability, audit checklist, release gate, privacy/compliance acceptance, billing product rules.

| Sheet | Purpose |
|-------|---------|
| `00_README` | Process and conventions |
| `01_RELEASE_DASHBOARD` | GO / CONDITIONAL / NO-GO metrics |
| `02_AUDIT_CHECKLIST` | 30 audit domains (PASS/PARTIAL/FAIL + E0–E4) |
| `03_AUDIT_TRACEABILITY` | Control → finding → tests → acceptance |
| `04_TESTER_UAT_INDEX` | UAT coverage overview |
| `08_Billing & Subscriptions` | Plan behavior (with Tester) |
| `20_Website Pricing & Legal` | Pricing copy and legal |
| `23_PRIVACY_DATA` | DPDP, export, deletion, retention |
| `24_v3 Production Launch` | Launch checklist |
| `25_PreLaunch Gates` | Pre-launch gates |
| `14_FINANCIAL_CORRECTNESS` | Validate business numbers (with Developer) |
| `28_DEFECT_CHANGES` | Defect triage |
| `29_GO_LIVE_SIGNOFF` | Formal signoff |

---

## DevOps (Platform / SRE)

**Focus:** CI/CD, containers, deploy/rollback, backup/restore, observability, failure drills.

| Sheet | Purpose |
|-------|---------|
| `17_PERFORMANCE_LOAD` | Load/saturation (with Network) |
| `18_CICD_SUPPLY_CHAIN` | Pipelines, lockfile, scans |
| `19_OBSERVABILITY_LOGGING` | Logs, metrics, health, alerts |
| `20_DEPLOYMENT_CONTAINER` | Docker, non-root, entrypoint |
| `21_BACKUP_DR_ROLLBACK` | Backup, restore drill, rollback scripts |
| `25_FAILURE_DEPENDENCIES` | DB/Redis/Clerk/AI outage behavior |
| `26_MIGRATION_SCHEMA` | Migration at deploy (with Developer) |
| `27_BACKGROUND_ASYNC` | Worker/broker (with Developer) |
| `01_RELEASE_DASHBOARD` | Release metrics |
| `24_v3 Production Launch` | Launch ops |
| `25_PreLaunch Gates` | Gates |
| `12_PAYMENT_WEBHOOK` | Webhook ops (with Developer) |

---

## Network (Infrastructure / Security edge)

**Focus:** TLS, firewall, DNS, CORS from edge, rate limits at boundary, GCP networking.

| Sheet | Purpose |
|-------|---------|
| `22_GCP_INFRASTRUCTURE` | HTTPS, firewall, IAM, VM |
| `21_Website SEO & Performance` | Edge performance (with Tester) |
| `16_RATE_LIMIT_ABUSE` | Abuse at API edge |
| `25_FAILURE_DEPENDENCIES` | Network timeout/partition |
| `06_BACKEND_API` | CORS, TLS-only cookies (with Developer) |
| `08_AUTH_SESSION` | Session transport security |
| `09_TENANT_RBAC` / `09b_TENANT_RBAC_FULL` | Security verification |
| `10_API_SECURITY` | Adversarial API |

---

## Quick reference — who runs what first

| Phase | Roles | Sheets |
|-------|--------|--------|
| 1 — Audit baseline | Business Analyst + Developer | `02`, `03` |
| 2 — UAT | Tester | Legacy `01`–`12`, `18`–`22`, `14` |
| 3 — Security & tenant | Developer + Network | `08`–`10`, `09b` |
| 4 — Money & payments | Developer + BA | `11`, `12`, `14` |
| 5 — Ops & DR | DevOps | `17`–`21`, `25`–`27` |
| 6 — Signoff | Business Analyst + DevOps | `01`, `29` |

**Default for all new seed rows:** Status = **Not Tested**, Actual Result = **blank**.
