# Migration status

Integration branch: `next-migration`. This file is the P0 record. Production was not contacted, and no migration was run.

## Done

- Inventory of v3 routes, pages, component groups, API operations, frontend API paths, and 260 UAT cases. Checklist: `docs/PARITY.md`.
- Classification is PORT as-is, PORT with redesign, or DROP. The only DROP is the public Wealth plan card, and it waits for the flagged P5 mapping. No live route is removed.
- Active local file is `pocketfi_v3/.env`: development, local Postgres port 5432, Clerk `accounts.dev`, Clerk test key prefixes, Razorpay test mode. `SECRET_KEY` is not a setting here; the name in use is `JWT_SECRET_KEY` (set, local).
- Production database, from the env file `scripts/deploy-gcp.sh` uploads: Supabase transaction pooler, port 6543. `.env.local` and `.env.supabase.bak` match that host, port, database, and user fingerprint. They were not opened.
- Tracked templates now say production is Supabase on the transaction pooler, port 6543, with `sslmode=require`. The Compose `db` service is local only. Upload path is `~/.pocketfi-secrets`, not the working tree.
- Layout decision: `docs/adr/0001-next-app-beside-vite.md`.

## Not done

- Transaction-pooler test. The only port-6543 URLs on disk match production, so they were not opened. The driver still has no explicit prepare-statement switch. That change waits for a local pooler, not the production URL.
- Next.js app, proxy, generated client, and every later phase.
- Port of `phase-a-verification` and `phase-b-next-public`.

## Blocked until a human decides

- Production steps, DNS, secrets, GST treatment, legal sign-off on notices, and the merge to `main`.
- Whether `.env.local` should be replaced with a copy of the local `.env` so a mis-ordered env load cannot reach production. This branch does not edit gitignored secrets.

## Route parity

Every product route is **not started**. The table is `docs/PARITY.md`. Summary:

| Area | v3 | Next | Status |
| --- | --- | --- | --- |
| Public site | `/`, `/pricing`, `/features`, `/security`, `/about`, `/contact`, `/faq`, legal, `/tools/*`, `/learn/*` | same paths | not started |
| Auth | `/app/login`, `/app/signup`, `/app/sso/callback` | `/login`, `/signup`, `/sso/callback` | not started |
| Home | `/app/overview` | `/home` | not started |
| Money | `/app/ledger`, `/app/import`, `/app/assets#accounts` | `/money`, `/money/import`, `/money/accounts`, `/money/review` | not started |
| Plan | `/app/goals`, `/app/fire`, `/app/budget`, `/app/assets` | `/plan/goals`, `/plan/fire`, `/plan/budgets`, `/plan/portfolio`, `/plan/review` | not started |
| Arthur | `/app/arthur` | `/arthur` | not started |
| You | `/app/settings`, `/app/feedback`, `/app/learning` | `/you`, `/you/support`, `/you/learn` | not started |
| Billing returns | `/app/billing/success`, `/failure`, `/pending` | same paths | not started |
| Admin | `/app/admin` | `/admin` | not started |

## Local database test

Session mode, `pocketfi_v3/.env`, port 5432, psycopg2 from `backend/.venv`: `SELECT 1` returned 1, and `PREPARE` / `EXECUTE` returned 1. No URL or row data was printed. Transaction-pooler mode was not run.
