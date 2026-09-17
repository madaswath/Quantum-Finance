# PocketFi v3 — Frontend Layout & UX Architecture Contract

**Status:** Authoritative specification for Cursor Agent and human contributors.  
**Scope:** Shell, navigation, responsive presentation, overlays, and presentation-layer invariants.  
**Does not replace:** `THEME_V3.md` (visual tokens), backend API contracts, or financial calculation services.

---

## 1. Core invariant

```text
App.tsx     → WHERE something renders (shell composition, routing mount)
Component   → HOW it behaves (nav, FAB, sheet, modal)
Page        → WHAT content is shown (domain presentation)
Backend     → financial / entitlement truth
View model  → single frontend interpretation of backend data
```

```text
Different layout ≠ different business logic
Different presentation ≠ different calculation
Different viewport ≠ different source of truth
```

Mobile and desktop may render differently; they must not independently define financial or entitlement truth.

---

## 2. Four layers

```text
┌──────────────────────────────────┐
│ SHELL                            │ App, TopBar, Sidebar, MobileNav, FAB
├──────────────────────────────────┤
│ PAGE                             │ Dashboard, Portfolio, Ledger, …
├──────────────────────────────────┤
│ DOMAIN STATE                     │ Financial, engagement, billing, sync
├──────────────────────────────────┤
│ DESIGN SYSTEM                    │ THEME_V3 tokens, mobileLayout primitives
└──────────────────────────────────┘
```

---

## 3. Routing & shell

- **Routing:** client-side pathname in `App.tsx` with `resolveRouteArea()` — **not** React Router.
- **Public website** (`/`, `/pricing`, …): `PublicSite` + `PublicLayout` — **no** authenticated shell, FAB, Sidebar, or TopBar.
- **Application** (`/app/*`): `PocketFiApp` — authenticated shell mounts: `OnboardingWizard`, `DailyLoginPanel`, `Sidebar`, `TopBar`, `main.app-main-shell`, `MobileNav`, `GlobalQuickActionsFab`, `ArthurAIChatbotWidget`, `BillingShell`.
- **App auth only** (`/app/login`, `/app/signup`, `/app/sso/callback`): `LoginPage` / `SsoCallbackPage` — full viewport, **no** authenticated shell.

See `DOMAIN_ARCHITECTURE.md` for the full URL map and `frontend/src/website/` for public page content.

### P0 — Navigation Completeness Invariant

> **Every visible navigation item, CTA, card action, footer link, policy link, authentication action, payment action, and error-state action MUST resolve to a valid route or verified external destination.** No `#`, `javascript:void`, `null`, empty href, placeholder route, disabled-but-present navigation item, or "Coming Soon" destination may exist in production. Public website routes MUST remain separate from `/app/*` application routes. Every route MUST have a defined loading, error, empty/not-found, and success state where applicable.

Public CTAs use `frontend/src/routing/paths.ts` (`APP_PATHS`, `PUBLIC_PATHS`). Unauthenticated marketing pages must not deep-link into `/app/*` feature routes except auth entry points (`/app/login`, `/app/signup`, `/app/`).

### Shell ownership

| Owner | Responsibility |
|--------|----------------|
| `App.tsx` | Route → page, shell composition, global overlay mounting |
| `Sidebar.tsx` | Desktop navigation only |
| `MobileNav.tsx` | Mobile bottom nav + More sheet only |
| `TopBar.tsx` | Global header, theme toggle, notifications, profile |
| `GlobalQuickActionsFab` | Quick actions menu only |
| `ArthurAIChatbotWidget` | Arthur chat widget only |
| Page components | Domain content; mobile/desktop presentation split |

---

## 4. Breakpoint rule

**Primary shell breakpoint:** `lg` = **1024px**

```text
< 1024px  → mobile shell (TopBar + main + MobileNav + FAB above nav)
≥ 1024px  → desktop shell (Sidebar + TopBar + main + FAB bottom-right)
```

`sm`, `md`, `xl`, `2xl` may refine layout **within** a shell mode (grids, chart height, typography).  
They must **not** replace `lg` for shell/navigation mode.

Standard split:

```tsx
<div className="lg:hidden">{/* mobile presentation */}</div>
<div className="hidden lg:block">{/* desktop presentation */}</div>
```

---

## 5. Desktop shell (`≥ lg`)

| Element | Contract |
|---------|----------|
| Sidebar | `hidden lg:flex`, fixed, `w-64` or collapsed `w-20`, `z-sidebar` |
| Main offset | `lg:ml-64` or `lg:ml-20` |
| TopBar | `h-14`, sticky, `z-topbar` |
| Main padding | cozy: `p-4 lg:p-6`; compact: `p-4` |
| FAB column | fixed, `bottom: 1.5rem`, `z-fab` |
| Bottom nav padding | **none** on main (`app-main-shell` pb reset at lg) |

---

## 6. Mobile shell (`< lg`)

| Element | Contract |
|---------|----------|
| TopBar | `h-12`, sticky, safe-top |
| Main | `app-main-shell` → `padding-bottom: var(--mobile-nav-height)` |
| MobileNav | fixed bottom, `lg:hidden`, `z-navigation` |
| More sheet | above nav (`bottom: var(--mobile-nav-height)`), same z layer as nav |
| FAB column | `bottom: calc(var(--mobile-nav-height) + 0.35rem)`, `z-fab` |

Use CSS tokens (`--mobile-nav-height`, `--app-safe-bottom`); do not hardcode duplicate nav heights.

---

## 7. Navigation contract

### Desktop sidebar routes

`/overview`, `/assets`, `/ledger`, `/budget`, `/goals`, `/admin` (admin only), `/settings`

### Mobile bottom nav (exactly four primary tabs)

| Tab | Route |
|-----|-------|
| Home | `/overview` |
| Portfolio | `/assets` |
| Ledger | `/ledger` |
| More | opens sheet |

**Do not** add Budget, Goals, Arthur, or Learning as primary bottom tabs.

### More sheet destinations

`/budget`, `/goals`, `/settings`, `/admin` (admin only)

More is a **navigation surface** (route, selected state, close/back, safe-area) — not a generic anonymous modal.

### Arthur

- **Not** in Sidebar or MobileNav.
- Primary access: **Arthur FAB** → `ArthurAIChatbotWidget`.
- `/arthur` = fallback / deep-link / expanded page.
- **Target invariant:** one Arthur conversation/quota state shared by FAB widget and `/arthur` page (same hooks/service — not two independent implementations).

---

## 8. FAB architecture

Stack (bottom to top on mobile): **Quick Actions (+)** then **Arthur**.

- `GlobalQuickActionsFab`: Add transaction, Add account, Quick goal.
- `ArthurAIChatbotWidget`: chat panel opens upward; icon position fixed when open.

Must not overlap MobileNav, BottomSheet inputs, or billing modals in a way that blocks primary actions.

---

## 9. Z-index tokens (named layers)

Use CSS variables — avoid ad-hoc `z-[9999]`.

| Token | Value | Usage |
|-------|-------|--------|
| `--z-sidebar` | 30 | Sidebar |
| `--z-topbar` | 40 | TopBar |
| `--z-navigation` | 50 | MobileNav, More sheet backdrop |
| `--z-fab` | 50 | FAB column |
| `--z-overlay` | 120 | Onboarding, daily login, paywall |
| `--z-critical-modal` | 130 | Upgrade checkout modal |

Billing modals use `--z-overlay` or `--z-critical-modal`; never exceed critical layer without explicit review.

---

## 10. Page rendering patterns

### Pattern A — dual render (different information architecture)

Use when mobile and desktop are structurally different (cards vs tables).

**Pages:** Portfolio, Ledger, Budget, Goals (partial)

```tsx
<div className="lg:hidden"><MobileX … /></div>
<div className="hidden lg:block">…desktop…</div>
```

Share data fetching and view models in the page container; do not duplicate fetch logic.

### Pattern B — single responsive tree (same semantics)

Use when only layout differs.

**Pages:** Settings, Admin, BillingResult, Login, SSO

Mobile: `MobileChipBar` + panel. Desktop: left rail + panel. Same tab semantics.

### Pattern C — page-level mobile composition

**Page:** Dashboard

Mobile block and desktop block are separate trees but share the same dashboard data hooks/services.

---

## 11. Async UI state (all domain surfaces)

Every asynchronous surface should support where applicable:

```text
idle → loading → success | empty | error | pending | partial → retry
```

Examples:

- **Portfolio:** loading → loaded → needs_reauth → syncing → success/partial/error
- **Ledger import:** idle → uploading → parsing → validating → importing → completed/partial/failed
- **Billing:** pending → success | failed (client redirect ≠ payment truth; confirm via backend entitlements)

---

## 12. Data ownership

```text
Backend (authoritative)
    ↓
Domain API / DTO
    ↓
Frontend view model (page or service)
    ↓
    ├── Mobile presentation
    └── Desktop presentation
```

Rules:

- **Ledger:** `MobileTransactionCard` and desktop row share one transaction view model.
- **Budget:** pools and 50/30/20 amounts come from budget/financial layer — UI renders `BudgetSummary`, does not re-derive truth.
- **FIRE/Goals:** debounced inputs → versioned calculation result → UI; never show stale FIRE results after assumption changes.
- **Account sync:** global sync state (`connected | syncing | synced | needs_reauth | failed | unavailable`); mobile and desktop both render `AccountSyncStatus` / reauth banner from the same state — not independent checks.

---

## 13. Page contracts (summary)

### Dashboard `/overview`

| Mobile | Desktop |
|--------|---------|
| EngagementHub → MobileDashboard → DailyQuestCard | EngagementHub → filters → KPI grid → banners → charts → wealth/goals cards → DailyQuestCard |

### Portfolio `/assets`

Mobile: hero → chip tabs → add CTA → cards. Desktop: metrics → tabs → tables → modals.

### Ledger `/ledger`

Mobile: month picker, summaries, FilterSheet, cards. Desktop: import banner, table, modals.

### Budget `/budget`

Mobile: 503020 bar, pool cards, expandable categories. Desktop: GlassCard framework, category table.

### Goals `/goals`

Mobile: condensed FIRE + goals list only. Desktop: FIRE workspace + Monte Carlo + allocation + goals table. **Monte Carlo must not render on mobile.**

### Settings `/settings`

Tabs: Profile, Privacy, Wealth, Theme, Recurring, Categories, Rules, Feedback. Pattern B.

### Admin `/admin`

Pattern B; functional first. Billing | Users | Support.

### Arthur `/arthur`

Header, quota, disclaimer, chat, sticky input. Mobile: extra bottom padding for nav + FAB.

### Billing `/billing/*`

Centered `max-w-lg` `BillingResultPage`; confirm entitlement via backend, not redirect alone.

### Login / SSO

Full viewport, `max-w-md`, safe-area; no shell.

---

## 14. Engagement architecture

### Current (transitional)

Four surfaces can show overlapping trivia/quest UX:

- `DailyLoginPanel` (first login)
- `DashboardEngagementHubPanel`
- `DailyQuestCard`
- Learning/Recap modals

Intentional duplication of **EngagementHub + DailyQuestCard** remains until a dedicated UX consolidation task.

### Target model (P0 strategy — implement in phased task)

| Surface | Purpose only |
|---------|----------------|
| **DailyLoginPanel** | Immediate check-in: streak, short reward, one trivia answer |
| **EngagementHub** | Overview: XP, level, progress, one mission summary, quest teaser — **not** full trivia workflow |
| **DailyQuestCard** | Actionable quest: progress, claim, learning/recap links |

Single engagement state feeds all three; each surface owns a **distinct presentation responsibility**.

---

## 15. Overlays

| Overlay | Mobile | Desktop |
|---------|--------|---------|
| DailyLoginPanel | bottom sheet | centered dialog |
| OnboardingWizard | full-screen | full-screen |
| Upgrade / Paywall | centered modal | centered modal |
| Notifications | BottomSheet | TopBar dropdown |
| More | sheet above MobileNav | N/A |

---

## 16. Shared mobile primitives

Use `components/mobile/mobileLayout.tsx`:

`MobileChipBar`, `MobileSection`, `MobileEmptyState`, `mobileCard()`, `MobilePageHeader`

Touch targets: `min-h-[44px]`, `touch-manipulation`. Do not duplicate primitives.

---

## 17. Design system

Follow `THEME_V3.md`. Semantic pairs: `bg-brand` + `text-brand-fg`, etc. Avoid raw `text-black` / `text-white` on semantic surfaces when tokens exist.

---

## 18. File map

| Concern | Path |
|---------|------|
| Shell / routing | `frontend/src/App.tsx` |
| Desktop nav | `components/Sidebar.tsx` |
| Mobile nav | `components/MobileNav.tsx` |
| Header | `components/TopBar.tsx` |
| Mobile tokens | `index.css`, `mobile/mobileLayout.tsx` |
| Engagement | `components/engagement/*` |
| Mobile pages | `components/mobile/Mobile*.tsx`, `dashboard/MobileDashboard.tsx` |

---

## 19. Agent workflow

1. Read this document before layout work.
2. Audit only files relevant to the task — not the whole repo.
3. Smallest correction that restores contract compliance.
4. Do not redesign navigation, change `lg`, or refactor unrelated pages.
5. Run `npm run build` after multi-file layout changes.

---

## 20. Priority roadmap

### P0 (contract + correctness)

- Keep `lg = 1024px` and shell ownership rules
- Pattern A/B/C decision rules (this doc)
- Async state + view-model ownership invariants
- Z-index tokens
- Goals: desktop-only Monte Carlo / FIRE workspace (no mobile leak)
- Engagement deduplication **strategy** (Section 14 target model)
- Arthur FAB + page shared state (verify/implement in dedicated task)

### P1

- Account sync domain state component
- Ledger shared transaction view model
- FIRE debounced versioned results
- Global overlay manager (optional)
- Engagement surface responsibility split (implementation)

### P2

- Admin visual polish
- Dashboard customization
- Advanced engagement personalization

---

## 21. Verification checklist

When changing layout code, confirm:

- [ ] Mobile and desktop trees do not render simultaneously for the same page section
- [ ] `app-main-shell` bottom padding only on mobile
- [ ] Arthur absent from Sidebar and MobileNav primary tabs
- [ ] More sheet sits above MobileNav
- [ ] No new magic z-index values outside token table
- [ ] Financial values not recomputed independently in mobile vs desktop branches
