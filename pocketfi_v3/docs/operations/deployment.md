# PocketFi v3 — Deployment (VM + Compose)

**Branch model:** `feature/* → pocketfi_v3` (UAT) → `main` (production). See [uat-production-pipeline.md](./uat-production-pipeline.md).

Production uses a **GCP VM**, **host Caddy** for HTTPS, and **Docker Compose** for the app containers (frontend on `127.0.0.1:3000`, backend internal). The database is **Supabase**, reached through the transaction pooler on port **6543** with `sslmode=require`. The Compose service named `db` is local development only. UAT uses a **separate VM** and `uat.pocketfi.in`, and its database is not the production Supabase project.

```
Internet → pocketfi.in → Caddy (:443) → 127.0.0.1:3000 (nginx in frontend container)
                                    → /api/* → backend:8000
```

**Canonical runbook:** [gcp-vm-deploy.md](../deployment/gcp-vm-deploy.md)

## Release workflow (standard)

**From laptop:**

```bash
cd pocketfi_v3
./scripts/sync-env-to-vm.sh    # .env.production → VM .env
./scripts/deploy-gcp.sh
```

**Automated (preferred):** push to `pocketfi_v3` or `main` runs GitHub Actions deploy workflows (Workload Identity → SSH → `deploy-tested-images.sh`).

**Manual promotion on the VM:**

```bash
cd ~/Quantum-Finance/pocketfi_v3
./scripts/deploy-tested-images.sh <git-sha> uat        # UAT VM
./scripts/deploy-tested-images.sh <git-sha> production # production VM
```

**Legacy rebuild (break-glass / first boot only):**

```bash
./scripts/redeploy-fresh.sh
```

`redeploy-fresh.sh` rebuilds images on the host — avoid for normal releases. It runs Alembic via `run-alembic-migrate.sh` before starting API/worker containers.

Optional: `./scripts/verify-deploy.sh` for an extra smoke pass.

## Rollback

There is **no automated blue/green rollback script** in the minimal scripts set.

- **Application rollback:** checkout previous git commit on the VM, run `./scripts/redeploy-fresh.sh` again.
- **Database:** follow expand/contract migrations; do not auto-run destructive `alembic downgrade` in prod.
- **DR:** `scripts/db/restore.sh` per [DATABASE_BACKUP_RESTORE_DRILL.md](../ops/DATABASE_BACKUP_RESTORE_DRILL.md).

## Secrets

- Production values live outside the repo, in `~/.pocketfi-secrets/.env.production` (or `POCKETFI_SECRETS_DIR`). `scripts/sync-env-to-vm.sh` and `scripts/deploy-gcp.sh` upload that file to the VM as `.env.production`, then copy it to `.env`. Do not keep the filled file in the working tree.
- Frontend build-time vars: `VITE_*` in the same env file used at `docker compose build`.

## Migrations

Alembic does **not** run in the backend entrypoint (avoids concurrent upgrades when multiple containers start). Each deploy runs **`./scripts/run-alembic-migrate.sh`** once — invoked from `redeploy-fresh.sh` after Postgres is healthy and before backend/worker containers start.

For risky schema changes on large databases, prefer manual `CREATE INDEX CONCURRENTLY` patches (see `db/patches/`) and keep migrations backward compatible with the previous app version. Never run destructive `alembic downgrade` in production without a backup plan.
