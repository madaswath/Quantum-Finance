#!/bin/sh
set -e

# Production web worker entrypoint
# Note: Database migrations are executed strictly ONCE by the deployment orchestrator,
# NOT concurrently on per-worker container startup.

exec uvicorn main:app --host 0.0.0.0 --port 8000 "$@"
