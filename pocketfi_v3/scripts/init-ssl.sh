#!/usr/bin/env bash
# Obtain Let's Encrypt certificate for pocketfi.in on the GCP VM (run ON the VM with sudo).
#
# Prerequisites:
#   - DNS A records for pocketfi.in and www.pocketfi.in → this VM's IP
#   - Firewall: TCP 80 and 443 open
#
# Usage (on VM, from pocketfi_v2/):
#   sudo ./scripts/init-ssl.sh you@example.com

set -euo pipefail

EMAIL="${1:-}"
DOMAIN="${DOMAIN:-pocketfi.in}"

if [[ -z "$EMAIL" ]]; then
  echo "Usage: sudo $0 <letsencrypt-email>"
  exit 1
fi

if ! command -v certbot >/dev/null 2>&1; then
  apt-get update
  apt-get install -y certbot
fi

echo "==> Stopping frontend so certbot can bind port 80 (standalone)..."
docker compose stop frontend

certbot certonly \
  --standalone \
  -d "$DOMAIN" \
  -d "www.$DOMAIN" \
  --email "$EMAIL" \
  --agree-tos \
  --non-interactive \
  --keep-until-expiring

echo "==> Starting frontend (entrypoint auto-enables HTTPS when cert exists)..."
docker compose up -d frontend
sleep 2
docker compose logs --tail=15 frontend

echo "==> Done. Verify: curl -I https://$DOMAIN"
