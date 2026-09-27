# PocketFi v3 — Production deployment (VM + Compose)

Production uses a **single GCP VM**, **host Caddy** for HTTPS, and **Docker Compose** (frontend on `127.0.0.1:3000`, backend internal).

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

**On the VM** (or triggered by deploy-gcp):

```bash
cd ~/Quantum-Finance/pocketfi_v3
git pull origin pocketfi_v3
./scripts/redeploy-fresh.sh
```

`redeploy-fresh.sh` stops containers, prunes old images, rebuilds without cache, reloads Caddy, and runs local health checks.

Optional: `./scripts/verify-deploy.sh` for an extra smoke pass.

## Rollback

There is **no automated blue/green rollback script** in the minimal scripts set.

- **Application rollback:** checkout previous git commit on the VM, run `./scripts/redeploy-fresh.sh` again.
- **Database:** follow expand/contract migrations; do not auto-run destructive `alembic downgrade` in prod.
- **DR:** `scripts/db/restore.sh` per [DATABASE_BACKUP_RESTORE_DRILL.md](../ops/DATABASE_BACKUP_RESTORE_DRILL.md).

## Secrets

- Production values live in **`.env.production`** (laptop) → copied to VM **`.env`** (never commit).
- Frontend build-time vars: `VITE_*` in the same env file used at `docker compose build`.

## Migrations

Alembic runs via backend container entrypoint on startup. For risky schema changes, run `alembic upgrade head` manually once before switching traffic, and keep migrations backward compatible with the previous app version.
