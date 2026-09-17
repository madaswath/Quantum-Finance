# PocketFi v3 — AI Development Context

Concise reference for Cursor Agent. **Do not substitute for domain-specific specs** — load `THEME_V3.md` or backend tests only when the task requires them.

## Purpose

PocketFi v3 is an AI-powered personal finance and wealth intelligence platform (budgeting, ledger, portfolio, FIRE, Arthur AI, billing).

**Production tree:** `pocketfi_v3/` (FastAPI + React). Legacy `pocketfi_v2/` exists in the monorepo — prefer v3 unless told otherwise.

## Architecture

| Layer | Stack |
|-------|--------|
| Frontend | React 18, TypeScript/JSX, Vite 5, Tailwind semantic tokens, PWA |
| Backend | Python 3.12, FastAPI, modular monolith |
| Database | PostgreSQL 16, pgvector |
| Cache/queue | Redis 7 (workers/jobs) |
| ORM / migrations | SQLAlchemy 2, Alembic |
| Auth | Clerk JWT (verified server-side) |
| Payments | Razorpay webhooks (idempotent, backend authoritative) |
| Deploy | Docker, Caddy/Nginx |

## Backend layout

`backend/app/` — routers under `api/v1/`, services, models, workers.

Primary domains: auth, ledger, accounts, portfolio, budget, goals, FIRE, Arthur (`ai_advisor`), billing, account aggregator, parser, engagement, learning, notifications, admin, jobs.

**Pattern:** API → service → models; financial mutations through services with audit where implemented.

## Frontend layout

`frontend/src/` — `pages/`, `components/` (incl. `ui/`, `mobile/`), `services/api.ts`, `hooks/`, `core/billing/`, design tokens in CSS + `THEME_V3.md`.

Lazy-loaded routes; mobile breakpoint `lg` (1024px); shared async UX via `useAsyncState` + `AsyncStateView`.

## Financial invariants

- Double-entry ledger; debits and credits balance.
- Backend is authoritative for balances, settlement, entitlements.
- Mutations must be auditable; no bypass of financial service layer.
- Calculations must be deterministic where specified (e.g. FIRE Monte Carlo inputs).

## AI / Arthur

- Educational assistant; **does not** directly mutate ledger/accounts.
- Facts from backend data; assumptions and guardrails distinct from facts.
- Proposals require user confirmation; undo/revert must be server-backed when implemented.
- Quota/entitlements enforced server-side.

## Billing

- Razorpay checkout + webhooks.
- Never grant paid entitlement from client UI alone.
- Webhook signature verification; idempotent event handling.
- States: success / pending / failed — UI reflects backend entitlement.

## Security

- Verify JWT (Clerk JWKS); no trust of raw email/user id from client.
- Admin via verified role/allow-list.
- Secrets in env only (never commit `.env`).
- Rate limits, CORS, HTTPS in production (`docs/deployment/gcp-vm-deploy.md`).

## UI design (summary)

See **`THEME_V3.md`** for full contract. Key points:

- Paired foreground tokens on every semantic fill.
- Light and dark are independent palettes (not inverted).
- Max ~1 primary + 2 semantic accents per screen.
- ≥44px touch targets; mobile layouts purpose-built (cards/sheets, not compressed tables).
- Trust before intelligence on dashboards (financial state before AI).

## Key docs (load selectively)

| Doc | When |
|-----|------|
| `docs/AI_CONTEXT.md` | Always (this file) |
| `THEME_V3.md` | UI, tokens, UX invariants |
| `FRONTEND_UX_2_0_IMPLEMENTATION_PLAN.md` | Large frontend UX initiatives |
| `docs/deployment/gcp-vm-deploy.md` | Deploy/SSL/ops |
| `implementation_plan.md` | Product/engineering phases |
| `db/schema.sql` | Schema reference |

## Development rules

- Minimal diffs; reuse existing primitives.
- Inspect only relevant files; see `.cursor/rules/01-token-efficient-development.mdc`.
- Run focused verification: `cd pocketfi_v3/frontend && npm run build` or targeted backend tests.

## Verification checklist

Before marking a task complete:

1. List files changed.
2. Run smallest relevant build/test.
3. Confirm no unrelated files modified.
4. For financial/payment/auth changes: note server-side enforcement.
