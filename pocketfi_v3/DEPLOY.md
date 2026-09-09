# PocketFi v3 — GCP VM Deployment

## Prerequisites

- GCP Compute Engine VM (Ubuntu 22.04+, 2 GB+ RAM)
- Firewall: allow TCP **80**, **443**, **3000** (frontend) and **8000** (optional direct API)
- Docker + Docker Compose on the VM
- Git clone access to this repository

## One-time VM setup

```bash
sudo apt update && sudo apt install -y docker.io git
sudo usermod -aG docker $USER
# log out and back in
sudo curl -L "https://github.com/docker/compose/releases/latest/download/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
sudo chmod +x /usr/local/bin/docker-compose
```

## Configure environment

On the VM, in `pocketfi_v3/`:

```bash
cp .env.example .env
# Edit .env — set POSTGRES_PASSWORD, SECRET_KEY, Clerk keys, GEMINI_API_KEY
# Set VITE_APP_URL=https://pocketfi.in (production) or http://localhost:3000 (local dev)
# FRONTEND_URL and API_PUBLIC_URL must match your public site for billing/email links
```

## Deploy from your laptop

```bash
cd pocketfi_v3
export GCP_HOST=YOUR_VM_IP
export GCP_USER=ubuntu
export BRANCH=pocketfi_v3
chmod +x scripts/deploy-gcp.sh
./scripts/deploy-gcp.sh
```

## Deploy directly on the VM

```bash
git clone https://github.com/Madaswath/Quantum-Finance.git
cd Quantum-Finance
git checkout pocketfi_v3
cd pocketfi_v3
cp .env.example .env   # then edit
docker compose up -d --build
```

Open **http://YOUR_VM_IP:3000**

## HTTPS (pocketfi.in)

Nginx **starts in HTTP-only mode** when Let's Encrypt certs are missing (fixes crash loop). Once certs exist at `/etc/letsencrypt/live/pocketfi.in/`, the container automatically switches to HTTPS on restart.

### First-time TLS on the VM

1. Point DNS `pocketfi.in` and `www.pocketfi.in` → VM IP.
2. Open firewall TCP **80** and **443**.
3. Deploy the stack (frontend will serve HTTP):

```bash
docker compose up -d --build
```

4. Issue certificate (stops frontend briefly for certbot standalone):

```bash
chmod +x scripts/init-ssl.sh
sudo ./scripts/init-ssl.sh you@example.com
```

5. Confirm logs show `using HTTPS config`:

```bash
docker compose logs frontend | tail -5
curl -I https://pocketfi.in
```

### Local development (no TLS)

Set in `.env` or shell:

```bash
NGINX_SSL_MODE=http docker compose up -d --build
```

Or omit the `/etc/letsencrypt` mount issue — without certs, `auto` mode serves HTTP on ports 80 and 3000.

### Renewal

```bash
sudo certbot renew
docker compose restart frontend
```

## Clerk (Google SSO) — production URLs

The app uses **the browser’s current origin** for OAuth redirects, so visiting `https://pocketfi.in/app/login` sends Clerk to `https://pocketfi.in/app/sso/callback` (not localhost).

In [Clerk Dashboard](https://dashboard.clerk.com) for your **production** instance (`pk_live_…` when ready, or `pk_test_…` for now):

| Setting | Value |
|---------|--------|
| Home URL | `https://pocketfi.in` |
| Sign-in URL | `https://pocketfi.in` |
| Sign-up URL | `https://pocketfi.in` |
| After sign-in URL | `https://pocketfi.in` |
| After sign-up URL | `https://pocketfi.in` |

**Allowed redirect URLs** (Configure → Domains):

- `https://pocketfi.in`
- `https://pocketfi.in/`
- `https://pocketfi.in/app/sso/callback`
- `https://www.pocketfi.in`
- `https://www.pocketfi.in/app/sso/callback`

On the VM `.env`:

```bash
VITE_APP_URL=https://pocketfi.in
FRONTEND_URL=https://pocketfi.in
API_PUBLIC_URL=https://pocketfi.in/api/v1
```

Rebuild frontend after changing `VITE_*` (baked at build time):

```bash
docker compose up -d --build frontend
```
