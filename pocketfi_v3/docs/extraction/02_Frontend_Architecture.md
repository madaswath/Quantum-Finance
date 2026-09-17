# PocketFi v3 — Frontend Architecture Specification (02)

## 1. Frontend Technology Stack & Configuration

The PocketFi v3 frontend client is engineered as a responsive Single Page Application (SPA) and Progressive Web App (PWA) using:
- **Framework & Core:** React 18.2.0, TypeScript 5.2.2, Vite 5.4.21
- **Styling & Design System:** Visual System 2.0 (`frontend/src/index.css`, `THEME_V3.md`) with paired-token dual theme matrix (Light `#F7F9F8` / Dark `#0B1210`) and Tailwind CSS utility integration
- **Data Visualization:** Recharts 2.12.7 (dynamically chunked)
- **Icons:** Lucide React 0.344.0 (vendor split)
- **Authentication:** Dual-mode Clerk (`@clerk/clerk-react` 5.2.14) & Native Password/OTP auth with session reconciliation
- **Global Primitives:** Shared UI library under `src/components/ui/` (`Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `StatusIndicator`, `BottomSheet`, `FilterSheet`, `ConfirmDialog`)

---

## 2. Directory Structure (`frontend/src/`)

**Target evolution:** domain modules under `src/domains/` — see `FRONTEND_ARCHITECTURE_GOVERNANCE.md` §2.  
**Routes:** canonical registry in `src/routing/routeRegistry.ts` (docs derive from code).

```text
frontend/src/
├── main.tsx
├── App.tsx
├── index.css                             # Visual System 2.0 tokens
│
├── routing/
│   ├── paths.ts                          # APP_PATHS, PUBLIC_PATHS
│   └── routeRegistry.ts                  # Canonical screen/route registry (CI-tested)
│
├── app/
│   └── PocketFiApp.tsx                   # Authenticated shell + lazy pages
│
├── website/                              # Public marketing (outside PWA scope)
│
├── pages/                                # Top-level routed views (8 app pages)
│   ├── DashboardPage.tsx                 # /app/overview (+ embedded analytics)
│   ├── LedgerPage.tsx                    # /app/ledger
│   ├── PortfolioPage.tsx                 # /app/assets (+ accounts tab)
│   ├── BudgetPage.tsx                    # /app/budget
│   ├── GoalsPage.tsx                     # /app/goals (+ FIRE panel)
│   ├── ArthurAIPage.tsx                # /app/arthur
│   ├── SettingsPage.tsx                  # /app/settings (+ billing plans)
│   ├── AdminPage.tsx                     # /app/admin
│   ├── LoginPage.tsx / SsoCallbackPage.tsx
│   └── BillingResultPage.tsx
│
├── components/
│   ├── ui/                               # Shared primitives only
│   ├── dashboard/                        # Chart panels, KPI cards
│   ├── engagement/                       # TopBar XP/streak (not dashboard hero)
│   └── …
│
├── core/billing/                         # Cache of backend entitlements (not source of truth)
│   ├── billingStore.ts
│   ├── paywallStore.ts
│   └── usePremiumAccess.ts
│
├── services/
│   └── api.ts
│
└── tests/
    ├── architecture/routeRegistry.test.ts
    └── ux-invariants/                    # Planned Playwright / entitlement tests
```

---

## 3. Route Hierarchy & Component Graph

```mermaid
graph TD
    Root[App.tsx / ToastProvider Shell] --> RouteCheck{Path Route}
    
    RouteCheck -->|Public Landing| PublicSite[PublicSite.tsx]
    RouteCheck -->|OAuth Callback| SsoCallback[SsoCallbackPage.tsx]
    RouteCheck -->|Auth Required| AuthCheck{Is Authenticated?}
    
    AuthCheck -->|No| LoginPage[LoginPage.tsx]
    AuthCheck -->|Yes| PocketFiApp[PocketFiApp.tsx Shell<br/>TopBar + Sidebar + MobileNav + Arthur FAB]
    
    PocketFiApp --> LazyDashboard[DashboardPage.tsx<br/>/app/overview]
    PocketFiApp --> LazyPortfolio[PortfolioPage.tsx<br/>/app/assets]
    PocketFiApp --> LazyLedger[LedgerPage.tsx<br/>/app/ledger]
    PocketFiApp --> LazyBudget[BudgetPage.tsx<br/>/app/budget]
    PocketFiApp --> LazyGoals[GoalsPage.tsx<br/>/app/goals]
    PocketFiApp --> LazyArthur[ArthurAIPage.tsx<br/>/app/arthur]
    PocketFiApp --> LazyAdmin[AdminPage.tsx<br/>/app/admin]
    PocketFiApp --> LazySettings[SettingsPage.tsx<br/>/app/settings]
    PocketFiApp --> LazyBillingResult[BillingResultPage.tsx]
```

Nested views (no separate route): **Accounts** tab → `PortfolioPage`; **FIRE** panel → `GoalsPage`; **Analytics** charts → `DashboardPage`. See `routeRegistry.ts`.

---

## 4. Performance & Bundle Metrics

See `FRONTEND_ARCHITECTURE_GOVERNANCE.md` §7 for **performance budgets** (LCP, INP, CLS).

### Build output (separate concerns)

| Metric | Value | Notes |
|--------|-------|-------|
| **Initial entry JS (gzip)** | ~64 KB | Main shell + router |
| **Initial entry JS (raw)** | ~214 KB | Pre-gzip entry chunk |
| **Clerk SDK chunk** | ~219 KB raw | Lazy / vendor split |
| **Recharts chunk** | ~434 KB raw | Loaded with chart routes |
| **Lucide icons chunk** | ~37 KB raw | Vendor split |

These async chunks are **not** part of initial entry gzip. Optimize for Core Web Vitals, not entry size alone.
