#!/usr/bin/env python3
"""Run the public HTTP checks declared in docs/launch/uat-cases.

Cases with an empty checks list are reported as manual. A passed HTTP check
is evidence for that request only; it does not mark the UAT workbook Passed.
"""

from __future__ import annotations

import argparse
import json
import os
import urllib.error
import urllib.request
from datetime import UTC, datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
CASES_DIR = ROOT / "docs" / "launch" / "uat-cases"
RESULTS_DIR = ROOT / "docs" / "launch" / "uat-results"


def load_suites(paths: list[Path]) -> list[dict]:
    suites = []
    for path in paths:
        payload = json.loads(path.read_text(encoding="utf-8"))
        if "cases" in payload and any("checks" in case for case in payload["cases"]):
            payload["_file"] = str(path.relative_to(ROOT))
            suites.append(payload)
    return suites


def request(base: str, check: dict) -> tuple[int, str, dict[str, str]]:
    url = base.rstrip("/") + check["path"]
    data = None
    headers = {"accept": "application/json, text/html"}
    if "json" in check:
        data = json.dumps(check["json"]).encode()
        headers["content-type"] = "application/json"
    req = urllib.request.Request(url, data=data, headers=headers, method=check.get("method", "GET"))
    try:
        with urllib.request.urlopen(req, timeout=15) as response:
            body = response.read().decode("utf-8", errors="replace")
            return response.status, body, {k.lower(): v for k, v in response.headers.items()}
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        return exc.code, body, {k.lower(): v for k, v in exc.headers.items()}


def evaluate(check: dict, status: int, body: str, headers: dict[str, str]) -> list[str]:
    failures = []
    if status != check["expect_status"]:
        failures.append(f"status {status}, expected {check['expect_status']}")
    for needle in check.get("body_contains", []):
        if needle not in body:
            failures.append(f"body missing {needle!r}")
    for name, expected in check.get("header_contains", {}).items():
        actual = headers.get(name.lower(), "")
        if expected.lower() not in actual.lower():
            failures.append(f"header {name} missing {expected!r}")
    return failures


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--api", default=os.environ.get("UAT_API_URL", "http://127.0.0.1:8000"))
    parser.add_argument("--web", default=os.environ.get("UAT_WEB_URL", "http://127.0.0.1:3000"))
    args = parser.parse_args()
    suites = load_suites(sorted(CASES_DIR.glob("*.json")))
    results = []
    failed = 0
    for suite in suites:
        for case in suite["cases"]:
            checks = case.get("checks") or []
            if not checks:
                results.append({"id": case["id"], "result": "manual", "title": case["title"], "file": suite["_file"]})
                continue
            case_failures = []
            for check in checks:
                base = args.api if check["target"] == "api" else args.web
                try:
                    status, body, headers = request(base, check)
                    problems = evaluate(check, status, body, headers)
                except Exception as exc:  # noqa: BLE001 — report the target failure
                    problems = [str(exc)]
                if problems:
                    case_failures.append({"path": check["path"], "problems": problems})
            result = "passed" if not case_failures else "failed"
            failed += result == "failed"
            results.append({
                "id": case["id"],
                "result": result,
                "title": case["title"],
                "file": suite["_file"],
                "failures": case_failures,
            })
    report = {
        "generated_at": datetime.now(UTC).isoformat(),
        "api": args.api,
        "web": args.web,
        "passed": sum(1 for item in results if item["result"] == "passed"),
        "failed": sum(1 for item in results if item["result"] == "failed"),
        "manual": sum(1 for item in results if item["result"] == "manual"),
        "results": results,
    }
    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(UTC).strftime("%Y%m%d-%H%M%S")
    destination = RESULTS_DIR / f"public-http-{stamp}.json"
    destination.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({k: report[k] for k in ("passed", "failed", "manual")}, indent=2))
    for item in results:
        if item["result"] == "failed":
            print(f"FAIL {item['id']}: {item['failures']}")
    print(destination)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
