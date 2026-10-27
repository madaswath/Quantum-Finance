# PocketFi v3 — `scripts/` (minimal production set)

Only scripts that match **current production**: GCP VM + **host Caddy** + **Docker Compose** on `127.0.0.1:3000` / backend `:8000`.

## Required — deploy path

| Script | Run on | Purpose |
|--------|--------|---------|
| **`sync-env-to-vm.sh`** | Laptop / Cloud Shell | Optional: upload local env to VM (bootstrap only) |
| **`deploy-gcp.sh`** | Laptop / Cloud Shell | `git pull` on VM + `redeploy-fresh.sh` (optional env sync) |
| **`deploy-tested-images.sh`** | **UAT / prod VM** | Secret Manager → `.env` (600), pull GHCR `<sha>`, migrate, verify (CI default) |
| **`redeploy-fresh.sh`** | **GCP VM** | Legacy: rebuild on host + migrate (break-glass only) |
| **`run-alembic-migrate.sh`** | **GCP VM / staging** | Postgres up → `alembic upgrade head` once |
| **`deploy/host-setup-debian.sh`** | **GCP VM once** | Docker + Caddy (not under `scripts/`, but paired) |

```bash
# Laptop
./scripts/sync-env-to-vm.sh && ./scripts/deploy-gcp.sh

# VM (after pull)
./scripts/redeploy-fresh.sh
```

## Required — shared bash (`lib/`)

Sourced by `redeploy-fresh.sh` and `host-setup-debian.sh` — **do not delete**.

| File | Role |
|------|------|
| `lib/require-production-vm.sh` | Refuse Cloud Shell (no persistent Caddy) |
| `lib/docker-compose.sh` | `docker compose` vs legacy `docker-compose` |
| `lib/free-port.sh` | Free port 3000 before frontend starts |
| `lib/apply-runtime-env.sh` | Secret Manager / local file → `.env` for deploy |
| `lib/ghcr-images.sh` | Resolve immutable GHCR image tags |

## Optional — smoke test

| Script | Purpose |
|--------|---------|
| **`verify-deploy.sh`** | Quick curl checks (similar to end of `redeploy-fresh.sh`) |

Run after deploy if you want a separate pass/fail script.

## Optional — database DR (`db/`)

| Script | Purpose |
|--------|---------|
| **`db/backup.sh`** | `pg_dump` backup |
| **`db/restore.sh`** | Restore from backup file |
| **`db/run_restore_drill.py`** | Local drill; evidence in `backups/drill/` (gitignored) |

Use when exercising backup/restore per `docs/ops/DATABASE_BACKUP_RESTORE_DRILL.md`.

## Removed (not used by this architecture)

These were **blue/green slot** experiments, in-container certbot TLS, or duplicate checks — **not** wired to `docker-compose.yml` + Caddy today:

- ~~`deploy_production.sh`~~ / ~~`rollback_production.sh`~~
- ~~`deploy_preflight.py`~~
- ~~`init-ssl.sh`~~ (TLS is **Caddy** on the host; set `NGINX_SSL_MODE=off` in `.env`)
- ~~`verify-razorpay.sh`~~ / ~~`verify_redis_infrastructure.py`~~

If you need blue/green or Razorpay smoke again, recover from git history before commit that removed them.

## Environment variables

| Variable | Default | Used by |
|----------|---------|---------|
| `GCP_INSTANCE` | `pocket` | sync-env, deploy-gcp |
| `GCP_ZONE` | `asia-south1-c` | sync-env, deploy-gcp |
| `USE_IAP` | `1` | gcloud tunnel |
| `SYNC_ENV` | `1` | deploy-gcp uploads env |
| `POCKETFI_GCP_PROJECT` | metadata / `gcloud` | Secret Manager project on VM |
| `POCKETFI_ENV_SECRET` | `pocketfi-*-env` | Override secret id |
| `POCKETFI_USE_LOCAL_ENV` | unset | `1` = use `.env.uat` / `.env.production` instead of secrets |

On GCE, **`deploy-tested-images.sh`** reads **`pocketfi-uat-env`** or **`pocketfi-production-env`**, validates `NAME=value` lines, writes **`pocketfi_v3/.env`** mode **600**, then starts Compose.

Full runbook: **`docs/deployment/gcp-vm-deploy.md`**.
