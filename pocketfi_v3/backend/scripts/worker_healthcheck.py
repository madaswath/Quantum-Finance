#!/usr/bin/env python3
"""Docker healthcheck: worker loop heartbeat file must be fresh."""

from __future__ import annotations

import os
import sys
import time
from pathlib import Path

DEFAULT_PATH = "/tmp/pocketfi_worker_heartbeat"
DEFAULT_MAX_AGE = 45


def main() -> int:
    path = Path(os.getenv("WORKER_HEARTBEAT_PATH", DEFAULT_PATH))
    max_age = float(os.getenv("WORKER_HEARTBEAT_MAX_AGE_SECONDS", DEFAULT_MAX_AGE))
    if not path.is_file():
        print(f"heartbeat missing: {path}", file=sys.stderr)
        return 1
    age = time.time() - path.stat().st_mtime
    if age > max_age:
        print(f"heartbeat stale: {age:.1f}s > {max_age}s", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
