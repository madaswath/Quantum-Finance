#!/usr/bin/env python3
"""Evaluate pip-audit JSON — block new fixable advisories beyond baseline allowlist."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

_REPO_ROOT = Path(__file__).resolve().parents[3]
_DEFAULT_ALLOWLIST = _REPO_ROOT / "backend" / "ci" / "pip-audit-allowlist.txt"


def _load_allowlist(path: Path) -> set[str]:
    if not path.is_file():
        return set()
    return {
        line.strip()
        for line in path.read_text().splitlines()
        if line.strip() and not line.strip().startswith("#")
    }


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("report", type=Path)
    parser.add_argument(
        "--allowlist",
        type=Path,
        default=_DEFAULT_ALLOWLIST,
        help="Vulnerability ids permitted until lockfile refresh",
    )
    parser.add_argument(
        "--strict",
        action="store_true",
        help="Fail on any fixable advisory (ignore allowlist)",
    )
    args = parser.parse_args()
    allowlist = _load_allowlist(args.allowlist)
    data = json.loads(args.report.read_text())
    deps = data if isinstance(data, list) else data.get("dependencies", [])

    fixable: list[str] = []
    blocking: list[str] = []
    for dep in deps:
        name = dep.get("name", "?")
        version = dep.get("version", "?")
        for vuln in dep.get("vulns") or []:
            fixes = vuln.get("fix_versions") or []
            if not fixes:
                continue
            vid = str(vuln.get("id") or "")
            aliases = [str(a) for a in (vuln.get("aliases") or [])]
            entry = f"{name}@{version}: {vid} (fix: {', '.join(fixes)})"
            fixable.append(entry)
            ids = {vid, *aliases} - {""}
            if args.strict or not ids.intersection(allowlist):
                blocking.append(entry)

    if not fixable:
        print("pip-audit: no fixable vulnerabilities in lockfile")
        return 0

    if blocking:
        print("pip-audit: blocking fixable advisories (upgrade deps or update allowlist after review):")
        for line in blocking[:40]:
            print(f"  - {line}")
        if len(blocking) > 40:
            print(f"  ... and {len(blocking) - 40} more")
        return 1

    print(f"pip-audit: {len(fixable)} known baseline advisories (allowlisted)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
