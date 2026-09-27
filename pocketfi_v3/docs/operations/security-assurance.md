# Security assurance (Phase C)

## In-repo controls (implemented)

| Control | Location |
|---------|----------|
| Secret scan on PR | `.github/workflows/merge-gate.yml` → gitleaks + `.gitleaks.toml` |
| Dependency audit | merge gate → `pip-audit`, `npm audit` (critical) |
| Container scan | merge gate → Trivy on backend image |
| CSP + security headers | `backend/main.py` middleware; Caddy `deploy/Caddyfile` |
| CSRF (cookie session) | `backend/main.py` — Origin check on mutating requests |
| Log redaction | `app/core/observability.py` — tests in `tests/test_observability_redaction.py` |
| Production metrics lockdown | `METRICS_SECRET_TOKEN` required for `/metrics`, `/health/ops` |
| Fail-closed SMTP | `app/services/email.py` — no embedded credentials |

## Operator checklist (evidence, not code)

1. **Credential rotation** — After any leak in git history: SMTP, DB, Clerk, Razorpay, AI keys, JWT, Upstash. Revoke at provider; update host `.env.production` only.
2. **History remediation** — If the repo was public/shared: `git filter-repo` / BFG, force-push with team coordination, re-rotate all exposed secrets.
3. **Branch protection** — Require **Merge Gate** on `main`; disallow force-push; require PR reviews for production paths.
4. **Dependabot** — `.github/dependabot.yml` (weekly PRs); merge after merge gate passes.
5. **Penetration test** — External engagement covering: auth/session cookies, admin APIs, import upload, Razorpay webhooks, CSRF on cookie routes, IDOR on ledger/accounts. Store report under your compliance folder (not in git).

## CSP notes

Backend sets CSP on API responses. The SPA is served by nginx; for strict CSP on static assets, extend nginx templates or rely on Caddy headers for HTML (currently HSTS, frame deny, nosniff).

Clerk live (`clerk.pocketfi.in`) is included in API CSP `connect-src` where configured in `main.py`.

## Strict pip-audit

When `requirements.lock.txt` is refreshed, enable strict mode in merge gate:

```bash
python pocketfi_v3/backend/scripts/ci/pip_audit_gate.py /tmp/pip-audit.json --strict
```

See [release-engineering.md](./release-engineering.md).

## Reporting vulnerabilities

See [SECURITY.md](../../SECURITY.md).
