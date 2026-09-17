# PocketFi v2 — UI Implementation Contract

This document is the **authoritative contract** for responsive layout, mobile/desktop presentation, and shared UI architecture in PocketFi v2. Implement against this spec rather than redesigning individual screens ad hoc.

**Related:** [`THEME_REFACTOR.md`](./THEME_REFACTOR.md) — semantic color tokens (fix before visual polish)

---

## 1. Product intent: two intentional experiences

| Surface | Job to be done | Information architecture |
|---------|----------------|--------------------------|
| **Desktop** (`≥ lg`) | Analysis & management | Tables → allocation → detailed charts → planning → administration |
| **Mobile** (`< lg`) | Monitoring & action | Net worth → cash flow → quick transaction → goals → portfolio snapshot → Arthur |

Mobile is **not** a compressed desktop UI. It prioritizes **actions and at-a-glance status**, not feature parity with every desktop panel.

---

## 2. Architecture: one domain layer, two presentations

```text
API (services/api.ts)
      ↓
Stores / hooks (billingStore, page-level fetch + derived state)
      ↓
View model (target — see §3)
      ↓
 ┌────────────────────┬─────────────────────┐
 │ Desktop tree       │ Mobile tree         │
 │ hidden lg:block    │ lg:hidden           │
 └────────────────────┴─────────────────────┘
```

### Rules

1. **Do not duplicate business logic** in `Mobile*` components. Calculations, API calls, permissions, premium gating, pagination, and filter state stay in shared hooks or page-level view models. Presentation components only decide *how* information is shown.

2. **Use CSS for simple responsive changes; components for structural changes.**
   - CSS (`lg:grid-cols-4`, `hidden lg:block`): column count, spacing, typography, show/hide of the *same* content.
   - Separate components: when information architecture genuinely differs (Dashboard charts vs category list, Ledger table vs card feed).

3. **Do not create two components** just because a grid changes from 4 columns to 2.

---

## 3. View model layer (target state)

Today, pages are fat containers that fetch, compute, and pass 15–30+ props into `Mobile*` components. The target is shared selectors/hooks per page:

| Page | Target hook / view model | Desktop | Mobile |
|------|--------------------------|---------|--------|
| Dashboard | `useDashboardViewModel` | `DashboardPage` desktop tree | `MobileDashboard` |
| Ledger | `useLedgerViewModel` | `LedgerPage` desktop tree | `MobileLedger` |
| Portfolio | `usePortfolioViewModel` | `PortfolioPage` desktop tree | `MobilePortfolio` |
| Budget | `useBudgetViewModel` | `BudgetPage` desktop tree | `MobileBudget` |
| Goals | `useGoalsViewModel` | `GoalsPage` desktop tree | `MobileGoals` |
| Settings | `useSettingsViewModel` (optional) | In-place responsive + `SettingsTabHeader` | Same (chip nav) |

**Migration rule:** When touching a page for UI work, extract shared derived state into a hook before adding new mobile/desktop branches.

**Existing shared layers (use these, don't reimplement):**

- `services/api.ts` — HTTP + cache
- `core/billing/billingStore.ts` — entitlements, quota
- `core/billing/usePremiumAccess.ts` — `canAccess`, `isPremium`
- `components/billing/PremiumGate.tsx` — monetization UX
- `utils/budget503020.ts`, `utils/formatCurrency.ts`, etc.

---

## 4. Breakpoint rules

| Breakpoint | Width | Role |
|------------|-------|------|
| **`lg`** | 1024px | **Primary shell split** — sidebar vs bottom nav, mobile vs desktop page trees |
| `sm` | 640px | Form grids, secondary padding |
| `md` | 768px | Multi-column metric grids |
| `xl` | 1280px | Dashboard 2-column banners |

### Shell split (mandatory)

```tsx
<div className="lg:hidden">
  <MobileX {...viewModelProps} />
</div>
<div className="hidden lg:block">
  {/* desktop tree */}
</div>
{/* shared modals — single instance */}
```

- Sidebar: `hidden lg:flex` (`Sidebar.tsx`)
- Bottom nav: `lg:hidden fixed` (`MobileNav.tsx`)
- Main content padding-bottom: `app-main-shell` uses `--mobile-nav-height` below `lg`

### JS breakpoint hook

`hooks/useMediaQuery.ts` exports `useMobileShell()` → `(max-width: 1023px)`. Use only when behavior cannot be expressed in CSS (e.g. lazy-mount heavy charts). Prefer CSS split by default.

---

## 5. Component hierarchy

```text
App.tsx
├── Sidebar (desktop)
├── TopBar (sticky, all breakpoints)
├── main.app-main-shell
│   └── Page (Dashboard | Ledger | …)
│       ├── lg:hidden → Mobile*
│       └── hidden lg:block → Desktop tree
├── MobileNav (mobile bottom tabs)
├── GlobalQuickActionsFab
└── ArthurAIChatbotWidget
```

### Mobile presentation components

| Component | Path | Composed in |
|-----------|------|-------------|
| `MobileDashboard` | `components/dashboard/MobileDashboard.tsx` | `DashboardPage` |
| `MobileLedger` | `components/mobile/MobileLedger.tsx` | `LedgerPage` |
| `MobileBudget` | `components/mobile/MobileBudget.tsx` | `BudgetPage` |
| `MobileGoals` | `components/mobile/MobileGoals.tsx` | `GoalsPage` |
| `MobilePortfolio` | `components/mobile/MobilePortfolio.tsx` | `PortfolioPage` |

### Shared mobile primitives

File: `components/mobile/mobileLayout.tsx`

| Export | Use |
|--------|-----|
| `MobilePageHeader` | Page title block (use on mobile-only pages) |
| `MobileSection` | Label + optional action + children |
| `MobileEmptyState` | Dashed empty card |
| `MobileActionRow` | Horizontal action buttons |
| `MobileChipBar` | Scrollable filter/tab chips |
| `SettingsTabHeader` | Settings tab titles (short mobile titles) |
| `mobileCard()`, `mobileSectionTitle()`, `mobileActionBtn` | Token class helpers |

**Wrapper class:** `mobile-page` on page root; `mobile-settings` for Settings compact spacing.

---

## 6. Navigation

### Desktop

- Left sidebar: Home, Ledger, Portfolio, Goals, Budget, Settings, Admin (if admin)
- TopBar: collapse toggle, theme, notifications, profile

### Mobile

- **Bottom nav:** Home, Ledger, Portfolio, Goals, Budget
- **TopBar:** Logo + page title + Settings gear + theme + bell + profile avatar
- **Not in bottom nav:** Settings (TopBar), Admin (More FAB sheet, admins only)
- **Arthur:** Floating FAB (not a tab)

### Page titles (TopBar mobile)

Defined in `TopBar.tsx` → `PAGE_TITLES`. Keep labels short (single word where possible).

---

## 7. Floating action hierarchy (mobile)

Potential floaters: Arthur bubble, Quick Actions (+), Admin More (☰), bottom navigation.

**Strict stack (bottom → top, right side):**

| Layer | Element | z-index | Position |
|-------|---------|---------|----------|
| 1 | Bottom nav | `z-50` | Full width, safe-area bottom |
| 2 | Quick Actions FAB | `z-40` | Right, `--mobile-fab-bottom` |
| 3 | Arthur FAB | `z-50` | Right, stacked above Quick Actions |
| — | Admin More FAB | `z-45` | **Left** (avoids right-side collision) |

CSS tokens (`index.css`):

```css
--mobile-nav-height: calc(4.25rem + env(safe-area-inset-bottom));
--mobile-fab-bottom: calc(var(--mobile-nav-height) + 0.75rem);
.pocketfi-fab-stack     { bottom: var(--mobile-fab-bottom); }
.pocketfi-arthur-stack  { bottom: calc(var(--mobile-fab-bottom) + 3.5rem + 0.625rem); }
```

**Rules:**

- Never add a new floating control without updating this table and CSS tokens.
- Expanded Arthur panel and Quick Actions menu must not overlap bottom nav touch targets.
- Only one expanded overlay (Arthur chat, Quick Actions menu, More sheet) at a time.

---

## 8. Spacing, typography, and tokens

### CSS custom properties (`index.css` `:root`)

| Token | Default | Purpose |
|-------|---------|---------|
| `--app-safe-*` | `env(safe-area-inset-*)` | PWA notch / home indicator |
| `--mobile-nav-height` | nav + safe bottom | Main padding, FAB offsets |
| `--mobile-fab-bottom` | nav + 0.75rem | FAB baseline |
| `--mobile-page-padding` | 16px | Page horizontal inset |
| `--mobile-section-gap` | 16px | Section vertical gap |
| `--mobile-card-padding` | 14px | Card inner padding (mobile) |
| `--mobile-card-radius` | 14px | Card radius (mobile) |
| `--mobile-chart-height` | 180px | Mobile chart max height |
| `--mobile-empty-height` | 100px | Empty state min height |

### Semantic text classes

| Class | Use |
|-------|-----|
| `pf-text` | Primary body/heading text (theme-aware) |
| `pf-text-muted` | Secondary / labels |
| `pf-section-label` | Section headers (uppercase micro-label) |
| `pf-surface-card` | Card surface (theme-aware) |

### Fonts

- **UI:** Inter (`font-sans`)
- **Numbers / monospace:** JetBrains Mono (`font-mono`)

### Touch targets

**Minimum interactive target: 44×44px globally** (mobile and desktop touch screens).

Apply via `min-h-[44px] min-w-[44px]` or `mobileActionBtn` / `touch-manipulation`. TopBar icon buttons may use 36×36px only where horizontal space is constrained; prefer 44px elsewhere.

---

## 9. PremiumGate UX primitive

File: `components/billing/PremiumGate.tsx`

```text
PremiumGate / QuotaGate
 ├── lock card (feature explanation + upgrade CTA)
 ├── optional children when entitled
 └── layout variants: section | inline | default
```

| Layout | When |
|--------|------|
| `section` | Full-width panels (Monte Carlo, investment allocations, portfolio allocation) |
| `inline` | Row/chip gates (goal limit, budget cap, SIP) |
| `default` | Standalone card |

| Variant | When |
|---------|------|
| `lock` | Show upgrade card (default) |
| `hide` | Render nothing when locked |

**Parity rule:** If a feature is gated on desktop, it must be gated identically on mobile (same `feature` key, same layout intent).

**Quota features:** Use `QuotaGate` for metered features (`csv_import`, `exports`, `arthur_ai`).

---

## 10. Charts — progressive enhancement

Mobile must not receive “smaller desktop charts” when the insight differs.

| Visualization | Desktop | Mobile |
|---------------|---------|--------|
| Expense breakdown | Interactive donut | Top categories list |
| Income breakdown | Donut | Omitted or summary stat |
| Monthly trend | Bar chart (220px) | Bar chart (180px), fewer controls |
| Spending trajectory | Stacked area | Omitted |
| Portfolio allocation | Detailed charts + tables | Summary cards + top holdings |

Shared theming: `utils/chartTheme.ts`. Lazy-load Recharts on desktop only where possible.

---

## 11. Modals and drawers

| Pattern | Desktop | Mobile |
|---------|---------|--------|
| Forms (add transaction, goal) | Centered modal | Full-width sheet or bottom sheet; `max-h-[90dvh]` scroll |
| Paywall / upgrade | `UpgradeModal` | Same modal, full-bleed on narrow viewports |
| Filters | Inline / popover | `MobileChipBar` or bottom sheet |
| Admin More | N/A | Left FAB → sheet above nav |

**Rule:** One modal instance per flow; mount at page or `App` level, not duplicated in mobile and desktop trees.

---

## 12. Loading, empty, and error states

| State | Pattern |
|-------|---------|
| Loading | Skeleton blocks matching final layout (`animate-pulse`, card heights); avoid spinners-only pages |
| Empty | `MobileEmptyState` on mobile; equivalent dashed card on desktop |
| Error | Inline banner + retry; `AppErrorBoundary` at app root |
| Partial data | Show available sections; gate or skeleton missing premium blocks |

Copy: short on mobile, explanatory subtitle optional on desktop (`hidden lg:block`).

---

## 13. Safe area and PWA

- Classes: `.safe-top`, `.app-topbar`, `.mobile-bottom-nav`, `.pwa-standalone`
- `initPwa()` sets `pwa-standalone` on `<html>` when installed
- TopBar: `safe-top` + compact `h-12` on mobile
- Bottom nav: `padding-bottom: max(0.35rem, env(safe-area-inset-bottom))`
- Main shell: `padding-bottom: var(--mobile-nav-height)` below `lg`

---

## 14. Accessibility

- All icon-only buttons: `aria-label` or `title`
- Minimum 44px touch targets (see §8)
- Focus visible on interactive elements
- Color contrast: use `pf-text` / `pf-text-muted`, not raw `#86868b` on new components
- Charts: provide text summary alongside visual (mobile lists satisfy this)

---

## 15. Performance

- Prefer CSS `hidden lg:block` over conditional mount unless duplicate heavy widgets (Recharts) cause measurable cost
- Target: lazy-mount desktop chart trees when adopting `useMobileShell()` for chart pages
- Avoid duplicate API fetches between mobile/desktop trees — single fetch in page/hook, pass props to both
- Images/icons: Lucide SVGs, no raster UI chrome

---

## 16. Per-page acceptance criteria

### Dashboard

- [ ] Mobile: net worth, cash flow summary, top categories, Arthur entry, goals snapshot
- [ ] Desktop: full charts, wealth card, goals progress, health score (gated)
- [ ] No duplicate fetch; premium parity on health score

### Ledger

- [ ] Mobile: card feed, quick add, CSV import (quota-gated)
- [ ] Desktop: full table, filters, bulk actions
- [ ] Shared filter/search state

### Portfolio

- [ ] Mobile: allocation summary, top holdings, performance headline
- [ ] Desktop: full allocation charts, detailed tables (gated where applicable)

### Budget

- [ ] Mobile: 50/30/20 summary, category caps, quick adjust
- [ ] Desktop: full budget workspace, auto-allocate (gated)

### Goals

- [ ] Mobile: FIRE summary, goal list, add/edit
- [ ] Desktop: full FIRE calculator, Monte Carlo (gated), investment allocations (gated)
- [ ] **Known gap:** Monte Carlo + investment allocation blocks currently render outside `hidden lg:block` — move behind desktop-only or add compact mobile variants

### Settings

- [ ] Mobile: chip tab nav, short titles (`SettingsTabHeader`), compact card padding
- [ ] Desktop: sidebar tab list, full subtitles
- [ ] Wealth sub-tabs: `MobileChipBar` on mobile

### Admin

- [ ] Mobile: chip nav, card layouts
- [ ] Desktop: tables and wide grids

---

## 17. Known gaps (track before new UI work)

| Gap | Priority |
|-----|----------|
| No view model hooks; fat page props | High |
| Dual DOM render (both trees mounted) | Medium |
| Goals: Monte Carlo + invest allocation visible on mobile outside `MobileGoals` | High |
| Premium parity: `advanced_health_score` on mobile dashboard | Medium |
| Duplicate CSV/quota logic in `LedgerPage` + `GlobalQuickActionsFab` | Medium |
| `useMobileShell` unused | Low |
| `MobilePageHeader` exported but unused | Low |
| `PremiumGate variant="hide"` unused | Low |

---

## 18. When to add a new `Mobile*` component

Add a dedicated mobile component when **≥2** of:

- Different information hierarchy (not just layout)
- Different primary actions
- Charts replaced by lists/summaries
- Distinct empty/loading skeleton shape

Otherwise use responsive Tailwind on a shared component.

---

## 19. File reference

```text
frontend/
├── docs/UI_IMPLEMENTATION_CONTRACT.md   ← this file
├── src/
│   ├── App.tsx
│   ├── index.css                        ← mobile tokens, FAB stack, safe area
│   ├── components/
│   │   ├── TopBar.tsx
│   │   ├── MobileNav.tsx
│   │   ├── mobile/mobileLayout.tsx
│   │   ├── mobile/SettingsTabHeader.tsx
│   │   ├── dashboard/MobileDashboard.tsx
│   │   └── billing/PremiumGate.tsx
│   ├── core/billing/
│   ├── hooks/useMediaQuery.ts
│   └── pages/*Page.tsx
└── tailwind.config.js
```

---

## 20. Change control

Any PR that touches responsive layout must:

1. State which experience it affects (desktop / mobile / both)
2. Confirm business logic remains in shared hooks/utils
3. Update this contract if adding FABs, breakpoints, or new `Mobile*` pages
4. Verify acceptance criteria for affected pages (§16)
