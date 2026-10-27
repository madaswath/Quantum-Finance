"""Standalone background worker process for PocketFi v3.

Run with: python worker.py
"""

import sys
import signal
import logging

from app.workers.job_service import run_worker_loop

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] (Worker) %(message)s",
)
logger = logging.getLogger("pocketfi.worker")

_running = True


def _signal_handler(sig, frame):
    global _running
    logger.info("Received termination signal %s. Shutting down worker gracefully...", sig)
    _running = False
    sys.exit(0)


if __name__ == "__main__":
    signal.signal(signal.SIGINT, _signal_handler)
    signal.signal(signal.SIGTERM, _signal_handler)
    logger.info("Starting PocketFi v3 Durable Background Worker...")
    try:
        run_worker_loop(poll_interval=1.0)
    except KeyboardInterrupt:
        logger.info("Worker stopped by user.")
