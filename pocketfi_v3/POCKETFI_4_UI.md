# PocketFi 4.0 UI — Personal Wealth Operating System

**Status:** Target UX/UI specification (evolves Visual System 3.0)  
**Foundation unchanged:** React · TypeScript · Vite · domain modules · route registry · PWA isolation  
**Philosophy shift:** “Dashboard containing financial features” → **Personal Wealth Operating System**

Related: `VISUAL_SYSTEM_3.md`, `FRONTEND_ARCHITECTURE_GOVERNANCE.md`, `docs/extraction/11_PocketFi_4_Implementation_Phases.md`

---

## Core question loop

Every authenticated screen should continuously answer:

```text
What do I have? → What changed? → Am I on track? → What should I do next?
```

Experience pillars:

| Pillar | Question | Primary surfaces |
|--------|----------|------------------|
| **Home** | What happened? | Overview dashboard |
| **Money** | Where is my money? | Accounts · Ledger · Portfolio |
| **Plan** | Where am I going? | Budget · Goals · FIRE |
| **Intelligence** | What does it mean? | Arthur · Analytics |
| **+** | What do I want to do? | Command palette · FAB |

---

## 1. App shell hierarchy

Navigation must not treat every feature as equally important.

### Desktop sidebar groups

```text
OVERVIEW     → Home
MONEY        → Accounts · Ledger · Portfolio
PLAN         → Budget · Goals · FIRE
INTELLIGENCE → Arthur · Analytics
────────
MORE         → Learning · Settings · Admin
```

Footer: plan widget (tier + usage meter when applicable).

### Mobile bottom bar (exactly five)

```text
Home · Ledger · ＋ · Goals · More
```

Accounts, Portfolio, Budget, FIRE, Arthur, etc. live behind **More** or contextual tabs — never in the bottom bar.

### Top bar

```text
PocketFi     Search ⌘K                    🔔 · 🔥7 · 420 XP · Avatar
```

Gamification is **subordinate** to wealth state — present but not dominant.

---

## 2. Command Center (⌘K / Ctrl+K)

Search opens a unified command palette:

- **Recent** — last navigated entities (local persistence)
- **Actions** — Add expense · Add income · Transfer · Scan statement · Add goal · etc.
- **Navigate** — canonical routes from `routeRegistry.ts`

Mobile FAB and desktop ⌘K share the same action model.

Implementation: `components/overlays/CommandPalette.tsx`

---

## 3. Dashboard as financial narrative

Replace competing widget grids with a **story**:

1. Greeting + period context (“Here’s what changed with your money…”)
2. **Net worth hero** (Level 1 surface) — amount, delta, asset/liability split
3. **This month** — Money In / Money Out (Level 2)
4. **Financial health** — Needs / Wants / Savings bars (50/30/20 framing)
5. **Goals** — “Am I on track?” copy first, not decorative circles
6. **Arthur** — contextual insight card on home *or* notifications (product decision); dedicated `/app/arthur` remains the intelligence workspace

Cards must not compete — typography and spacing carry hierarchy.

---

## 4. Visual language (4.0 tokens)

**Rule:** Color communicates meaning, not decoration.

### Brand

| Token | Light | Dark accent |
|-------|-------|-------------|
| Brand | `#2D5A41` | `#3F7658` |
| Brand light | `#3F7658` | — |
| Brand dark | `#1D3D2C` | — |

### Surfaces

| Role | Light | Dark |
|------|-------|------|
| Page | `#F6F8F7` | `#09110D` |
| Surface | `#FFFFFF` | `#101A15` |
| Subtle | `#F0F3F1` | `#17231D` |
| Border | `#DDE5E0` | `#293A31` |

### Text

| Role | Light | Dark |
|------|-------|------|
| Primary | `#132019` | `#F3F7F5` |
| Secondary | `#53635A` | `#B8C7BE` |
| Muted | `#7A8981` | `#84958B` |

### Financial semantics

| Meaning | Color |
|---------|-------|
| Income | `#15803D` |
| Expense | `#BE123C` |
| Warning | `#B45309` |
| Information | `#0369A1` |
| Arthur / AI | `#6D5AE6` |

CSS source: `frontend/src/index.css` (`--pf-*` tokens). Dark mode uses dedicated palette — not simple inversion.

---

## 5. Three visual levels (not rounded cards everywhere)

| Level | Use | Treatment |
|-------|-----|-------------|
| **1 — Hero** | Net worth, FI probability | `pf-surface-level-1` — strong border, primary surface |
| **2 — Structured** | Metrics, charts, grouped data | `pf-surface-level-2` — subtle bg/border |
| **3 — Inline** | Lists, ledger rows, breakdowns | No card — typography + dividers |

Pills: status · filters · categories · short-lived states only.

---

## 6. Button system (four types)

| Type | Example | Class |
|------|---------|-------|
| Primary | `[ + Add transaction ]` | `pf-btn-primary` |
| Secondary | `[ View details ]` | `pf-btn-secondary` |
| Tertiary | `View calculation →` | `pf-btn-tertiary` |
| Destructive | `[ Delete account ]` | `pf-btn-destructive` |

No tenth button variant. Avoid pill CTAs except where pills are semantically correct.

---

## 7. Typography & spacing

### Type scale

| Role | Size / weight |
|------|---------------|
| Financial number (hero) | 48px / 700 |
| Page heading | 32px / 650 |
| Section heading | 20–24px / 600 |
| Body | 15–16px / 400 |
| Supporting | 13–14px |

**Mandatory:** `font-variant-numeric: tabular-nums` on currency, percentages, dates, balances.

### Spacing scale

`4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 64 · 80`

Default rhythm: **8 / 12 / 16 / 24 / 32**. Section breaks: **40 / 48 / 64 / 80**.

CSS: `--pf-space-1` … `--pf-space-16`

---

## 8. Domain screens (product notes)

### Portfolio (UI copy; route `/app/assets`)

Net worth tree: Assets (cash, banks, FD, MF, equity, gold, property) vs Liabilities. Not “assets only.”

### Accounts

Control center — sync state, consent, transaction count, account health badges:

`Connected · Syncing · Re-auth required · Consent expired · Failed`

### Ledger

Financial timeline grouped by day. Swipe: Edit / Reverse. **Never delete history** — compensating records only.

### Goals

Lead with **Am I on track?** — required vs current monthly saving, projected completion, scenario links.

### FIRE

Progressive disclosure: probability summary → sensitivity bars → Monte Carlo detail.

### Arthur

Not a chat-app clone. Structured grammar:

```text
FACT → CALCULATION → INSIGHT → SCENARIO → SUGGESTION → GUARDRAIL
```

Contextual cards throughout app; `/app/arthur` = dedicated intelligence workspace.

---

## 9. Tabs

Tabs = **closely related views within a domain**, not app navigation.

| Domain | Tabs |
|--------|------|
| Portfolio | Overview · Allocation · Performance · History |
| Budget | Overview · Categories · Trends · Rules |
| Goals | Active · Completed · Scenarios |
| Accounts | All · Banks · Investments · Loans |

---

## 10. Canonical route tree (target)

Flat `/app/*` URLs may remain during migration; **docs and nav derive from this hierarchy**:

```text
/app
├── overview
├── money
│   ├── accounts      (tab → PortfolioPage)
│   ├── ledger
│   └── portfolio     (/app/assets)
├── plan
│   ├── budget
│   ├── goals
│   └── fire          (tab → GoalsPage)
├── intelligence
│   ├── arthur
│   └── analytics     (embedded in overview until dedicated route)
├── learning
├── billing/*
├── settings
└── admin
```

Source of truth for implemented routes: `frontend/src/routing/routeRegistry.ts`

---

## 11. Frontend folder architecture (target)

```text
src/
├── app/           router · providers · layouts · PocketFiApp
├── domains/       dashboard · accounts · ledger · wealth · budget · goals · fire · arthur · …
├── components/    ui · financial · charts · navigation · overlays
├── services/      api · auth · billing · telemetry · offline
├── core/          permissions · feature-flags · async-state · errors · config
├── styles/        tokens.css · themes.css · typography.css · motion.css  (consolidation target)
└── tests/         accessibility · responsive · ux · architecture
```

Pages **compose** domain experiences — avoid monolithic page files.

---

## 12. Motion

Functional only: loading · page transitions · expand/collapse · progress · success · undo · command palette · bottom sheets.

Avoid: bouncing cards · decorative gradients · animated numbers · floating objects.

---

## 13. Appearance

Settings → **System · Light · Dark**. Dark = Bloomberg/Linear-meets-fintech (dedicated palette), not inverted light mode.

---

## 14. Relationship to Visual System 3.0

VS 3.0 established Calm Wealth OS, grouped nav, narrative dashboard direction, and token discipline. **PocketFi 4.0** refines:

- Quieter surfaces (three levels, fewer cards)
- Command-driven actions
- Stronger typography/spacing tokens
- Arthur intelligence grammar
- Progressive disclosure on FIRE/Goals
- Canonical route hierarchy for breadcrumbs and auth

Do **not** rewrite React foundation — evolve UI layer and incrementally migrate folder structure.
