#!/usr/bin/env bash
set -euo pipefail

cd /workspace/backend
if [[ ! -d .venv ]]; then
  python3 -m venv .venv
fi
.venv/bin/pip install --upgrade pip
.venv/bin/pip install -r requirements.txt

cd /workspace/frontend
npm ci
npm run build
