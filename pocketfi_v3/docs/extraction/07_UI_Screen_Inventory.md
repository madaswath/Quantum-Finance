# PocketFi v3 — Master UI Screen Inventory (07)

> **Source of truth:** `frontend/src/routing/routeRegistry.ts`  
> **Governance:** `FRONTEND_ARCHITECTURE_GOVERNANCE.md`

## Terminology

| Term | Definition |
|------|------------|
| **Route** | Canonical URL (`/app/overview`, …) |
| **Page** | Top-level React page mounted at a route |
| **View** | User-facing screen; may be a **tab or panel** inside a page |

---

## 1. Authenticated application pages (8 routes)

| ID | Title | Path | Page component | Sidebar | Mobile nav |
|----|-------|------|----------------|---------|------------|
| `dashboard` | Overview | `/app/overview` | `DashboardPage` | ✅ | Primary (Home) |
| `ledger` | Transaction Ledger | `/app/ledger` | `LedgerPage` | ✅ | Primary |
| `portfolio` | Portfolio & Debt | `/app/assets` | `PortfolioPage` | ✅ | Primary |
| `budget` | Budgeting & Rules | `/app/budget` | `BudgetPage` | ✅ | More |
| `goals` | Goals & FIRE | `/app/goals` | `GoalsPage` | ✅ | More |
| `arthur` | Arthur AI | `/app/arthur` | `ArthurAIPage` | ❌ (FAB) | FAB / full page |
| `settings` | Settings & Profile | `/app/settings` | `SettingsPage` | ✅ | More |
| `admin` | Admin Console | `/app/admin` | `AdminPage` | ✅ (admin) | More (admin) |

**Count:** 8 authenticated pages (+ 3 billing result routes + 3 auth routes).

---

## 2. Nested views (no dedicated URL)

| ID | Title | Host page | Notes |
|----|-------|-----------|-------|
| `accounts` | Accounts & AA Banking | `PortfolioPage` | Tab; AA consent, sync, re-auth |
| `fire` | Monte Carlo FIRE | `GoalsPage` | Embedded panel; backend simulation |
| `analytics` | Cash flow & analytics | `DashboardPage` | Charts on overview; no `/app/analytics` |

---

## 3. Auth & billing routes

| ID | Path | Page |
|----|------|------|
| `login` | `/app/login` | `LoginPage` |
| `signup` | `/app/signup` | `LoginPage` |
| `sso-callback` | `/app/sso/callback` | `SsoCallbackPage` |
| `billing-success` | `/app/billing/success` | `BillingResultPage` |
| `billing-failure` | `/app/billing/failure` | `BillingResultPage` |
| `billing-pending` | `/app/billing/pending` | `BillingResultPage` |

---

## 4. Public marketing routes (7)

See `PUBLIC_ROUTE_REGISTRY` in `routeRegistry.ts` — `/`, `/pricing`, `/features`, `/security`, `/about`, `/contact`, `/faq`, plus legal pages in `PUBLIC_PATHS`.

In-app plan upgrades: **Settings** + `PaywallModal` (not a separate `/app/pricing` route).

---

## 5. Global modals & overlays

1. `ArthurAIChatbotWidget` — floating Arthur (FAB)
2. `LearningCenterModal` — Financial literacy academy
3. `DailyLoginPanel` — daily trivia (once/day)
4. `OnboardingWizard` — first-run setup
5. `PaywallModal` / `UpgradeModal` — billing upgrade
6. `BillingShell` — paywall orchestration
7. `ConfirmDialog` — destructive confirmations
8. `BottomSheet` / `FilterSheet` — mobile filters & sheets

(Account Aggregator UI lives in `PortfolioPage` accounts tab — not a standalone modal route.)

---

## 6. Arthur proposal UX (target)

- ❌ One-click **Apply**
- ✅ **Review & apply** → confirmation → `POST /ledger/proposals/{id}/apply`

---

## 7. Shared UI primitives

See `src/components/ui/` — `Toast`, `Skeleton`, `EmptyState`, `ErrorState`, `StatusIndicator`, `BottomSheet`, `FilterSheet`, `ConfirmDialog`, `LoadingState`, `AsyncStateView`.
