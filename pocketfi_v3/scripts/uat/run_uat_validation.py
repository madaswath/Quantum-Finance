#!/usr/bin/env python3
"""Run and report PocketFi v3 UAT automation evidence.

This runner deliberately distinguishes executable checks from UAT work that
requires a human, production-like access, an external provider, or a formal
release decision.  It does *not* convert a skipped or unmapped test into a
pass.  The source of truth is the GitHub Projects import CSV generated from
the UAT workbook.

Examples:
  python scripts/uat/run_uat_validation.py --dry-run
  python scripts/uat/run_uat_validation.py --execute --suite backend
  E2E_BASE_URL=http://127.0.0.1:4173 python scripts/uat/run_uat_validation.py --execute --suite public-e2e
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CASES = ROOT / "docs/launch/github_projects_export/PocketFi_v3_GitHub_Projects_UAT_Import.csv"
DEFAULT_RESULTS = ROOT / "docs/launch/uat-results"

# A suite may provide evidence for several UAT cases, but it is never treated
# as proof that a visually judged, provider-backed, or production operation has
# passed.  Add a precise ID mapping here as coverage is automated.
SUITES: dict[str, dict[str, Any]] = {
    "backend": {
        "description": "Backend unit and integration regression suite (Postgres required for non-skipped integration tests).",
        "cwd": ROOT / "backend",
        "command": [sys.executable, "-m", "pytest", "tests/", "-q"],
        "sources": {"01_Login & Auth", "05_Ledger", "06_Budget", "07_Goals & FIRE", "09_Settings", "13_Backend API", "23_v3 Arthur & Security"},
        "ids": {"GATE-001", "GATE-002", "GATE-003", "GATE-004", "GATE-006", "GATE-007", "GATE-008", "GATE-009", "GATE-018", "GATE-019"},
        "requires": ["DATABASE_URL"],
    },
    "frontend-build": {
        "description": "Typecheck and production frontend build.",
        "cwd": ROOT / "frontend",
        "command": ["npm", "run", "build"],
        "sources": {"02_Onboarding", "03_Dashboard", "04_Portfolio", "12_Layout & Nav", "18_Website Home & Nav", "19_Website Content Pages", "20_Website Pricing & Legal", "21_Website SEO & Performance", "22_v3 App Routing"},
        "ids": {"GATE-009", "GATE-010", "GATE-011"},
        "requires": [],
    },
    "public-e2e": {
        "description": "Public SPA browser smoke path.",
        "cwd": ROOT / "e2e",
        "command": ["npm", "test", "--", "tests/public-smoke.spec.ts"],
        "sources": {"18_Website Home & Nav", "19_Website Content Pages", "20_Website Pricing & Legal"},
        "ids": set(),
        "requires": ["E2E_BASE_URL"],
    },
    "authenticated-e2e": {
        "description": "Authenticated browser critical path: sign-in, ledger, import, notifications, billing-safe page and sign-out.",
        "cwd": ROOT / "e2e",
        "command": ["npm", "test", "--", "tests/critical-path.spec.ts"],
        "sources": {"14_E2E Integration"},
        "ids": {"GATE-017"},
        "requires": ["E2E_BASE_URL", "E2E_API_URL", "E2E_CLERK_TEST_EMAIL", "E2E_CLERK_TEST_PASSWORD"],
    },
    "deployment-smoke": {
        "description": "Post-deploy HTTP health smoke checks; run only against an approved target.",
        "cwd": ROOT,
        "command": ["bash", "scripts/verify-deploy.sh"],
        "sources": {"24_v3 Production Launch"},
        "ids": {"GATE-013", "GATE-023"},
        "requires": [],
    },
}


def read_cases(path: Path) -> list[dict[str, str]]:
    with path.open(newline="", encoding="utf-8-sig") as handle:
        rows = list(csv.DictReader(handle))
    required = {"Test ID", "Title", "Sheet Tab", "Priority", "Status", "Labels"}
    missing = required - set(rows[0] if rows else [])
    if missing:
        raise ValueError(f"UAT CSV is missing columns: {', '.join(sorted(missing))}")
    return rows


def direct_suites_for_case(case: dict[str, str]) -> list[str]:
    """Suites that assert this exact UAT test ID, not merely its module."""
    return [name for name, suite in SUITES.items() if case["Test ID"] in suite["ids"]]


def related_suites_for_case(case: dict[str, str]) -> list[str]:
    """Useful regression context, deliberately not a direct UAT assertion."""
    return [name for name, suite in SUITES.items() if case["Sheet Tab"] in suite["sources"]]


def manual_reason(case: dict[str, str]) -> str | None:
    title = f"{case['Title']} {case.get('Body', '')}".lower()
    manual_signals = {
        "backup": "requires a recorded recovery drill and RPO/RTO evidence",
        "restore": "requires a recorded recovery drill and RPO/RTO evidence",
        "alert": "requires a real alert receiver and on-call response evidence",
        "payment": "requires provider sandbox/live webhook evidence",
        "razorpay": "requires provider sandbox/live webhook evidence",
        "accessibility": "requires human assistive-technology and visual review",
        "screen-reader": "requires human assistive-technology and visual review",
        "responsive": "requires representative device/browser review",
        "legal": "requires product/legal approval",
        "seo": "requires browser/search or performance-tool evidence",
        "production": "requires controlled production-like or production approval",
        "sign-off": "requires a release-owner decision",
        "waiver": "requires written release-owner approval",
    }
    for signal, reason in manual_signals.items():
        if signal in title:
            return reason
    return None


def command_available(command: list[str]) -> bool:
    import shutil
    return shutil.which(command[0]) is not None


def run_suite(name: str, execute: bool) -> dict[str, Any]:
    suite = SUITES[name]
    missing_env = [item for item in suite["requires"] if not os.environ.get(item)]
    result: dict[str, Any] = {
        "suite": name,
        "description": suite["description"],
        "command": suite["command"],
        "cwd": str(suite["cwd"]),
        "result": "planned",
        "missing_environment": missing_env,
    }
    if missing_env:
        result["result"] = "blocked"
        return result
    if not command_available(suite["command"]):
        result["result"] = "blocked"
        result["missing_command"] = suite["command"][0]
        return result
    if not execute:
        return result
    started = datetime.now(UTC)
    completed = subprocess.run(suite["command"], cwd=suite["cwd"], capture_output=True, text=True, check=False)
    result.update({
        "result": "passed" if completed.returncode == 0 else "failed",
        "exit_code": completed.returncode,
        "started_at": started.isoformat(),
        "finished_at": datetime.now(UTC).isoformat(),
        "stdout": completed.stdout[-12_000:],
        "stderr": completed.stderr[-12_000:],
    })
    return result


def markdown_report(report: dict[str, Any]) -> str:
    lines = [
        "# PocketFi v3 UAT automation evidence",
        "",
        f"Generated: {report['generated_at']}",
        f"Source: `{report['source_csv']}`",
        "",
        "## Coverage truth",
        "",
        f"- Total UAT cases: {report['summary']['total_cases']}",
        f"- Cases with an automation candidate: {report['summary']['automation_candidates']}",
        f"- Cases requiring manual/operational evidence: {report['summary']['manual_or_operational']}",
        f"- Cases not yet mapped to an automated suite: {report['summary']['unmapped']}",
        "",
        "A planned or passed suite is evidence for only an exact Test ID mapping. A related regression suite is context only and does not automatically mark a UAT case as Passed.",
        "",
        "## Suite results",
        "",
    ]
    for suite in report["suites"]:
        lines.extend([
            f"- **{suite['suite']}** — {suite['result']}",
            f"  - Command: `{' '.join(suite['command'])}`",
        ])
        if suite.get("missing_environment"):
            lines.append(f"  - Blocked by environment: {', '.join(suite['missing_environment'])}")
        if suite.get("missing_command"):
            lines.append(f"  - Missing command: {suite['missing_command']}")
    lines.extend(["", "## Manual or operational checks", ""])
    for reason, count in sorted(report["manual_reasons"].items()):
        lines.append(f"- {count}: {reason}")
    lines.extend(["", "## Case traceability", "", "| Test ID | Priority | Direct automation | Related regression | Evidence requirement |", "|---|---|---|---|---|"])
    for item in report["cases"]:
        direct = ", ".join(item["direct_automation_suites"]) or "—"
        related = ", ".join(item["related_regression_suites"]) or "—"
        evidence = item["manual_reason"] or ("Run direct suite and attach CI/log URL" if direct != "—" else "Manual evidence required; add a precise Test ID mapping when automated")
        lines.append(f"| {item['id']} | {item['priority']} | {direct} | {related} | {evidence} |")
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES, help="GitHub Projects UAT CSV generated from the workbook")
    parser.add_argument("--output-dir", type=Path, default=DEFAULT_RESULTS, help="Directory for JSON and Markdown evidence reports")
    parser.add_argument("--suite", action="append", choices=sorted(SUITES), help="Run or plan only a named suite; repeat to select multiple")
    parser.add_argument("--execute", action="store_true", help="Execute selected suites. Without this flag, emit a safe dry-run plan.")
    parser.add_argument("--dry-run", action="store_true", help="Explicit alias for the default planning behavior")
    args = parser.parse_args()
    if args.execute and args.dry_run:
        parser.error("--execute and --dry-run cannot be combined")
    if not args.cases.exists():
        parser.error(f"UAT CSV not found: {args.cases}")

    cases = read_cases(args.cases)
    requested = args.suite or list(SUITES)
    suite_results = [run_suite(name, args.execute) for name in requested]
    traceability = []
    manual_reasons: Counter[str] = Counter()
    automation_candidates = 0
    unmapped = 0
    for case in cases:
        mapped = direct_suites_for_case(case)
        related = related_suites_for_case(case)
        reason = manual_reason(case)
        if mapped:
            automation_candidates += 1
        if reason:
            manual_reasons[reason] += 1
        if not mapped and not reason:
            unmapped += 1
        traceability.append({
            "id": case["Test ID"], "title": case["Title"], "priority": case["Priority"],
            "source_sheet": case["Sheet Tab"], "direct_automation_suites": mapped,
            "related_regression_suites": related,
            "manual_reason": reason,
        })

    report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "mode": "execute" if args.execute else "dry-run",
        "source_csv": str(args.cases),
        "summary": {
            "total_cases": len(cases),
            "automation_candidates": automation_candidates,
            "manual_or_operational": sum(manual_reasons.values()),
            "unmapped": unmapped,
            "priority_counts": dict(Counter(case["Priority"] for case in cases)),
        },
        "suites": suite_results,
        "manual_reasons": dict(manual_reasons),
        "cases": traceability,
    }
    args.output_dir.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
    json_path = args.output_dir / f"uat-validation-{stamp}.json"
    md_path = args.output_dir / f"uat-validation-{stamp}.md"
    json_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    md_path.write_text(markdown_report(report), encoding="utf-8")
    print(f"Wrote {json_path}")
    print(f"Wrote {md_path}")
    print(json.dumps(report["summary"], indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
