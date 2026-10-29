# Phase A deploy checklist

Do not deploy this from CI until the items below are checked. Production commands are run by the operator.

## Required environment names

Set these in the host env file. Do not print the values.

- `ENVIRONMENT` must be `production` on the live VM.
- `DATABASE_URL`
- `JWT_SECRET_KEY` or `SECRET_KEY` (at least 32 characters, not the code placeholder)
- `ADMIN_EMAILS` (required; the code default is empty)
- `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_ISSUER` when Clerk is enabled
- `RAZORPAY_WEBHOOK_SECRET` when `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set
- `METRICS_SECRET_TOKEN` (required for `/metrics` in every environment)
- `FRONTEND_URL`, `API_PUBLIC_URL`

## Boot checks

Production refuses to start when:

- the signing secret is missing, short, or still the code placeholder
- `DATABASE_URL` is empty
- `ADMIN_EMAILS` is empty
- Clerk keys are set and `CLERK_ISSUER` is empty
- Razorpay API keys are set and `RAZORPAY_WEBHOOK_SECRET` is empty

Confirm the allowlist is present without showing it:

```bash
grep -c '^ADMIN_EMAILS=.' .env.production
grep -c '^METRICS_SECRET_TOKEN=.' .env.production
```

A count of 0 on either line means boot or metrics will fail closed.

## Smoke tests

Use a staff account, not a customer.

1. Email and password sign-in still sets `pocketfi_session`.
2. Clerk sign-in still sets the same cookie. An unverified Clerk address is rejected.
3. Paste an SMS on the ledger page while signed in. It should parse. Signed out, `POST /api/v1/parser/sms` returns 401.
4. `GET /metrics` without the token returns 403. With the token it returns text.
5. Create a portfolio asset linked to your own account. Linking another user's account returns 404 and does not save the link.

## Metrics to watch

- `auth.sub_mismatch` log lines. Issued tokens set `sub` to `profile.user_id`. A line means a token's subject matched no profile while an email claim was present. The request is rejected. Do not turn the email fallback back on. Review the count through 2026-12-31, then delete the log if it stayed at zero.
- `http_exceptions_total`
- HTTP 401 rate on `/api/v1/auth/me` and `/api/v1/parser/sms`
- HTTP 403 rate on `/metrics`

## Rollback

The application rollback is the previous image or git commit, then the existing deploy script. Do not run `alembic downgrade`. This change has no schema migration.

After rollback, `/metrics` is open again outside production, SMS parse is public, and a token whose subject misses can attach by email. That last behavior is the defect this change removes.

## Callers

| Caller | Effect |
| --- | --- |
| `frontend/src/services/api.ts` `parseSMS`, used by `LedgerPage.tsx` | Sends the session cookie (`withCredentials`). Signed-in paste still works. Signed-out calls get 401. |
| `docs/operations/observability.md` | Updated. Scrapes must send `METRICS_SECRET_TOKEN` in every environment. |
| Frontend `err.response.data.detail` on 500 | Still a string. It is now the generic support sentence, not SQL text. Screens that display `detail` keep working. |

## Database host, by name only

Tracked production config says Compose, not an external host. See the disagreements below. Do not treat that as confirmation of the live VM until the operator checks the host name in `DATABASE_URL` without pasting it here.

| Source | What it says |
| --- | --- |
| `.env.production.example` | Compose service `db`, database name `pocketfi_v2` |
| `docker-compose.yml` | A `db` service, `postgres:16-alpine`, `DATABASE_URL` from the env file |
| `docs/operations/deployment.md` | GCP VM, host Caddy, Compose. No external database host |
| `backend/app/core/config.py` default | `localhost`, database name `postgres` |
| `.env.local.example` | `localhost` and database name `pocketfi_v2`; a comment also mentions host `db` |
| `docs/operations/release-engineering.md` | `localhost` database name `pocketfi_test` |
| `backend/tests/conftest.py` | `localhost` database name `pocketfi_test` |
| `docs/operations/observability.md` section 4 | Says "PostgreSQL/Supabase" and port 6543, which is a pooler port. The production template has no Supabase host and no service-role name |
| `docs/operations/observability.md` metrics example | Previously used `api.pocketfi.in`. Caddy in `deployment.md` serves `pocketfi.in` and proxies `/api` |

The live host is unconfirmed. Do not enable forced row-level security until a staging run says which host is actually in use.
