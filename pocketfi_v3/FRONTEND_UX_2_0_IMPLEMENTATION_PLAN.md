# PocketFi v3 — Frontend UX 2.0 Implementation Plan

**Status:** Approved (refined against current v3 architecture)  
**Companion spec:** [`THEME_V3.md`](./THEME_V3.md) — tokens, invariants, primitives  
**Scope:** Coherent UX architecture for public beta, not isolated UI tickets

---

## Overall assessment

| Area | Quality | Priority |
|------|---------|----------|
| Dashboard hierarchy | ⭐⭐⭐⭐⭐ | P0 |
| Loading / zero states | ⭐⭐⭐⭐⭐ | P0 |
| Mobile responsive behavior | ⭐⭐⭐⭐⭐ | P0 |
| Ledger mobile redesign | ⭐⭐⭐⭐⭐ | P0 |
| Budget interaction | ⭐⭐⭐⭐½ | P1 |
| FIRE usability | ⭐⭐⭐⭐⭐ | P0 |
| Arthur discoverability | ⭐⭐⭐⭐⭐ | P0 |
| Arthur undo | ⭐⭐⭐⭐⭐ (needs backend safety) | P0/P1 |
| DPDP UX | ⭐⭐⭐⭐⭐ | P0 |
| Billing states | ⭐⭐⭐⭐⭐ | P0 |
| Onboarding | ⭐⭐⭐⭐⭐ | P0 |
| Admin UX | ⭐⭐⭐⭐ | P2 |
| Global primitives | ⭐⭐⭐⭐⭐ | P0 |
| Toast system | ⭐⭐⭐⭐⭐ | P0 |

**Core insight:** Turn recommendations into a **coherent UX architecture** with shared async lifecycle, primitives, and mobile-first layout rules — not 40 isolated changes.

---

## 1. UX architecture principles

See **THEME_V3.md §0** for the six principles:

1. Trust before intelligence  
2. Progressive disclosure  
3. Mobile is not compressed desktop  
4. Color communicates meaning (max accent rule)  
5. Every async operation has visible state  
6. Destructive actions require friction  

Plus **12 UX System Invariants** in THEME_V3.md §1 (engineering contract).

---

## 2. Global primitives (`src/components/ui/`)

Build before redesigning individual pages:

```
Button, IconButton, Input, Select, Textarea, Checkbox, Radio, Switch,
Tabs, SegmentedControl, Badge, Pill, Card, ProgressBar,
Skeleton, EmptyState, ErrorState, LoadingState, AsyncStateView,
Toast, Snackbar, BottomSheet, Drawer, Modal, ConfirmDialog,
Tooltip, InlineError, StatusIndicator, FilterSheet
```

**Implemented (Sprint 1 baseline):** Toast, Skeleton, EmptyState, ErrorState, LoadingState, AsyncStateView, BottomSheet, FilterSheet, ConfirmDialog, StatusIndicator.

**Hooks (Sprint 1 baseline):** `useAsyncState`, `useDebounce`, `useLocalPreference`, `useMediaQuery`.

---

## 3. AsyncState model

```text
AsyncState<T>: idle | loading | success | empty | error | pending | partial
```

Usage pattern:

```text
DashboardHero
 ├── loading → DashboardHeroSkeleton
 ├── empty   → DashboardHeroEmpty
 ├── error   → DashboardHeroError
 └── success → DashboardHeroContent
```

Consume via `useAsyncState` + `AsyncStateView` — not scattered `{loading && <Spinner />}`.

---

## 4. Dashboard (P0 flagship)

### Hierarchy (final)

```text
1. Header
2. Wealth Hero
3. KPI strip
4. Primary financial trend
5. Allocation / cash flow
6. Arthur insight
7. Goals / FIRE
8. Gamification (Daily Quest — dismissible, collapsed after completion)
9. Recent activity
```

### Progressive loading (backend)

**Phase 1:** split when metrics justify it:

```text
GET /dashboard/summary   → hero KPIs (net worth, income, expense, health)
GET /dashboard/analytics → trends, allocation, budget, goals
```

Arthur loads separately. Measure payload/latency before splitting further.

### Zero state (P0)

New users see onboarding hero — not `Net Worth ₹0` with empty charts. Primary CTAs: Connect Account · Add Manually.

### Mobile time filters

Horizontal scroll (`overflow-x-auto flex-nowrap`), 44px pill height — no wrapping.

### Daily Quest

- Dismissible + collapsed after first completion  
- Keys: `pocketfi.questBanner.dismissed.v1`, `pocketfi.questBanner.collapsed.v1`  
- Client-only persistence (no server dismiss)

---

## 5. Portfolio (P0)

- **Desktop:** account registry table  
- **Mobile:** account cards with balance, sync status, last updated  
- **Needs Reauth:** top banner with plain-language copy + Reconnect CTA  
- **Last synced:** timestamp on every linked account  
- **Pull-to-refresh (P1):** triggers manual sync when supported, not bare refetch  
- **Donut tap-to-isolate (P1):** keyboard-accessible focus isolation

---

## 6. Ledger (P0)

- **Desktop:** double-entry table; audit history per transaction (not main nav)  
- **Mobile:** transaction cards (no horizontal scroll)  
- **Filters:** desktop inline; mobile `FilterSheet` + active filter chips  
- **CSV ingestion:** Uploading → Parsing → Validating → Importing → Completed with row counts and error report; large files as background jobs

---

## 7. Budget (P0/P1)

- Combined 50/30/20 proportional bar first, category cards below  
- Predictive burn colors: 0–70% brand, 70–90% warning, 90–100% strong warning, >100% expense — plus text labels (never color-only)  
- Inline envelope adjustment via bottom sheet with `[-] amount [+]` (P1)  
- Swipe-to-transactions (P1) with tap alternative

---

## 8. Goals + FIRE (P0)

- Progressive disclosure: corpus + probability default; assumptions collapsed  
- Plain-language probability explanation mandatory  
- Gauge bands: <50% high risk, 50–75% needs attention, >75% on track — labeled "Simulation estimate"  
- Monte Carlo: 300–500ms debounce + AbortController for stale requests  
- Goal drag reorder (P1) with Move up/down accessibility fallback

---

## 9. Arthur (P0 milestone)

### Mobile navigation (architectural decision)

```text
Home | Portfolio | Ledger | Arthur | More
  └── More: Budget, Goals & FIRE, Settings, Admin
```

Do **not** add a sixth bottom-nav item. Arthur is promoted; Goals moves to More.

### Message architecture

Structured blocks: FACT · CALCULATION · ASSUMPTION · GUARDRAIL — subtle left border + icon, not loud boxes.

### Quota (backend A1)

```json
{ "used": 18, "limit": 30, "usage_percentage": 60 }
```

Warn at 80%; block messaging at 100% before failed requests.

### Undo (backend Release C)

```text
POST /operations/{operation_id}/revert  (idempotent)
```

States: PROPOSED → CONFIRMED → APPLIED → REVERTED | EXPIRED | FAILED. Never client-only undo for financial mutations.

---

## 10. Settings / DPDP (P0)

- Mobile: list navigation (Profile, Banks & Sync, Privacy & Consent, Security, Billing)  
- DPDP toggles explain **why** data is collected  
- Delete account: warning → type DELETE → confirm (destructive workflow)

---

## 11. Billing (P0 production requirement)

States: SUCCESS · PENDING · FAILED. Frontend never infers entitlement from Razorpay UI alone — backend entitlement is authoritative.

---

## 12. Onboarding (P0)

- Step progress bar, Back, Skip for now, Continue  
- Goal selection as visual cards (Home, FIRE, Safety, Wealth) — not dropdown

---

## 13. Global navigation (P1)

- Sidebar persistence: `pocketfi.sidebar.state.v1`  
- FAB reduced to: Add Transaction, Add Account, Quick Goal (Arthur removed — own nav entry)  
- Notification panel: popover desktop, bottom sheet mobile  
- Modal contract: ESC/backdrop close except destructive/payment/unsaved flows

---

## 14. Backend releases

| Release | Scope |
|---------|--------|
| **A — UX data contracts** | Arthur quota, AA `last_synced_at`, CSV row stats, billing pending state |
| **B — Dashboard progressive** | `/dashboard/summary`, `/dashboard/analytics` (after measurement) |
| **C — Reversible operations** | Operation model + revert endpoint |
| **D — Onboarding state** | Per-step completion + `completion_percentage` |

---

## 15. Implementation sprints

| Sprint | Focus | Priority |
|--------|-------|----------|
| 1 | UX Foundation — primitives, AsyncState, Toast, tokens | P0 |
| 2 | Dashboard — hero, skeletons, zero state, progressive load | P0 |
| 3 | Ledger + Portfolio — mobile cards, FilterSheet, CSV UX | P0 |
| 4 | Goals/FIRE + Budget — disclosure, 50/30/20 bar, debounce | P0/P1 |
| 5 | Arthur — nav, structured messages, quota, undo | P0 |
| 6 | Settings + Billing + Onboarding | P0 |
| 7 | Global navigation polish | P1 |
| 8 | Mobile certification (375/390/430px) | P0 |
| 9 | Accessibility (WCAG, keyboard, reduced motion) | P0 |
| 10 | Production UX certification checklist | P0 |

---

## 16. Component architecture target

```text
src/
├── components/
│   ├── ui/           ← shared primitives (behavior lives here)
│   ├── dashboard/
│   ├── portfolio/
│   ├── ledger/
│   ├── budget/
│   ├── goals/
│   ├── arthur/
│   ├── billing/
│   └── mobile/
├── hooks/            ← useAsyncState, useDebounce, useLocalPreference, …
├── services/         ← domain API modules
└── design/           ← tokens, semantic, accessibility (future)
```

---

## 17. Priority matrix

### P0 — Before beta

Dashboard trust hierarchy · loading/empty states · mobile ledger/portfolio cards · FilterSheet · CSV progress · reauth banner · FIRE disclosure · Monte Carlo debounce · Arthur nav + quota + structured messages · billing pending · onboarding · DPDP · delete confirmation · Toast/skeleton/error · modal behavior · 44px touch · light/dark contrast

### P1 — Before public beta

Pull-to-refresh · donut isolation · budget inline edit · swipe transactions · goal reorder · Arthur undo UI · notifications · sidebar persistence · biometric app lock

### P2 — GA / later

Admin visualization · advanced notifications · goal analytics · personalized onboarding · dashboard customization

---

## 18. Production UX certification checklist

```text
Light theme · Dark theme · Desktop · Tablet · 375/390/430px
Loading · Empty · Error · Pending · Offline · Accessibility
Financial states · AI states · Payment states · DPDP flows
```

---

## Combined implementation (single pass)

All sprint items were implemented together in one frontend pass rather than incremental sprint PRs. Backend Release A–D items remain partially stubbed where endpoints are not yet available (analytics split, AA sync fields, operation revert).
