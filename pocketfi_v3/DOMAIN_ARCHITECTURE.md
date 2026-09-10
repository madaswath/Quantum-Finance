# PocketFi domain architecture

**One domain, two experiences:** `pocketfi.in` is the public product website; `pocketfi.in/app/*` is PocketFi itself (web app + PWA).

## URL map

| Area | Paths | Shell |
|------|-------|-------|
| **Public website** | `/`, `/pricing`, `/features`, `/security`, `/about`, `/contact`, `/faq` | Marketing layout only — no Sidebar, TopBar, FAB, or auth shell |
| **Legal (public)** | `/terms`, `/privacy`, `/refund-policy`, `/cancellation-policy` | Same marketing footer (Razorpay review surface) |
| **App auth** | `/app/login`, `/app/signup`, `/app/sso/callback` | Login/signup only — outside authenticated shell |
| **App (authenticated)** | `/app/overview`, `/app/assets`, `/app/ledger`, `/app/budget`, `/app/goals`, `/app/settings`, `/app/arthur`, `/app/admin` | Full PocketFi shell |
| **Billing** | `/app/billing/success`, `/app/billing/failure`, `/app/billing/pending` | App shell; payment truth from backend webhooks |

Legacy paths (`/overview`, `/login`, `/sso-callback`, `/billing/success`, …) redirect to their `/app/*` equivalents on load.

## PWA

```json
{
  "start_url": "/app/",
  "scope": "/app/",
  "display": "standalone"
}
```

- Service worker registered with `scope: '/app/'`
- Install PocketFi from inside the app — installed icon opens `/app/`, not the marketing homepage
- Public pages are outside PWA scope

## Frontend routing

**Visual System 3.0 (target UI):** [`VISUAL_SYSTEM_3.md`](VISUAL_SYSTEM_3.md) — Calm Wealth OS, grouped nav, narrative home.  
**Route registry:** `frontend/src/routing/routeRegistry.ts` includes `navGroup` + `navLabel` for VS 3.0 sidebar/More.

```
App.tsx
├── PUBLIC → PublicSite (website/)
├── APP_SSO → SsoCallbackPage
└── APP_* → PocketFiApp (app/PocketFiApp.tsx)
      ├── APP_AUTH → LoginPage
      └── APP_AUTHENTICATED → Sidebar + TopBar + MobileNav + pages
```

Route constants live in `frontend/src/routing/paths.ts`.

## Clerk OAuth

| Setting | URL |
|---------|-----|
| Sign-in | `https://pocketfi.in/app/login` |
| Sign-up | `https://pocketfi.in/app/signup` |
| OAuth callback | `https://pocketfi.in/app/sso/callback` |
| After sign-in | `https://pocketfi.in/app/overview` |

Add redirect URLs in Clerk Dashboard for production and local origins — see **`CLERK_SSO.md`**.

## Razorpay funnel

```
pocketfi.in/pricing  →  legal pages  →  /app/signup  →  /app/overview  →  upgrade  →  /app/billing/success
```

Public pricing and policies must match Razorpay merchant configuration.

## Deployment (single VM)

```
Internet → Caddy (pocketfi.in) → frontend container (:3000)
                                      ├── /, /pricing, …  → PublicSite (same SPA)
                                      ├── /app/*            → PocketFiApp
                                      └── /api/*            → FastAPI (:8000)
```

No second subdomain or origin required.

## Payment architecture

```
React (/app) → POST /api/v1/billing/checkout → FastAPI → Razorpay
Razorpay webhook → FastAPI → entitlements
```

Never embed `RAZORPAY_KEY_SECRET` in the frontend.

## Public website content architecture

Marketing copy lives in `frontend/src/website/` — seven public pages plus four legal pages, no `/product/*` or `/resources/*` sprawl.

| Page | Path | Purpose |
|------|------|---------|
| Home | `/` | Hero, pillars, trust, PWA, pricing teaser, FAQ teaser |
| Features | `/features` | Product encyclopedia (6 feature groups) |
| Pricing | `/pricing` | Free / Premium / Pro matrix — matches Razorpay catalog |
| Security | `/security` | Enterprise trust page |
| About | `/about` | Product story & disclaimers |
| Contact | `/contact` | Working form → `POST /api/v1/public/contact` |
| FAQ | `/faq` | Grouped Q&A with policy links |
| Legal | `/terms`, `/privacy`, `/refund-policy`, `/cancellation-policy` | Razorpay review surfaces |

**CTA contract:** public CTAs use `PUBLIC_PATHS` / `APP_PATHS` only. Feature exploration links to `/features` — not `/app/assets` for unauthenticated visitors.

**404:** unknown public paths render `NotFoundPage` inside `PublicSite`.

See `FRONTEND_LAYOUT_ARCHITECTURE.md` § Navigation Completeness Invariant.

---

## Backend architecture governance

Engineering boundaries, Arthur AI mutation policy, billing consolidation, DPDP retention, and module CI rules are defined in **`ARCHITECTURE_GOVERNANCE.md`**.

**Pre-launch priorities (summary):**

1. Enforce modular boundaries in CI  
2. Consolidate `user_subscriptions` → billing module with clear entitlement split  
3. Arthur: read-only + user-confirmed apply via ledger domain services  
4. Legal review: DPDP retention matrix + investment-advice language  

The modular monolith topology is unchanged; see `POCKETFI_V3_MASTER_ARCHITECTURE_SPECIFICATION.md` for the full system spec.

**Frontend governance:** `FRONTEND_ARCHITECTURE_GOVERNANCE.md` — route registry, domain modules, UX invariant CI, Arthur Review & apply, billing cache model, PWA offline policy, mutation taxonomy.
