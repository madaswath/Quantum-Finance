# PocketFi v3 — Unified Implementation Plan

**Status:** Approved product and engineering plan
**Scope:** Public-beta readiness, daily engagement, Premium, and Arthur AI Pro

## Product decisions

- **Free — Daily Money:** essential ledger, budgets, goals, daily check-in, streaks, XP/levels, basic learning, and weekly recap.
- **Premium — Wealth:** unlimited planning features, portfolio/FIRE depth, advanced reports, exports, and learning tracks.
- **Pro — Arthur AI:** Premium plus consented personal financial explanations, scenarios, and monthly AI review. Usage limits and costs are server-enforced.
- **Engagement rule:** reward useful financial actions and learning—not spending, borrowing, trading, screen time, or sharing data. Points have no cash value.
- **Architecture decision:** keep the FastAPI modular monolith; add a durable worker queue before considering microservices.

## Phase 0 — Public-beta release blockers

### 0.1 Secure identity and secrets

**Files:** `backend/app/core/security.py`, `backend/app/api/v1/auth.py`, `backend/app/core/config.py`, `backend/tests/`, `.env.example`

1. Remove raw `user_*` and email bearer-token authentication.
2. Remove every JWT path using `verify_signature=False`.
3. Verify Clerk JWT signature, issuer, audience, expiry, and authorised party against Clerk JWKS.
4. Resolve users from verified token `sub` only; never trust a submitted email.
5. Move all credentials from defaults into deployment secret storage, rotate exposed credentials, and fail closed in production when secrets are missing.
6. Make admin access depend on a verified role/claim or environment-managed allow-list.

**Done when:** forged JWTs, raw emails, and raw IDs return 401; a valid Clerk token succeeds; admin endpoints reject non-admin identities; no credential-like default remains in source.

### 0.2 Make v3 canonical and migrations deterministic

**Files:** `backend/main.py`, `backend/alembic/`, `db/`, `.github/workflows/schema.yml`, `README.md`, `docs/deployment/gcp-vm-deploy.md`, `docker-compose.yml`, `scripts/`, `backend/tests/test_suite_runner.py`, `frontend/package.json`

1. Treat `pocketfi_v3` as the only production tree; update all v2 labels, paths, branch names, container names, and database defaults.
2. Decide explicitly whether untracked `pocketfi_v2/` is archived or removed; do not delete it until approved.
3. Remove startup DDL (`_MIGRATIONS`, `engine.begin`, and `Base.metadata.create_all`) from `backend/main.py`.
4. Express all database changes as Alembic migrations and run `alembic upgrade head` as a deploy/release step.
5. Commit the v3 CI workflow and make it validate schema equivalence, migrations, focused backend tests, and frontend build.
6. Replace absolute XLSX test paths with repository-relative fixtures.

**Done when:** a fresh clone follows one v3 quick-start path; API startup performs no DDL; empty and upgraded databases reach Alembic head; CI runs on every relevant v3 change.

### 0.3 Harden edge, payments, and release operations

**Files:** `deploy/Caddyfile` or `frontend/nginx.*.conf`, `backend/main.py`, `backend/app/api/v1/billing.py`, billing models/migrations, `docker-compose.yml`, `backend/tests/`

1. Configure strict production CORS, HTTPS redirect/HSTS, security headers, request-body bounds, and route-specific rate limits.
2. Reject production Razorpay webhooks when the webhook secret is absent; verify every signature.
3. Persist provider event IDs and enforce webhook idempotency in one database transaction.
4. Add structured JSON logs, correlation IDs, PII redaction, error tracking, readiness/health endpoints, backup/PITR policy, and deployment smoke checks.

**Done when:** origin, oversized-body, rate-limit, invalid-webhook, and replayed-webhook tests pass; duplicate events do not create duplicate entitlements; restore and release smoke tests are documented.

## Phase 1 — Financial integrity and workload isolation

### 1.1 Worker queue

**Files:** new `backend/app/workers/`, worker/job models and migrations, `backend/app/services/`, `docker-compose.yml`, `backend/requirements.txt`

1. Add Redis and a durable worker framework such as ARQ.
2. Offload statement/SMS parsing, notifications, scheduled monthly reviews, long LLM calls, and non-interactive Monte Carlo batches.
3. Store job status, attempts, idempotency key, trace ID, retry policy, and dead-letter outcome.

**Done when:** API returns a job reference for queued work; retries survive restart; duplicate jobs do not duplicate side effects; users/admins can inspect status safely.

### 1.2 Ledger audit and reconciliation

**Files:** `backend/app/models/finance.py`, new ledger/audit service, `backend/app/api/v1/ledger.py`, Alembic migrations, tests

1. Add append-only audit events for financial mutations: actor, action, before/after, correlation ID, and timestamp.
2. Route balance/linked-asset changes through one transaction service.
3. Run reconciliation jobs that recompute balances and flag divergence without rewriting history.

**Done when:** every mutation has an immutable audit record; partial updates roll back completely; a deliberately injected mismatch is detected.

### 1.3 Arthur AI Pro controls

**Files:** `llm_service.py`, `arthur_context_service.py`, `ai_advisor.py`, billing/entitlement services, Arthur frontend components, tests

1. Minimise and redact context; ask permission before a new sensitive analysis.
2. Enforce tiered message/analysis allowances and cost ceilings server-side.
3. Store prompt/template version, data categories used, outcome metadata, and cost—without unnecessary raw financial content.
4. Present facts, assumptions, uncertainty, and educational/non-advisory boundaries distinctly.
5. Add regression tests for hallucination, unsafe advice, prompt injection, and quota bypass.

**Done when:** client-side changes cannot bypass quotas; usage and costs are auditable; evaluation suite guards known failures; users understand data use.

## Phase 2 — Daily Money Quest and subscriptions

### 2.1 Habit loop MVP

**Files:** new engagement models/migrations/services/API routes, `frontend/src/pages/DashboardPage.tsx`, new quest/learning components, billing feature metadata, tests

1. Create a daily card with one useful 30–90 second action: review a transaction, categorise items, confirm a recurring entry, or review a bill.
2. Award capped XP for completed useful actions, weekly reviews, and optional learning; add five skill-based levels.
3. Implement a 7-day streak that **pauses** on missed days. Allow a limited, earned streak save; never reset all progress.
4. Add a weekly “Money Date” and monthly progress review as the primary outcomes, not mere badge collection.
5. Store `quest_completion`, `xp_ledger`, `streak_state`, and `learning_progress` server-side with idempotency protection.

**Done when:** one account cannot earn duplicate XP from replayed requests; daily XP is capped; streaks are timezone-aware; all points are non-monetary; free users can complete the core loop.

### 2.2 Finance learning and trivia

**Files:** new learning content/models/API, content-admin workflow, frontend quiz/lesson components, tests

1. Start with a small, reviewed question bank: emergency fund, inflation, debt, diversification, budgeting, and tax basics.
2. Use scenario questions with “I’m not sure” options and explanations. Reward learning, not only correct answers.
3. Version every question, explanation, source, difficulty, and jurisdiction; record completion without using mistakes to penalise users.
4. Keep learning educational, not personalised investment advice; link to personal Arthur scenarios only after consent and on Pro.

**Done when:** each published question has reviewed copy/source/disclaimer; retries are safe; users can opt out of notifications; core data/export is never gated behind a quiz.

### 2.3 Entitlements and pricing

**Files:** `backend/app/core/entitlements.py`, billing models/services/routes, `frontend/src/core/billing/`, upgrade/paywall components, tests

1. Define `free`, `premium`, and `pro` as explicit server-side plans, feature flags, quotas, and upgrade paths.
2. Keep Daily Money features free; gate planning depth behind Premium and Arthur capability/variable usage behind Pro.
3. Show quota consumption and renewal timing before users reach a limit; never surprise-charge or use dark patterns.
4. Preserve existing paid users through an explicit migration policy before changing plan IDs.

**Done when:** every gated endpoint checks the server entitlement; UI and API agree on feature access; plan migration and upgrade/downgrade tests pass.

## Phase 3 — Performance and expansion

1. Split Admin, Arthur, Billing, and other infrequent frontend routes with `React.lazy`; eliminate mixed eager/lazy imports and set bundle budgets.
2. Profile dashboard workloads, then introduce indexed aggregates/materialised views and worker refreshes before database read replicas.
3. Prepare Account Aggregator integration behind a provider interface with consent ledger, encrypted credentials, provenance, revocation, deduplication, webhook verification, and reconciliation. Use sandbox only until P0/P1 controls are complete.

## Measurement and release gates

- Track activation, weekly active users, D7/D28 retention, weekly-review completion, ledger freshness, learning completion, trial-to-paid conversion, Pro cost per subscriber, notification dismissals, and support/security incidents.
- One pull request per work item. Each must include targeted automated tests, migration/release notes where relevant, documentation, and rollback instructions.
- Do not claim completion based on static code alone: prove it with tests and deployment checks.
