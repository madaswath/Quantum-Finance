#!/usr/bin/env python3
"""Write golden-import.xlsx for Playwright (run from CI before E2E)."""

from __future__ import annotations

import csv
from pathlib import Path

from openpyxl import Workbook

ROOT = Path(__file__).resolve().parents[2]
CSV_PATH = ROOT / "frontend/e2e/fixtures/golden-import.csv"
XLSX_PATH = ROOT / "frontend/e2e/fixtures/golden-import.xlsx"


def main() -> None:
    rows: list[list[str]] = []
    with CSV_PATH.open(newline="", encoding="utf-8") as f:
        for row in csv.reader(f):
            rows.append(row)
    wb = Workbook()
    ws = wb.active
    ws.title = "Statement"
    for row in rows:
        ws.append(row)
    XLSX_PATH.parent.mkdir(parents=True, exist_ok=True)
    wb.save(XLSX_PATH)


if __name__ == "__main__":
    main()
