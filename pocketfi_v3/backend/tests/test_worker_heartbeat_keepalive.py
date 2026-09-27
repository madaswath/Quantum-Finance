"""Worker container heartbeat must stay fresh for the full job execution window."""

from __future__ import annotations

import time
from contextlib import contextmanager
from unittest.mock import MagicMock, patch

from app.core.config import settings
from app.workers import job_service


def test_run_worker_loop_wraps_claimed_job_in_heartbeat_keepalive():
    mock_job = MagicMock()
    mock_job.id = "job-1"
    mock_job.job_type = "reconciliation"

    @contextmanager
    def fake_keepalive(interval_seconds: float = 15.0):
        fake_keepalive.calls.append(interval_seconds)
        yield

    fake_keepalive.calls = []

    with patch.object(job_service, "run_scheduled_maintenance"):
        with patch.object(job_service, "claim_next_queued_job", side_effect=[mock_job, None]):
            with patch.object(job_service, "execute_claimed_job") as execute:
                with patch.object(job_service, "_worker_heartbeat_keepalive", side_effect=fake_keepalive):
                    job_service.run_worker_loop(run_once=True)

    assert fake_keepalive.calls.count(15.0) >= 1
    execute.assert_called_once()


def test_run_worker_loop_wraps_maintenance_tick_in_heartbeat_keepalive():
    keepalive_entries: list[str] = []

    @contextmanager
    def tracking_keepalive(interval_seconds: float = 15.0):
        keepalive_entries.append("enter")
        yield
        keepalive_entries.append("exit")

    def slow_maintenance(_db):
        time.sleep(0.01)

    with patch.object(job_service, "run_scheduled_maintenance", side_effect=slow_maintenance):
        with patch.object(job_service, "claim_next_queued_job", return_value=None):
            with patch.object(job_service, "_worker_heartbeat_keepalive", side_effect=tracking_keepalive):
                job_service.run_worker_loop(run_once=True)

    assert keepalive_entries == ["enter", "exit"]


def test_heartbeat_keepalive_refreshes_file_during_slow_job(tmp_path, monkeypatch):
    hb_path = tmp_path / "pocketfi_worker_heartbeat"
    monkeypatch.setattr(settings, "WORKER_HEARTBEAT_PATH", str(hb_path))

    real_keepalive = job_service._worker_heartbeat_keepalive

    def fast_keepalive(interval_seconds: float = 15.0):
        return real_keepalive(interval_seconds=0.05)

    monkeypatch.setattr(job_service, "_worker_heartbeat_keepalive", fast_keepalive)

    mock_job = MagicMock()
    mock_job.id = "job-slow"
    mock_job.job_type = "import_ai_sim"

    touch_times: list[float] = []
    original_touch = job_service._touch_worker_heartbeat

    def counting_touch() -> None:
        touch_times.append(time.time())
        original_touch()

    monkeypatch.setattr(job_service, "_touch_worker_heartbeat", counting_touch)

    def slow_execute(_db, _job):
        time.sleep(0.16)
        return {"status": "completed"}

    def slow_maintenance(_db):
        time.sleep(0.01)

    with patch.object(job_service, "run_scheduled_maintenance", side_effect=slow_maintenance):
        with patch.object(job_service, "claim_next_queued_job", side_effect=[mock_job, None]):
            with patch.object(job_service, "execute_claimed_job", side_effect=slow_execute):
                job_service.run_worker_loop(run_once=True)

    assert hb_path.is_file()
    assert len(touch_times) >= 3, "keepalive should refresh heartbeat multiple times during slow work"
