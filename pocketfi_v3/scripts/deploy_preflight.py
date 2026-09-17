#!/usr/bin/env python3
"""
PocketFi v3 — Production Pre-Deployment Verification Script
Runs deterministic preflight checks before modifying any container or traffic routing.
Validates:
1. Environment variables & security invariants (without printing secrets).
2. Database reachability & connectivity.
3. Redis reachability.
4. Host available disk space (minimum 2.0 GB).
5. Docker daemon availability (when applicable).
"""

import os
import shutil
import subprocess
import sys
from pathlib import Path

# Add backend directory to sys.path
_POCKETFI_DIR = Path(__file__).resolve().parents[1]
_BACKEND_DIR = _POCKETFI_DIR / "backend"
if str(_BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(_BACKEND_DIR))


def log_pass(msg: str) -> None:
    print(f"  [PASS] {msg}")


def log_fail(msg: str) -> None:
    print(f"  [FAIL] {msg}", file=sys.stderr)


def log_warn(msg: str) -> None:
    print(f"  [WARN] {msg}")


def check_environment_invariants() -> bool:
    print("1. Checking Environment Invariants & Secrets...")
    from app.core.config import settings

    is_valid = True
    # 1. SECRET_KEY
    effective_secret = settings.JWT_SECRET_KEY or settings.SECRET_KEY
    if not effective_secret or len(effective_secret) < 32:
        log_fail("SECRET_KEY is missing or shorter than 32 characters.")
        is_valid = False
    elif effective_secret.startswith("pocketfi_") and settings.is_production:
        log_fail("Default/insecure SECRET_KEY detected in production environment.")
        is_valid = False
    else:
        log_pass("SECRET_KEY configured with strong entropy (>= 32 chars).")

    # 2. DATABASE_URL
    if not settings.DATABASE_URL:
        log_fail("DATABASE_URL is not configured.")
        is_valid = False
    else:
        log_pass("DATABASE_URL parameter is configured.")

    # 3. Environment & Cookies
    if settings.is_production:
        if not settings.SESSION_COOKIE_SECURE:
            log_fail("SESSION_COOKIE_SECURE must be true in production.")
            is_valid = False
        else:
            log_pass("Production cookie security flags enforced (Secure=True).")

    return is_valid


def check_database_connectivity() -> bool:
    print("2. Checking Database Connectivity & Migration State...")
    from sqlalchemy import create_engine, text
    from app.core.config import settings

    db_url = settings.DATABASE_URL
    if db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)

    try:
        engine = create_engine(db_url, connect_args={"connect_timeout": 5})
        with engine.connect() as conn:
            res = conn.execute(text("SELECT 1;")).scalar()
            if res == 1:
                log_pass("Database connection verified successfully (SELECT 1 returned 1).")
            else:
                log_fail("Database query returned unexpected result.")
                return False
            
            # Check alembic_version table if exists
            try:
                current_rev = conn.execute(text("SELECT version_num FROM alembic_version LIMIT 1;")).scalar()
                log_pass(f"Alembic current revision in database: {current_rev}")
            except Exception:
                log_warn("alembic_version table not found (new database or uninitialized).")
        return True
    except Exception as e:
        log_fail(f"Database connection failed: {type(e).__name__} (details redacted for safety)")
        return False


def check_redis_connectivity() -> bool:
    print("3. Checking Redis Connectivity...")
    from app.core.config import settings

    if not settings.REDIS_URL:
        log_warn("REDIS_URL is not configured (system will operate with in-memory sliding window).")
        return True

    try:
        import redis
        r = redis.from_url(settings.REDIS_URL, socket_timeout=3)
        if r.ping():
            log_pass("Redis connection verified successfully (PING -> PONG).")
            return True
        else:
            log_warn("Redis ping did not return True; in-memory fallback will activate.")
            return True
    except Exception as e:
        log_warn(f"Redis unreachable ({type(e).__name__}); rate limiter will use in-memory fallback.")
        return True


def check_disk_space(min_free_gb: float = 2.0) -> bool:
    print(f"4. Checking Host Disk Space (Minimum: {min_free_gb} GB)...")
    try:
        total, used, free = shutil.disk_usage("/")
        free_gb = free / (1024 ** 3)
        if free_gb < min_free_gb:
            log_fail(f"Insufficient disk space: {free_gb:.2f} GB available (requires at least {min_free_gb} GB).")
            return False
        else:
            log_pass(f"Sufficient disk space available: {free_gb:.2f} GB free.")
            return True
    except Exception as e:
        log_warn(f"Could not inspect disk usage: {e}")
        return True


def check_docker_availability() -> bool:
    print("5. Checking Docker Daemon Availability...")
    try:
        res = subprocess.run(["docker", "info"], capture_output=True, timeout=5)
        if res.returncode == 0:
            log_pass("Docker daemon is running and accessible.")
            return True
        else:
            log_warn("Docker daemon is not currently accessible on this host.")
            return True
    except Exception:
        log_warn("Docker command not found or not in PATH.")
        return True


def main() -> int:
    print("==================================================================")
    print("🔍 PocketFi v3 — Production Pre-Deployment Verification")
    print("==================================================================")

    checks = [
        check_environment_invariants(),
        check_database_connectivity(),
        check_redis_connectivity(),
        check_disk_space(),
        check_docker_availability(),
    ]

    print("==================================================================")
    if all(checks):
        print("✅ ALL PREFLIGHT CHECKS PASSED. Safe to proceed with deployment.")
        print("==================================================================")
        return 0
    else:
        print("❌ PREFLIGHT VERIFICATION FAILED. Deployment aborted to protect production.", file=sys.stderr)
        print("==================================================================", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
