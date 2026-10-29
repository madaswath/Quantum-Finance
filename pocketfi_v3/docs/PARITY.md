# Parity checklist

Source commit: `db28acf` on `pocketfi_v3` (29 Oct 2026). This is the production application line. Nothing here was checked by calling production.

Status for every row is **not started**. The Next app does not exist on this branch yet.

## Environment (names and type only)

The API resolves the first file that exists, in this order: `pocketfi_v3/.env`, then `.env.local`, then `.env.production` (`backend/app/core/config.py`). `.env` exists, so it is the file a local process loads.

| Name | Active file `pocketfi_v3/.env` | Do not load |
| --- | --- | --- |
| `ENVIRONMENT` | development | `.env.production` and `.env.uat` are labeled production |
| `DATABASE_URL` | local Postgres, port 5432, no Supabase host | `.env.local` and `.env.supabase.bak` use a Supabase transaction pooler (port 6543) and the same host, port, database, and user fingerprint as `.env.production` |
| `CLERK_ISSUER` | development (`accounts.dev`) | `.env.production` is a non-development Clerk host |
| `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `VITE_CLERK_PUBLISHABLE_KEY` | development (`pk_test` / `sk_test`) | `.env.production` is `pk_live` / `sk_live` |
| `RAZORPAY_MODE`, `RAZORPAY_KEY_ID` | test | `.env.production` and `.env.uat` are live |
| `RAZORPAY_KEY_SECRET` | set | live files also have it set |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | set | also set on the live files |
| `GROQ_API_KEY`, `GEMINI_API_KEY` | set | empty on `.env.production` |
| `SECRET_KEY` | absent. The signing secret in this repo is `JWT_SECRET_KEY` | set on every real env file, including production |
| `JWT_SECRET_KEY` | set, 64 characters, local | a different length-64 value exists on the production file; values were not compared |

Process environment had none of these names set. No secret value is recorded in this doc.

Local work uses `pocketfi_v3/.env` only. `.env.local` points at the production database even though its `ENVIRONMENT` is development and its Clerk and Razorpay keys are test keys. Do not start the API with that file.

## Database: what config says

The file `scripts/deploy-gcp.sh` uploads `.env.production`. That file's `DATABASE_URL` is a Supabase transaction-pooler URL (port 6543, `sslmode` not in the URL). `backend/app/core/database.py` then appends `sslmode=require` for any host other than `localhost`, `127.0.0.1`, or `db`, and uses `NullPool` when the port is 6543.

Driver settings, by name:

| Setting | Session / local (port not 6543) | Transaction pooler (port 6543) |
| --- | --- | --- |
| URL scheme | rewritten to `postgresql+psycopg2` | same |
| `sslmode` | left as given for hosts `localhost`, `127.0.0.1`, `db` | `sslmode=require` added when the URL has none |
| Pool | `pool_pre_ping`, `pool_size=10`, `max_overflow=20`, `pool_recycle=300` | `NullPool` |
| `connect_timeout` | 10 when the host is not local | 10 |
| Prepared statements | not disabled by name. psycopg2 does not take `prepare_threshold` | not disabled by name. `NullPool` avoids SQLAlchemy pooling; it does not set a driver prepare flag |

Local session mode was tested against `pocketfi_v3/.env` only (host class local, port 5432): `SELECT 1` returned 1, and a prepared statement executed. Transaction-pooler mode was not opened. The only port-6543 URLs on disk match the production database fingerprint.

### Templates and docs that disagree

| Document | What it says | Conflict |
| --- | --- | --- |
| `.env.production.example` | `DATABASE_URL` host `db`, port 5432, database name `pocketfi_v2` | The production env file is Supabase, port 6543 |
| `docs/operations/deployment.md` | Production is a GCP VM, host Caddy, and Docker Compose | Compose is how the app runs. The database in the uploaded env file is not the Compose `db` service |
| `docker-compose.yml` | Defines a `db` service and passes `DATABASE_URL` through | Local and the example use that service. The production env file does not |
| `.env.local.example` | Local Postgres on port 5432 | The real `.env.local` matches the production Supabase fingerprint |
| `docs/operations/observability.md` | Says to inspect PostgreSQL/Supabase connectivity | Agrees a Supabase database is in play. Does not say the template is wrong |
| `scripts/db/restore.sh` | Treats the name `supabase` as production | Agrees with the production env file, not with `.env.production.example` |
| `scripts/db/run_restore_drill.py` | Mentions a live production Supabase/GCP restore drill | Same split |
| `backend/app/core/database.py` | Implements both local hosts and port 6543 | Does not state which one production uses |

## Repo layout

```
pocketfi_v3/
  frontend/          Vite app. Stays until cutover. Do not break its API use.
  backend/           FastAPI. Keep tests. Additive changes only.
  apps/web/          Next.js App Router, installable PWA.
  packages/api-client/  Typed client generated from the FastAPI app object.
```

OpenAPI is off in production (`openapi_url=None` when `is_production` in `backend/main.py`). Generate the schema in development by importing the app object, not by fetching `/docs` on a production host. Decision: `docs/adr/0001-next-app-beside-vite.md`.

Branches already on the remote, not in this base: `phase-a-verification` (identity and ownership fixes) and `phase-b-next-public` (a first Next public site). Port them in later pull requests. `pocketfi_v4/` is a separate tree and is not this migration.

## Screen routes

Old `/app/*` URLs redirect. Razorpay return paths stay as real pages because payment dashboards already point at them.

| v3 route | Next route | Class | Reason | UAT |
| --- | --- | --- | --- | --- |
| `/` | `/` | PORT with redesign | Server-rendered home. Same URL. | 18_Website Home & Nav |
| `/pricing` | `/pricing` | PORT with redesign | Free and Pro only once P5 is flagged on. Wealth card comes off the public catalog. | WEB-017, WEB-018 |
| `/features` | `/features` | PORT with redesign | Same URL, new shell. | 19_Website Content Pages |
| `/security` | `/security` | PORT with redesign | Same URL, new shell. | 19_Website Content Pages |
| `/about` | `/about` | PORT with redesign | Same URL, new shell. | 19_Website Content Pages |
| `/contact` | `/contact` | PORT with redesign | Same URL. Grievance block waits on legal sign-off; v3 has no grievance page. | 19_Website Content Pages |
| `/faq` | `/faq` | PORT with redesign | Same URL, new shell. | 19_Website Content Pages |
| `/terms` | `/terms` | PORT as-is | Legal text unchanged until sign-off. | 20_Website Pricing & Legal |
| `/privacy` | `/privacy` | PORT as-is | Legal text unchanged until sign-off. | 20_Website Pricing & Legal |
| `/refund-policy` | `/refund-policy` | PORT as-is | Required for Razorpay review. Text unchanged until sign-off. | 20_Website Pricing & Legal |
| `/cancellation-policy` | `/cancellation-policy` | PORT as-is | Required for Razorpay review. Text unchanged until sign-off. | 20_Website Pricing & Legal |
| `/tools and /tools/*` | `same paths` | PORT as-is | Shared calculator math with the API. No second implementation. | public calculator routes |
| `/learn and /learn/:slug` | `same paths` | PORT with redesign | Server-rendered articles from the existing public learn API. | 19_Website Content Pages |
| `/app/login` | `/login` | PORT with redesign | Email and password against the existing auth API. Old URL redirects. | 01_Login & Auth |
| `/app/signup` | `/signup` | PORT with redesign | OTP and plain-language consent toggles. | 01_Login & Auth, 02_Onboarding |
| `/app/sso/callback` | `/sso/callback` | PORT as-is | Clerk session exchanged at POST /api/v1/auth/sso-login. | 01_Login & Auth |
| `legacy /login, /signup, /sso-callback` | `same redirects as today` | PORT as-is | `LEGACY_APP_REDIRECTS` in `frontend/src/routing/paths.ts`. | 22_v3 App Routing |
| `/app/overview` | `/home` | PORT with redesign | Net worth, one next action, this month, goal rail, bills, Arthur chips. | 03_Dashboard |
| `/app/ledger` | `/money` | PORT with redesign | Transactions, search, filters, bulk categorize, swipe. | 05_Ledger |
| `/app/assets#accounts` | `/money/accounts` | PORT with redesign | Accounts move under Money. | 04_Portfolio |
| `/app/import` | `/money/import` | PORT with redesign | CSV and file preview, bulk fix, accept, what changed, SMS paste. | 05_Ledger |
| `/app/assets` | `/plan/portfolio` | PORT with redesign | Portfolio and liabilities, net-worth history. | 04_Portfolio |
| `/app/budget` | `/plan/budgets` | PORT with redesign | Auto-allocate stays. The blueprint puts budgets under Money; this plan puts them under Plan. | 06_Budget |
| `/app/goals` | `/plan/goals` | PORT with redesign | Templates and progress. | 07_Goals & FIRE |
| `/app/fire` | `/plan/fire` | PORT with redesign | Monte Carlo bands, three levers, show calculation. Old URL redirects. | 07_Goals & FIRE |
| `/app/arthur` | `/arthur` | PORT with redesign | Prompt chips and proposal cards. | 11_Arthur AI |
| `/app/settings` | `/you` | PORT with redesign | Plan, usage, privacy, notifications, export, delete. | 09_Settings |
| `/app/feedback` | `/you/support` | PORT with redesign | Support tickets stay on the feedback API. | 09_Settings |
| `/app/learning` | `/you/learn` | PORT with redesign | Lessons, quizzes, XP, streak, daily quest, weekly money date. | engagement routes |
| `/app/calculators` | `/tools` | PORT with redesign | One math implementation. The app URL redirects to the public tools. | 22_v3 App Routing |
| `/app/admin` | `/admin` | PORT with redesign | Existing admin API. MFA and maker-checker are P5 and flagged. | 10_Admin Console |
| `/app/billing/success` | `/app/billing/success` | PORT as-is | Razorpay review and return URL. Query string preserved. | 08_Billing & Subscriptions |
| `/app/billing/failure` | `/app/billing/failure` | PORT as-is | Same. | 08_Billing & Subscriptions |
| `/app/billing/pending` | `/app/billing/pending` | PORT as-is | Same. | 08_Billing & Subscriptions |
| `/app` | `/home when signed in, else /login` | PORT as-is | Same split as `PocketFiApp`. | 22_v3 App Routing |
| `(none)` | `/onboarding` | PORT with redesign | Flow A is new screen structure on the existing onboarding-state API. | 02_Onboarding |
| `(none)` | `/forgot-password, /reset-password` | PORT with redesign | Endpoints exist. v3 folds them into the login page. | 01_Login & Auth |
| `(none)` | `/money/review` | PORT with redesign | Review inbox for duplicate-review notices. v3 surfaces this inside import and the ledger. | 05_Ledger |
| `(none)` | `/plan/review` | PORT with redesign | Monthly review already has GET /api/v1/dashboard/monthly-review. | 03_Dashboard |
| `Account Aggregator API` | `no new screen` | PORT as-is | Mounted only when `account_aggregator_enabled`. No v3 page calls it. Blueprint Stage B. | — |
| `Public Wealth plan card` | `removed from /pricing when the P5 flag is on` | DROP | The paid capability moves to Pro. Existing Wealth subscribers are mapped in P5. The API plan rows stay until that script runs. | WEB-017, BL-002, DB-005 |

No other v3 route is dropped. Live v3 keeps serving these URLs until cutover.

## Pages

App pages: `AccountsPage`, `AdminPage`, `ArthurAIPage`, `BillingResultPage`, `BudgetPage`, `CalculatorsPage`, `DashboardPage`, `FeedbackPage`, `FirePage`, `GoalsPage`, `ImportPage`, `LearningPage`, `LedgerPage`, `LoginPage`, `PortfolioPage`, `SettingsPage`, `SsoCallbackPage`

Public pages: `HomePage`, `PricingPage`, `FeaturesPage`, `SecurityPage`, `AboutPage`, `ContactPage`, `FaqPage`, `LegalAndErrorPages`, `ToolsHubPage`, `FireCalculatorPage`, `SipCalculatorPage`, `StepUpSipCalculatorPage`, `HealthCheckPage`, `SimpleCalculatorPage`, `PublicLearnHubPage`, `PublicLearnArticlePage`

## Component groups

| Group | Files | Next home |
| --- | ---: | --- |
| (root) chrome | 18 | Shell, logo, error boundary. Rebuild against the token set. |
| ui | 14 | PORT with redesign. Becomes the shared component set. |
| dashboard | 10 | /home |
| import | 15 | /money/import |
| billing | 7 | /you/billing |
| mobile | 7 | Shell: bottom tabs, 44 pt targets, safe area. |
| engagement | 6 | /you/learn and Home chips |
| ledger | 5 | /money |
| settings | 4 | /you |
| goals | 4 | /plan |
| arthur | 4 | /arthur |
| portfolio | 3 | /plan/portfolio |
| navigation | 3 | Shell |
| admin | 1 | /admin |
| budget | 1 | /plan/budgets |
| learning | 1 | /you/learn |
| conversion | 1 | Paywall (402) state |
| overlays | 1 | Command palette. Keep if the API command route stays. |
| brand | 1 | Logo |

## API

176 operations on the v3 routers. All stay. The Next client is generated from them. Account Aggregator routes exist in code and are mounted only when the flag is on.

| Method | Path | Module |
| --- | --- | --- |
| POST | `/api/v1/account-aggregator/consent/initiate` | `account_aggregator.py` |
| GET | `/api/v1/account-aggregator/consent/status/{consent_handle}` | `account_aggregator.py` |
| GET | `/api/v1/account-aggregator/consents` | `account_aggregator.py` |
| POST | `/api/v1/account-aggregator/consent/revoke/{consent_id}` | `account_aggregator.py` |
| POST | `/api/v1/account-aggregator/session/fetch` | `account_aggregator.py` |
| POST | `/api/v1/account-aggregator/webhook` | `account_aggregator.py` |
| GET | `/api/v1/account/export` | `account_data.py` |
| GET | `/api/v1/accounts` | `accounts.py` |
| POST | `/api/v1/accounts` | `accounts.py` |
| PUT | `/api/v1/accounts/{id}` | `accounts.py` |
| DELETE | `/api/v1/accounts/{id}` | `accounts.py` |
| GET | `/api/v1/admin/users` | `admin.py` |
| POST | `/api/v1/admin/users/{target_user_id}/reset-data` | `admin.py` |
| DELETE | `/api/v1/admin/users/{target_user_id}` | `admin.py` |
| GET | `/api/v1/admin/health` | `admin.py` |
| POST | `/api/v1/admin/seed-demo-data` | `admin.py` |
| GET | `/api/v1/admin/billing/overview` | `admin.py` |
| GET | `/api/v1/admin/billing/payments` | `admin.py` |
| GET | `/api/v1/admin/billing/users` | `admin.py` |
| POST | `/api/v1/admin/billing/users/{target_user_id}/plan` | `admin.py` |
| POST | `/api/v1/admin/billing/insights` | `admin.py` |
| GET | `/api/v1/admin/billing/pricing` | `admin.py` |
| PUT | `/api/v1/admin/billing/pricing` | `admin.py` |
| GET | `/api/v1/admin/billing/users/{target_user_id}/pricing` | `admin.py` |
| POST | `/api/v1/admin/billing/users/{target_user_id}/pricing` | `admin.py` |
| POST | `/api/v1/ai/arthur-chat` | `ai_advisor.py` |
| POST | `/api/v1/ai/proposals` | `ai_advisor.py` |
| POST | `/api/v1/analytics/events` | `analytics.py` |
| POST | `/api/v1/analytics/public/events` | `analytics.py` |
| POST | `/api/v1/auth/signup` | `auth.py` |
| POST | `/api/v1/auth/sso-login` | `auth.py` |
| POST | `/api/v1/auth/login` | `auth.py` |
| POST | `/api/v1/auth/session/refresh` | `auth.py` |
| POST | `/api/v1/auth/logout` | `auth.py` |
| GET | `/api/v1/auth/privacy` | `auth.py` |
| PATCH | `/api/v1/auth/privacy` | `auth.py` |
| POST | `/api/v1/auth/verify-otp` | `auth.py` |
| POST | `/api/v1/auth/forgot-password` | `auth.py` |
| POST | `/api/v1/auth/resend-otp` | `auth.py` |
| POST | `/api/v1/auth/reset-password` | `auth.py` |
| POST | `/api/v1/auth/suspend-account` | `auth.py` |
| DELETE | `/api/v1/auth/delete-account` | `auth.py` |
| POST | `/api/v1/auth/sync-profile` | `auth.py` |
| GET | `/api/v1/auth/me` | `auth.py` |
| PUT | `/api/v1/auth/profile` | `auth.py` |
| GET | `/api/v1/auth/onboarding-state` | `auth.py` |
| PATCH | `/api/v1/auth/onboarding-state` | `auth.py` |
| GET | `/api/v1/billing/plans` | `billing.py` |
| GET | `/api/v1/billing/entitlements` | `billing.py` |
| GET | `/api/v1/billing/me` | `billing.py` |
| GET | `/api/v1/billing/status` | `billing.py` |
| GET | `/api/v1/billing/manage` | `billing.py` |
| POST | `/api/v1/billing/checkout` | `billing.py` |
| POST | `/api/v1/billing/verify` | `billing.py` |
| GET | `/api/v1/billing/payment-status/{txnid}` | `billing.py` |
| POST | `/api/v1/billing/webhook/razorpay` | `billing.py` |
| POST | `/api/v1/billing/redeem-promo` | `billing.py` |
| POST | `/api/v1/billing/upgrade` | `billing.py` |
| POST | `/api/v1/billing/change-plan` | `billing.py` |
| POST | `/api/v1/billing/cancel` | `billing.py` |
| POST | `/api/v1/billing/reactivate` | `billing.py` |
| GET | `/api/v1/budget` | `budget.py` |
| POST | `/api/v1/budget` | `budget.py` |
| DELETE | `/api/v1/budget/{id}` | `budget.py` |
| POST | `/api/v1/budget/auto-allocate` | `budget.py` |
| GET | `/api/v1/budget/suggestions` | `budget.py` |
| GET | `/api/v1/budget/recurring` | `budget.py` |
| POST | `/api/v1/budget/recurring` | `budget.py` |
| DELETE | `/api/v1/budget/recurring/{id}` | `budget.py` |
| GET | `/api/v1/budget/custom-categories` | `budget.py` |
| POST | `/api/v1/budget/custom-categories` | `budget.py` |
| PUT | `/api/v1/budget/custom-categories/{id}` | `budget.py` |
| DELETE | `/api/v1/budget/custom-categories/{id}` | `budget.py` |
| GET | `/api/v1/budget/taxonomy-overrides` | `budget.py` |
| POST | `/api/v1/budget/taxonomy-overrides` | `budget.py` |
| PUT | `/api/v1/budget/taxonomy-overrides/{id}` | `budget.py` |
| DELETE | `/api/v1/budget/taxonomy-overrides/{id}` | `budget.py` |
| GET | `/api/v1/budget/rules` | `budget.py` |
| POST | `/api/v1/budget/rules` | `budget.py` |
| POST | `/api/v1/commands/execute` | `commands.py` |
| GET | `/api/v1/dashboard/summary` | `dashboard.py` |
| GET | `/api/v1/dashboard/analytics` | `dashboard.py` |
| GET | `/api/v1/dashboard/health-score` | `dashboard.py` |
| GET | `/api/v1/dashboard/financial-snapshot` | `dashboard.py` |
| GET | `/api/v1/dashboard/net-worth-history` | `dashboard.py` |
| GET | `/api/v1/dashboard/insights` | `dashboard.py` |
| GET | `/api/v1/dashboard/intelligence` | `dashboard.py` |
| GET | `/api/v1/dashboard/monthly-review` | `dashboard.py` |
| GET | `/api/v1/engagement/profile` | `engagement.py` |
| GET | `/api/v1/engagement/daily-quest` | `engagement.py` |
| POST | `/api/v1/engagement/daily-quest/{id}/complete` | `engagement.py` |
| GET | `/api/v1/engagement/weekly-recap` | `engagement.py` |
| POST | `/api/v1/engagement/weekly-recap/{id}/review` | `engagement.py` |
| GET | `/api/v1/engagement/xp-history` | `engagement.py` |
| POST | `/api/v1/engagement/daily-checkin` | `engagement.py` |
| POST | `/api/v1/engagement/daily-trivia/submit` | `engagement.py` |
| POST | `/api/v1/engagement/daily-pulse/call` | `engagement.py` |
| GET | `/api/v1/engagement/dashboard-hub` | `engagement.py` |
| GET | `/api/v1/engagement/profile-tasks` | `engagement.py` |
| POST | `/api/v1/engagement/profile-tasks/{task_id}/claim` | `engagement.py` |
| POST | `/api/v1/public/contact` | `feedback.py` |
| POST | `/api/v1/support/tickets` | `feedback.py` |
| GET | `/api/v1/support/tickets` | `feedback.py` |
| GET | `/api/v1/admin/support/tickets` | `feedback.py` |
| POST | `/api/v1/admin/support/tickets/{ticket_id}/reply` | `feedback.py` |
| POST | `/api/v1/fire/monte-carlo` | `fire.py` |
| GET | `/api/v1/goals` | `goals.py` |
| POST | `/api/v1/goals` | `goals.py` |
| PUT | `/api/v1/goals/{id}` | `goals.py` |
| DELETE | `/api/v1/goals/{id}` | `goals.py` |
| GET | `/api/v1/goals/master-planner-summary` | `goals.py` |
| POST | `/api/v1/goals/fire-simulate` | `goals.py` |
| POST | `/api/v1/goals/seed-from-intent` | `goals.py` |
| POST | `/api/v1/jobs` | `jobs.py` |
| GET | `/api/v1/jobs` | `jobs.py` |
| GET | `/api/v1/jobs/{id}` | `jobs.py` |
| POST | `/api/v1/jobs/{id}/retry` | `jobs.py` |
| POST | `/api/v1/jobs/{id}/cancel` | `jobs.py` |
| GET | `/api/v1/learning/lessons` | `learning.py` |
| GET | `/api/v1/learning/lessons/{slug}` | `learning.py` |
| POST | `/api/v1/learning/lessons/{slug}/submit` | `learning.py` |
| GET | `/api/v1/ledger/transactions` | `ledger.py` |
| POST | `/api/v1/ledger/transactions` | `ledger.py` |
| PUT | `/api/v1/ledger/transactions/{id}` | `ledger.py` |
| DELETE | `/api/v1/ledger/transactions/{id}` | `ledger.py` |
| POST | `/api/v1/ledger/reconcile` | `ledger.py` |
| POST | `/api/v1/ledger/proposals` | `ledger.py` |
| GET | `/api/v1/ledger/proposals/{proposal_id}` | `ledger.py` |
| POST | `/api/v1/ledger/proposals/{proposal_id}/apply` | `ledger.py` |
| GET | `/api/v1/ledger/audit-trail` | `ledger.py` |
| GET | `/api/v1/notifications` | `notifications.py` |
| POST | `/api/v1/notifications/{id}/resolve` | `notifications.py` |
| GET | `/api/v1/operations/{operation_id}` | `operations.py` |
| POST | `/api/v1/operations/{operation_id}/revert` | `operations.py` |
| POST | `/api/v1/parser/sms` | `parser.py` |
| POST | `/api/v1/parser/csv-preview` | `parser.py` |
| POST | `/api/v1/parser/file-preview` | `parser.py` |
| GET | `/api/v1/parser/import-schema` | `parser.py` |
| POST | `/api/v1/parser/file-preview-stream` | `parser.py` |
| POST | `/api/v1/parser/csv-preview-stream` | `parser.py` |
| POST | `/api/v1/parser/csv-commit` | `parser.py` |
| POST | `/api/v1/parser/holdings-commit` | `parser.py` |
| POST | `/api/v1/parser/imports/holdings-commit` | `parser.py` |
| DELETE | `/api/v1/parser/import-categorization-rules/{rule_id}` | `parser.py` |
| PATCH | `/api/v1/parser/import-categorization-rules/{rule_id}` | `parser.py` |
| GET | `/api/v1/parser/import-categorization-rules` | `parser.py` |
| POST | `/api/v1/parser/import-categorization-rules` | `parser.py` |
| GET | `/api/v1/parser/import-merchant-rules` | `parser.py` |
| POST | `/api/v1/parser/import-merchant-rules` | `parser.py` |
| GET | `/api/v1/payments/status` | `payments.py` |
| POST | `/api/v1/payments/create-order` | `payments.py` |
| POST | `/api/v1/payments/verify-payment` | `payments.py` |
| GET | `/api/v1/portfolio/assets` | `portfolio.py` |
| POST | `/api/v1/portfolio/assets` | `portfolio.py` |
| PUT | `/api/v1/portfolio/assets/{id}` | `portfolio.py` |
| DELETE | `/api/v1/portfolio/assets/{id}` | `portfolio.py` |
| GET | `/api/v1/portfolio/liabilities` | `portfolio.py` |
| POST | `/api/v1/portfolio/liabilities` | `portfolio.py` |
| PUT | `/api/v1/portfolio/liabilities/{id}` | `portfolio.py` |
| DELETE | `/api/v1/portfolio/liabilities/{id}` | `portfolio.py` |
| GET | `/api/v1/public/calculators` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/fire` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/retirement` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/sip` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/step-up-sip` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/goal` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/emi` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/emergency-fund` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/net-worth` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/health` | `public_calculators.py` |
| POST | `/api/v1/public/calculators/asset-allocation` | `public_calculators.py` |
| GET | `/api/v1/public/learn/lessons` | `public_learn.py` |
| GET | `/api/v1/public/learn/lessons/{slug}` | `public_learn.py` |
| POST | `/api/v1/sync/offline-mutations` | `sync.py` |
| GET | `/api/v1/settings/notification-preferences` | `user_settings.py` |
| PUT | `/api/v1/settings/notification-preferences` | `user_settings.py` |

Frontend `services/api.ts` calls 75 path literals. The generated client replaces this file in `apps/web`. The Vite app keeps its copy.

- `/account/export`
- `/accounts`
- `/admin/billing/insights`
- `/admin/billing/overview`
- `/admin/billing/payments`
- `/admin/billing/pricing`
- `/admin/billing/users`
- `/admin/health`
- `/admin/seed-demo-data`
- `/admin/support/tickets`
- `/admin/users`
- `/ai/arthur-chat`
- `/auth/delete-account`
- `/auth/forgot-password`
- `/auth/login`
- `/auth/logout`
- `/auth/me`
- `/auth/onboarding-state`
- `/auth/privacy`
- `/auth/profile`
- `/auth/resend-otp`
- `/auth/reset-password`
- `/auth/session/refresh`
- `/auth/signup`
- `/auth/sso-login`
- `/auth/suspend-account`
- `/auth/sync-profile`
- `/auth/verify-otp`
- `/billing/`
- `/billing/cancel`
- `/billing/change-plan`
- `/billing/checkout`
- `/billing/entitlements`
- `/billing/manage`
- `/billing/me`
- `/billing/plans`
- `/billing/reactivate`
- `/billing/redeem-promo`
- `/billing/status`
- `/billing/upgrade`
- `/billing/verify`
- `/budget`
- `/budget/auto-allocate`
- `/budget/custom-categories`
- `/budget/recurring`
- `/budget/rules`
- `/budget/suggestions`
- `/budget/taxonomy-overrides`
- `/dashboard/analytics`
- `/dashboard/financial-snapshot`
- `/dashboard/health-score`
- `/dashboard/insights`
- `/dashboard/intelligence`
- `/dashboard/net-worth-history`
- `/dashboard/summary`
- `/fire/monte-carlo`
- `/goals`
- `/goals/fire-simulate`
- `/goals/master-planner-summary`
- `/goals/seed-from-intent`
- `/ledger/transactions`
- `/notifications`
- `/parser/csv-commit`
- `/parser/csv-preview`
- `/parser/file-preview`
- `/parser/holdings-commit`
- `/parser/sms`
- `/payments/`
- `/payments/create-order`
- `/payments/verify-payment`
- `/portfolio/assets`
- `/portfolio/liabilities`
- `/public/contact`
- `/settings/notification-preferences`
- `/support/tickets`

## UAT

260 cases from `docs/launch/github_projects_export/PocketFi_v3_GitHub_Projects_UAT_Import.csv`. There is no `docs/launch/uat-cases/` directory on this commit. A case whose title says Wealth is still ported: the behavior moves to Pro, and the public Wealth SKU is the only drop.

| UAT | Area | Next route | Status | Class | Reason |
| --- | --- | --- | --- | --- | --- |
| TS-001 | 00_Test Summary | — | not started | PORT as-is | Stack and viewport gates stay on the existing backend and Compose setup. |
| TS-002 | 00_Test Summary | — | not started | PORT as-is | Stack and viewport gates stay on the existing backend and Compose setup. |
| TS-003 | 00_Test Summary | — | not started | PORT as-is | Stack and viewport gates stay on the existing backend and Compose setup. |
| TS-004 | 00_Test Summary | — | not started | PORT as-is | Stack and viewport gates stay on the existing backend and Compose setup. |
| TS-005 | 00_Test Summary | — | not started | PORT as-is | Stack and viewport gates stay on the existing backend and Compose setup. |
| LA-001 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-002 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-003 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-004 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-005 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-006 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-007 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-008 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-009 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-010 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-011 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-012 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-013 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-014 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-015 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-016 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| LA-017 | 01_Login & Auth | /login, /signup, /sso/callback | not started | PORT with redesign | Same email, OTP, and Clerk exchange. Screens follow Flow A. |
| OB-001 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-002 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-003 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-004 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-005 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-006 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-007 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-008 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-009 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| OB-010 | 02_Onboarding | /onboarding | not started | PORT with redesign | Three questions, first FIRE insight, then a goal. Data entry stays optional. |
| DB-001 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-002 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-003 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-004 | 03_Dashboard | /home | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| DB-005 | 03_Dashboard | /home | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| DB-006 | 03_Dashboard | /home | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| DB-007 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-008 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-009 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-010 | 03_Dashboard | /home | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| DB-011 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-012 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-013 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| DB-014 | 03_Dashboard | /home | not started | PORT with redesign | Home becomes net worth, one next action, this month, goals, bills, Arthur chips. |
| PF-001 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-002 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-003 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-004 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-005 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| PF-006 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| PF-007 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| PF-008 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| PF-009 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-010 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-011 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-012 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-013 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| PF-014 | 04_Portfolio | /plan/portfolio | not started | PORT with redesign | Assets, liabilities, and net-worth history move under Plan. |
| LD-001 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-002 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-003 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-004 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-005 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-006 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-007 | 05_Ledger | /money | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| LD-008 | 05_Ledger | /money | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| LD-009 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-010 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-011 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-012 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-013 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-014 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-015 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| LD-016 | 05_Ledger | /money | not started | PORT with redesign | Search, filters, bulk categorize, swipe actions, SMS paste, review inbox. |
| BG-001 | 06_Budget | /plan/budgets | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| BG-002 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-003 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-004 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-005 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-006 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-007 | 06_Budget | /plan/budgets | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| BG-008 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-009 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-010 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-011 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| BG-012 | 06_Budget | /plan/budgets | not started | PORT with redesign | Budgets stay, with auto-allocate. Placed under Plan, per the phase plan. |
| GF-001 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-002 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-003 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| GF-004 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-005 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| GF-006 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| GF-007 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| GF-008 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-009 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-010 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-011 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-012 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-013 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| GF-014 | 07_Goals & FIRE | /plan/goals, /plan/fire | not started | PORT with redesign | Goals, range bands, three levers, and a show-calculation drawer. |
| BL-001 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-002 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| BL-003 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| BL-004 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-005 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| BL-006 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| BL-007 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-008 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-009 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-010 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-011 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-012 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-013 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-014 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-015 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| BL-016 | 08_Billing & Subscriptions | /you/billing; keep /app/billing/success|failure|pending | not started | PORT with redesign | Checkout stays on Razorpay test locally. Result URLs stay reachable. |
| ST-001 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-002 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-003 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-004 | 09_Settings | /you | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| ST-005 | 09_Settings | /you | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| ST-006 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-007 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-008 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-009 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-010 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| ST-011 | 09_Settings | /you | not started | PORT with redesign | Plan meters, privacy, notifications, export, delete, support. |
| AD-001 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-002 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-003 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-004 | 10_Admin Console | /admin | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| AD-005 | 10_Admin Console | /admin | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| AD-006 | 10_Admin Console | /admin | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| AD-007 | 10_Admin Console | /admin | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| AD-008 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-009 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-010 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-011 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-012 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AD-013 | 10_Admin Console | /admin | not started | PORT with redesign | Users, billing, pricing, support replies, health. Maker-checker is P5. |
| AA-001 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-002 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-003 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-004 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-005 | 11_Arthur AI | /arthur | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| AA-006 | 11_Arthur AI | /arthur | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| AA-007 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-008 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-009 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-010 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-011 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| AA-012 | 11_Arthur AI | /arthur | not started | PORT with redesign | Answers cite the user's numbers. Proposals get Apply, Edit, Dismiss, Undo. |
| LN-001 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-002 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-003 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-004 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-005 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-006 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-007 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-008 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| LN-009 | 12_Layout & Nav | app shell | not started | PORT with redesign | Bottom tabs on phones, sidebar on wide screens. Five destinations. |
| API-001 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-002 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-003 | 13_Backend API | same /api/v1 | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| API-004 | 13_Backend API | same /api/v1 | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| API-005 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-006 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-007 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-008 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-009 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-010 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| API-011 | 13_Backend API | same /api/v1 | not started | PORT as-is | FastAPI stays. The Next app calls it through a same-origin proxy. |
| E2E-001 | 14_E2E Integration | Playwright on the Next routes | not started | PORT with redesign | The same journeys, against the new screens. |
| E2E-002 | 14_E2E Integration | Playwright on the Next routes | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| E2E-003 | 14_E2E Integration | Playwright on the Next routes | not started | PORT with redesign | The same journeys, against the new screens. |
| E2E-004 | 14_E2E Integration | Playwright on the Next routes | not started | PORT with redesign | The same journeys, against the new screens. |
| E2E-005 | 14_E2E Integration | Playwright on the Next routes | not started | PORT with redesign | The same journeys, against the new screens. |
| E2E-006 | 14_E2E Integration | Playwright on the Next routes | not started | PORT with redesign | The same journeys, against the new screens. |
| WEB-001 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-002 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-003 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-004 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-005 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-006 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-007 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-008 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-029 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-030 | 18_Website Home & Nav | / and public header | not started | PORT with redesign | Same URLs. New tokens, metadata, and server rendering. |
| WEB-009 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-010 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-011 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-012 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-013 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-014 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-015 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-016 | 19_Website Content Pages | /features, /security, /about, /contact, /faq, /learn | not started | PORT with redesign | Copy stays unless a later legal review changes it. |
| WEB-017 | 20_Website Pricing & Legal | /pricing, /terms, /privacy, /refund-policy, /cancellation-policy | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| WEB-018 | 20_Website Pricing & Legal | /pricing, /terms, /privacy, /refund-policy, /cancellation-policy | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| WEB-019 | 20_Website Pricing & Legal | /pricing, /terms, /privacy, /refund-policy, /cancellation-policy | not started | PORT with redesign | Public catalog becomes Free and Pro in P5. Legal text is unchanged until sign-off. |
| WEB-020 | 20_Website Pricing & Legal | /pricing, /terms, /privacy, /refund-policy, /cancellation-policy | not started | PORT with redesign | Public catalog becomes Free and Pro in P5. Legal text is unchanged until sign-off. |
| WEB-021 | 20_Website Pricing & Legal | /pricing, /terms, /privacy, /refund-policy, /cancellation-policy | not started | PORT with redesign | Public catalog becomes Free and Pro in P5. Legal text is unchanged until sign-off. |
| WEB-022 | 20_Website Pricing & Legal | /pricing, /terms, /privacy, /refund-policy, /cancellation-policy | not started | PORT with redesign | Public catalog becomes Free and Pro in P5. Legal text is unchanged until sign-off. |
| WEB-031 | 20_Website Pricing & Legal | /pricing, /terms, /privacy, /refund-policy, /cancellation-policy | not started | PORT with redesign | Public catalog becomes Free and Pro in P5. Legal text is unchanged until sign-off. |
| WEB-023 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| WEB-024 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| WEB-025 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| WEB-026 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| WEB-027 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| WEB-028 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| WEB-032 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| WEB-033 | 21_Website SEO & Performance | same public URLs | not started | PORT as-is | Canonicals, sitemap, robots, and redirects must keep the current URLs. |
| V3R-001 | 22_v3 App Routing | redirects from /app/* | not started | PORT as-is | Every old app URL keeps working. |
| V3R-002 | 22_v3 App Routing | redirects from /app/* | not started | PORT as-is | Every old app URL keeps working. |
| V3R-003 | 22_v3 App Routing | redirects from /app/* | not started | PORT as-is | Every old app URL keeps working. |
| V3R-004 | 22_v3 App Routing | redirects from /app/* | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| V3R-005 | 22_v3 App Routing | redirects from /app/* | not started | PORT as-is | Every old app URL keeps working. |
| V3A-001 | 23_v3 Arthur & Security | same API guards | not started | PORT as-is | SEBI refusals, session cookie, and CSRF stay on the API. |
| V3A-002 | 23_v3 Arthur & Security | same API guards | not started | PORT as-is | SEBI refusals, session cookie, and CSRF stay on the API. |
| V3A-003 | 23_v3 Arthur & Security | same API guards | not started | PORT as-is | SEBI refusals, session cookie, and CSRF stay on the API. |
| V3A-004 | 23_v3 Arthur & Security | same API guards | not started | PORT as-is | SEBI refusals, session cookie, and CSRF stay on the API. |
| V3A-005 | 23_v3 Arthur & Security | same API guards | not started | PORT as-is | SEBI refusals, session cookie, and CSRF stay on the API. |
| V3A-006 | 23_v3 Arthur & Security | same API guards | not started | PORT as-is | SEBI refusals, session cookie, and CSRF stay on the API. |
| V3P-001 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-002 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-003 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-004 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-005 | 24_v3 Production Launch | — | not started | PORT with redesign | Wealth-gated behavior moves to Pro. The public Wealth SKU is dropped in P5. |
| V3P-006 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-007 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-008 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-009 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-010 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-011 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-012 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| V3P-013 | 24_v3 Production Launch | — | not started | PORT as-is | Release checks. Not a new screen. |
| GATE-001 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-002 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-003 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-004 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-005 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-006 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-007 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-008 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-009 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-010 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-011 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-012 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-013 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-014 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-015 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-016 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-017 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-018 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-019 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-020 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-021 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-022 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |
| GATE-023 | 25_PreLaunch Gates | — | not started | PORT as-is | Security and supply-chain gates. They move to P7, not into a page. |

## Behavior changes for people already on v3

None from this checklist. v3 keeps serving production. Public Wealth removal, the 14-day Pro trial, and the new onboarding order are later phases and stay behind flags until cutover.

