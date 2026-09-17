# PocketFi v3 — Production Deployment, Zero-Downtime & Rollback Runbook

## 1. Overview & Release Architecture
PocketFi v3 deploys on a single GCP Compute Engine VM (Debian/Ubuntu) using a zero-downtime Blue/Green container slot architecture with host Caddy TLS reverse proxy.

```
Internet (HTTPS) → pocketfi.in (DNS → GCP VM)
                 → Caddy Reverse Proxy (:443 TLS, :80 ACME)
                 → Active Container Slot (Blue :3001/:8001 OR Green :3002/:8002)
                 → Managed PostgreSQL (Supabase / Cloud SQL) + Redis
```

---

## 2. Release Artifact & Versioning Policy
- **Immutable Container Tags**: Every production release is built and tagged with its immutable Git commit SHA:
  - `pocketfi-backend:${GIT_SHA}`
  - `pocketfi-frontend:${GIT_SHA}`
- **Release Metadata**: Injected at build time via `GIT_SHA`, `BUILD_TIME`, and `VERSION` build arguments.
- **Image Hygiene**: `.dockerignore` files strictly prevent `.env`, `.git`, tests, and local logs from entering images.
- **Security**: Containers run under the unprivileged `appuser` (non-root) system user.

---

## 3. Preflight Safety Gate
Before any container or traffic routing changes occur, `scripts/deploy_preflight.py` executes:
1. **Environment & Secrets**: Validates presence of `DATABASE_URL` and high-entropy `SECRET_KEY` ($\ge 32$ chars). Secrets are never logged.
2. **Database Reachability**: Verifies `SELECT 1;` connectivity and inspects current Alembic schema revision.
3. **Redis Connectivity**: Checks Redis `PING` (falls back gracefully to in-memory if down).
4. **Host Disk Space**: Enforces minimum $2.0\text{ GB}$ free disk space on root filesystem.
5. **Docker Daemon**: Verifies Docker daemon is responsive.

---

## 4. Standard Zero-Downtime Release Workflow

To execute a production release on the GCP VM:

```bash
cd ~/Quantum-Finance/pocketfi_v3
git checkout pocketfi_v3
git pull origin pocketfi_v3
chmod +x scripts/deploy_production.sh scripts/rollback_production.sh
./scripts/deploy_production.sh
```

### Execution Steps:
1. **Acquires Deployment Lock**: `/tmp/pocketfi_deploy.lock` ensures only one deployment runs at a time.
2. **Preflight Verification**: Fails fast if invariants or database connections are broken.
3. **Builds Candidate**: Builds `pocketfi-backend:${GIT_SHA}` and `pocketfi-frontend:${GIT_SHA}`.
4. **Runs Migrations ONCE**: Executes `alembic upgrade head` in a single isolated step (never inside web worker entrypoints).
5. **Spins Up Candidate Slot**: Starts candidate on idle slot (e.g. Green `:8002`/`:3002`).
6. **Readiness Probe**: Polls `http://127.0.0.1:${PORT}/health/live` and `http://127.0.0.1:${PORT}/health/ready`.
7. **Zero-Downtime Proxy Switch**: If candidate is `ready`, updates Caddy upstream and executes `caddy reload` ($<50\text{ms}$ atomic socket reload).
8. **Post-Switch Verification**: Monitors candidate for 15s. If failures emerge, automatically triggers instant rollback.
9. **Image Pruning**: Prunes untagged dangling layers, preserving current and previous known-good release images.

---

## 5. Instant Rollback Procedure

If a production release exhibits issues post-deployment:

```bash
cd ~/Quantum-Finance/pocketfi_v3
./scripts/rollback_production.sh
```

### Rollback Mechanics:
- Reads active slot from `/tmp/pocketfi_active_slot`.
- Reverts Caddy reverse proxy upstream to the retained previous slot (e.g. Green $\to$ Blue).
- Reloads Caddy immediately with zero downtime.
- Logs rollback event to `deployments.log`.

---

## 6. Database Migration Backward-Compatibility Policy
- **Expand/Contract Rule**: Schema changes must always be backward compatible with the currently running application code.
- **Safe Migrations**:
  - `ADD COLUMN` with a `DEFAULT` or `NULLABLE`.
  - `CREATE INDEX CONCURRENTLY`.
  - `ADD TABLE`.
- **Prohibited in Zero-Downtime Deployments**:
  - `DROP COLUMN` or `RENAME COLUMN` without a phased multi-release migration cycle.
  - Adding `NOT NULL` without default values.
- **Rollback Policy**: If application rollback occurs after a schema migration, the application must function with the newly added columns/tables. Destructive `alembic downgrade` should never be run automatically in production.

---

## 7. Secret Management Guidelines
- Production secrets reside strictly in the server-side `/pocketfi_v3/.env` (permissions `0600`).
- **Never commit `.env` or production credentials to Git.**
- **Never embed secrets in Dockerfiles, GitHub Actions YAML, or frontend client bundles.**

---

## 8. Disk Cleanup & Image Retention
- Docker storage on small VMs (20–50 GB disks) can fill up if old images accumulate.
- The deployment script runs `docker image prune -f --filter "dangling=true"`.
- It maintains at least:
  - **Current Release Image** (`pocketfi-backend:${CURRENT_SHA}`)
  - **Previous Release Image** (`pocketfi-backend:${PREVIOUS_SHA}`)
