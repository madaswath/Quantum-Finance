# Walkthrough — Auth, Forgot Password & DB Reset

**Date:** 2026-09-03  
**Scope:** Forgot password flow, full DB reset, admin signup via OTP

## Verification

| Check | Result |
|-------|--------|
| `npm run build` (frontend) | Pass |
| `py_compile` (auth.py) | Pass |
| DB reset script | Run locally (see below) |

## Database reset

From `pocketfi_v2/` with Postgres running on localhost:

```bash
# One-time: create venv and install backend deps (if not done)
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt

# Reset — creates pocketfi_v2 DB if missing, drops all tables, recreates schema
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pocketfi_v2 \
  backend/.venv/bin/python3 db/reset_db.py
```

With Docker Compose:

```bash
docker compose up -d db
docker compose exec backend python /app/db/reset_db.py
```

## Admin accounts (sign up normally — no bypass)

After reset, these emails receive `is_admin=true` **only after** Sign Up → OTP verify:

- `madaswath@gmail.com`
- `support@pocketfi.in`

Steps for each admin email:

1. **Sign Up** — username, email, password, confirm password
2. **OTP** — enter 6-digit code from email
3. **Sign In** — use email + password
4. Confirm **Admin** navigation appears in the app

## Forgot password flow

1. On **Sign In**, click **Forgot password?**
2. Enter registered email → **Send Password Reset OTP**
3. Enter OTP + new password + confirm → **Reset Password & Sign In**
4. Or return to Sign In with the new password

API endpoints: `POST /auth/forgot-password`, `POST /auth/reset-password`

## Manual retest checklist

### Login & Auth
- [ ] Sign up new email → OTP → verify → login
- [ ] Admin emails (`madaswath@gmail.com`, `support@pocketfi.in`) → signup + OTP → `is_admin=true`
- [ ] Sign up duplicate email → 400 error
- [ ] Login wrong password → 401 error
- [ ] Login unknown email → 401 (must sign up first)
- [ ] Forgot password → OTP → reset → login with new password
- [ ] Google SSO → requires existing account (signup + OTP first)
- [ ] Sign out → login page
- [ ] Suspend account → login requires OTP
- [ ] Delete account → cannot login until signup again

### Onboarding
- [ ] Add asset/account in wizard → visible on Portfolio after step 2
- [ ] CSV import → preview/commit API, skip duplicates, progress shown
- [ ] Complete wizard → `onboarding_completed=true`
- [ ] Refresh mid-session → wizard not re-shown; current page restored

## Google SSO setup (Clerk Dashboard)

Google sign-in now uses a **popup** (you stay on PocketFi). If you still see Clerk’s *“can’t redirect to your application”* page, fix Clerk paths below.

### Clerk Dashboard (required)

1. Open [Clerk Dashboard](https://dashboard.clerk.com) → select **Development** instance (pk_test_… key).
2. Go to **Configure** → **Paths** (or **Developers** → **Paths**) and set:
   - **Home URL:** `http://localhost:3000`
   - **Sign-in URL:** `http://localhost:3000`
   - **Sign-up URL:** `http://localhost:3000`
   - **After sign-in URL:** `http://localhost:3000`
   - **After sign-up URL:** `http://localhost:3000`
3. Go to **Configure** → **Domains** → **Allowed redirect URLs** and add **all** of:
   - `http://localhost:3000`
   - `http://localhost:3000/`
   - `http://localhost:3000/sso-callback`
   - `http://127.0.0.1:3000` (if you use 127.0.0.1)
4. **SSO connections** → **Google** → enabled.
5. Run the app on port **3000** (`npm run dev` in `frontend/`). If Vite uses another port, set `VITE_APP_URL` in `frontend/.env` to match and add that URL in Clerk.

### PocketFi rules

- Google SSO is **login only** — Sign Up + OTP with the same email first.
- Sign out from PocketFi before switching Google accounts.

## Notes

- SSO does **not** auto-create profiles; users must complete email signup + OTP first.
- Clerk OAuth requires Google/Apple enabled in the Clerk dashboard for the test instance.
- Local backend: set `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pocketfi_v2` when not using Docker.
- **Session fix (2026-09-04):** Removed `dev_token_pocketfi` fallback — logged-out API calls no longer impersonate the first DB user. Sign out clears both PocketFi `localStorage` and Clerk session. Google SSO signs out any stale Clerk session before redirect.

## Portfolio cash/account routing (2026-09-04)

| Check | Result |
|-------|--------|
| `npm run build` (frontend) | Pass |
| `py_compile` (portfolio + accounts) | Pass |

### Behaviour

- **Cash & Savings** types (Cash in Hand, Savings Bank Account, etc.) added via the asset wizard now create **accounts** (not orphan assets).
- **Accounts & Cash** tab has a working **Add New Account** button.
- Duplicate names blocked across accounts, assets, and liabilities (frontend + backend).
- `GET /portfolio/assets` cleanup removes duplicate orphan assets and orphans that mirror account names.

### Manual retest

- [ ] Add Cash in Hand via wizard → appears in Accounts & Cash (count ≥ 1) and Assets (linked, not "+ N other")
- [ ] Add second item with same name → blocked with error
- [ ] Delete old orphan "Cash" rows if still present from before this fix (refresh portfolio page triggers cleanup on fetch)

## P0: Balance sync + current month + profile sync (2026-09-04)

| Check | Result |
|-------|--------|
| `from app.api.v1.ledger import router` | Pass |
| `npm run build` (frontend) | Pass |

### Changes

- **P0-1:** `ledger.py` — `_apply_balance_delta()` on create/update/delete; income credits account, expense debits, transfer debits source and credits destination; syncs linked asset via `ensure_asset_for_account()`.
- **P0-2:** Ledger API + `LedgerPage` default to current month/year; `budget.py` spent scoped to current month; `BudgetPage` passes explicit month/year to `fetchTransactions`.
- **P0-3:** `SettingsPage` → `onProfileSaved` → `App.userProfile`; `BudgetPage` / `GoalsPage` accept `profile` prop (no redundant profile fetch).

### Manual retest

- [ ] Ledger header shows current month (not August 2026)
- [ ] ₹10,000 income → account balance +₹10,000 on Portfolio refresh
- [ ] ₹5,000 expense → account balance −₹5,000
- [ ] ₹2,000 transfer A→B → A −₹2,000, B +₹2,000
- [ ] Delete transaction → balance reverses
- [ ] Settings: change monthly take-home → Budget 50/30/20 caps update on next visit
- [ ] Budget spent reflects current month only

## Performance: DB latency & slow UI refresh (2026-09-04)

| Check | Result |
|-------|--------|
| `npm run build` | Pass |
| Backend `database.py` import | Pass |

### Root causes

1. **Remote Supabase (US East)** — `.env` uses `pooler.supabase.com:6543`; each API call pays ~150–500ms+ network RTT from India.
2. **Full-page loading spinners** — after every save, `loadData()` set `loading=true` and blanked the table until refetch completed.
3. **No client cache** — every page navigation refetched all data from Supabase.
4. **Sequential API calls** — Portfolio fetched accounts, then assets/liabilities.
5. **Heavy Budget fetch** — up to 1000 transactions per load.

### Fixes applied

- **Silent background refresh** after mutations (Ledger, Portfolio, Budget) — UI stays visible while data syncs.
- **In-memory GET cache** (`requestCache.ts`) — 15–60s TTL; auto-invalidated on writes.
- **Profile bootstrap cache** — app shell renders immediately from `sessionStorage` on repeat visits.
- **Portfolio parallel fetch** — accounts + assets + liabilities in one `Promise.all`.
- **Budget tx fetch** reduced to 250 rows; prefers backend `spent_amount` from `GET /budget`.
- **Supabase pooler tuning** — `NullPool` when using port 6543 (avoids double-pooling with PgBouncer).
- **CSV import** artificial delay reduced (120ms → 0ms per chunk).

### Recommended for local dev (biggest win)

Use **local Postgres** instead of remote Supabase during development:

```bash
# In pocketfi_v2/.env — comment Supabase, uncomment Docker URL:
# DATABASE_URL=postgresql://postgres:postgres@db:5432/pocketfi_v2
# Or without Docker:
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/pocketfi_v2

docker compose up -d db
# then start backend
```

Local DB typically drops API latency from **1–3s → 50–200ms** per page.

### Optional next steps (not implemented)

- React Query for stale-while-revalidate across pages
- Supabase **session pooler** (port 5432) if staying on remote DB
- Dashboard aggregation endpoint with DB-side rollups (avoid loading all YTD txs)
