# E2E tests (Phase E)

Public smoke tests only — no Clerk credentials in CI by default.

```bash
cd pocketfi_v3/e2e
npm ci
npx playwright install chromium
E2E_BASE_URL=http://localhost:3000 npm test
```

For signup/ledger/payment flows, add authenticated specs with test users in staging and store secrets in GitHub Actions (not in repo).

Merge gate does not run Playwright yet (browser install cost); run manually before release or add a weekly workflow.
