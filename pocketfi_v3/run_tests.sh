#!/usr/bin/env bash
set -e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PYTHONPATH="$DIR/backend"

echo "==============================================================="
echo "Running PocketFi v3 Backend Test Suite"
echo "==============================================================="

if command -v pytest &> /dev/null; then
    pytest "$DIR/backend/tests" -v
elif command -v /opt/anaconda3/bin/pytest &> /dev/null; then
    /opt/anaconda3/bin/pytest "$DIR/backend/tests" -v
elif command -v python3 &> /dev/null; then
    python3 -m unittest discover -s "$DIR/backend/tests"
else
    python -m unittest discover -s "$DIR/backend/tests"
fi
