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

## Clerk Dashboard checklist

Open [Clerk Dashboard](https://dashboard.clerk.com) → your application → **Configure**.

### Paths (production instance — `pk_live_…` when live)

| Clerk setting | Value |
|---------------|--------|
| **Home URL** | `https://pocketfi.in` |
| **Sign-in URL** | `https://pocketfi.in/app/login` |
| **Sign-up URL** | `https://pocketfi.in/app/signup` |
| **After sign-in URL** | `https://pocketfi.in/app/overview` |
| **After sign-up URL** | `https://pocketfi.in/app/overview` |

**Common bug:** If **Home URL** is still `http://localhost:3000`, Google SSO on `https://pocketfi.in` redirects to `http://localhost:3000/sso-callback?__clerk_handshake=…`. Clerk uses **Home URL** for the OAuth handshake — update every Path above and remove localhost entries when testing production.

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

**Local development** (same Clerk **test** instance)

```
http://localhost:3000/app/sso/callback
http://localhost:3000/app/login
http://localhost:3000/app/signup
http://localhost:3000/app/overview
http://127.0.0.1:3000/app/sso/callback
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

### Frontend (`.env`)

```bash
# Must match the Clerk application you configured (test vs live)
VITE_CLERK_PUBLISHABLE_KEY=pk_test_...   # local / staging
# VITE_CLERK_PUBLISHABLE_KEY=pk_live_... # production

# Fallback when window.origin unavailable (SSR/build only); runtime uses browser origin
# Local:
# VITE_APP_URL=http://localhost:3000
# Production:
VITE_APP_URL=https://pocketfi.in
```

Rebuild frontend after changing `VITE_CLERK_*` or `VITE_APP_URL`:

```bash
docker compose up -d --build frontend
```

### Backend (`.env`)

```bash
CLERK_PUBLISHABLE_KEY=pk_test_...   # same app as frontend
CLERK_SECRET_KEY=sk_test_...
# Required when ENVIRONMENT=production:
CLERK_ISSUER=https://YOUR-INSTANCE.clerk.accounts.dev
# Or custom Clerk domain, e.g. https://clerk.pocketfi.in
```

Find **Issuer** in Clerk → **API keys** → JWT issuer / Frontend API URL.

`CLERK_ISSUER` is required in production (`backend/app/core/config.py`).

---

## Local dev quick start

```bash
cd pocketfi_v3
cp .env.example .env
# Set VITE_APP_URL=http://localhost:3000
# Set CLERK_* keys from Clerk **development** instance
cd frontend && npm run dev    # http://localhost:3000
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
