#!/usr/bin/env python3
"""Build / refresh PocketFi v3 UAT workbook with dedicated v3 + website test sheets."""

from __future__ import annotations

import os
from datetime import date

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
XLSX_V2 = os.path.join(ROOT, "PocketFi_v2_UAT_Testcase.xlsx")
XLSX_V3 = os.path.join(ROOT, "PocketFi_v3_UAT_Testcase.xlsx")

V3_META = (
    f"Generated: {date.today().isoformat()} | App: pocketfi_v3 | "
    "Env: Production (https://pocketfi.in) + Local (http://localhost:3000)"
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

PATH_REPLACEMENTS = {
    "/login": "/app/login",
    "/signup": "/app/signup",
    "/dashboard": "/app/overview",
    "/portfolio": "/app/assets",
    "/ledger": "/app/ledger",
    "/budget": "/app/budget",
    "/goals": "/app/goals",
    "/settings": "/app/settings",
    "/admin": "/app/admin",
    "/arthur": "/app/arthur",
    "pocketfi_v2": "pocketfi_v3",
    "Overview, Assets, Ledger": "Overview (/app/overview), Assets (/app/assets), Ledger (/app/ledger)",
}


def _row(
    tc_id: str,
    category: str,
    title: str,
    preconditions: str,
    steps: str,
    expected: str,
    test_data: str,
    priority: str,
    status: str = "Not Tested",
) -> list:
    return [tc_id, category, title, preconditions, steps, expected, test_data, priority, status, None, None, None]


# --- v3-only sheets (created / replaced each run) ---
V3_SHEETS: dict[str, list[list]] = {
    "18_Website Home & Nav": [
        _row(
            "WEB-001",
            "Website",
            "Marketing home loads at /",
            "Browser; production or localhost:3000",
            "1. Open /\n2. Verify hero headline, value props, footer\n3. Check no /app shell sidebar",
            "Public layout only; hero + CTAs visible; footer links present",
            "https://pocketfi.in/",
            "Critical",
        ),
        _row(
            "WEB-002",
            "Website",
            "Primary CTA routes to app signup/login",
            "On /",
            "1. Click Get Started / Sign up\n2. Click Sign in",
            "Navigates to /app/signup and /app/login respectively; no full page error",
            "CTA buttons",
            "Critical",
        ),
        _row(
            "WEB-003",
            "Website",
            "Public header navigation links work",
            "On /",
            "1. Click Features, Pricing, Security, About, FAQ, Contact in header\n2. Verify URL and page title",
            "Each PUBLIC_PATHS route loads: /features /pricing /security /about /faq /contact",
            "Public header",
            "High",
        ),
        _row(
            "WEB-004",
            "Website",
            "Logo returns to home",
            "Any public page",
            "1. Navigate to /pricing\n2. Click PocketFi logo",
            "Returns to / without full reload error",
            "Logo link",
            "Medium",
        ),
        _row(
            "WEB-005",
            "Website",
            "Mobile public header is usable",
            "Viewport 390×844",
            "1. Open / on mobile\n2. Open hamburger/menu if present\n3. Tap Pricing and Sign in",
            "Nav accessible; touch targets ≥44px; no horizontal scroll overflow",
            "Chrome DevTools mobile",
            "High",
        ),
        _row(
            "WEB-006",
            "Website",
            "Unauthenticated user cannot access /app/overview",
            "Logged out; cleared storage",
            "1. Open /app/overview directly",
            "Redirected to /app/login; no dashboard data flash",
            "Incognito session",
            "Critical",
        ),
        _row(
            "WEB-007",
            "Website",
            "Public pages do not load authenticated app chrome",
            "Logged out",
            "1. Visit /, /pricing, /features\n2. Confirm no Sidebar/MobileNav/Arthur FAB",
            "Only PublicLayout header/footer; no app shell",
            "Visual check",
            "High",
        ),
        _row(
            "WEB-008",
            "Website",
            "Footer legal links resolve",
            "On /",
            "1. Click Terms, Privacy, Refund Policy, Cancellation in footer",
            "Routes /terms /privacy /refund-policy /cancellation-policy render policy content",
            "Footer",
            "High",
        ),
    ],
    "19_Website Content Pages": [
        _row(
            "WEB-009",
            "Website",
            "Features page content and CTAs",
            "None",
            "1. Open /features\n2. Scroll all sections\n3. Click upgrade/signup CTA",
            "Feature grid renders; CTA goes to /app/signup or /pricing",
            "/features",
            "High",
        ),
        _row(
            "WEB-010",
            "Website",
            "Security page trust messaging",
            "None",
            "1. Open /security\n2. Verify encryption, data handling, DPDP copy",
            "Security claims present; no broken images; readable on mobile",
            "/security",
            "High",
        ),
        _row(
            "WEB-011",
            "Website",
            "About page loads team/mission content",
            "None",
            "1. Open /about",
            "About content renders; header/footer consistent",
            "/about",
            "Medium",
        ),
        _row(
            "WEB-012",
            "Website",
            "FAQ page accordion/interaction",
            "None",
            "1. Open /faq\n2. Expand 3 questions",
            "Answers expand/collapse; no layout jump breaking nav",
            "/faq",
            "Medium",
        ),
        _row(
            "WEB-013",
            "Website",
            "Contact page form or support channel",
            "None",
            "1. Open /contact\n2. Submit valid inquiry if form exists",
            "Contact method visible; validation on empty submit; success/error feedback",
            "test@example.com",
            "High",
        ),
        _row(
            "WEB-014",
            "Website",
            "404 page for unknown public route",
            "None",
            "1. Open /this-page-does-not-exist",
            "NotFoundPage with link back to / and /app/login",
            "Invalid URL",
            "Medium",
        ),
        _row(
            "WEB-015",
            "Website",
            "Cross-page navigation preserves scroll reset",
            "None",
            "1. Scroll /features to bottom\n2. Navigate to / via header",
            "Home loads at top; no stale scroll position",
            "Navigation",
            "Low",
        ),
        _row(
            "WEB-016",
            "Website",
            "External links open safely",
            "On any public page",
            "1. Click any external social/support links\n2. Inspect rel/target",
            "target=_blank with rel=noopener where applicable; no mixed-content warnings",
            "Footer social",
            "Medium",
        ),
    ],
    "20_Website Pricing & Legal": [
        _row(
            "WEB-017",
            "Website",
            "Public pricing page plan matrix",
            "None",
            "1. Open /pricing\n2. Compare Free / Wealth / Pro cards",
            "Plans match backend pricing IDs; INR prices shown; feature bullets accurate",
            "/pricing",
            "Critical",
        ),
        _row(
            "WEB-018",
            "Website",
            "Pricing CTA starts in-app upgrade path",
            "Logged-in free user",
            "1. From /pricing click Upgrade on Wealth\n2. Complete or dismiss checkout",
            "Routes to /app/login if logged out; opens upgrade/checkout if logged in",
            "Wealth annual",
            "Critical",
        ),
        _row(
            "WEB-019",
            "Website",
            "Terms of Service page completeness",
            "None",
            "1. Open /terms\n2. Search for subscription, refund, liability sections",
            "Legal text present; last-updated visible; readable on mobile",
            "/terms",
            "High",
        ),
        _row(
            "WEB-020",
            "Website",
            "Privacy Policy DPDP alignment",
            "None",
            "1. Open /privacy\n2. Verify data categories, retention, contact",
            "Privacy policy covers financial data, AI usage, account deletion",
            "/privacy",
            "Critical",
        ),
        _row(
            "WEB-021",
            "Website",
            "Refund policy page",
            "None",
            "1. Open /refund-policy",
            "Refund windows and Razorpay reference documented",
            "/refund-policy",
            "High",
        ),
        _row(
            "WEB-022",
            "Website",
            "Cancellation policy page",
            "None",
            "1. Open /cancellation-policy\n2. Follow link to manage subscription if present",
            "Cancellation steps clear; links to /app/settings when logged in",
            "/cancellation-policy",
            "High",
        ),
    ],
    "21_Website SEO & Performance": [
        _row(
            "WEB-023",
            "Website",
            "Per-page document title and meta description",
            "None",
            "1. Visit /, /pricing, /features, /security\n2. Inspect <title> and meta description",
            "Unique SEO title/description per route via applyPublicPageSeo",
            "View source",
            "High",
        ),
        _row(
            "WEB-024",
            "Website",
            "Open Graph tags on home and pricing",
            "None",
            "1. View source on / and /pricing\n2. Validate og:title og:description og:url",
            "OG tags present for link previews",
            "Social debugger",
            "Medium",
        ),
        _row(
            "WEB-025",
            "Website",
            "Home LCP under budget on 4G",
            "Production deploy",
            "1. Lighthouse mobile on /\n2. Record LCP, CLS, INP",
            "LCP < 2.5s; CLS < 0.1; no render-blocking regressions",
            "PageSpeed Insights",
            "High",
        ),
        _row(
            "WEB-026",
            "Website",
            "Public site initial JS budget",
            "Production build",
            "1. npm run build\n2. Check dist/index.html entry chunk gzip",
            "Initial JS gzip documented; async chunks for Clerk/Recharts not on public home critical path",
            "vite build output",
            "Medium",
        ),
        _row(
            "WEB-027",
            "Website",
            "manifest.webmanifest linked from public pages",
            "None",
            "1. Inspect / for manifest link\n2. Open manifest URL",
            "PWA manifest valid; icons resolve; start_url correct",
            "/manifest.webmanifest",
            "Medium",
        ),
        _row(
            "WEB-028",
            "Website",
            "robots/sitemap strategy (if deployed)",
            "Production",
            "1. Check /robots.txt and sitemap if configured",
            "Marketing pages indexable; /app/* not over-exposed if disallowed",
            "Search console",
            "Low",
        ),
    ],
    "22_v3 App Routing": [
        _row(
            "V3R-001",
            "Routing",
            "Canonical routeRegistry matches PocketFiApp",
            "Codebase",
            "1. Compare routeRegistry.ts with PocketFiApp routes\n2. npm run test",
            "8 authenticated pages + billing results; vitest routeRegistry.test.ts passes",
            "routeRegistry.ts",
            "Critical",
        ),
        _row(
            "V3R-002",
            "Routing",
            "Legacy redirects map to /app/*",
            "None",
            "1. Open /login /overview /assets\n2. Confirm redirect to /app/*",
            "LEGACY_APP_REDIRECTS applied without history spam",
            "Legacy URLs",
            "High",
        ),
        _row(
            "V3R-003",
            "Routing",
            "Nested views documented (accounts, fire, analytics)",
            "Authenticated",
            "1. Portfolio accounts tab\n2. Goals FIRE panel\n3. Dashboard charts",
            "No phantom /app/analytics or /app/accounts routes; views embedded per registry",
            "Session tab keys",
            "High",
        ),
        _row(
            "V3R-004",
            "Billing",
            "Payment verify refetches entitlements",
            "Razorpay checkout",
            "1. Complete checkout\n2. Network: POST /billing/verify → GET /billing/entitlements",
            "Premium UI only after entitlements refresh",
            "Wealth plan",
            "Critical",
        ),
    ],
    "23_v3 Arthur & Security": [
        _row(
            "V3A-001",
            "Arthur AI",
            "Proposal shows Review & apply (not Apply)",
            "User with ledger data",
            "1. Open /app/arthur or FAB\n2. Stage proposal\n3. Read CTA copy",
            "Two-step: Review & apply → Confirm change",
            "Recategorize txn",
            "Critical",
        ),
        _row(
            "V3A-002",
            "Arthur AI",
            "Apply proposal writes via ledger service",
            "PROPOSED proposal",
            "1. Confirm change\n2. Verify ledger + GET /ledger/audit-trail",
            "Transaction updated; audit includes proposal_id",
            "Proposal ID",
            "Critical",
        ),
        _row(
            "V3A-003",
            "Security",
            "Entitlements not bypassed client-side",
            "Free plan API response",
            "1. npm run test billingStore.test.ts\n2. Attempt premium route as free user",
            "Paywall shown; vitest passes",
            "Free user",
            "Critical",
        ),
        _row(
            "V3A-004",
            "Security",
            "Touch targets on /app/login",
            "Mobile viewport",
            "1. npm run test:e2e touch-targets.spec.ts",
            "Interactive controls ≥44×44px",
            "Playwright",
            "High",
        ),
    ],
    "24_v3 Production Launch": [
        _row(
            "V3P-001",
            "Infrastructure",
            "Production HTTPS and health",
            "Deployed VM",
            "1. curl https://pocketfi.in/api/v1/health\n2. Verify TLS",
            "200 OK; valid cert; security headers",
            "pocketfi.in",
            "Critical",
        ),
        _row(
            "V3P-002",
            "Razorpay",
            "Live webhook activates subscription",
            "Live keys on VM",
            "1. Live checkout\n2. Confirm webhook + entitlements",
            "user_entitlements updated; /app/billing/success shows premium_until",
            "Live payment",
            "Critical",
        ),
        _row(
            "V3P-003",
            "PWA",
            "Offline read-only policy",
            "Installed PWA",
            "1. Load dashboard online\n2. Go offline\n3. Re-open",
            "Cached reads OK; mutations show pending/sync; no silent offline writes",
            "Chrome PWA",
            "High",
        ),
        _row(
            "V3P-004",
            "Clerk SSO",
            "Google SSO callback on production domain",
            "Clerk prod instance",
            "1. Sign in with Google on pocketfi.in\n2. Land on /app/overview",
            "/app/sso/callback resolves; profile synced",
            "Google account",
            "Critical",
        ),
        _row(
            "V3P-005",
            "Engagement",
            "Dashboard hierarchy: wealth before gamification",
            "Logged-in user",
            "1. Open /app/overview\n2. Compare KPI vs streak/quest placement",
            "Net worth/cash flow above engagement widgets",
            "Mobile + desktop",
            "Medium",
        ),
    ],
}


def _replace_v3_paths(value: str | None) -> str | None:
    if not value or not isinstance(value, str):
        return value
    out = value
    for old, new in PATH_REPLACEMENTS.items():
        out = out.replace(old, new)
    return out


def _style_header_row(ws, row: int = 3) -> None:
    fill = PatternFill("solid", fgColor="1E293B")
    font = Font(bold=True, color="FFFFFF")
    for col in range(1, len(HEADERS) + 1):
        cell = ws.cell(row=row, column=col)
        cell.font = font
        cell.fill = fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)


def _write_sheet(wb: openpyxl.Workbook, sheet_name: str, rows: list[list]) -> None:
    if sheet_name in wb.sheetnames:
        wb.remove(wb[sheet_name])
    ws = wb.create_sheet(sheet_name)
    title = sheet_name.split("_", 1)[-1] if "_" in sheet_name else sheet_name
    ws["A1"] = f"PocketFi v3 — {title}"
    ws["A1"].font = Font(bold=True, size=14)
    ws["A2"] = V3_META
    ws["A2"].alignment = Alignment(wrap_text=True)
    for col, header in enumerate(HEADERS, start=1):
        ws.cell(row=3, column=col, value=header)
    _style_header_row(ws)
    for r_idx, row in enumerate(rows, start=4):
        for c_idx, value in enumerate(row, start=1):
            cell = ws.cell(row=r_idx, column=c_idx, value=value)
            if c_idx in {5, 6, 11}:
                cell.alignment = Alignment(wrap_text=True, vertical="top")
    for col in range(1, len(HEADERS) + 1):
        ws.column_dimensions[get_column_letter(col)].width = 18 if col <= 2 else 28


def _rebuild_index(wb: openpyxl.Workbook) -> None:
    idx = wb["Index"]
    idx.delete_rows(4, idx.max_row)

    idx["A1"] = "PocketFi v3 — Master Test Case Index"
    idx["A2"] = V3_META
    idx["A3"] = "Sheet Name"
    idx["B3"] = "Module Name"
    idx["C3"] = "Total Test Cases"
    idx["D3"] = "High Priority"
    for c in "ABCD":
        idx[f"{c}3"].font = Font(bold=True)

    row = 4
    data_sheets = [s for s in wb.sheetnames if s not in {"Index"}]
    for sheet_name in data_sheets:
        module = sheet_name.split("_", 1)[-1] if "_" in sheet_name else sheet_name
        idx.cell(row=row, column=1, value=sheet_name)
        idx.cell(row=row, column=2, value=module)
        idx.cell(row=row, column=3, value=f"=COUNTA('{sheet_name}'!A4:A500)")
        idx.cell(
            row=row,
            column=4,
            value=f'=COUNTIF(\'{sheet_name}\'!H4:H500, "High")+COUNTIF(\'{sheet_name}\'!H4:H500, "Critical")',
        )
        row += 1

    idx.cell(row=row, column=1, value="TOTAL SUITE")
    idx.cell(row=row, column=2, value=f"{len(data_sheets)} modules")
    idx.cell(row=row, column=3, value=f"=SUM(C4:C{row - 1})")
    idx.cell(row=row, column=4, value=f"=SUM(D4:D{row - 1})")
    for c in "ABCD":
        idx[f"{c}{row}"].font = Font(bold=True)


def _upgrade_legacy_sheets(wb: openpyxl.Workbook) -> None:
    for sheet_name in wb.sheetnames:
        if sheet_name in {"Index"} or sheet_name in V3_SHEETS:
            continue
        ws = wb[sheet_name]
        if ws["A1"].value and isinstance(ws["A1"].value, str):
            ws["A1"].value = ws["A1"].value.replace("v2", "v3")
        ws["A2"] = V3_META
        for row in ws.iter_rows(min_row=4):
            for cell in row[:7]:
                if isinstance(cell.value, str):
                    cell.value = _replace_v3_paths(cell.value)


def _remove_old_v3_sheets(wb: openpyxl.Workbook) -> None:
    for legacy in (
        "15_Public Site & Routing",
        "16_Arthur Proposals & Security",
        "17_Production Launch",
    ):
        if legacy in wb.sheetnames:
            wb.remove(wb[legacy])


def update_workbook(source_path: str | None = None, output_path: str | None = None) -> str:
    src = source_path or (XLSX_V2 if os.path.isfile(XLSX_V2) else XLSX_V3)
    if not os.path.isfile(src):
        wb = openpyxl.Workbook()
        wb.remove(wb.active)
        wb.create_sheet("Index")
        wb.create_sheet("00_Test Summary")
    else:
        wb = openpyxl.load_workbook(src)

    _remove_old_v3_sheets(wb)
    _upgrade_legacy_sheets(wb)

    summary = wb["00_Test Summary"] if "00_Test Summary" in wb.sheetnames else wb.create_sheet("00_Test Summary")
    summary["A1"] = "PocketFi v3 — Test Summary"
    summary["A2"] = V3_META

    for sheet_name, rows in V3_SHEETS.items():
        _write_sheet(wb, sheet_name, rows)

    _rebuild_index(wb)

    out = output_path or XLSX_V3
    wb.save(out)
    if out != src and os.path.isfile(src) and src != out:
        wb.save(src)
    print(f"Updated {out}")
    if out != src:
        print(f"Also synced legacy path {src}")
    return out


if __name__ == "__main__":
    update_workbook()
