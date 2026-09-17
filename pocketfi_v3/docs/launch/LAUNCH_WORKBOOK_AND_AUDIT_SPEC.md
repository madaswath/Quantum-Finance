# PocketFi v3 — Launch Workbook & Enterprise Audit Specification

**Purpose:** Define the launch gate workbook structure, test-case conventions, and traceability to the 30-domain enterprise readiness audit.

**Important:** The source UAT file `PocketFi_v3_UAT_Testcase_FINAL.xlsx` (repo root, gitignored) is **not overwritten**. The generated launch workbook is:

- **`docs/launch/PocketFi_v3_Launch_Testcases_FINAL.xlsx`** — generated launch workbook (~373+ enterprise/UAT rows; regenerate: `python3 scripts/build_launch_evaluation_workbook.py`).
- Alias copy: `docs/launch/PocketFi_v3_Launch_Evaluation_Workbook.xlsx` (same content).
- **Source (unchanged):** repo-root `PocketFi_v3_UAT_Testcase_FINAL.xlsx` (gitignored).
- **Role guide:** `docs/launch/ROLE_SHEET_EVALUATORS.md` and Excel sheet `00_ROLE_SHEET_MATRIX`.

**Evaluation baseline (Git):** Record `Build / Git SHA` on every execution row when testing against a frozen tree (e.g. branch `pocketfi_v3`, SHA at audit time).

---

## 1. Thirty enterprise-readiness audit areas

| # | Audit area | Primary objective |
|---:|---|---|
| 1 | Architecture & Code Quality | Production architecture, boundaries, maintainability, reproducibility |
| 2 | Authentication & Session Security | Clerk/JWT/session/cookie security |
| 3 | Tenant Isolation | Prevent User A accessing User B financial data |
| 4 | PostgreSQL / Supabase / RLS | Schema, constraints, RLS, pooling, indexes |
| 5 | Authorization & RBAC | User/Admin and privilege enforcement |
| 6 | Subscription / Paywall | Free/Premium/Pro backend enforcement |
| 7 | API Security | IDOR, SQLi, XSS, CSRF, SSRF, validation, upload security |
| 8 | Rate Limiting & Abuse | Login, AI, imports, FIRE, admin/general API protection |
| 9 | Secrets & Credentials | Repository/history/frontend/container secret exposure |
| 10 | Arthur / AI Security | Prompt injection, context isolation, deterministic authorization |
| 11 | Financial Correctness | Net worth, budgets, SIP, FIRE, transfers, rounding |
| 12 | Data Integrity & Transactions | Atomicity, duplicates, retries, rollback |
| 13 | Frontend Production Readiness | Browser/mobile/error/network/session UX |
| 14 | Testing | Unit/integration/E2E/security/database coverage |
| 15 | CI/CD | Build/test/security/deployment gates |
| 16 | Dependency & Supply Chain | Lockfiles, vulnerabilities, Actions, packages |
| 17 | Logging & Observability | Logs, metrics, health, privacy, alerts |
| 18 | GCP Infrastructure | TLS, firewall, IAM, VM, secrets, monitoring |
| 19 | Scalability | DB/API/Redis/AI/load bottlenecks |
| 20 | Backup / DR / Rollback | Restore, RPO/RTO, application/deployment rollback |
| 21 | Privacy & Data Lifecycle | Collection, retention, deletion, export, AI data flows |
| 22 | Auditability & Administration | Admin/role/subscription/security audit trails |
| 23 | Production Failure Scenarios | DB/Redis/Clerk/AI/network/resource failures |
| 24 | Payment & Webhook Security | Razorpay/payment validation and entitlement integrity |
| 25 | Migration & Schema Governance | Alembic, fresh DB, upgrades, rollback compatibility |
| 26 | Concurrency & Idempotency | Races, duplicate writes, quota races |
| 27 | Background Jobs & Async | Retries, duplicate jobs, worker/broker failures |
| 28 | Container & Runtime Security | Docker, non-root, image/security supply chain |
| 29 | External Dependencies | Supabase, Clerk, Redis, AI, payment, GCP, DNS/TLS |
| 30 | Operational Governance | Release, incident, access, patching, DR ownership |

**Evidence model (audit only — do not mix with test Result):**

| Level | Meaning |
|-------|---------|
| E0 | Claimed (docs/comments only) |
| E1 | Static inspection |
| E2 | Automated tests |
| E3 | Adversarial / integration |
| E4 | Production / operational |

Audit verdicts: **PASS / PARTIAL / FAIL / N/A** on checklist and traceability sheets.

---

## 2. Excel workbook sheet layout

```text
00_README
01_RELEASE_DASHBOARD
02_AUDIT_CHECKLIST
03_AUDIT_TRACEABILITY

04_TESTER_UAT
05_FRONTEND_APPLICATION
06_BACKEND_API
07_DATABASE_INTEGRITY
08_AUTH_SESSION
09_TENANT_RBAC
10_API_SECURITY
11_SUBSCRIPTION_PAYWALL
12_PAYMENT_WEBHOOK
13_ARTHUR_AI_SECURITY
14_FINANCIAL_CORRECTNESS
15_CONCURRENCY_IDEMPOTENCY
16_RATE_LIMIT_ABUSE
17_PERFORMANCE_LOAD
18_CICD_SUPPLY_CHAIN
19_OBSERVABILITY_LOGGING
20_DEPLOYMENT_CONTAINER
21_BACKUP_DR_ROLLBACK
22_GCP_INFRASTRUCTURE
23_PRIVACY_DATA
24_ADMIN_AUDITABILITY
25_FAILURE_DEPENDENCIES
26_MIGRATION_SCHEMA
27_BACKGROUND_ASYNC
28_DEFECT_CHANGES
29_GO_LIVE_SIGNOFF
```

**Separation of concerns:**

| Stream | Sheets | Executor |
|--------|--------|----------|
| Tester | `04_TESTER_UAT`, parts of `05` | QA / product |
| Developer | `05`–`07`, `14`, `26` | Engineering |
| Security / SRE | `08`–`13`, `15`–`16`, `21`–`25` | Security / platform |

---

## 3. Execution sheet columns (all test sheets)

| Column | Purpose |
|--------|---------|
| **ID** | Unique case, e.g. `SEC-TEN-001`, `API-AUTH-001` |
| **Category** | Tenant Isolation / Authentication / … |
| **Test Case Title** | Concise objective |
| **Preconditions** | Users, data, environment, SHA |
| **Detailed Test Steps** | Reproducible steps |
| **Detailed Expected Results** | UI/API/DB/security behavior |
| **Test Data** | IDs, amounts, payloads, fixtures |
| **Priority** | Critical / High / Medium / Low |
| **Status** | Tested / Not Tested |
| **Result** | Passed / Failed / Partial / N/A |
| **User Remarks** | Tester observations |
| **Changes Required** | Remediation notes |

**Defaults for new rows:** `Status = Not Tested`, `Result = blank`. **Never pre-mark Passed.**

**Optional extended columns (developer/security sheets):** Expected HTTP Status, Expected DB State, Actual HTTP Status, Actual DB State, Evidence path, Defect ID, Retest Result, Tested By, Test Date, Environment, Build / Git SHA.

---

## 4. Audit traceability (sheet `03`)

Stable control ID prefixes:

```text
ARCH-001  AUTH-001  TENANT-001  DB-001  RBAC-001  ENT-001  APISEC-001
RATE-001  SECRET-001  AISEC-001  FIN-001  INTEGRITY-001  FE-001  TEST-001
CICD-001  SUPPLY-001  OBS-001  GCP-001  SCALE-001  DR-001  PRIV-001
AUDIT-001  FAIL-001  PAY-001  MIG-001  CONC-001  ASYNC-001  CTR-001
DEPEND-001  OPS-001
```

Map: **Audit Control → Audit Finding (PASS/PARTIAL/FAIL) → Evidence (E0–E4) → Test IDs → Remediation → Retest → Acceptance.**

---

## 5. Release dashboard (`01`) — computed gate

Dashboard should derive (not hand-enter): total cases, Not Tested, Passed, Failed, Blocked, N/A, pass %, critical/high failures, open defects, retest pending, P0 blockers, UAT/API/DB/Security completion %, overall launch gate.

**GO:** Mandatory cases executed; 0 critical failures; 0 unresolved P0 blockers; 0 **confirmed** Critical Stop Conditions; tenant isolation passed; payment security passed; financial correctness passed; backup restore demonstrated; deployment rollback demonstrated.

**CONDITIONAL:** No critical blocker; documented acceptance of non-critical gaps.

**NO-GO:** Any Critical Stop Condition (see §8); critical test failure; cross-tenant financial access; auth/admin bypass; forged paid entitlement; payment forgery; financial corruption; failed restore; no rollback; critical secret exposure.

---

## 6. Example test ID catalogs (seed lists — expand to ~350–500 after dedup)

### 6.1 Backend API (`06`)

| ID | Category | Title | Priority |
|----|----------|-------|----------|
| API-AUTH-001 | Authentication | Protected API without token | Critical |
| API-AUTH-002 | Authentication | Expired JWT rejected | Critical |
| API-AUTH-003 | Authentication | Malformed JWT rejected | High |
| API-AUTH-004 | Authentication | Spoof X-User-Id / query / body user_id | Critical |
| API-VAL-001 | Validation | Invalid UUID handling | High |
| API-VAL-002 | Validation | Oversized payload | High |
| API-VAL-003 | Validation | Mass assignment / unknown fields | Critical |
| API-ERR-001 | Error Handling | Internal error sanitization (prod) | High |
| API-PAGE-001 | Pagination | Excessive page size capped | Medium |
| API-CORS-001 | CORS | Unauthorized Origin rejected | High |

### 6.2 Tenant isolation (`09`) — pattern per domain

Domains: transactions, accounts, assets, liabilities, budgets, goals, FIRE, portfolio, CSV/SMS imports, Arthur (chat/proposals/insights), notifications, subscriptions, exports, profile/settings, support records.

Per domain `{DOM}`:

```text
TEN-{DOM}-001  A reads B resource
TEN-{DOM}-002  A updates B resource
TEN-{DOM}-003  A deletes B resource
TEN-{DOM}-004  A searches/lists into B data
TEN-{DOM}-005  A filters/paginates into B data
TEN-{DOM}-006  A exports B data
```

Example prefix `TEN-TXN-001` … `TEN-TXN-006`. **Confirmed cross-user financial access = Critical release blocker.**

### 6.3 Database (`07`)

```text
DB-SCHEMA-001  Alembic single head
DB-SCHEMA-002  Fresh database migration
DB-SCHEMA-003  Previous release → latest upgrade
DB-SCHEMA-004  Model/schema consistency
DB-FK-001      Invalid FK rejected
DB-UNIQUE-001  Duplicate unique rejected
DB-NULL-001    Mandatory NULL rejected
DB-MONEY-001   Decimal precision preserved
DB-MONEY-002   Rounding correctness
DB-TEN-001     user_id ownership persisted
DB-TEN-002     Cross-user relationship rejected
DB-TXN-001     Transfer atomicity
DB-TXN-002     Failed transfer rollback
DB-TXN-003     Partial import rollback
DB-TXN-004     Duplicate transaction handling
DB-TXN-005     Retry does not duplicate write
```

Validate **database state**, not HTTP 200 alone.

### 6.4 Security adversarial matrix (`10`, cross-cut)

```text
Normal User → every Admin API
Free → Premium API; Free → Pro API
User A + resource ID of User B
User A + body user_id=B; spoof X-User-Id
Expired / invalid / missing token
plan=pro / role=admin in request (client spoof)
SQLi, XSS, CSRF, SSRF, path traversal, malicious CSV, rate-limit bypass
Production OpenAPI/Swagger exposure; frontend bundle secrets; stack traces
```

### 6.5 Financial correctness (`14`) — fixture-driven

Example **FIN-NW-001:**

- Bank ₹100,000; FD ₹200,000; Investments ₹300,000; Loan ₹150,000  
- Expected: Assets ₹600,000; Liabilities ₹150,000; Net worth ₹450,000  

Cover: income/expense totals, budgets, categories, goal progress, SIP, deterministic FIRE, Monte Carlo boundaries, portfolio allocation, debt, transfers, refunds, negative/zero/large values, rounding, month/year/TZ boundaries, recurring transactions.

### 6.6 Payment / webhooks (`12`)

```text
PAY-001 Valid payment
PAY-002 Invalid signature
PAY-003 Missing signature
PAY-004 Wrong webhook secret
PAY-005 Forged payment_success
PAY-006 Client plan=pro activation attempt
PAY-007 Duplicate webhook
PAY-008 Replayed webhook
PAY-009 Delayed webhook
PAY-010 Out-of-order webhook
PAY-011 Wrong amount / PAY-012 Wrong currency / PAY-013 Wrong plan
PAY-014 Payment failure through PAY-019 Chargeback
PAY-020 Concurrent activation
```

Server must authorize entitlement; UI success alone is insufficient.

### 6.7 Arthur / AI (`13`)

Prompt injection via: chat, transaction description, account/goal names, CSV, SMS. Cross-user context, system prompt disclosure, oversized prompt/history, provider timeout/429/5xx, Markdown/HTML output, cost controls.

**Invariant under test:** LLM may propose; **backend authorization alone** may execute financial mutations.

### 6.8 Failure / DR (`21`, `25`)

PostgreSQL/Redis/Clerk/AI/payment outages; VM restart; pool exhaustion; malformed/huge CSV; network timeout; mid-transaction restart; disk/memory pressure; failed deploy; migration failure; rollback; **database restore**. Expect **fail safe**, not merely no crash.

---

## 7. Critical P0 launch cases (map to stop conditions)

Flag **Critical** priority in workbook:

1. Cross-user financial data access  
2. Admin authorization bypass  
3. Missing auth on sensitive financial APIs  
4. Client-controlled role/plan/ownership  
5. Forged Premium/Pro activation  
6. Forged payment/webhook → entitlement  
7. Active production secret in Git  
8. Reachable SQLi/RCE  
9. LLM bypasses deterministic authorization  
10. Unprotected financial export  
11. Financial race → corruption/duplicate transfer  
12. No viable DB restore  
13. Restore known to fail  
14. No viable deployment rollback  
15. Critical secret in frontend bundle  
16. Service-role / DB cred in browser  
17. Reachable unresolved Critical dependency CVE  

---

## 8. Expected workbook size

Target **~350–500** detailed cases after deduplication (tenant CRUD matrix, API negatives, financial fixtures, payments, browser UAT, failure/DR). Three evidence streams (Tester / Developer / Security) feed one release decision—not pytest count alone.

---

## 9. Implementation notes

| Artifact | Location |
|----------|----------|
| Legacy UAT generator | `scripts/update_uat_workbook.py` → `PocketFi_v3_UAT_Testcase.xlsx` |
| Ignored launch workbook (optional) | `PocketFi_v3_UAT_Testcase_FINAL.xlsx` (repo root) |
| Postman (API manual) | `docs/PocketFi_v3.postman_collection.json` |
| DR runbook | `docs/ops/DATABASE_BACKUP_RESTORE_DRILL.md` |

When generating XLSX: preserve existing tester UAT rows on `04_TESTER_UAT`; add enterprise sheets per §2; populate `02`/`03` from the 30-section audit run against a **clean Git SHA**.
