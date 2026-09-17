# PocketFi Visual System 3.0 — “Calm Wealth OS”

**Status:** Target UX/UI specification (superseded in direction by PocketFi 4.0 — see `POCKETFI_4_UI.md`)  
**Foundation unchanged:** React · TypeScript · Vite · domain modules · route registry  
**Philosophy shift:** Terminal-grade density → **premium financial cockpit** (calm, trustworthy, visual, mobile-first, progressively disclosed)

Related: `POCKETFI_4_UI.md`, `FRONTEND_ARCHITECTURE_GOVERNANCE.md`, `docs/extraction/08_Design_System.md`, `docs/extraction/09_Mobile_Desktop_Responsive_Spec.md`, `docs/extraction/11_PocketFi_4_Implementation_Phases.md`

---

## 1. Design direction

### From → To

| Visual System 2.0 (current) | Visual System 3.0 (target) |
|------------------------------|----------------------------|
| Terminal + glassmorphism + dense cards | Calm surfaces + typography hierarchy |
| 10+ equally weighted sidebar items | 4 nav groups: Overview · Money · Plan · Intelligence |
| Widget grid dashboard | Narrative financial story |
| Gamification competing with KPIs | Engagement subordinate to wealth state |
| Purple Arthur “chat app inside app” | Neutral AI layer: Fact → Calculation → Insight → Action |
| Pills on everything | Pills for status/filters only |
| Glass on every card | Flat surfaces; elevation only when needed |

### Core principle

```text
TRUST → UNDERSTAND → DECIDE → ACT
```

Every screen answers, in order:

1. **Where am I financially?**
2. **What changed?**
3. **Why did it change?**
4. **What should I pay attention to?**
5. **What can I do next?**

Positioning: **Apple/Linear-level simplicity + modern fintech data density + intelligent AI guidance** — not a generic dashboard, not a game with money attached.

---

## 2. UX layers (frontend architecture)

```text
┌──────────────────────────────────┐
│         EXPERIENCE LAYER         │  Home narrative, Wealth, Goals story, Arthur copilot
└────────────────┬─────────────────┘
                 │
┌────────────────▼─────────────────┐
│        DOMAIN COMPONENTS         │  Ledger timeline, AccountCard, GoalCard, FIRE panel
└────────────────┬─────────────────┘
                 │
┌────────────────▼─────────────────┐
│       UI DESIGN SYSTEM           │  Button, Money, Metric, Timeline, BottomSheet
└────────────────┬─────────────────┘
                 │
┌────────────────▼─────────────────┐
│       PLATFORM SERVICES          │  API, auth, billing cache, telemetry
└──────────────────────────────────┘
```

**Rule:** Experience pages compose domain components; domain components consume design-system primitives only — never raw Tailwind soup across domains.

---

## 3. Navigation architecture

### Information hierarchy

```text
OVERVIEW          → Home (/app/overview)
MONEY             → Ledger · Accounts · Wealth
PLAN              → Budget · Goals · FIRE
INTELLIGENCE      → Arthur · Analytics
MORE              → Learning · Settings · Billing · Admin
```

### Desktop shell

```text
┌───────────────────────────────────────────────────────────────────────┐
│ ◈ PocketFi    Search / Ask Arthur…              🔔   ₹14.2L   👤    │
├──────────────┬────────────────────────────────────────────────────────┤
│ OVERVIEW     │  Good morning, {name}                                  │
│   ◉ Home     │  Here's what changed in your money this month          │
│              │                                                        │
│ MONEY        │  [ Net worth ] [ Cash flow ] [ Savings rate ]          │
│   Ledger     │  ── Net worth chart (hero, not 4 equal cards) ──       │
│   Accounts   │  ── Money movement narrative ──                        │
│   Wealth     │  ── Goals progress ──                                  │
│              │  ── One Arthur insight ──                              │
│ PLAN         │                                                        │
│   Budget     │                                                        │
│   Goals      │                                                        │
│   FIRE       │                                                        │
│              │                                                        │
│ INTELLIGENCE │                                                        │
│   Arthur     │                                                        │
│   Analytics  │                                                        │
│ ───────────  │                                                        │
│ Learning     │                                                        │
│ Settings     │                                                        │
└──────────────┴────────────────────────────────────────────────────────┘
```

**Top bar:** net worth summary chip (optional), notifications, profile — not XP/streak as primary chrome.

### Mobile bottom nav (mandatory VS 3.0)

| Slot | Item | Route |
|------|------|-------|
| 1 | Home | `/app/overview` |
| 2 | Ledger | `/app/ledger` |
| 3 | **＋** | Mutation sheet (signature interaction) |
| 4 | Goals | `/app/goals` |
| 5 | More | Sheet: Accounts, Wealth, Budget, FIRE, Arthur, Analytics, Learning, Settings |

**Do not** put Accounts, Portfolio, Budget, FIRE, Analytics, or Arthur in the bottom bar.

**Current code baseline:** Home · Portfolio · Ledger · More — migrate to VS 3.0 IA in implementation phase 1.

Canonical registry: `frontend/src/routing/routeRegistry.ts` (`navGroup` field when implemented).

---

## 4. Signature **＋** mutation interface

Primary mutation entry — not buried in menus.

### Mobile: bottom sheet

```text
                 ╭──────────────╮
                 │ Add to money │
                 ╰──────────────╯

           ┌─────────┐  ┌─────────┐
           │ Expense │  │ Income  │
           └─────────┘  └─────────┘

           ┌─────────┐  ┌─────────┐
           │Transfer │  │ Account │
           └─────────┘  └─────────┘

                Scan statement
```

### Desktop: compact command palette

Same actions; keyboard-first optional (`⌘K` future).

**Maps to mutation taxonomy:** L1 reversible (expense/income/categorize), L2 material (balance adjust), L3 destructive (account delete) — see `FRONTEND_ARCHITECTURE_GOVERNANCE.md`.

---

## 5. Button hierarchy

| Level | Visual | Use |
|-------|--------|-----|
| **Primary** | Filled brand | One obvious action per section (`Add transaction`, `Confirm change`) |
| **Secondary** | Outlined / tonal | `View details`, `See plan` |
| **Tertiary** | Text + arrow | `View all →` |
| **Destructive** | Muted until confirm | Never competes visually with primary |

Max **one** primary button per viewport section.

---

## 6. Pills & chips

**Use pills only for:**

- Status (`Synced`, `Pending`, `Consent expired`)
- Filters (ledger, date range)
- Categories (ledger tags)
- Short-lived states

**Do not pill:**

- KPI values, net worth, cash flow amounts, goal percentages, section labels

Use **typography + spacing** for normal information.

---

## 7. Color tokens (VS 3.0)

### Brand (unchanged core)

| Token | Hex |
|-------|-----|
| Primary | `#2D5A41` |
| Primary light | `#3F7658` |
| Primary dark | `#1D3D2C` |

### Neutral foundation

**Light**

| Role | Hex |
|------|-----|
| Background | `#F6F8F7` |
| Surface | `#FFFFFF` |
| Surface subtle | `#F0F3F1` |
| Border | `#DDE5E0` |
| Text primary | `#132019` |
| Text secondary | `#53635A` |
| Text muted | `#7A8981` |

**Dark**

| Role | Hex |
|------|-----|
| Background | `#09110D` |
| Surface | `#101A15` |
| Surface subtle | `#17231D` |
| Border | `#293A31` |
| Text primary | `#F3F7F5` |
| Text secondary | `#B8C7BE` |
| Text muted | `#84958B` |

### Semantic (restrained)

| Role | Hex |
|------|-----|
| Income | `#15803D` |
| Expense | `#BE123C` |
| Warning | `#B45309` |
| Info | `#0369A1` |

### Arthur AI (sparingly)

| Role | Light | Usage |
|------|-------|-------|
| Surface | `#F5F3FF` | Insight blocks only |
| Accent | `#6D5AE6` | ✦ icon, links — not full purple chrome |

Arthur must not feel like a separate ChatGPT skin.

---

## 8. Financial semantic hierarchy (typography)

| Level | Role | Example |
|-------|------|---------|
| **L1** | Financial fact | `₹14,20,500` + label `Net worth` |
| **L2** | Change | `↑ ₹42,500` `+3.1%` |
| **L3** | Context | `vs previous month` |
| **L4** | Explanation | `Mainly driven by ₹18,000 higher savings.` |

Component mapping: `<Money value />` `<Trend delta />` `<Metric context />` `<Insight explanation />`.

All financial numbers: `font-variant-numeric: tabular-nums`.

### Type scale

| Token | Size |
|-------|------|
| Display | 40–48px |
| H1 | 32px |
| H2 | 24px |
| H3 | 18px |
| Body | 15–16px |
| Secondary | 14px |
| Caption | 12–13px |

---

## 9. Spacing system

Use only: `4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64` (px).

CSS: `--pf-space-1` … `--pf-space-10` mapping to this scale.

---

## 10. Surface & elevation

| Surface | Treatment |
|---------|-----------|
| Page background | Flat `--pf-page` |
| Normal card | Flat `--pf-surface` + `--pf-border` |
| Hero (net worth) | Optional soft brand gradient — **one per screen** |
| Modal / dialog | Elevation + backdrop |
| Bottom sheet | Elevation + scrim |
| Avoid | blur + gradient + shadow + glass on every card |

---

## 11. Screen specifications (wireframes)

### 11.1 Home — narrative dashboard

```text
Good morning, {name}
Your wealth increased ₹42,500 this month.

┌─ NET WORTH (hero) ─────────────────────┐
│ ₹14,20,500                               │
│ ↑ 3.1%                                   │
│ [ net worth chart ]                        │
└──────────────────────────────────────────┘

WHERE YOUR MONEY WENT
Income     ₹1,20,000
Expenses     ₹77,500
Savings      ₹42,500
[ View cash flow → ]

YOUR PROGRESS
Home  ████████████░░ 64%
FIRE  ███████░░░░░░░ 41%

ONE THING TO KNOW
✦ Arthur — dining 14% below 3-month avg
[ Explore → ]

QUICK ACTIONS
+ Expense   + Income   Transfer
```

Engagement (XP/streak) **below** wealth narrative or in More — never above net worth.

### 11.2 Ledger — financial timeline

**Mobile:** grouped by day, card rows (merchant, category, account, amount).  
**Desktop:** toggle to dense table mode.

Persistent **Add transaction** (primary).

### 11.3 Accounts — control center

Section header with aggregate liquid balance.  
Per account: name, type, masked identifier, balance, sync/consent status, due dates for credit.

### 11.4 Wealth (rename from “Portfolio” in UI copy)

Net worth hero · Assets vs Liabilities split · allocation bars · net worth history · debt list.

Routes unchanged (`/app/assets`); **label** becomes “Wealth” in nav.

### 11.5 Goals — emotionally meaningful

Progress bar, target date, recommended monthly, on-track / behind copy, `[ See plan ]`.  
Answer **Am I on track?** before showing calculators.

### 11.6 FIRE — progressive disclosure

**Level 1:** probability %, likely FI age, target corpus, trajectory.  
**Level 2:** sliders (investment, return, retirement age).  
**Level 3:** Monte Carlo distribution (backend-authoritative).

### 11.7 Arthur — Financial Intelligence layer

Structured blocks (keep existing):

```text
FACT → CALCULATION → ASSUMPTION → INSIGHT → GUARDRAIL
```

Copy: **Insight / Scenario / Projection / Suggestion** — minimize “Advice”.  
CTA: **Review plan** / **Review & apply** — never raw “Apply”.

Desktop: dedicated panel layout, not generic chat bubbles only.

---

## 12. Theme & appearance

Retain Light / Dark with **System** preference:

```text
○ Light   ○ Dark   ● System
```

Independent palettes (do not invert-only).  
Light = paper / calm / premium. Dark = Bloomberg-lite focus (`#09110D` background) — avoid pure black.

Implementation: extend `themeDocument.ts` + Settings appearance control.

---

## 13. Motion

**Use animation for state:**

- Number transitions (net worth tick)
- Progress bar fill
- Bottom sheet spring
- Undo countdown

**Avoid:** pulsing gradients, bouncing icons, decorative floating cards, large page transitions.

Finance UI must feel **stable**.

---

## 14. Component library (`components/ui/` target)

```text
Foundation     Button, IconButton, Input, Select, Tabs, Tooltip
Layout         Stack, Grid, Section, Divider
Data           Metric, Money, Percentage, Trend, Sparkline, DataTable, Timeline
Financial      MoneyCard, AccountCard, GoalCard, DebtCard, PortfolioAllocation,
               CashFlowBar, ProgressRing
Feedback       Toast, Skeleton, EmptyState, ErrorState, StatusIndicator
Overlays       BottomSheet, Dialog, ConfirmDialog, CommandPalette, FilterSheet
AI             ArthurInsight, ArthurFact, ArthurCalculation, ArthurScenario,
               ArthurGuardrail, ProposalReview (domains/arthur)
```

Each component: props API doc + paired fg/bg tokens + min touch target.

---

## 15. Five major experiences

Design system orbits these screens:

1. **Home** — narrative cockpit  
2. **Ledger** — timeline + mutations  
3. **Wealth** — assets/liabilities/net worth  
4. **Goals** — progress + FIRE  
5. **Arthur** — intelligence layer  

All other surfaces support these five.

---

## 16. Migration from Visual System 2.0

| Phase | Scope | Risk |
|-------|-------|------|
| **0** | This spec + token CSS variables + nav config | Low |
| **1** | Mobile nav (Home/Ledger/+/Goals/More) + mutation sheet | Medium |
| **2** | Sidebar nav groups + TopBar calm chrome | Medium |
| **3** | Home narrative layout | High |
| **4** | Ledger timeline mobile | High |
| **5** | Wealth/Accounts/Goals screen refactors | High |
| **6** | Arthur panel + component library extraction | Medium |
| **7** | Remove excess glass/pills; engagement demotion | Ongoing |

**Do not big-bang rewrite.** Incremental per screen; keep route registry and domain boundaries.

---

## 17. Verification

VS 3.0 inherits VS 2.0 **12 UX invariants** (trust, async state, entitlements, touch targets, etc.) — see `docs/extraction/08_Design_System.md`.

Additional VS 3.0 checks (future CI):

- Home: net worth block precedes engagement in DOM order  
- Mobile nav: exactly 5 slots with center mutation  
- Max one `.pf-btn-primary` per `Section`  
- Pill class not used on `.pf-money-value`  
- Arthur blocks use structured labels (FACT/INSIGHT/…)

---

## 18. Document map

| Doc | Role |
|-----|------|
| `VISUAL_SYSTEM_3.md` | Master spec (this file) |
| `docs/extraction/08_Design_System.md` | VS 2.0 baseline + VS 3.0 delta summary |
| `docs/extraction/09_Mobile_Desktop_Responsive_Spec.md` | Breakpoints + VS 3.0 shell wireframes |
| `docs/extraction/10_VS3_Implementation_Checklist.md` | Screen-by-screen engineering checklist |
| `FRONTEND_ARCHITECTURE_GOVERNANCE.md` | Engineering constraints + nav target |
