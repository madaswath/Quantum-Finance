# UAT and production pipeline

## Branch model

```text
feature/* → PR → pocketfi_v3 → automatic UAT deployment
pocketfi_v3 → PR → main → approved production deployment
main → production only
```

- **`pocketfi_v3`** — shared integration / UAT branch.
- **`main`** — production-only releases.

Hotfixes: `hotfix/* → PR → main`, then merge **`main` back into `pocketfi_v3`** so branches do not drift.

## Infrastructure

| | Production VM | UAT VM |
|---|---------------|--------|
| Domain | `pocketfi.in` | `uat.pocketfi.in` |
| Database | production | UAT-only |
| Branch / images | `main` + `frontend:<sha>-prod` | `pocketfi_v3` + `frontend:<sha>-uat` |
| Secrets | production | test / sandbox only |

Do **not** point UAT at the production database, Razorpay live keys, live SMTP recipients, or production Clerk users.

DNS: add `A` record `uat` → UAT VM public IP. Do not change production `@`, `www`, `api`, Clerk, or email DNS.

Host setup on UAT matches production (Docker, Compose, Caddy, Git). Use [`deploy/Caddyfile.uat`](../../deploy/Caddyfile.uat) on the UAT VM. Keep `.env.production` on the VM only (never commit).

Set `ENVIRONMENT=production` on UAT so cookies, proxy trust, security headers, and logging match production behaviour. Use UAT URLs and sandbox credentials in the same file.

## CI/CD workflows

| Workflow | Trigger | Environment |
|----------|---------|-------------|
| [Merge Gate](../../../.github/workflows/merge-gate.yml) | PR + push to `pocketfi_v3` / `main` | — |
| [Deploy UAT](../../../.github/workflows/deploy-uat.yml) | Push to `pocketfi_v3` | `uat` |
| [Deploy Production](../../../.github/workflows/deploy-production.yml) | Push to `main` | `production` (approval) |

Deployments run **`scripts/deploy-tested-images.sh <sha> uat|production`** on the target VM: pull GHCR images, migrate once, `compose up --no-build`, smoke checks. **No `docker compose build` on the VM.**

Legacy **`redeploy-fresh.sh`** rebuilds locally — use only for break-glass / initial VM bootstrap, not for promoted releases.

## GitHub Environments

Create **`uat`** and **`production`** under Repository → Settings → Environments.

### `uat`

- Deployment branches: `pocketfi_v3` only.
- Variables: `GCP_PROJECT_ID`, `GCP_ZONE`, `GCP_INSTANCE`.
- Secrets: `GCP_WIF_PROVIDER`, `GCP_SERVICE_ACCOUNT` (UAT deployer SA).

### `production`

- Deployment branches: `main` only.
- Required reviewer(s); prevent self-review when plan allows.
- Separate production SA / VM variables.
- Application secrets stay on the VM (`.env.production`), not in GitHub.

## GCP authentication (Workload Identity Federation)

Use WIF — not long-lived JSON keys. Create:

- `github-uat-deployer@…` — UAT VM + IAP only.
- `github-prod-deployer@…` — production VM + IAP only.

Restrict OIDC trust by repository and ref (`refs/heads/pocketfi_v3` vs `refs/heads/main`). See [Google GitHub Actions auth](https://github.com/google-github-actions/auth/blob/main/README.md).

## Immutable images

Merge Gate **release-images** (on push to `pocketfi_v3` or `main`):

| Artifact | Tag |
|----------|-----|
| Backend / worker | `ghcr.io/<owner>/pocketfi-v3-backend:<git-sha>` |
| Frontend UAT | `ghcr.io/<owner>/pocketfi-v3-frontend:<git-sha>-uat` |
| Frontend prod | `ghcr.io/<owner>/pocketfi-v3-frontend:<git-sha>-prod` |

Set GitHub secrets `VITE_CLERK_PUBLISHABLE_KEY_UAT` and `VITE_CLERK_PUBLISHABLE_KEY_PROD` so CI embeds the correct Clerk key at build time.

On the VM, optional `GHCR_TOKEN` (read packages) for `docker login ghcr.io` before pull. Set `POCKETFI_GHCR_OWNER` if the registry path differs from `github.repository`.

## Branch protection (rulesets)

**Production (`main`):** PR required, Merge Gate, reviewers, block force-push/delete, include administrators.

**UAT (`pocketfi_v3`):** PR required, Merge Gate, one reviewer, block force-push.

Configure in GitHub → Settings → Rules → Rulesets.

## Execution checklist

1. Create UAT VM; DNS `uat.pocketfi.in`; Caddy + `.env.production`.
2. GitHub rulesets + Environments + WIF.
3. Merge this pipeline; confirm Merge Gate publishes images on `pocketfi_v3`.
4. Push a harmless commit to `pocketfi_v3`; confirm Deploy UAT succeeds.
5. Enable production workflow with approval on `main`.
