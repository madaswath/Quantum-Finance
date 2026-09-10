#!/usr/bin/env python3
"""Update PocketFi UAT workbook for pocketfi_v3 production launch."""

from __future__ import annotations

import os
from datetime import date

import openpyxl
from openpyxl.styles import Font

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
XLSX_PATH = os.path.join(ROOT, "PocketFi_v2_UAT_Testcase.xlsx")

V3_META = f"Generated: {date.today().isoformat()} | App: pocketfi_v3 | Env: Production (pocketfi.in) + Local dev"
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

NEW_V3_CASES = {
    "15_Public Site & Routing": [
        [
            "PS-001",
            "Public site",
            "Marketing home loads at /",
            "None",
            "1. Open https://pocketfi.in/\n2. Verify hero, CTA, footer",
            "Public home renders; Sign in links to /app/login",
            "Production URL",
            "High",
            "Not Tested",
            None,
            "v3 public website",
            None,
        ],
        [
            "PS-002",
            "Routing",
            "Canonical app routes match routeRegistry",
            "Authenticated user",
            "1. Navigate /app/overview, /app/assets, /app/ledger\n2. Compare with routeRegistry.ts",
            "All 8 authenticated pages resolve; no phantom /analytics route",
            "routeRegistry.ts",
            "High",
            "Not Tested",
            None,
            "CI: routeRegistry.test.ts",
            None,
        ],
        [
            "PS-003",
            "Billing",
            "Payment verify refetches entitlements",
            "Razorpay test/live checkout",
            "1. Complete checkout\n2. Observe network: POST /billing/verify then GET /billing/entitlements",
            "Premium UI unlocks only after entitlements refresh; not from client plan mutation",
            "Wealth annual plan",
            "Critical",
            "Not Tested",
            None,
            "billingStore authoritative",
            None,
        ],
    ],
    "16_Arthur Proposals & Security": [
        [
            "AP-001",
            "Arthur AI",
            "Proposal shows Review & apply (not Apply)",
            "Logged-in user with ledger data",
            "1. Open Arthur\n2. Trigger categorization proposal\n3. Observe CTA copy",
            "Two-step flow: Review & apply → Confirm change; no direct ledger write from chat",
            "Recategorize transaction",
            "Critical",
            "Not Tested",
            None,
            "POST /ledger/proposals/{id}/apply",
            None,
        ],
        [
            "AP-002",
            "Arthur AI",
            "Apply proposal updates ledger with audit trail",
            "Existing PROPOSED proposal",
            "1. Confirm proposal\n2. Check ledger category\n3. GET /ledger/audit-trail",
            "Transaction updated; audit event logged with proposal_id",
            "Proposal ID",
            "High",
            "Not Tested",
            None,
            "proposal_service.py",
            None,
        ],
        [
            "AP-003",
            "Security",
            "Free plan cannot bypass premium via client store",
            "Free entitlements from API",
            "1. Mock entitlements premium=false\n2. Attempt Goals/FIRE access",
            "Paywall/upgrade shown; vitest billingStore.test.ts passes",
            "Free user",
            "Critical",
            "Not Tested",
            None,
            "CI entitlement test",
            None,
        ],
    ],
    "17_Production Launch": [
        [
            "PL-001",
            "Infrastructure",
            "Production health and HTTPS",
            "Deployed VM",
            "1. curl https://pocketfi.in/api/v1/health\n2. Verify TLS cert",
            "200 OK; valid certificate; security headers present",
            "pocketfi.in",
            "Critical",
            "Not Tested",
            None,
            "DEPLOY.md checklist",
            None,
        ],
        [
            "PL-002",
            "Razorpay",
            "Live webhook activates subscription",
            "Live Razorpay keys configured",
            "1. Complete live payment\n2. Confirm webhook + entitlements",
            "user_entitlements updated; billing success page shows premium_until",
            "Live checkout",
            "Critical",
            "Not Tested",
            None,
            "RAZORPAY.md",
            None,
        ],
        [
            "PL-003",
            "PWA",
            "Offline read-only policy",
            "Installed PWA",
            "1. Load dashboard online\n2. Go offline\n3. Re-open app",
            "Cached read views work; mutations show pending/sync states; no silent offline writes",
            "Chrome PWA",
            "High",
            "Not Tested",
            None,
            "FRONTEND_ARCHITECTURE_GOVERNANCE.md §8",
            None,
        ],
        [
            "PL-004",
            "Mobile UX",
            "Primary nav touch targets ≥44px",
            "Mobile viewport 390px",
            "1. Open /app/login and mobile nav\n2. Run playwright touch-targets.spec.ts",
            "All interactive controls ≥44×44px",
            "Playwright Pixel 7",
            "High",
            "Not Tested",
            None,
            "e2e/touch-targets.spec.ts",
            None,
        ],
    ],
}


def _replace_v3_paths(value: str | None) -> str | None:
    if not value or not isinstance(value, str):
        return value
    out = value
    for old, new in PATH_REPLACEMENTS.items():
        out = out.replace(old, new)
    return out


def update_workbook() -> None:
    wb = openpyxl.load_workbook(XLSX_PATH)

    if wb.sheetnames[0] == "Index":
        idx = wb["Index"]
        idx["A1"] = "PocketFi v3 — Master Test Case Index"
        idx["A2"] = V3_META

    summary = wb["00_Test Summary"]
    summary["A1"] = "PocketFi v3 — Test Summary"
    summary["A2"] = V3_META

    for sheet_name in wb.sheetnames:
        if sheet_name in {"Index", "00_Test Summary"}:
            continue
        ws = wb[sheet_name]
        ws["A1"] = ws["A1"].value.replace("v2", "v3") if ws["A1"].value else f"PocketFi v3 — {sheet_name}"
        ws["A2"] = V3_META
        for row in ws.iter_rows(min_row=4):
            for cell in row[:7]:
                if isinstance(cell.value, str):
                    cell.value = _replace_v3_paths(cell.value)

    for sheet_name, rows in NEW_V3_CASES.items():
        if sheet_name in wb.sheetnames:
            ws = wb[sheet_name]
            wb.remove(ws)
        ws = wb.create_sheet(sheet_name)
        ws["A1"] = f"PocketFi v3 — {sheet_name.split('_', 1)[-1]}"
        ws["A1"].font = Font(bold=True, size=14)
        ws["A2"] = V3_META
        for col, header in enumerate(HEADERS, start=1):
            cell = ws.cell(row=3, column=col, value=header)
            cell.font = Font(bold=True)
        for r_idx, row in enumerate(rows, start=4):
            for c_idx, value in enumerate(row, start=1):
                ws.cell(row=r_idx, column=c_idx, value=value)

    wb.save(XLSX_PATH)
    print(f"Updated {XLSX_PATH}")


if __name__ == "__main__":
    update_workbook()
