#!/usr/bin/env bash
# One-time setup on GCP VM `pocket` (Debian 13, asia-south1-c).
# Run as a user with sudo on the VM after cloning the repo.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=../scripts/lib/require-production-vm.sh
source "$SCRIPT_DIR/../scripts/lib/require-production-vm.sh"
require_production_vm

echo "==> Installing Docker (if missing)"
if ! command -v docker >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y ca-certificates curl gnupg
  sudo install -m 0755 -d /etc/apt/keyrings
  curl -fsSL https://download.docker.com/linux/debian/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
  sudo chmod a+r /etc/apt/keyrings/docker.gpg
  echo \
    "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/debian \
    $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
    sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
  sudo apt-get update
  sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
  sudo usermod -aG docker "$USER"
  echo "Log out and back in so docker group applies."
fi

echo "==> Ensuring Docker Compose"
if ! docker compose version >/dev/null 2>&1 && ! command -v docker-compose >/dev/null 2>&1; then
  sudo apt-get update
  sudo apt-get install -y docker-compose-plugin || sudo apt-get install -y docker-compose
fi

echo "==> Installing Caddy for HTTPS (Let's Encrypt)"
if ! command -v caddy >/dev/null 2>&1; then
  sudo apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
  sudo apt-get update
  sudo apt-get install -y caddy
fi

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
sudo cp "$REPO_ROOT/deploy/Caddyfile" /etc/caddy/Caddyfile
sudo systemctl enable caddy
if sudo systemctl is-active --quiet caddy; then
  sudo systemctl reload caddy || sudo systemctl restart caddy
else
  sudo systemctl start caddy
fi

echo "==> Done."
echo "Ensure GCP firewall allows tcp:80,443 for tags http-server, https-server"
echo "Ensure pocketfi_v3/.env.production uses https://pocketfi.in URLs (redeploy copies it to .env), then:"
echo "  cd $REPO_ROOT && chmod +x scripts/redeploy-fresh.sh && ./scripts/redeploy-fresh.sh"
