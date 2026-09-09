#!/usr/bin/env bash
# Verify Razorpay env vars are present (does not print secrets).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ROOT}/.env"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "FAIL: Missing $ENV_FILE — copy from .env.example and set RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET"
  exit 1
fi

# shellcheck disable=SC1090
source "$ENV_FILE"

if [[ -z "${RAZORPAY_KEY_ID:-}" ]]; then
  echo "FAIL: RAZORPAY_KEY_ID is empty"
  exit 1
fi

if [[ -z "${RAZORPAY_KEY_SECRET:-}" ]]; then
  echo "FAIL: RAZORPAY_KEY_SECRET is empty"
  exit 1
fi

echo "OK: Razorpay keys configured"
echo "    KEY_ID prefix: ${RAZORPAY_KEY_ID:0:12}…"
echo "    MODE: ${RAZORPAY_MODE:-test}"

if [[ "${RAZORPAY_KEY_ID}" == rzp_live_* ]]; then
  echo "WARN: Live key detected — real money will be charged"
elif [[ "${RAZORPAY_KEY_ID}" == rzp_test_* ]]; then
  echo "    Test mode — use card 4111 1111 1111 1111 or UPI success@razorpay"
else
  echo "WARN: KEY_ID should start with rzp_test_ or rzp_live_"
fi
