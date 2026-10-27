# PocketFi v3

Autonomous wealth intelligence, budgeting, and probabilistic FIRE platform — React 18 frontend, FastAPI backend, PostgreSQL 16.

All application code lives in this directory. Run commands from here unless noted otherwise.

## Architecture choices

- **Groq and Gemini, not a frontier reasoning model for every turn.** Arthur routes synthesis to Gemini when configured and uses Groq for lighter tasks. Token cost stays low enough for a ₹69–₹499 Pro subscription without giving up grounded answers.
- **Exact SQL context, not vector retrieval.** Arthur reads the authenticated user's ledger aggregates and a short recent-transaction window. Personal-finance answers need the real balance, not a probabilistically retrieved chunk.
- **Account Aggregator stays gated.** `AA_ENABLED` defaults to false, and production ignores the flag. The current provider is a sandbox harness used until a licensed RBI Account Aggregator TSP (Setu, Finvu, or equivalent) is integrated. Routes stay at `/api/v1/account-aggregator`.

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

Runbooks live under `docs/` (gitignored locally). Deploy: `scripts/README.md`, `scripts/sync-env-to-vm.sh`, `scripts/deploy-gcp.sh`.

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

## CI / merge gate

Pull requests that touch `pocketfi_v3/**` run [Merge Gate](../.github/workflows/merge-gate.yml): gitleaks, dependency audits, frontend build, PostgreSQL migrations + pytest, schema contract, and Trivy on the backend image. Require the **Merge Gate** check in branch protection before merging to `main`.

Release images (GHCR, commit-SHA tags) and staging→production promotion: `docs/operations/release-engineering.md`.

Production healthchecks, metrics alerts, and restore drill: `docs/operations/production-resilience.md`.

Further launch program: `docs/operations/security-assurance.md`, `docs/operations/scaling-architecture.md`, `docs/governance/data-retention-and-privacy.md`, `e2e/README.md`, `scripts/load/README.md`.
