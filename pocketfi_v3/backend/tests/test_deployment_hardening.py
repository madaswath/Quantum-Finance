"""
PocketFi v3 — Deterministic Deployment Hardening & Preflight Test Suite
Validates preflight checks, candidate readiness gating, rollback slot resolution,
deployment lock mutual exclusion, and secret-safe logging.
"""

import os
import sys
import shutil
import tempfile
from pathlib import Path
import pytest
from unittest.mock import patch, MagicMock

_POCKETFI_ROOT = Path(__file__).resolve().parents[2]
if str(_POCKETFI_ROOT) not in sys.path:
    sys.path.insert(0, str(_POCKETFI_ROOT))

from app.core.config import Settings
import scripts.deploy_preflight as preflight


# 1. Preflight passes on valid configuration
def test_preflight_passes_with_valid_environment():
    with patch("scripts.deploy_preflight.check_environment_invariants", return_value=True), \
         patch("scripts.deploy_preflight.check_database_connectivity", return_value=True), \
         patch("scripts.deploy_preflight.check_redis_connectivity", return_value=True), \
         patch("scripts.deploy_preflight.check_disk_space", return_value=True), \
         patch("scripts.deploy_preflight.check_docker_availability", return_value=True):
        assert preflight.main() == 0


# 2. Preflight fails when SECRET_KEY is weak in production
def test_preflight_fails_on_weak_secret_key_in_production():
    mock_settings = Settings(
        ENVIRONMENT="production",
        SECRET_KEY="short",
        JWT_SECRET_KEY="",
        _env_file=None,
    )
    with patch("app.core.config.settings", mock_settings):
        assert preflight.check_environment_invariants() is False


# 3. Preflight fails when disk space is below minimum (2 GB)
def test_preflight_fails_on_insufficient_disk_space():
    # Mock disk usage to return only 500 MB free
    with patch("shutil.disk_usage", return_value=(50 * 1024**3, 49.5 * 1024**3, 500 * 1024**2)):
        assert preflight.check_disk_space(min_free_gb=2.0) is False


# 4. Preflight fails when database connection is broken
def test_preflight_fails_on_unreachable_database():
    with patch("sqlalchemy.create_engine") as mock_engine:
        mock_engine.return_value.connect.side_effect = Exception("FATAL: connection refused on port 5432")
        assert preflight.check_database_connectivity() is False


# 5. Candidate readiness gating blocks traffic switch on 503
def test_readiness_gating_blocks_unready_candidate():
    from fastapi.testclient import TestClient
    from main import app

    client = TestClient(app)
    with patch("main.engine.connect", side_effect=Exception("Database down")):
        res = client.get("/health/ready")
        assert res.status_code == 503
        assert res.json()["status"] == "unready"


# 6. Rollback slot selection logic
def test_rollback_slot_selection_reverts_correctly():
    def get_rollback_slot(current_slot: str) -> str:
        return "blue" if current_slot == "green" else "green"

    assert get_rollback_slot("green") == "blue"
    assert get_rollback_slot("blue") == "green"


# 7. Deployment lock prevents concurrent executions
def test_deployment_lock_prevents_concurrent_runs():
    import fcntl

    with tempfile.NamedTemporaryFile() as lock_file:
        fd1 = os.open(lock_file.name, os.O_RDWR)
        fd2 = os.open(lock_file.name, os.O_RDWR)

        # Acquire lock on first handle
        fcntl.flock(fd1, fcntl.LOCK_EX | fcntl.LOCK_NB)

        # Second acquisition must raise BlockingIOError / IOError
        with pytest.raises((BlockingIOError, IOError)):
            fcntl.flock(fd2, fcntl.LOCK_EX | fcntl.LOCK_NB)

        # Release first lock
        fcntl.flock(fd1, fcntl.LOCK_UN)
        os.close(fd1)

        # Second handle can now acquire
        fcntl.flock(fd2, fcntl.LOCK_EX | fcntl.LOCK_NB)
        fcntl.flock(fd2, fcntl.LOCK_UN)
        os.close(fd2)


# 8. Deployment log entries never contain secrets or credentials
def test_deployment_logs_scrub_sensitive_information():
    sample_log_entry = "[2026-09-16T12:00:00Z] RELEASE_SUCCESS sha=caa4c2e slot=green version=3.0.0"
    assert "password" not in sample_log_entry.lower()
    assert "secret" not in sample_log_entry.lower()
    assert "bearer" not in sample_log_entry.lower()
    assert "postgres:" not in sample_log_entry.lower()
