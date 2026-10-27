# Release engineering (Phase A)

## Merge gate (CI)

Workflow: [`.github/workflows/merge-gate.yml`](../../../.github/workflows/merge-gate.yml)

On every PR and on `main`/`master` pushes that touch `pocketfi_v3/**`, GitHub Actions runs:

| Job | Purpose |
|-----|---------|
| Secret scan | [gitleaks](https://github.com/gitleaks/gitleaks) with [`.gitleaks.toml`](../../../.gitleaks.toml) |
| Dependency audit | `pip-audit` on `requirements.lock.txt` (warns on fixable advisories; enable `--strict` after lock refresh); `npm audit` (critical) |
| Frontend | `npm run lint` (TypeScript) + `npm run build` |
| Backend tests | Postgres 16, `alembic upgrade head`, full `pytest tests/` |
| Schema contract | `db/validate_schema.py` vs Alembic |
| Container scan | Trivy on backend image (CRITICAL/HIGH, unfixed ignored) |
| Merge Gate | Aggregator — all of the above must pass |

**Branch protection:** In GitHub → Settings → Branches, require status check **Merge Gate** (and optionally individual jobs) before merge.

Legacy workflows `correctness-gates.yml` and `schema.yml` are retained for manual/ad-hoc use only.

## Local parity

```bash
# Backend (from pocketfi_v3/backend, Postgres on localhost:5432/pocketfi_test)
export DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pocketfi_test
python -m alembic upgrade head
PYTHONPATH=. python -m pytest tests/ -q

# Frontend
cd pocketfi_v3/frontend && npm ci && npm run lint && npm run build
```

## Immutable images & promotion

On push to **`pocketfi_v3`** or **`main`**, the **release-images** job pushes to GHCR:

- `ghcr.io/<owner>/pocketfi-v3-backend:<git-sha>` (+ `:uat` from `pocketfi_v3`, `:main` from `main` only)
- `ghcr.io/<owner>/pocketfi-v3-frontend:<git-sha>-uat` (from `pocketfi_v3` only)
- `ghcr.io/<owner>/pocketfi-v3-frontend:<git-sha>-prod` (from `main` only)

VM deploys use **`scripts/deploy-tested-images.sh`** — pin `<git-sha>`, never rebuild on the server.

Backend and worker share one image; worker overrides entrypoint:

```yaml
entrypoint: ["python", "worker.py"]
```

### Staging → production

1. Merge PR; confirm **Merge Gate** green on `main`.
2. Note the commit SHA from the release-images job summary.
3. On staging VM: `docker pull ghcr.io/.../pocketfi-v3-backend:<sha>` (and frontend).
4. Run migrations once against staging DB (`alembic upgrade head` in backend container or job).
5. Smoke-test staging (auth, ledger read, health `/health/ready`).
6. Production: pull **the same `<sha>`** images — do not rebuild on the server.
7. Apply the same migration revision; roll out backend → worker → frontend.

### Build metadata

Backend Dockerfile accepts `GIT_SHA`, `BUILD_TIME`, and `VERSION` build-args (set in CI).

## Enable strict pip-audit

After refreshing `requirements.lock.txt` for known advisories (starlette, pyjwt, cryptography, etc.):

```bash
python pocketfi_v3/backend/scripts/ci/pip_audit_gate.py /tmp/pip-audit.json --strict
```

Wire `--strict` into the merge-gate workflow once the lockfile is clean.

## Not yet in merge gate

- Frontend unit/E2E tests (add Vitest/Playwright in a later phase).
- ESLint (TypeScript `tsc` is the current lint gate).
- Image signing / SLSA (future hardening).
