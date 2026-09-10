# Clerk + Google SSO — redirect URLs

PocketFi uses [Clerk](https://clerk.com) for Google (and Apple) OAuth. OAuth **redirect URLs must match exactly** what the app sends and what is allowlisted in the Clerk Dashboard.

## How the app builds URLs

Runtime origin comes from **`window.location.origin`** (not hardcoded `pocketfi.in`), so the same build works on production and local dev.

| Purpose | Path | Full URL (production) | Full URL (local Vite/Docker) |
|---------|------|----------------------|------------------------------|
| Sign-in page | `/app/login` | `https://pocketfi.in/app/login` | `http://localhost:3000/app/login` |
| Sign-up page | `/app/signup` | `https://pocketfi.in/app/signup` | `http://localhost:3000/app/signup` |
| OAuth callback | `/app/sso/callback` | `https://pocketfi.in/app/sso/callback` | `http://localhost:3000/app/sso/callback` |
| After sign-in | `/app/overview` | `https://pocketfi.in/app/overview` | `http://localhost:3000/app/overview` |

Code: `frontend/src/services/clerkSso.ts`, `frontend/src/components/LoginSsoSection.tsx`, `frontend/src/pages/SsoCallbackPage.tsx`.

Legacy paths (`/login`, `/sso-callback`, …) redirect to `/app/*` on load (`routing/paths.ts`, `App.tsx`).

If Google returns Clerk params on `/` or `/app/login`, `App.tsx` forwards to `/app/sso/callback` before completing sign-in.

---

## Two Clerk applications (recommended)

Use **separate Clerk apps** for local dev and production so Dashboard Paths never conflict:

| | Local dev | Production |
|---|-----------|------------|
| Clerk app | Development instance in Clerk | Production instance (or second test app) |
| Publishable key | `pk_test_…` (local app) | `pk_live_…` or `pk_test_…` (prod app) |
| Secret key | `sk_test_…` (same local app) | `sk_live_…` (same prod app) |
| Issuer | `https://<local>.clerk.accounts.dev` | `https://<prod>.clerk.accounts.dev` |
| Env file | `cp .env.local.example .env` | `cp .env.production.example .env.production` |
| Home URL | `http://localhost:3000` | `https://pocketfi.in` |

**Never** mix keys: deploy uploads `.env.production` to the VM (see `./scripts/deploy-gcp.sh`). Keep local keys only in `.env` on your laptop.

---

## Clerk Dashboard checklist

Open [Clerk Dashboard](https://dashboard.clerk.com) → **each application** → **Configure**.

### Paths — production Clerk app

| Clerk setting | Value |
|---------------|--------|
| **Home URL** | `https://pocketfi.in` |
| **Sign-in URL** | `https://pocketfi.in/app/login` |
| **Sign-up URL** | `https://pocketfi.in/app/signup` |
| **After sign-in URL** | `https://pocketfi.in/app/overview` |
| **After sign-up URL** | `https://pocketfi.in/app/overview` |

**Common bug:** If the **production** Clerk app still has **Home URL** `http://localhost:3000`, Google SSO on `https://pocketfi.in` redirects to localhost. Fix Paths on the **production** Clerk app only.

### Paths — local Clerk app

| Clerk setting | Value |
|---------------|--------|
| **Home URL** | `http://localhost:3000` |
| **Sign-in URL** | `http://localhost:3000/app/login` |
| **Sign-up URL** | `http://localhost:3000/app/signup` |
| **After sign-in URL** | `http://localhost:3000/app/overview` |
| **After sign-up URL** | `http://localhost:3000/app/overview` |

### Allowed redirect URLs (required)

Add **every origin** you use:

**Production**

```
https://pocketfi.in/app/sso/callback
https://www.pocketfi.in/app/sso/callback
https://pocketfi.in/app/login
https://pocketfi.in/app/signup
https://pocketfi.in/app/overview
```

**Local development** (local Clerk app only — do not add to production app)

```
http://localhost:3000/app/sso/callback
http://localhost:3000/app/login
http://localhost:3000/app/signup
http://localhost:3000/app/overview
http://127.0.0.1:3000/app/sso/callback
https://localhost:3000/app/sso/callback
```

Optional legacy (app redirects these, but Clerk may still hit them during migration):

```
https://pocketfi.in/sso-callback
http://localhost:3000/sso-callback
```

### Google OAuth in Clerk

Clerk Dashboard → **User & authentication** → **Social connections** → **Google** → enable for production (and development if testing locally).

You do **not** configure Google Cloud OAuth redirect URIs for PocketFi directly — Clerk hosts the Google OAuth client. Only Clerk redirect URLs above matter for the SPA.

---

## Environment variables

### Local (`.env` from `.env.local.example`)

```bash
cp .env.local.example .env
# Local Clerk app keys + localhost URLs
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...   # local Clerk app
CLERK_PUBLISHABLE_KEY=pk_test_...        # same local app
CLERK_SECRET_KEY=sk_test_...
CLERK_ISSUER=https://YOUR-LOCAL.clerk.accounts.dev
VITE_APP_URL=http://localhost:3000
```

Vite loads `VITE_*` from `pocketfi_v3/.env` (`frontend/vite.config.ts` → `envDir: '..'`).

### Production (`.env.production` from `.env.production.example`)

```bash
cp .env.production.example .env.production
# Production Clerk app keys + pocketfi.in URLs
VITE_CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_PUBLISHABLE_KEY=pk_live_...
CLERK_SECRET_KEY=sk_live_...
CLERK_ISSUER=https://YOUR-PROD.clerk.accounts.dev
VITE_APP_URL=https://pocketfi.in
ENVIRONMENT=production
```

Deploy uploads `.env.production` to the VM as `.env` and rebuilds the frontend image (keys are baked at build time):

```bash
./scripts/deploy-gcp.sh
```

Find **Issuer** in Clerk → **API keys** → JWT issuer / Frontend API URL.

`CLERK_ISSUER` is required in production (`backend/app/core/config.py`).

---

## Local dev quick start

```bash
cd pocketfi_v3
cp .env.local.example .env
# Set CLERK_* from your LOCAL Clerk application
cd frontend && npm install && npm run dev    # http://localhost:3000
# In another terminal:
cd backend && uvicorn main:app --reload --port 8000
```

1. Add local redirect URLs in Clerk (table above).
2. Open `http://localhost:3000/app/login`.
3. Click **Continue with Google**.
4. Expect return to `http://localhost:3000/app/sso/callback` → `/app/overview`.

---

## Production verification

```bash
# On VM or after deploy
curl -s -o /dev/null -w "%{http_code}\n" https://pocketfi.in/app/login
```

Browser test:

1. `https://pocketfi.in/app/login` → Google → callback URL must stay on `pocketfi.in` (not localhost).
2. If error mentions redirect URL, compare browser address bar at failure with Clerk allowlist.

Common mistakes:

| Symptom | Fix |
|---------|-----|
| Redirect to `localhost` on production (`/sso-callback?__clerk_handshake`) | Clerk Dashboard → Paths → set **Home URL** to `https://pocketfi.in`; rebuild frontend; redeploy |
| `redirect_uri_mismatch` | Add exact callback URL to Clerk allowed redirect URLs |
| SSO works but backend 401 | Set `CLERK_ISSUER` + matching `CLERK_SECRET_KEY` on backend |
| Account not found after Google | First Google sign-in now creates a PocketFi profile automatically (verified Clerk email) |

---

## Flow diagram

```
/app/login → Continue with Google
    → Clerk OAuth (Google)
    → /app/sso/callback?__clerk_*…
    → SsoCallbackPage (handleRedirectCallback)
    → POST /api/v1/auth/sso-login (Clerk JWT)
    → /app/overview
```
