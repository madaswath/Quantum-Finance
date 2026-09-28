#!/usr/bin/env bash
# Legacy VM redeploy: pull git, rebuild images locally, migrate, restart Caddy.
# Normal releases: use deploy-tested-images.sh (GitHub Actions) — do not rebuild on the VM.
# Run ON the VM (not Cloud Shell unless it is the production host):
#   cd ~/Quantum-Finance/pocketfi_v3 && ./scripts/redeploy-fresh.sh
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# shellcheck source=lib/require-production-vm.sh
source "$REPO_ROOT/scripts/lib/require-production-vm.sh"
require_production_vm
# shellcheck source=lib/docker-compose.sh
source "$REPO_ROOT/scripts/lib/docker-compose.sh"
# shellcheck source=lib/free-port.sh
source "$REPO_ROOT/scripts/lib/free-port.sh"

cd "$REPO_ROOT"

if [[ -f .env.production ]]; then
  echo "==> Applying .env.production → .env"
  cp .env.production .env
elif [[ ! -f .env ]]; then
  echo "Missing .env in $REPO_ROOT — upload .env.production (sync-env-to-vm.sh) or copy from .env.production.example." >&2
  exit 1
fi

BRANCH="$(git branch --show-current 2>/dev/null || echo pocketfi_v3)"
echo "==> Pull latest (${BRANCH})"
git fetch origin
git pull origin "$BRANCH"

ensure_docker_compose

echo "==> Stop containers"
docker_compose down --remove-orphans 2>/dev/null || docker_compose down
free_listening_port 3000

echo "==> Remove stale images (postgres volume is preserved)"
docker image prune -af

echo "==> Rebuild without cache"
docker_compose build --no-cache

echo "==> Configure host Caddy (HTTPS termination)"
if command -v caddy >/dev/null 2>&1; then
  sudo cp "$REPO_ROOT/deploy/Caddyfile" /etc/caddy/Caddyfile
  sudo systemctl enable caddy
  if ! sudo systemctl is-active --quiet caddy; then
    sudo systemctl start caddy
  else
    sudo systemctl reload caddy || sudo systemctl restart caddy
  fi
else
  echo "WARN: Caddy not installed — HTTPS will not work. Run deploy/host-setup-debian.sh once." >&2
fi

echo "==> Database migrations (Postgres healthy → Alembic head → then API/worker)"
free_listening_port 3000
"$REPO_ROOT/scripts/run-alembic-migrate.sh"

echo "==> Start application stack"
docker_compose up -d

echo "==> Waiting for services..."
sleep 8

echo "==> DNS (pocketfi.in should match this VM's external IP)"
VM_IP="$(curl -sf -H 'Metadata-Flavor: Google' http://metadata.google.internal/computeMetadata/v1/instance/network-interfaces/0/access-configs/0/external-ip 2>/dev/null || true)"
if [[ -n "$VM_IP" ]]; then
  echo "    VM external IP: $VM_IP"
fi
DNS_IP="$(dig +short pocketfi.in A 2>/dev/null | tail -1 || true)"
if [[ -n "$DNS_IP" ]]; then
  echo "    pocketfi.in A:  $DNS_IP"
  if [[ -n "$VM_IP" && "$DNS_IP" != "$VM_IP" ]]; then
    echo "WARN: DNS does not point at this VM — traffic may hit an old server." >&2
  fi
fi

echo "==> Local health checks"
curl -sf http://127.0.0.1:8000/health && echo
curl -sf http://127.0.0.1:8000/api/v1/health && echo
frontend_code="$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/)"
echo "frontend :3000 -> HTTP ${frontend_code}"
if [ "$frontend_code" = "301" ]; then
  echo "WARN: frontend returns 301 — set NGINX_SSL_MODE=off in .env (Caddy already handles HTTPS)" >&2
fi
pricing_code="$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3000/pricing)"
echo "public /pricing -> HTTP ${pricing_code}"

if command -v caddy >/dev/null 2>&1; then
  echo "==> HTTPS via Caddy (15s timeout)"
  curl -sf -o /dev/null -w "https://pocketfi.in/ -> HTTP %{http_code}\n" --max-time 15 https://pocketfi.in/ \
    || echo "WARN: https://pocketfi.in did not respond — check Caddy (sudo journalctl -u caddy -n 30)" >&2
  curl -sf -o /dev/null -w "https://pocketfi.in/app/login -> HTTP %{http_code}\n" --max-time 15 https://pocketfi.in/app/login \
    || true
fi

docker_compose ps
echo "==> Done."
