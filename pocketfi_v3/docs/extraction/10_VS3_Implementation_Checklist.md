# PocketFi Visual System 3.0 — Implementation Checklist

**Master spec:** `../../VISUAL_SYSTEM_3.md`  
**Status:** Engineering backlog (UI/UX layer — no backend rewrite)

---

## Global

- [ ] CSS tokens: VS 3.0 neutrals (`#F6F8F7` light, `#09110D` dark) in `index.css`
- [ ] Spacing scale `--pf-space-*` (4–64px ladder only)
- [ ] Typography scale + `tabular-nums` on all money components
- [ ] Button variants: primary / secondary / tertiary / destructive
- [ ] Pill usage lint or review rule (status/filter/category only)
- [ ] Appearance: Light · Dark · **System** in Settings
- [ ] Reduce glassmorphism on non-hero cards

---

## Navigation

- [ ] `routeRegistry.ts`: add `navGroup` (`overview` | `money` | `plan` | `intelligence` | `more`)
- [ ] Desktop `Sidebar.tsx`: grouped sections (Overview / Money / Plan / Intelligence / footer)
- [ ] Mobile `MobileNav.tsx`: **Home · Ledger · ＋ · Goals · More**
- [ ] More sheet: Accounts, Wealth, Budget, FIRE, Arthur, Analytics, Learning, Settings, Admin
- [ ] TopBar: demote XP/streak below wealth or into More
- [ ] Rename nav label Portfolio → **Wealth** (route stays `/app/assets`)

---

## Signature ＋ mutation sheet

- [ ] Center bottom-nav slot opens `MutationSheet` (mobile)
- [ ] Desktop: command palette or compact popover from TopBar/FAB
- [ ] Actions: Expense · Income · Transfer · Account · Scan statement
- [ ] Wire to existing quick actions / ledger create flows

---

## Screen: Home (`DashboardPage`)

- [ ] Greeting + one-line monthly change narrative
- [ ] Single net worth hero (L1–L4 hierarchy) with chart embedded
- [ ] Cash flow section (not 4 equal KPI cards)
- [ ] Goals progress strip (top 2 goals)
- [ ] One Arthur insight card (not full chat)
- [ ] Quick actions row
- [ ] Engagement hub below fold

---

## Screen: Ledger

- [ ] Mobile timeline grouped by date
- [ ] Desktop table mode toggle
- [ ] Persistent primary Add transaction
- [ ] Category as text/tags — not oversized pills

---

## Screen: Accounts (Portfolio tab)

- [ ] Section aggregate liquid balance
- [ ] `AccountCard`: sync status, consent expiry, due dates
- [ ] Revoke consent first-class in Settings/Accounts

---

## Screen: Wealth (`PortfolioPage`)

- [ ] Rename UI copy to Wealth
- [ ] Net worth hero · assets vs liabilities · allocation · history · debt

---

## Screen: Goals

- [ ] Goal cards: progress, target date, recommended monthly, on-track copy
- [ ] FIRE panel: probability first → sliders → Monte Carlo details

---

## Screen: Arthur

- [ ] Panel layout (not chat-only bubbles on desktop)
- [ ] Fact → Calculation → Insight → Action blocks
- [ ] Copy: Insight/Scenario not Advice
- [ ] `ArthurProposalReview`: Review & apply flow (done)

---

## Component library extraction

- [ ] `Money`, `Metric`, `Trend`, `Timeline` in `components/ui/`
- [ ] `MoneyCard`, `AccountCard`, `GoalCard` in domain folders
- [ ] `MutationSheet`, `CommandPalette` in overlays
- [ ] Arthur primitives in `domains/arthur/components/`

---

## Tests

- [ ] Playwright: mobile nav has 5 tabs with center mutation
- [ ] Playwright: home DOM order — net worth before engagement
- [ ] Vitest: navGroup registry completeness
