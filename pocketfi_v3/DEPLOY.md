# PocketFi v3 — GCP VM Deployment

> **Do not deploy from Google Cloud Shell.** Cloud Shell has no systemd (Caddy cannot run) and is ephemeral. Use **`./scripts/deploy-gcp.sh`** from Cloud Shell to SSH into your VM, or **`gcloud compute ssh`** into the VM and run scripts there.

## Architecture (production)

```
Internet → pocketfi.in (DNS → VM IP)
         → Caddy on host (:443 TLS, :80 ACME)
         → 127.0.0.1:3000 (Docker frontend nginx, HTTP only)
         → /api/* proxied to backend:8000 inside Docker network
```

**Important:** Do not bind Docker frontend to host `:80` / `:443` when Caddy is running — that causes TLS hangs and stale routing. `docker-compose.yml` exposes frontend only on `127.0.0.1:3000`.

## Prerequisites

- GCP Compute Engine VM (Debian/Ubuntu, 2 GB+ RAM)
- Firewall: allow TCP **80**, **443** on the VM (for Caddy)
- Docker + Docker Compose on the VM
- DNS `pocketfi.in` and `www.pocketfi.in` → VM external IP

## One-time VM setup

```bash
cd ~/Quantum-Finance/pocketfi_v3
chmod +x deploy/host-setup-debian.sh scripts/redeploy-fresh.sh scripts/verify-deploy.sh
./deploy/host-setup-debian.sh   # Docker + Caddy + Caddyfile
```

## Configure environment

On the VM, in `pocketfi_v3/`:

```bash
cp .env.example .env
# Set POSTGRES_PASSWORD, SECRET_KEY, Clerk keys, GEMINI_API_KEY
# Production URLs:
#   VITE_APP_URL=https://pocketfi.in
#   FRONTEND_URL=https://pocketfi.in
#   API_PUBLIC_URL=https://pocketfi.in/api/v1
#   NGINX_SSL_MODE=off   # required when Caddy terminates TLS (default in docker-compose)
```

## Fresh deploy (recommended)

Run **on the production VM** (Cloud Shell is not the server unless DNS points there):

```bash
cd ~/Quantum-Finance/pocketfi_v3
git checkout pocketfi_v3
git pull origin pocketfi_v3
chmod +x scripts/redeploy-fresh.sh
./scripts/redeploy-fresh.sh
```

This script: stops containers, prunes old images, rebuilds without cache, reloads Caddy, and runs health checks.

## Deploy from your laptop

```bash
cd pocketfi_v3
export GCP_INSTANCE=pocket
export GCP_ZONE=asia-south1-c
chmod +x scripts/deploy-gcp.sh
./scripts/deploy-gcp.sh
```

From Cloud Shell, **do not** SSH to the VM IP directly (`ssh user@8.x.x.x`) — port 22 is often blocked. Use `deploy-gcp.sh`, which runs `gcloud compute ssh --tunnel-through-iap`.

If the GitHub repo is **private**, create a read-only fine-grained token and export it before deploy:

```bash
export GITHUB_TOKEN=github_pat_...
```

If SSH times out with direct IP, confirm instance name/zone:

```bash
gcloud compute instances list
export GCP_INSTANCE=YOUR_INSTANCE_NAME
export GCP_ZONE=YOUR_ZONE
./scripts/deploy-gcp.sh
```

Optional: open TCP 22 on the VM firewall only if you need direct SSH (`GCP_HOST=...` without gcloud).

## Verify

```bash
./scripts/verify-deploy.sh
```

Manual checks on the VM:

```bash
curl -s http://127.0.0.1:8000/health
curl -s http://127.0.0.1:8000/api/v1/health
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/
curl -s -o /dev/null -w "%{http_code}\n" --max-time 15 https://pocketfi.in/
curl -s -o /dev/null -w "%{http_code}\n" --max-time 15 https://pocketfi.in/app/login
dig +short pocketfi.in A    # must match VM external IP
sudo systemctl status caddy
sudo journalctl -u caddy -n 30
```

Public marketing site: `https://pocketfi.in/`  
PWA / app: `https://pocketfi.in/app/login`

## HTTPS

**Default (recommended):** Caddy on the host obtains and renews Let's Encrypt certs automatically. No `init-ssl.sh` needed.

```bash
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl restart caddy
```

**Alternative:** nginx TLS inside Docker via certbot (`scripts/init-ssl.sh`). Only use this if you are **not** running host Caddy. You would need to publish `:80`/`:443` on the frontend service instead of `127.0.0.1:3000`.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---------|--------------|-----|
| `https://pocketfi.in` hangs | Caddy not running, or Docker bound `:443` conflicting with Caddy | `./scripts/redeploy-fresh.sh`; `sudo systemctl restart caddy` |
| Old app in browser | DNS points to wrong IP, or stale Docker image | `dig pocketfi.in`; run fresh redeploy; hard-refresh browser |
| `/api/v1/health` 404 on old build | Backend not updated | Pull latest + rebuild backend |
| Frontend fails: `bind: address already in use` on `:3000` | Stale container or host process on port 3000 | On VM: `sudo fuser -k 3000/tcp; docker rm -f pocketfi_v3_frontend; docker compose up -d frontend`. Redeploy with latest `redeploy-fresh.sh` (auto-frees the port). |
| Frontend OK on `:3000`, HTTPS fails | Caddy misconfigured | Check `/etc/caddy/Caddyfile` → `reverse_proxy 127.0.0.1:3000` |
| `ssh: connect ... port 22: Connection timed out` | VM stopped, or firewall blocks public SSH | `gcloud compute instances start pocket --zone=asia-south1-c`; use `./scripts/deploy-gcp.sh` (IAP), not `GCP_HOST` |
| VM `STATUS: TERMINATED` | Instance is stopped — nothing serves traffic | `gcloud compute instances start pocket --zone=asia-south1-c` then redeploy |
| `Bind for 0.0.0.0:5432 failed` | Host Postgres already uses port 5432 | Pull latest `docker-compose.yml` (db no longer binds host 5432) and rerun deploy |

Health endpoints:

- `GET /health` — liveness
- `GET /api/v1/health` — same (ops alias)
- `GET /ready` — DB connectivity

## Clerk (Google SSO) — production URLs

See **`CLERK_SSO.md`** for the full production + local checklist.

| Setting | Production | Local dev |
|---------|------------|-----------|
| Sign-in URL | `https://pocketfi.in/app/login` | `http://localhost:3000/app/login` |
| Sign-up URL | `https://pocketfi.in/app/signup` | `http://localhost:3000/app/signup` |
| OAuth callback | `https://pocketfi.in/app/sso/callback` | `http://localhost:3000/app/sso/callback` |
| After sign-in | `https://pocketfi.in/app/overview` | `http://localhost:3000/app/overview` |

**Clerk allowed redirect URLs** — add all of the above callback URLs (plus `www.pocketfi.in` variants). Enable **Google** under Social connections.

Backend production `.env`: set `CLERK_ISSUER` to your Clerk JWT issuer (see Clerk → API keys).

```bash
docker compose up -d --build frontend
```
