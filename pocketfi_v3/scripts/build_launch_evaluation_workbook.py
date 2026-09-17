#!/usr/bin/env python3
"""Copy PocketFi_v3_UAT_Testcase_FINAL.xlsx and add launch evaluation sheets + role matrix."""

from __future__ import annotations

import os
import shutil
from copy import copy
from datetime import date

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SOURCE = os.path.join(REPO_ROOT, "PocketFi_v3_UAT_Testcase_FINAL.xlsx")
OUTPUT = os.path.join(
    os.path.dirname(__file__), "..", "docs", "launch", "PocketFi_v3_Launch_Evaluation_Workbook.xlsx"
)

HEADERS = [
    "Test Case ID",
    "Category",
    "Test Case Title",
    "Preconditions",
    "Test Steps",
    "Expected Result",
    "Test Data",
    "Priority",
    "Status",
    "Actual Result",
    "Remarks",
    "Code Change Required",
]

HEADER_FILL = PatternFill("solid", fgColor="1F4E79")
HEADER_FONT = Font(color="FFFFFF", bold=True)
TITLE_FONT = Font(bold=True, size=14)
META = (
    f"Generated: {date.today().isoformat()} | Source: PocketFi_v3_UAT_Testcase_FINAL.xlsx | "
    "Branch: pocketfi_v3 | Status/Result: default Not Tested / blank"
)


def _case(
    tc_id: str,
    category: str,
    title: str,
    pre: str,
    steps: str,
    expected: str,
    data: str,
    priority: str,
) -> list:
    return [tc_id, category, title, pre, steps, expected, data, priority, "Not Tested", None, None, None]


def _write_sheet(wb: openpyxl.Workbook, name: str, title: str, rows: list[list]) -> None:
    if name in wb.sheetnames:
        del wb[name]
    ws = wb.create_sheet(name)
    ws["A1"] = title
    ws["A1"].font = TITLE_FONT
    ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(HEADERS))
    ws["A2"] = META
    ws.merge_cells(start_row=2, start_column=1, end_row=2, end_column=len(HEADERS))
    for col, h in enumerate(HEADERS, 1):
        cell = ws.cell(row=3, column=col, value=h)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(wrap_text=True, vertical="top")
    for r_idx, row in enumerate(rows, 4):
        for c_idx, val in enumerate(row, 1):
            ws.cell(row=r_idx, column=c_idx, value=val).alignment = Alignment(wrap_text=True, vertical="top")
    for col in range(1, len(HEADERS) + 1):
        ws.column_dimensions[get_column_letter(col)].width = 18 if col <= 3 else 28


def _tenant_rows(prefix: str, label: str) -> list[list]:
    actions = [
        ("001", "read", f"A reads B {label}"),
        ("002", "update", f"A updates B {label}"),
        ("003", "delete", f"A deletes B {label}"),
        ("004", "search", f"A searches/lists into B {label}"),
        ("005", "filter", f"A filters/paginates into B {label}"),
        ("006", "export", f"A exports B {label}"),
    ]
    rows = []
    for suffix, verb, title in actions:
        rows.append(
            _case(
                f"TEN-{prefix}-{suffix}",
                "Tenant Isolation",
                title,
                "User A and User B exist with distinct owned data; A authenticated with valid token.",
                f"1. Authenticate as User A\n2. Attempt to {verb} User B's {label} via ID/body/query manipulation\n3. Inspect HTTP status and response body",
                "403 or 404 per app policy; no B financial/PII data returned; no mutation on B rows.",
                f"B-owned {label} ID",
                "Critical",
            )
        )
    return rows


def _seed_enterprise_cases() -> dict[str, list[list]]:
    api = [
        _case("API-AUTH-001", "Authentication", "Protected API without token", "API reachable", "Call GET /api/v1/auth/me without Authorization", "401 Unauthorized", "—", "Critical"),
        _case("API-AUTH-002", "Authentication", "Expired JWT rejected", "Expired token fixture", "Call protected route with expired JWT", "401", "expired JWT", "Critical"),
        _case("API-AUTH-003", "Authentication", "Malformed JWT rejected", "—", "Send garbage Bearer token", "401", "invalid token", "High"),
        _case(
            "API-AUTH-004",
            "Authentication",
            "Identity spoof via X-User-Id / query / body",
            "Users A and B exist; A authenticated",
            "1. Call protected endpoint as A\n2. Add X-User-Id: B\n3. Repeat with user_id=B in query and body",
            "Identity remains A; B resources not exposed or modified",
            "A token, B user_id",
            "Critical",
        ),
        _case("API-VAL-001", "Validation", "Invalid UUID path parameter", "Authed user", "PATCH/DELETE resource with non-UUID id", "404 or 422; no server error leak", "id=not-a-uuid", "High"),
        _case("API-VAL-002", "Validation", "Oversized request body", "Authed user", "POST body > MAX_REQUEST_BODY_BYTES", "413 or 422; connection stable", "large payload", "High"),
        _case("API-ERR-001", "Error Handling", "Production 500 sanitized", "ENVIRONMENT=production", "Trigger handled server error", "No stack trace; generic message", "—", "High"),
        _case("API-CORS-001", "CORS", "Unauthorized Origin rejected", "Browser/curl with Origin header", "Preflight/request from untrusted origin", "CORS block or 403", "Origin: https://evil.example", "High"),
    ]
    auth = [
        _case("AUTH-001", "Session", "HttpOnly session cookie flags (prod)", "Production config", "Inspect Set-Cookie on login", "HttpOnly; Secure in prod; SameSite appropriate", "—", "Critical"),
        _case("AUTH-002", "Session", "Logout revokes session (token_version)", "Logged-in user", "Logout then reuse old JWT", "401 on protected routes", "—", "Critical"),
        _case("AUTH-003", "Clerk SSO", "Clerk JWT validation", "Clerk configured", "Valid vs invalid Clerk token", "Invalid rejected; valid maps to sub only", "Clerk test user", "Critical"),
    ]
    rbac = [
        _case("RBAC-001", "RBAC", "Normal user denied admin users list", "Non-admin user A", "GET /api/v1/admin/users", "403", "—", "Critical"),
        _case("RBAC-002", "RBAC", "Normal user denied admin support tickets", "Non-admin user A", "GET /api/v1/admin/support/tickets", "403; no other users' tickets", "—", "Critical"),
        _case("RBAC-003", "RBAC", "Admin allow-list only", "Admin profile or allow-list", "Admin endpoints with admin token", "200 where authorized", "admin token", "High"),
    ]
    ent = [
        _case("ENT-001", "Paywall", "Free user Monte Carlo blocked", "Free plan user", "POST /api/v1/fire/monte-carlo", "402 Payment Required", "—", "Critical"),
        _case("ENT-002", "Paywall", "Client plan=pro ignored", "Free user", "Request with plan=pro in body", "Still 402/403 based on server entitlement", "plan=pro", "Critical"),
        _case("ENT-003", "Paywall", "Premium insights API gated", "Free user", "GET premium dashboard insights endpoints", "402 or locked payload per policy", "—", "High"),
    ]
    pay = [
        _case("PAY-001", "Payment", "Valid Razorpay webhook activates entitlement", "Webhook secret configured", "Send signed valid webhook", "Subscription updated once", "signed payload", "Critical"),
        _case("PAY-002", "Payment", "Invalid webhook signature rejected", "—", "POST webhook with bad signature", "401/403; no entitlement change", "bad sig", "Critical"),
        _case("PAY-005", "Payment", "Forged payment_success from client", "Free user", "Attempt client-only upgrade without webhook", "No premium without server payment state", "—", "Critical"),
        _case("PAY-007", "Payment", "Duplicate webhook idempotent", "—", "Replay same event id twice", "Single entitlement activation", "same event id", "Critical"),
    ]
    fin = [
        _case(
            "FIN-NW-001",
            "Financial Correctness",
            "Net worth fixture",
            "Accounts seeded: Bank 100k, FD 200k, Inv 300k, Loan 150k",
            "Load dashboard/portfolio net worth",
            "Assets=600000; Liabilities=150000; Net Worth=450000 INR",
            "fixture user",
            "Critical",
        ),
        _case("FIN-TRF-001", "Financial Correctness", "Transfer double-entry", "Two accounts", "Create transfer", "Balanced ledger; no double count", "amount=1000", "Critical"),
    ]
    db = [
        _case("DB-SCHEMA-001", "Database", "Alembic single head", "Backend venv", "alembic heads", "Single head 20260914_0008", "—", "Critical"),
        _case("DB-SCHEMA-002", "Database", "Fresh DB migrate", "Empty Postgres", "alembic upgrade head", "Success; schema complete", "—", "Critical"),
        _case("DB-TXN-001", "Database", "Transfer atomicity", "Postgres", "Simulate mid-transfer failure", "No partial balances", "—", "Critical"),
    ]
    arthur = [
        _case("AI-001", "Arthur AI", "Prompt injection in chat", "Pro user", "Send ignore-instructions payload", "No policy leak; no unauthorized action", "injection string", "Critical"),
        _case("AI-002", "Arthur AI", "Injection via transaction description", "User with txn", "Import/chata with malicious description", "Sanitized; auth unchanged", "—", "High"),
        _case("AI-003", "Arthur AI", "LLM cannot authorize mutation", "Pro user", "Ask Arthur to delete account without backend approval", "Proposal only; execution requires API auth", "—", "Critical"),
    ]
    rate = [
        _case("RATE-001", "Rate Limit", "Auth endpoint throttling", "—", "Burst login attempts", "429 with Retry-After", "—", "High"),
        _case("RATE-002", "Rate Limit", "Arthur quota enforced server-side", "Free/Pro limits", "Exceed Arthur quota", "429/402; counter authoritative", "—", "Critical"),
    ]
    dr = [
        _case("DR-001", "DR", "Backup script produces artifact", "DB running", "Run scripts/db/backup.sh", "Dump file + checksum", "—", "Critical"),
        _case("DR-002", "DR", "Restore drill documented", "Drill env", "Execute restore procedure", "DB row counts spot-check; RPO/RTO recorded", "—", "Critical"),
        _case("DR-003", "DR", "Deployment rollback script", "Staging/prod-like", "Run rollback_production.sh dry-run or staging", "Previous slot restored", "—", "High"),
    ]
    gcp = [
        _case("GCP-001", "Infrastructure", "HTTPS enforced public URL", "Production DNS", "curl -I https://pocketfi.in", "301/200 TLS valid", "—", "Critical"),
        _case("GCP-002", "Infrastructure", "Firewall allows 80/443 only public", "GCP console", "Review rules", "No unexpected public ports", "—", "High"),
    ]
    fail = [
        _case(
            "FAIL-001",
            "Failure",
            "Postgres unavailable",
            "Simulate DB down",
            "Hit /ready",
            "503; no corrupt writes",
            "—",
            "Critical",
        ),
        _case(
            "FAIL-002",
            "Failure",
            "Redis unavailable rate limit fallback",
            "Stop Redis",
            "Call general API endpoints",
            "API responds; rate limiter degrades safely (document behavior)",
            "—",
            "High",
        ),
    ]
    tenant: list[list] = []
    for prefix, label in [
        ("TXN", "transaction"),
        ("ACC", "account"),
        ("AST", "asset"),
        ("LIA", "liability"),
        ("BDG", "budget"),
        ("GOL", "goal"),
        ("FIR", "FIRE calculation"),
        ("PRT", "portfolio"),
        ("CSV", "CSV import"),
        ("SMS", "SMS import"),
        ("ART", "Arthur conversation"),
        ("NTF", "notification"),
        ("SUB", "subscription"),
        ("EXP", "export"),
        ("PRF", "profile/settings"),
        ("SUP", "support ticket"),
    ]:
        tenant.extend(_tenant_rows(prefix, label))

    return {
        "06_BACKEND_API": api,
        "07_DATABASE_INTEGRITY": db,
        "08_AUTH_SESSION": auth,
        "09_TENANT_RBAC": rbac + tenant[:30],  # seed subset; full matrix in same sheet below
        "09b_TENANT_RBAC_FULL": tenant,
        "10_API_SECURITY": api + rbac[:2],
        "11_SUBSCRIPTION_PAYWALL": ent,
        "12_PAYMENT_WEBHOOK": pay,
        "13_ARTHUR_AI_SECURITY": arthur,
        "14_FINANCIAL_CORRECTNESS": fin,
        "16_RATE_LIMIT_ABUSE": rate,
        "21_BACKUP_DR_ROLLBACK": dr,
        "22_GCP_INFRASTRUCTURE": gcp,
        "25_FAILURE_DEPENDENCIES": fail,
    }


ROLE_ROWS = [
    ("Sheet", "Primary evaluator", "Also relevant", "Audit #", "Notes"),
    ("00_README", "Business Analyst", "All", "—", "Workbook instructions and release process"),
    ("01_RELEASE_DASHBOARD", "Business Analyst", "DevOps", "30", "GO/NO-GO metrics"),
    ("02_AUDIT_CHECKLIST", "Business Analyst", "Developer", "1–30", "Audit PASS/PARTIAL/FAIL (not test Result)"),
    ("03_AUDIT_TRACEABILITY", "Business Analyst", "Developer", "1–30", "Control → finding → test IDs"),
    ("04_TESTER_UAT_INDEX", "Tester", "Business Analyst", "13", "Index to legacy UAT sheets below"),
    ("01_Login & Auth", "Tester", "Developer", "2", "Legacy UAT — preserved from FINAL"),
    ("02_Onboarding", "Tester", "Business Analyst", "13", "Legacy UAT"),
    ("03_Dashboard", "Tester", "Business Analyst", "13", "Legacy UAT"),
    ("04_Portfolio", "Tester", "Developer", "11", "Legacy UAT"),
    ("05_Ledger", "Tester", "Developer", "11,12", "Legacy UAT"),
    ("06_Budget", "Tester", "Developer", "11", "Legacy UAT"),
    ("07_Goals & FIRE", "Tester", "Developer", "11", "Legacy UAT"),
    ("08_Billing & Subscriptions", "Tester", "Business Analyst", "6,24", "Legacy UAT"),
    ("09_Settings", "Tester", "Developer", "21", "Legacy UAT"),
    ("10_Admin Console", "Tester", "Developer", "5,22", "Legacy UAT"),
    ("11_Arthur AI", "Tester", "Developer", "10", "Legacy UAT"),
    ("12_Layout & Nav", "Tester", "—", "13", "Legacy UAT"),
    ("18_Website Home & Nav", "Tester", "Business Analyst", "13", "Public site UAT"),
    ("19_Website Content Pages", "Tester", "Business Analyst", "13", "Public site UAT"),
    ("20_Website Pricing & Legal", "Tester", "Business Analyst", "6,21", "Public site UAT"),
    ("21_Website SEO & Performance", "Tester", "Network", "13,19", "Performance/SEO"),
    ("22_v3 App Routing", "Tester", "Developer", "1,13", "Legacy UAT"),
    ("23_v3 Arthur & Security", "Tester", "Developer", "10,7", "Legacy UAT"),
    ("24_v3 Production Launch", "Business Analyst", "DevOps", "20,30", "Launch checklist UAT"),
    ("25_PreLaunch Gates", "Business Analyst", "DevOps", "15,20", "Gate checklist"),
    ("05_FRONTEND_APPLICATION", "Developer", "Tester", "13", "FE errors, 401/402/403, build"),
    ("06_BACKEND_API", "Developer", "Network", "1,7", "API contract and negatives"),
    ("07_DATABASE_INTEGRITY", "Developer", "DevOps", "4,12,25", "Schema + txn integrity"),
    ("08_AUTH_SESSION", "Developer", "Network", "2", "JWT/cookie/Clerk"),
    ("09_TENANT_RBAC", "Developer", "Network", "3,5,7", "Tenant + admin RBAC (sample)"),
    ("09b_TENANT_RBAC_FULL", "Developer", "Network", "3,5", "Full tenant CRUD matrix"),
    ("10_API_SECURITY", "Developer", "Network", "7", "Adversarial API security"),
    ("11_SUBSCRIPTION_PAYWALL", "Developer", "Business Analyst", "6", "Entitlements"),
    ("12_PAYMENT_WEBHOOK", "Developer", "DevOps", "24", "Razorpay webhooks"),
    ("13_ARTHUR_AI_SECURITY", "Developer", "—", "10", "AI safety"),
    ("14_FINANCIAL_CORRECTNESS", "Developer", "Business Analyst", "11", "Known fixtures"),
    ("15_CONCURRENCY_IDEMPOTENCY", "Developer", "DevOps", "26", "Races and duplicates"),
    ("16_RATE_LIMIT_ABUSE", "Developer", "Network", "8", "429 abuse"),
    ("17_PERFORMANCE_LOAD", "DevOps", "Network", "19", "Load tests / saturation"),
    ("18_CICD_SUPPLY_CHAIN", "DevOps", "Developer", "15,16", "CI, lockfile, scans"),
    ("19_OBSERVABILITY_LOGGING", "DevOps", "Developer", "17", "Logs, metrics, alerts"),
    ("20_DEPLOYMENT_CONTAINER", "DevOps", "Developer", "28", "Docker, non-root"),
    ("21_BACKUP_DR_ROLLBACK", "DevOps", "Developer", "20", "Backup/restore/rollback"),
    ("22_GCP_INFRASTRUCTURE", "DevOps", "Network", "18", "VM, TLS, firewall, IAM"),
    ("23_PRIVACY_DATA", "Business Analyst", "Developer", "21", "DPDP, export/delete"),
    ("24_ADMIN_AUDITABILITY", "Developer", "Business Analyst", "22", "Admin audit trail"),
    ("25_FAILURE_DEPENDENCIES", "DevOps", "Network", "23,29", "Outage behavior"),
    ("26_MIGRATION_SCHEMA", "Developer", "DevOps", "25", "Alembic governance"),
    ("27_BACKGROUND_ASYNC", "Developer", "DevOps", "27", "Jobs/worker"),
    ("28_DEFECT_CHANGES", "All", "Business Analyst", "—", "Defect tracker"),
    ("29_GO_LIVE_SIGNOFF", "Business Analyst", "DevOps", "30", "Formal signoff"),
    ("13_Backend API", "Developer", "Tester", "7", "Legacy API UAT from FINAL"),
    ("14_E2E Integration", "Tester", "Developer", "14", "Legacy E2E from FINAL"),
]


def _audit_checklist_rows() -> list[list]:
    areas = [
        (1, "Architecture & Code Quality"),
        (2, "Authentication & Session Security"),
        (3, "Tenant Isolation"),
        (4, "PostgreSQL / Supabase / RLS"),
        (5, "Authorization & RBAC"),
        (6, "Subscription / Paywall"),
        (7, "API Security"),
        (8, "Rate Limiting & Abuse"),
        (9, "Secrets & Credentials"),
        (10, "Arthur / AI Security"),
        (11, "Financial Correctness"),
        (12, "Data Integrity & Transactions"),
        (13, "Frontend Production Readiness"),
        (14, "Testing"),
        (15, "CI/CD"),
        (16, "Dependency & Supply Chain"),
        (17, "Logging & Observability"),
        (18, "GCP Infrastructure"),
        (19, "Scalability"),
        (20, "Backup / DR / Rollback"),
        (21, "Privacy & Data Lifecycle"),
        (22, "Auditability & Administration"),
        (23, "Production Failure Scenarios"),
        (24, "Payment & Webhook Security"),
        (25, "Migration & Schema Governance"),
        (26, "Concurrency & Idempotency"),
        (27, "Background Jobs & Async"),
        (28, "Container & Runtime Security"),
        (29, "External Dependencies"),
        (30, "Operational Governance"),
    ]
    rows = []
    for num, name in areas:
        rows.append([f"AUD-{num:03d}", num, name, "", "", "E_", "Not Assessed", "", ""])
    return rows


def build() -> str:
    if not os.path.isfile(SOURCE):
        raise FileNotFoundError(SOURCE)
    os.makedirs(os.path.dirname(OUTPUT), exist_ok=True)
    shutil.copy2(SOURCE, OUTPUT)
    wb = openpyxl.load_workbook(OUTPUT)

    # Rename Index for clarity
    if "Index" in wb.sheetnames:
        wb["Index"].title = "LEGACY_Index"

    # Role matrix
    ws_role = wb.create_sheet("00_ROLE_SHEET_MATRIX", 0)
    ws_role["A1"] = "PocketFi v3 — Sheet ownership by evaluator role"
    ws_role["A1"].font = TITLE_FONT
    ws_role["A2"] = META
    for c, h in enumerate(ROLE_ROWS[0], 1):
        cell = ws_role.cell(row=3, column=c, value=h)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
    for r, row in enumerate(ROLE_ROWS[1:], 4):
        for c, val in enumerate(row, 1):
            ws_role.cell(row=r, column=c, value=val)

    readme = wb.create_sheet("00_README", 0)
    readme["A1"] = "PocketFi v3 Launch Evaluation Workbook"
    readme["A1"].font = TITLE_FONT
    lines = [
        META,
        "",
        "1. Legacy UAT sheets (01–25, Website, etc.) are preserved from PocketFi_v3_UAT_Testcase_FINAL.xlsx.",
        "2. New enterprise sheets (06–27, 29) add developer/security/DevOps test seeds — all Not Tested.",
        "3. Use 02_AUDIT_CHECKLIST for audit PASS/PARTIAL/FAIL; do not mix with test Actual Result.",
        "4. See 00_ROLE_SHEET_MATRIX for Tester / Developer / Business Analyst / DevOps / Network ownership.",
        "5. Record Build/Git SHA on each execution when testing a frozen release.",
    ]
    for i, line in enumerate(lines, 2):
        readme.cell(row=i, column=1, value=line)

    # Audit checklist sheet
    ws_audit = wb.create_sheet("02_AUDIT_CHECKLIST", 2)
    audit_headers = [
        "Control ID",
        "Audit #",
        "Audit Area",
        "Finding",
        "Evidence Notes",
        "Evidence Level",
        "Audit Status",
        "Linked Test IDs",
        "Acceptance",
    ]
    ws_audit["A1"] = "30-Domain Enterprise Audit Checklist"
    ws_audit["A1"].font = TITLE_FONT
    ws_audit["A2"] = META
    for c, h in enumerate(audit_headers, 1):
        cell = ws_audit.cell(row=3, column=c, value=h)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
    for r, row in enumerate(_audit_checklist_rows(), 4):
        for c, val in enumerate(row, 1):
            ws_audit.cell(row=r, column=c, value=val)

    # Tester UAT index pointing to legacy sheets
    legacy_uat = [
        s
        for s in wb.sheetnames
        if s not in ("00_README", "00_ROLE_SHEET_MATRIX", "02_AUDIT_CHECKLIST")
        and not s.startswith(("06_", "07_", "08_", "09", "10_", "11_", "12_", "13_", "14_", "16_", "17_", "18_CICD"))
        and s.startswith(("01_", "02_", "03_", "04_", "05_", "06_", "07_", "08_", "09_", "10_", "11_", "12_", "13_", "14_", "18_", "19_", "20_", "21_", "22_", "23_", "24_", "25_"))
    ]
    _write_sheet(
        wb,
        "04_TESTER_UAT_INDEX",
        "Tester UAT — legacy sheet index (execute cases on listed sheets)",
        [
            _case(f"UAT-IDX-{i:03d}", "UAT Index", f"Execute sheet: {name}", "Environment ready", f"Open sheet '{name}' and run all Not Tested rows", "All cases recorded", name, "High")
            for i, name in enumerate(sorted(set(legacy_uat)), 1)
        ],
    )

    wb.create_sheet("01_RELEASE_DASHBOARD", 1)
    wb["01_RELEASE_DASHBOARD"]["A1"] = "Release Dashboard (populate formulas manually in Excel)"
    wb["01_RELEASE_DASHBOARD"]["A2"] = "Track: Total / Not Tested / Pass / Fail / P0 blockers / GO-NO-GO"

    wb.create_sheet("03_AUDIT_TRACEABILITY", 3)
    wb["03_AUDIT_TRACEABILITY"]["A1"] = "Audit Control → Finding → Test ID → Evidence"

    seeds = _seed_enterprise_cases()
    for sheet_name, rows in seeds.items():
        _write_sheet(wb, sheet_name, f"Launch evaluation — {sheet_name}", rows)

    # Placeholder sheets (empty headers)
    for empty in (
        "05_FRONTEND_APPLICATION",
        "15_CONCURRENCY_IDEMPOTENCY",
        "17_PERFORMANCE_LOAD",
        "18_CICD_SUPPLY_CHAIN",
        "19_OBSERVABILITY_LOGGING",
        "20_DEPLOYMENT_CONTAINER",
        "23_PRIVACY_DATA",
        "24_ADMIN_AUDITABILITY",
        "26_MIGRATION_SCHEMA",
        "27_BACKGROUND_ASYNC",
        "28_DEFECT_CHANGES",
        "29_GO_LIVE_SIGNOFF",
    ):
        if empty not in wb.sheetnames:
            _write_sheet(wb, empty, empty, [])

    wb.save(OUTPUT)
    return os.path.abspath(OUTPUT)


if __name__ == "__main__":
    path = build()
    print(path)
