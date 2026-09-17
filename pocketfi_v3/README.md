# PocketFi v3

Autonomous wealth intelligence, budgeting, and probabilistic FIRE platform — React 18 frontend, FastAPI backend, PostgreSQL 16.

All application code lives in this directory. Run commands from here unless noted otherwise.

## Structure

```text
pocketfi_v3/
├── backend/          FastAPI app, Alembic migrations, Dockerfile
├── frontend/         React + Vite, public website + /app
├── db/               Schema SQL + validation scripts
├── deploy/           Caddy edge configuration
├── scripts/          GCP deploy, env sync, redeploy, DR helpers
├── docker-compose.yml
├── .env              Local dev (gitignored; copy from .env.local.example)
└── .env.production   Production secrets (gitignored; copy from .env.production.example)
```

Key docs: `docs/README.md`, `docs/deployment/gcp-vm-deploy.md`, `docs/security/CLERK_SSO.md`, `docs/architecture/DOMAIN_ARCHITECTURE.md`.

Cursor rules: `.cursor/README.md` · Deploy scripts: `scripts/README.md`.

## Local development

```bash
cd pocketfi_v3
cp .env.local.example .env
docker compose up -d --build
```

- Frontend: http://localhost:3000  
- API: http://localhost:8000/api/v1  

## Production deploy

```bash
cd pocketfi_v3
cp .env.production.example .env.production   # fill live Clerk, Razorpay, SECRET_KEY, DB password
export GCP_INSTANCE=pocket
export GCP_ZONE=asia-south1-c
./scripts/sync-env-to-vm.sh                  # uploads .env.production → VM, copies to .env
./scripts/deploy-gcp.sh
```

On the VM, `scripts/redeploy-fresh.sh` applies `.env.production` → `.env` before each rebuild.

See `docs/deployment/gcp-vm-deploy.md` for full GCP VM setup.
