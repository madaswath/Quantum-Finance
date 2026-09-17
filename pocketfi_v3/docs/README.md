# PocketFi v3 documentation (production subset)

| Path | Use |
|------|-----|
| [deployment/gcp-vm-deploy.md](./deployment/gcp-vm-deploy.md) | GCP VM deploy, Caddy, `deploy-gcp.sh`, env sync |
| [security/CLERK_SSO.md](./security/CLERK_SSO.md) | Clerk apps, paths, SSO for local vs production |
| [architecture/DOMAIN_ARCHITECTURE.md](./architecture/DOMAIN_ARCHITECTURE.md) | Public site vs `/app`, routing, PWA |
| [operations/deployment.md](./operations/deployment.md) | Blue/green release, rollback, preflight |
| [operations/observability.md](./operations/observability.md) | Logs, metrics, health |
| [operations/razorpay.md](./operations/razorpay.md) | Billing and webhooks |
| [ops/DATABASE_BACKUP_RESTORE_DRILL.md](./ops/DATABASE_BACKUP_RESTORE_DRILL.md) | Backup/restore SOP |

Restore drill **evidence** is written to `backups/drill/restore-drill-evidence.md` (gitignored), not under `docs/`.

Frontend UX contracts: `frontend/docs/UI_IMPLEMENTATION_CONTRACT.md`, `frontend/docs/THEME_REFACTOR.md`.

Cursor AI rules: `../.cursor/README.md` and `../.cursor/rules/*.mdc`.

Deploy script reference: `../scripts/README.md`.
