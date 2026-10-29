# Migration status

Integration branch: `next-migration`. Production was not contacted, and no migration was run.

## Done

- Inventory of v3 routes, pages, component groups, API operations, frontend API paths, and 260 UAT cases. Checklist: `docs/PARITY.md`.
- Classification is PORT as-is, PORT with redesign, or DROP. The only DROP is the public Wealth plan card, and it waits for the flagged P5 mapping. No live route is removed.
- Active local file is `pocketfi_v3/.env`: development, local Postgres port 5432, Clerk `accounts.dev`, Clerk test key prefixes, Razorpay test mode. `SECRET_KEY` is not a setting here; the name in use is `JWT_SECRET_KEY`.
- Production database is Supabase on the transaction pooler, port 6543. The filled env files are outside the working tree. Templates now say the same, with `sslmode=require`. The Compose `db` service is local only. Upload path is `~/.pocketfi-secrets`.
- Layout decision: `docs/adr/0001-next-app-beside-vite.md`.
- Phase A security fixes from `phase-a-verification`: empty admin allowlist with a production boot check; Clerk email must be verified and the request body name is ignored; a token with `sub` does not fall back to email; portfolio, commands, and offline sync reject another user's account; error bodies omit SQL text; `/parser/sms` requires a session; `/metrics` requires a token in every environment. Evidence: `backend/tests/test_phase_a_security.py`.
- Budgets move under Money. Decision: `docs/adr/0002-budgets-under-money.md`.

## UAT baseline

Local backend suite at `db28acf`: 237 passed, 1 failed, 1 skipped. The failure is `test_batch_run_claim_is_idempotent` (`first` was `None`). It was not fixed. The 260 workbook cases were not run one by one. Their status in `docs/PARITY.md` is **not run**.

## Not done

- Transaction-pooler test against a local pgbouncer. The driver is psycopg2, which does not prepare statements by default. `prepare_threshold` is a psycopg 3 setting and is not used. `tests/test_database_pooler.py` locks that choice without opening a connection.
- Next.js app, proxy, generated client, and every later phase.
- `phase-b-next-public` is not in this branch. Decision on reusing that public shell is still open.

## Blocked until a human decides

- Production steps, DNS, secrets, GST treatment, legal sign-off on notices, and the merge to `main`.
- Rotating the live `JWT_SECRET_KEY`. The local value was the same as production and has been replaced locally. The production value was not changed.

## Route parity

Every product route is **not started**. The table is `docs/PARITY.md`. Summary:

| Area | v3 | Next | Status |
| --- | --- | --- | --- |
| Public site | `/`, `/pricing`, `/features`, `/security`, `/about`, `/contact`, `/faq`, legal, `/tools/*`, `/learn/*` | same paths | not started |
| Auth | `/app/login`, `/app/signup`, `/app/sso/callback` | `/login`, `/signup`, `/sso/callback` | not started |
| Home | `/app/overview` | `/home` | not started |
| Money | `/app/ledger`, `/app/import`, `/app/budget`, `/app/assets#accounts` | `/money`, `/money/import`, `/money/budgets`, `/money/accounts`, `/money/review` | not started |
| Plan | `/app/goals`, `/app/fire`, `/app/assets` | `/plan/goals`, `/plan/fire`, `/plan/portfolio`, `/plan/review` | not started |
| Arthur | `/app/arthur` | `/arthur` | not started |
| You | `/app/settings`, `/app/feedback`, `/app/learning` | `/you`, `/you/support`, `/you/learn` | not started |
| Billing returns | `/app/billing/success`, `/failure`, `/pending` | same paths | not started |
| Admin | `/app/admin` | `/admin` | not started |

## Local database test

Session mode, local `DATABASE_URL`, port 5432, psycopg2: `SELECT 1` returned 1, and `PREPARE` / `EXECUTE` returned 1. No URL or row data was printed. Transaction-pooler mode was not run.

## UAT baseline

Not recorded on this branch. The production-line pytest run is in the baseline pull request.
