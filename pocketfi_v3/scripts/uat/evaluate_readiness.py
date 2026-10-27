#!/usr/bin/env python3
"""Consolidate UAT and privacy cases, run the checks a local tool can judge,
and write a readiness report.

A case is pass only when the mapped check is the case itself. A related test
that covers part of the expected result is partial. Operational, legal, and
browser-only cases stay manual or untested. Nothing in this report updates
the UAT workbook status.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict
from datetime import UTC, datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
CASES_DIR = ROOT / "docs" / "launch" / "uat-cases"
RESULTS_DIR = ROOT / "docs" / "launch" / "uat-results"
PYTEST = ROOT / "backend" / ".venv" / "bin" / "python"
JUNIT = RESULTS_DIR / "readiness-pytest.xml"

PYTEST_FILES = [
    "tests/test_privacy_policy.py",
    "tests/test_security_audit.py",
    "tests/test_dpdp_erasure.py",
    "tests/test_payment_webhook_order.py",
    "tests/test_sebi_guard_and_monte_carlo.py",
    "tests/test_otp_security.py",
    "tests/test_feedback_admin_auth.py",
    "tests/test_outbox_reliability.py",
    "tests/test_worker_heartbeat_keepalive.py",
    "tests/test_email_service.py",
    "tests/test_offline_sync_integration.py",
    "tests/test_calculator_parity.py",
    "tests/test_cache_correctness.py",
    "tests/ingestion/test_import_commit_validation.py",
    "tests/ingestion/test_tabular_extract.py",
    "tests/ingestion/test_enterprise_regression.py",
]

# node substrings must all pass. verdict is the strongest claim those nodes support.
PYTEST_MAP: dict[str, dict] = {
    "API-007": {
        "verdict": "pass",
        "nodes": [
            "test_b_cannot_list_a_data",
            "test_b_cannot_mutate_a_resources",
            "test_b_cannot_attach_transaction_to_a_account",
            "test_b_cannot_propose_changes_to_a_transaction",
            "test_b_cannot_read_or_apply_a_proposal",
        ],
        "evidence": "User B listing, mutating, and proposing against user A returned not-found or forbidden.",
    },
    "LA-014": {
        "verdict": "partial",
        "nodes": [
            "test_every_protected_route_rejects_forged_or_expired_tokens[expired]",
            "test_revoked_token_version_is_rejected",
        ],
        "evidence": "Expired and revoked tokens are rejected by the API. The browser redirect was not exercised.",
    },
    "LA-016": {
        "verdict": "partial",
        "nodes": ["test_otp_stored_hashed_not_plaintext"],
        "evidence": "A correct OTP is stored as sha256 and accepted once in a unit test. Expired, reused, and wrong codes were not exercised through the API.",
    },
    "AD-012": {
        "verdict": "partial",
        "nodes": [
            "test_admin_routes_forbidden_for_regular_user",
            "test_admin_support_tickets_forbidden_for_regular_user",
        ],
        "evidence": "A normal user is forbidden on admin APIs. The admin UI was not opened in a browser.",
    },
    "ST-011": {
        "verdict": "partial",
        "nodes": ["test_all_user_id_tables_covered_in_erasure"],
        "evidence": "Every user_id table is in the erasure registry or the exemption list. A live account deletion was not performed.",
    },
    "PRV-003": {
        "verdict": "pass",
        "nodes": [
            "test_loan_numbers_keep_only_the_last_four_by_default",
            "test_bank_sms_is_dropped_unless_the_user_opts_in",
            "test_missing_preferences_use_the_restrictive_defaults",
        ],
        "evidence": "Defaults drop bank SMS and keep only the last four digits of a loan number.",
    },
    "PRV-005": {
        "verdict": "pass",
        "nodes": ["test_payment_payload_drops_contact_fields"],
        "evidence": "Email and UPI VPA are removed from a stored payment payload. Amount and order id remain.",
    },
    "BL-012": {
        "verdict": "partial",
        "nodes": [
            "test_verify_then_webhook_keeps_order_id",
            "test_webhook_before_verify_does_not_404",
        ],
        "evidence": "Signed Razorpay webhook fixtures are accepted and do not double-activate. An unsigned rejection was not asserted in this run.",
    },
    "BL-013": {
        "verdict": "partial",
        "nodes": ["test_verify_then_webhook_keeps_order_id"],
        "evidence": "A second signed capture for the same payment returns already_processed.",
    },
    "BL-014": {
        "verdict": "pass",
        "nodes": [
            "test_verify_then_webhook_keeps_order_id",
            "test_webhook_before_verify_does_not_404",
        ],
        "evidence": "Verify-then-webhook and webhook-before-verify leave one captured payment and the same order id.",
    },
    "LD-013": {
        "verdict": "partial",
        "nodes": ["test_commit_idempotent_replay_skips_second_insert"],
        "evidence": "Replaying the same import row does not insert a second transaction. A full CSV upload through the UI was not run.",
    },
    "LD-014": {
        "verdict": "partial",
        "nodes": ["test_malformed_xlsx", "test_oversized_upload", "test_unsupported_extension", "test_blank_workbook_rejected"],
        "evidence": "Malformed, oversized, blank, and unknown spreadsheet uploads are rejected. A formula-injection CSV was not part of this run.",
    },
    "GATE-002": {
        "verdict": "partial",
        "nodes": ["test_b_cannot_list_a_data", "test_b_cannot_mutate_a_resources", "test_admin_routes_forbidden_for_regular_user"],
        "evidence": "Cross-user ledger access and admin APIs are denied. Paid-feature enforcement was not swept endpoint by endpoint.",
    },
    "GATE-004": {
        "verdict": "partial",
        "nodes": ["test_commit_idempotent_replay_skips_second_insert", "test_malformed_xlsx", "test_oversized_upload"],
        "evidence": "Import replay and bad workbooks are covered. Formula injection is not.",
    },
    "GATE-006": {
        "verdict": "partial",
        "nodes": [
            "test_all_user_id_tables_covered_in_erasure",
            "test_bank_sms_is_dropped_unless_the_user_opts_in",
            "test_payment_payload_drops_contact_fields",
        ],
        "evidence": "Erasure registry, SMS default, and payment-contact stripping passed. Export completeness and cache clearing were not run.",
    },
    "GATE-018": {
        "verdict": "partial",
        "nodes": [
            "test_run_worker_loop_wraps_claimed_job_in_heartbeat_keepalive",
            "test_run_worker_loop_wraps_maintenance_tick_in_heartbeat_keepalive",
        ],
        "evidence": "The worker loop wraps jobs and maintenance in a heartbeat. A live worker process was not observed.",
    },
    "GATE-019": {
        "verdict": "partial",
        "nodes": [
            "test_claim_email_outbox_rows_uses_skip_locked",
            "test_enqueue_email_idempotent_key",
            "test_reclaim_stale_email_outbox_leases_resets_to_queued",
        ],
        "evidence": "Outbox claim, idempotency, and lease recovery passed. SMTP delivery was not sent.",
    },
    "AA-012": {
        "verdict": "partial",
        "nodes": ["test_proposal_apply_rejects_invalid_changes", "test_b_cannot_read_or_apply_a_proposal"],
        "evidence": "Invalid and cross-user proposal applies are rejected. The Review and apply screen was not clicked.",
    },
    "V3A-005": {
        "verdict": "partial",
        "nodes": ["test_client_supplied_identity_cannot_override_token"],
        "evidence": "A client-supplied user id does not override the token. Paid API flags were not swept.",
    },
}

HTTP_VERDICT = {
    "V3P-001": "partial",
    "PRV-001": "pass",
    "PRV-002": "pass",
    "WEB-006": "partial",
    "AD-012": "partial",
    "API-008": "partial",
    "GATE-009": "partial",
}

MANUAL_SIGNALS = {
    "backup": "Needs a recorded restore drill.",
    "restore": "Needs a recorded restore drill.",
    "alert": "Needs a real alert receiver.",
    "razorpay": "Needs the payment provider sandbox or live webhook.",
    "payment": "Needs the payment provider sandbox or live webhook.",
    "accessibility": "Needs a person using the interface.",
    "screen-reader": "Needs a person using the interface.",
    "responsive": "Needs a representative device.",
    "legal": "Needs product and legal approval.",
    "seo": "Needs a browser or search-tool review.",
    "sign-off": "Needs a release owner decision.",
    "waiver": "Needs a written release waiver.",
    "production database": "Needs a production-like operation.",
    "live webhook": "Needs the payment provider sandbox or live webhook.",
}


def load_cases() -> list[dict]:
    catalog = json.loads((CASES_DIR / "catalog.json").read_text(encoding="utf-8"))
    cases = catalog["cases"]
    privacy = json.loads((CASES_DIR / "privacy-consent.json").read_text(encoding="utf-8"))
    known = {case["id"] for case in cases}
    for case in privacy["cases"]:
        if case["id"] in known:
            continue
        cases.append({
            "id": case["id"],
            "title": case["title"],
            "category": "Privacy",
            "priority": case.get("priority", "High"),
            "launch_gate": bool(case.get("launch_gate")),
            "team": "Security & Compliance",
            "status": "Not Tested",
            "public_surface": True,
            "preconditions": case.get("preconditions", ""),
            "steps": "\n".join(case.get("steps", [])),
            "expected": case.get("expected", ""),
            "source": "privacy-consent.json",
        })
    return cases


def load_http_cases() -> list[dict]:
    found = []
    for path in sorted(CASES_DIR.glob("*.json")):
        payload = json.loads(path.read_text(encoding="utf-8"))
        for case in payload.get("cases", []):
            if case.get("checks"):
                found.append(case)
    return found


def http_request(base: str, check: dict) -> tuple[int, str, dict[str, str]]:
    data = None
    headers = {"accept": "application/json, text/html"}
    if "json" in check:
        data = json.dumps(check["json"]).encode()
        headers["content-type"] = "application/json"
    req = urllib.request.Request(base.rstrip("/") + check["path"], data=data, headers=headers, method=check.get("method", "GET"))
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            return response.status, response.read().decode("utf-8", errors="replace"), {k.lower(): v for k, v in response.headers.items()}
    except urllib.error.HTTPError as exc:
        return exc.code, exc.read().decode("utf-8", errors="replace"), {k.lower(): v for k, v in exc.headers.items()}


def run_http(api: str, web: str) -> dict[str, dict]:
    results: dict[str, dict] = {}
    for case in load_http_cases():
        problems = []
        for check in case["checks"]:
            base = api if check["target"] == "api" else web
            try:
                status, body, headers = http_request(base, check)
            except Exception as exc:  # noqa: BLE001
                problems.append(f"{check['path']}: {exc}")
                continue
            if status != check["expect_status"]:
                problems.append(f"{check['path']} returned {status}, expected {check['expect_status']}")
            for needle in check.get("body_contains", []):
                if needle not in body:
                    problems.append(f"{check['path']} body missing {needle!r}")
            for name, expected in check.get("header_contains", {}).items():
                if expected.lower() not in headers.get(name.lower(), "").lower():
                    problems.append(f"{check['path']} header {name} missing {expected!r}")
        verdict = "fail" if problems else HTTP_VERDICT.get(case["id"], "partial")
        evidence = "; ".join(problems) if problems else f"HTTP checks against {api} and {web} matched the declared status, body, and headers."
        if verdict == "partial" and not problems:
            evidence += " This does not prove the full browser or production behavior of the case."
        results[case["id"]] = {"result": verdict, "tool": "http", "evidence": evidence}
    return results


def run_pytest() -> tuple[dict[str, str], dict]:
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    if not PYTEST.exists():
        return {}, {"result": "error", "detail": f"Missing {PYTEST}"}
    env = os.environ.copy()
    env.setdefault("DATABASE_URL", "postgresql://postgres:postgres@localhost:5432/pocketfi_test")
    command = [str(PYTEST), "-m", "pytest", *PYTEST_FILES, "-q", f"--junitxml={JUNIT}"]
    completed = subprocess.run(command, cwd=ROOT / "backend", env=env, capture_output=True, text=True, check=False)
    nodes: dict[str, str] = {}
    if JUNIT.exists():
        root = ET.parse(JUNIT).getroot()
        for case in root.iter("testcase"):
            name = case.attrib.get("name", "")
            failed = case.find("failure") is not None or case.find("error") is not None
            skipped = case.find("skipped") is not None
            nodes[name] = "skipped" if skipped else "failed" if failed else "passed"
    summary = {
        "result": "passed" if completed.returncode == 0 else "failed",
        "exit_code": completed.returncode,
        "passed_nodes": sum(1 for status in nodes.values() if status == "passed"),
        "failed_nodes": sum(1 for status in nodes.values() if status == "failed"),
        "tail": (completed.stdout + "\n" + completed.stderr)[-4000:],
    }
    return nodes, summary


def apply_pytest(nodes: dict[str, str]) -> dict[str, dict]:
    applied = {}
    for case_id, spec in PYTEST_MAP.items():
        def matches(node: str) -> list[str]:
            return [name for name in nodes if name == node or name.startswith(node + "[")]

        missing = [node for node in spec["nodes"] if not matches(node)]
        failed = [name for node in spec["nodes"] for name in matches(node) if nodes.get(name) == "failed"]
        skipped = [name for node in spec["nodes"] for name in matches(node) if nodes.get(name) == "skipped"]
        if missing or skipped:
            applied[case_id] = {
                "result": "error",
                "tool": "pytest",
                "evidence": f"Mapped tests did not run: {', '.join(missing + skipped)}",
            }
        elif failed:
            applied[case_id] = {
                "result": "fail",
                "tool": "pytest",
                "evidence": f"Failed: {', '.join(failed)}. {spec['evidence']}",
            }
        else:
            applied[case_id] = {"result": spec["verdict"], "tool": "pytest", "evidence": spec["evidence"]}
    return applied


def manual_reason(case: dict) -> str | None:
    blob = f"{case.get('title', '')} {case.get('expected', '')} {case.get('steps', '')}".lower()
    for signal, reason in MANUAL_SIGNALS.items():
        if signal in blob:
            return reason
    return None


def merge(cases: list[dict], http: dict[str, dict], pytest_results: dict[str, dict]) -> list[dict]:
    merged = []
    for case in cases:
        case_id = case["id"]
        if case_id in pytest_results and case_id in http:
            chosen = dict(pytest_results[case_id])
            chosen["evidence"] = f"{chosen['evidence']} HTTP: {http[case_id]['evidence']}"
            chosen["tool"] = "pytest+http"
        elif case_id in pytest_results:
            chosen = pytest_results[case_id]
        elif case_id in http:
            chosen = http[case_id]
        else:
            reason = manual_reason(case)
            chosen = {
                "result": "manual" if reason else "untested",
                "tool": "none",
                "evidence": reason or "No direct automated assertion is mapped to this case.",
            }
        merged.append({
            "id": case_id,
            "title": case.get("title", ""),
            "priority": case.get("priority", ""),
            "launch_gate": bool(case.get("launch_gate")),
            "team": case.get("team", ""),
            "public_surface": bool(case.get("public_surface")),
            "category": case.get("category", ""),
            **chosen,
        })
    return merged


def main() -> int:
    api = os.environ.get("UAT_API_URL", "http://127.0.0.1:8000")
    web = os.environ.get("UAT_WEB_URL", "http://127.0.0.1:3000")
    cases = load_cases()
    http = run_http(api, web)
    nodes, pytest_summary = run_pytest()
    applied = apply_pytest(nodes)
    merged = merge(cases, http, applied)
    counts = Counter(item["result"] for item in merged)
    gates = [item for item in merged if item["launch_gate"]]
    gate_counts = Counter(item["result"] for item in gates)
    by_team: dict[str, Counter] = defaultdict(Counter)
    for item in merged:
        by_team[item["team"]][item["result"]] += 1
    report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "api": api,
        "web": web,
        "totals": dict(counts),
        "case_count": len(merged),
        "launch_gate": dict(gate_counts),
        "launch_gate_count": len(gates),
        "critical": dict(Counter(item["result"] for item in merged if item["priority"] == "Critical")),
        "by_team": {team: dict(counter) for team, counter in sorted(by_team.items())},
        "pytest": {key: value for key, value in pytest_summary.items() if key != "tail"},
        "pytest_tail": pytest_summary.get("tail", ""),
        "cases": merged,
    }
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    destination = RESULTS_DIR / f"readiness-{stamp}.json"
    destination.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "file": str(destination),
        "totals": report["totals"],
        "launch_gate": report["launch_gate"],
        "pytest": report["pytest"],
    }, indent=2))
    return 0 if counts.get("fail", 0) == 0 and counts.get("error", 0) == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
