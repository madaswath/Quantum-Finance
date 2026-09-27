"""Normalize extracted tables to CSV text (XLSX/PDF → CSV pipeline)."""

from __future__ import annotations

import csv
import io


def rows_to_csv_text(rows: list[list[str]], *, max_rows: int | None = None) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\n")
    slice_rows = rows if max_rows is None else rows[:max_rows]
    for row in slice_rows:
        writer.writerow(row)
    return buf.getvalue()
