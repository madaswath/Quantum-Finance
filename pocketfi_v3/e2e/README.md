# PocketFi v3 E2E

## Public smoke

```bash
cd pocketfi_v3/e2e
npm ci
npx playwright install chromium
E2E_BASE_URL=http://localhost:3000 npm test
```

## Authenticated system path

Uses native email/password against a running API + PostgreSQL (not static SPA alone).

| Variable | Purpose |
|----------|---------|
| `E2E_BASE_URL` | SPA origin (e.g. `http://127.0.0.1:4173`) |
| `E2E_API_URL` | Backend API base (e.g. `http://127.0.0.1:8000/api/v1`) |
| `E2E_CLERK_TEST_EMAIL` | Staging test user email (CI secret name) |
| `E2E_CLERK_TEST_PASSWORD` | Staging test user password |

Merge Gate job **E2E critical path (authenticated)** starts Postgres, migrates, runs Uvicorn, builds the SPA with `VITE_API_URL` pointing at the API, then runs `tests/critical-path.spec.ts` when the email/password secrets are set.

Configure GitHub Actions secrets: `E2E_CLERK_TEST_EMAIL`, `E2E_CLERK_TEST_PASSWORD`, and optionally `VITE_CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY`.
