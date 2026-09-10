# PocketFi v3 — Frontend Architecture Governance

**Status:** Pre-lock action list (aligned with external review + v3 spec)  
**Scores (review):** Architecture 8.5 · Design system 9 · Responsive 8.5 · Financial-safety 7.5 · Production ~80–85%  
**Canonical routes:** `frontend/src/routing/routeRegistry.ts` (derive docs from code, not manual lists)

Related: `ARCHITECTURE_GOVERNANCE.md`, `FRONTEND_LAYOUT_ARCHITECTURE.md`, `THEME_V3.md`, **`VISUAL_SYSTEM_3.md`**

---

## Visual System 3.0 (UI/UX target)

**Do not rewrite the React foundation.** Substantial redesign is at the **UI/UX layer** only.

| Doc | Purpose |
|-----|---------|
| [`POCKETFI_4_UI.md`](POCKETFI_4_UI.md) | **PocketFi 4.0** — Wealth OS hierarchy, tokens, command center, narrative dashboard |
| [`docs/extraction/11_PocketFi_4_Implementation_Phases.md`](docs/extraction/11_PocketFi_4_Implementation_Phases.md) | Phased 4.0 engineering backlog |
| [`VISUAL_SYSTEM_3.md`](VISUAL_SYSTEM_3.md) | Calm Wealth OS — VS 3.0 baseline (superseded in direction by 4.0) |
| [`docs/extraction/10_VS3_Implementation_Checklist.md`](docs/extraction/10_VS3_Implementation_Checklist.md) | Screen-by-screen VS 3.0 backlog |
| [`docs/extraction/08_Design_System.md`](docs/extraction/08_Design_System.md) | VS 2.0 baseline + VS 3.0 delta |
| [`docs/extraction/09_Mobile_Desktop_Responsive_Spec.md`](docs/extraction/09_Mobile_Desktop_Responsive_Spec.md) | VS 3.0 mobile/desktop shells |

**Principle:** `TRUST → UNDERSTAND → DECIDE → ACT`  
**Five major experiences:** Home · Ledger · Wealth · Goals · Arthur  
**Mobile nav target:** Home · Ledger · **＋** · Goals · More

---

## Verdict

**Do not rewrite PocketFi v3.** The frontend is strong and close to production-ready. Remaining work is turning **documentation-level invariants into enforceable engineering constraints**.

### Six mandatory items before “architecture locked”

| # | Item | Priority |
|---|------|----------|
| 1 | Route/screen inventory consistent (canonical registry) | 🔴 |
| 2 | Frontend domain module boundaries | 🔴 |
| 3 | 12 UX invariants → automated tests / CI | 🔴 |
| 4 | Arthur: **Review & apply** (zero direct mutation) | 🔴 |
| 5 | Backend-authoritative entitlements & FIRE calculations | 🔴 |
| 6 | Document offline, AA consent, PWA, frontend security, mutation taxonomy | 🟠 |

---

## 1. Canonical route registry (fixed)

### Problem

Docs listed “12 Application Views” but enumerated 13 screens; separate routes for Accounts, FIRE, Analytics that **do not exist** as URLs in v3.

### Resolution

**Single registry:** `frontend/src/routing/routeRegistry.ts`

| Term | Meaning |
|------|---------|
| **Route** | URL in `APP_PATHS` / `PUBLIC_PATHS` |
| **Page** | React page component (`DashboardPage`, …) |
| **View** | User-facing surface; may be **tab/embedded** inside a page |

### Authenticated pages (8 routes)

| Registry ID | Path | Page |
|-------------|------|------|
| `dashboard` | `/app/overview` | `DashboardPage` |
| `ledger` | `/app/ledger` | `LedgerPage` |
| `portfolio` | `/app/assets` | `PortfolioPage` |
| `budget` | `/app/budget` | `BudgetPage` |
| `goals` | `/app/goals` | `GoalsPage` |
| `arthur` | `/app/arthur` | `ArthurAIPage` |
| `settings` | `/app/settings` | `SettingsPage` |
| `admin` | `/app/admin` | `AdminPage` |

### Nested views (no dedicated route)

| Registry ID | Host page | Notes |
|-------------|-----------|-------|
| `accounts` | `PortfolioPage` tab | AA consent, sync status |
| `fire` | `GoalsPage` embedded | Monte Carlo panel |
| `analytics` | `DashboardPage` embedded | Charts, wealth summary |

### CI

`frontend/src/tests/architecture/routeRegistry.test.ts` — fails if registry drifts from `PocketFiApp` routes.

---

## 2. Target frontend domain modules

Current `pages/` + `components/` + `services/` is valid React structure. **Incrementally** adopt:

```text
frontend/src/
├── app/                    # router, providers, PocketFiApp
├── routing/                # paths.ts, routeRegistry.ts, navigation helpers
├── domains/
│   ├── dashboard/
│   ├── ledger/
│   ├── accounts/           # AA UI; portfolio tabs
│   ├── portfolio/
│   ├── budget/
│   ├── goals/
│   ├── fire/               # hooks calling backend FIRE API only
│   ├── arthur/
│   ├── billing/
│   └── engagement/
├── components/ui/          # shared primitives only
├── services/               # api client, auth, telemetry
├── core/                   # permissions, errors, asyncState, featureFlags
└── tests/
    ├── architecture/
    ├── accessibility/
    ├── responsive/
    ├── security/
    └── ux-invariants/
```

**Rule:** UI primitives are shared. **Domain logic is not.**  
`LedgerPage` must not import portfolio/billing internals — use domain `api/` + `hooks/`.

---

## 3. Twelve UX invariants → automated enforcement

From `FRONTEND_LAYOUT_ARCHITECTURE.md`. Target CI checks:

| Invariant | Automation approach |
|-----------|---------------------|
| Paired fg/bg tokens | Stylelint / custom script on `index.css` + TSX |
| 44×44px touch targets | Playwright @ 375/390/430px viewports |
| Backend entitlements authoritative | Test: mock `plan: free`, mutate `billingStore` → premium UI still blocked without API |
| Async lifecycle visible | Component test: loading/error/empty on key pages |
| Arthur not in primary nav | Registry test: `arthur.nav` excludes sidebar/mobile-primary |
| Engagement below financial state | Visual hierarchy checklist / snapshot on dashboard |

Placeholder directory: `frontend/src/tests/ux-invariants/`

---

## 4. Arthur — Review & apply (not “Apply”)

### Copy & UX (mandatory)

Replace one-click **Apply** with two-step flow:

1. **Review & apply** — summary of proposed change  
2. **Confirm change** — explicit confirmation screen  
3. `POST /api/v1/ledger/proposals/{id}/apply` — user-initiated, authenticated

### Architecture

```text
Arthur → READ context → AI inference → Proposal (stored)
                                              ↓ NO WRITE
                                        User Review
                                              ↓
                                   Authenticated Command API
                                              ↓
                                   Ledger Application Service
```

See `ARCHITECTURE_GOVERNANCE.md` §4.

---

## 5. Billing — frontend is cache, not truth

```text
billingStore / usePremiumAccess
        ↓
display + cache of GET /billing/me entitlements
        ↓
NEVER infer premium from Razorpay client callback alone
```

**Authoritative flow:**

```text
Razorpay → webhook → verify → subscription + entitlement (backend)
                                    ↓
                          GET /billing/me (or /entitlements)
                                    ↓
                               refreshBilling() → billingStore
```

After payment success: verify endpoint → **then** refetch entitlements.

---

## 6. Identity — one PocketFi user_id

```text
PocketFi User (user_id)
    ├── native_auth_identity
    └── clerk_identity
```

Downstream services use **`user_id` only**. Reconciliation rules must be deterministic (same email → merge or block with explicit UX). Document in `CLERK_SSO.md`.

---

## 7. Performance budget (precise terminology)

Document separately:

```text
Initial JS (entry)
├── raw: from build report
└── gzip: ~64 KB (current baseline)

Async chunks (lazy)
├── @clerk/clerk-react
├── recharts
└── page modules

Performance budgets (targets)
├── Initial JS gzip     < 100 KB
├── Initial CSS gzip    < 30 KB
├── Largest route chunk < 250 KB gzip
├── LCP                   < 2.5 s
├── INP                   < 200 ms
├── CLS                   < 0.1
```

Optimize for **Core Web Vitals**, not bundle size alone.

---

## 8. PWA & offline behavior

| Capability | v3 policy |
|------------|-----------|
| View cached/synced data offline | ✅ Yes (read) |
| Create transaction offline | ⚠️ Optional later — must show **Pending sync** |
| Settle balances offline | ❌ No |
| Reconcile accounts offline | ❌ No |
| Change entitlements offline | ❌ No |

UI states (use `StatusIndicator`):

```text
Synced | Pending sync | Stale | Sync failed | Needs re-authentication
```

PWA: `start_url` `/app/`, `scope` `/app/` — public site outside scope.

---

## 9. Account Aggregator consent boundary

Never treat **connected account** as permanent access.

```text
Account
 ├── connection_status
 ├── consent_status
 ├── consent_expiry
 ├── last_sync_at
 └── provider_metadata
```

UI states: Connected · Syncing · Consent expiring · Consent expired · Re-auth required · Sync failed

**Revoke consent** is first-class in Settings / Accounts tab.

---

## 10. FIRE — backend-authoritative Monte Carlo

```text
Frontend → validated params → POST /fire/simulate → engine → result → charts
```

Frontend may compute **simple** previews (SIP math); canonical Monte Carlo probability **one implementation on backend** (`monte_carlo_fire_service.py`).

---

## 11. Dashboard hierarchy — financial state before engagement

```text
1. Net worth / cash flow / health
2. Goals & alerts
3. Arthur insights
4. Engagement (XP, streak, quests) — must not visually compete with ₹ figures
```

Engagement lives in **TopBar** + optional settings — not hero KPI row.

---

## 12. Mobile information architecture

### Current (v3 code)

**Primary tabs:** Home · Portfolio · Ledger  
**More sheet:** Budget · Goals & FIRE · Settings · Admin  
**FAB column:** Quick Actions (+) · Arthur chat

### Review target (optional evolution)

**Primary:** Home · Ledger · **+** · Goals · **More**  
**More:** Accounts · Portfolio · Budget · FIRE · Analytics · Arthur · Learning · Settings

Track as product decision; registry documents routes regardless of nav placement.

---

## 13. Financial mutation taxonomy

Drives confirmation friction + backend authorization levels.

| Level | Examples | UI |
|-------|----------|-----|
| **0 Read** | Dashboard, analytics | None |
| **1 Reversible** | Create/edit/categorize txn | Undo toast where supported |
| **2 Material** | Delete txn, opening balance | Confirm dialog |
| **3 Destructive/privacy** | Delete account, revoke AA consent | High friction (`DELETE` typing) |
| **4 External** | Payment, investment execution | Razorpay only; **not** Arthur |

Level 4: PocketFi executes **subscription payments** via Razorpay; not broker trades.

---

## 14. Frontend security architecture

Add explicit coverage:

```text
security/
├── auth/session lifecycle (Clerk + native JWT)
├── token storage (memory + httpOnly where applicable)
├── XSS / CSP headers (Caddy/nginx)
├── secure storage rules (no secrets in localStorage)
├── PII masking in UI (account numbers)
├── API error sanitization (no stack traces to user)
└── telemetry redaction
```

**Never send to analytics/logging without governance:**

- Merchant names tied to identity, account numbers, UPI IDs, raw statement text, full AI conversations with PII

---

## 15. Data flow (authoritative backend)

```text
Backend (authoritative)
        │ REST
        ▼
Domain API layer (services/* or domains/*/api)
        ▼
Domain state (hooks, stores — cache only)
        ▼
React UI
        │ user action
        ▼
Command / mutation API
        ▼
Backend validation → ACID transaction
```

Arthur branch merges at **Command API** after user review — never bypasses.

---

## Implementation roadmap

| Phase | Work |
|-------|------|
| **Now** | Route registry + doc alignment + registry test ✅ |
| **Next** | UX invariant test stubs; billing refetch-after-pay test |
| **Then** | Domain folder migration (ledger first) |
| **Before Arthur beta** | Review & apply UI + proposal apply endpoint |
| **Before scale** | Playwright touch-target suite; offline/PWA spec in UI |

---

*Last updated: September 2026*
