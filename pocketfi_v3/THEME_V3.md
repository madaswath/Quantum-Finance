# PocketFi v3 — Frontend UX 2.0 & Semantic Theme Architecture

**Status:** Approved engineering contract  
**Detailed plan:** [`FRONTEND_UX_2_0_IMPLEMENTATION_PLAN.md`](./FRONTEND_UX_2_0_IMPLEMENTATION_PLAN.md)

---

## 0. Six UX Architecture Principles

Before screen-level work, every feature must align with:

| # | Principle | Rule |
|---|-----------|------|
| 1 | **Trust before intelligence** | Answer *"What is my financial state?"* before Arthur recommendations. Hierarchy: Trust → Financial State → Action → Analysis → AI → Engagement. |
| 2 | **Progressive disclosure** | Simple view → Summary → Expand → Advanced detail. Applies to FIRE, ledger filters, audit history, DPDP, AA sync, Arthur calculations, admin metrics. |
| 3 | **Mobile is not compressed desktop** | Tables become cards; filter strips become bottom sheets. Certified at 375 / 390 / 430 px with ≥44×44 px touch targets. |
| 4 | **Color communicates meaning** | One screen = 1 primary accent + max 1–2 semantic accents. Paired foreground tokens required on every filled surface. |
| 5 | **Every async operation has visible state** | Idle → Loading → Success \| Empty \| Error \| Pending \| Partial \| Retry \| Undo. Shared via `useAsyncState` + `AsyncStateView`. |
| 6 | **Destructive actions require friction** | Intent → Review → Confirm → Apply → Undo/recovery. Financial mutations use server-backed reversible operations, never client-only undo. |

---

1. **Trust Precedes Intelligence:** Every screen answers *"What is my financial state?"* before showing Arthur AI suggestions or projections.
2. **Mobile Layouts are Purpose-Built:** Mobile layouts are never compressed desktop tables. Tables become interactive cards, and horizontal filter strips become dedicated bottom filter sheets.
3. **Universal AsyncState Lifecycle:** Every asynchronous operation exposes explicit visual states:
   $$\text{Idle} \longrightarrow \text{Loading (Skeleton)} \longrightarrow \text{Empty} \mid \text{Success} \mid \text{Error} \mid \text{Pending} \mid \text{Revert}$$
4. **Friction on Destructive Operations:** Financially meaningful mutations (account erasure, large transfers, ledger adjustments) require explicit confirmation and review before execution.
5. **Reversible Mutations (Undo Architecture):** Reversible actions expose a 10–15s window backed by an idempotent backend `operation_id` (`POST /operations/{id}/revert`). Client-side state alone is never treated as proof of completion.
6. **Paired Foreground/Background Invariant:** Every filled interactive or semantic component MUST define a paired foreground token (`--pf-*-fg`). Components MUST NOT assume black or white text based solely on background color.
7. **Restrained Color Rhythm (Max 1 Primary + 2 Semantic Accents):** No view displays more than 1 primary accent family and 2 secondary semantic families simultaneously without explicit semantic justification.
8. **Universal Touch Target Invariant:** All clickable buttons, pills, tabs, and form controls enforce a minimum interactive boundary of **$\ge 44\text{px} \times 44\text{px}$** (`min-h-[44px]`).
9. **Color-Independent Status Indicators:** Color is never the sole communicator of financial or system health; status chips combine iconography and textual labels.
10. **Progressive Disclosure:** Complex information (FIRE assumptions, audit logs, DPDP consent details, CSV error lines) is revealed progressively through drawers, accordions, and sheets rather than crowding primary views.
11. **Authoritative Backend State:** Frontend never infers paid entitlement or settled ledger status merely from client-side UI actions. Server state remains canonical.
12. **Light and Dark Independent Palettes:** Dark mode is not an inverted light mode. Each theme defines its own background, surface elevation, borders, typography, and contrast scales.

---

## 2. Visual Design System 2.0: Dual-Theme Token Matrix

### 2.1 Light Theme (`.light-mode` / `html.light`)
*Philosophy: High-clarity wealth intelligence terminal with calm neutral canvas, crisp white cards, and deep forest semantic accents.*

| Purpose | Background Token | Background Hex | Paired Foreground Token | Foreground Hex | Usage Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Canvas Background** | `--pf-page` | `#F7F9F8` | `--pf-text` | `#102018` | Full viewport background |
| **Primary Surface** | `--pf-surface` | `#FFFFFF` | `--pf-text` | `#102018` | Standard cards, panels, modals |
| **Muted Surface** | `--pf-surface-muted` | `#F2F5F3` | `--pf-text-secondary` | `#405248` | Table headers, secondary control wells |
| **Selected Surface** | `--pf-surface-strong`| `#E5ECE8` | `--pf-brand` | `#2D5A41` | Selected controls, active rows |
| **Brand Surface** | `--pf-surface-brand` | `#EEF6F1` | `--pf-brand` | `#2D5A41` | Soft brand badge & pill background |
| **Standard Border** | `--pf-border` | `#E1E8E4` | — | — | Input borders, card container outlines |
| **Strong Border** | `--pf-border-strong` | `#C8D5CE` | — | — | Active borders, focused outlines |
| **Subtle Border** | `--pf-border-subtle` | `#EDF2EE` | — | — | Divider lines, table separators |
| **Primary Typography**| `--pf-text` | `#102018` | — | — | Main headings, primary numerical data |
| **Secondary Text** | `--pf-text-secondary`| `#405248` | — | — | Supporting text, metadata labels |
| **Muted Text** | `--pf-text-muted` | `#687970` | — | — | Timestamps, hints, disabled placeholders |
| **Brand Fill** | `--pf-brand` | `#2D5A41` | `--pf-brand-fg` | `#FFFFFF` | Primary brand buttons, active accents |
| **Brand Selected Pill**| `--pf-brand-bg` | `#E4F1E9` | `--pf-brand` | `#2D5A41` | Brand pills, active segmented tabs |
| **Income Fill** | `--pf-income` | `#047857` | `--pf-income-fg` | `#FFFFFF` | Positive cash flow, credit transactions |
| **Income Surface** | `--pf-income-bg` | `#ECFDF5` | `--pf-income` | `#047857` | Soft green badge background |
| **Expense Fill** | `--pf-expense` | `#BE123C` | `--pf-expense-fg`| `#FFFFFF` | Debit transactions, debt, outflows |
| **Expense Surface** | `--pf-expense-bg` | `#FFF1F2` | `--pf-expense` | `#BE123C` | Soft rose badge background |
| **Warning / Streak** | `--pf-warning` | `#B45309` | `--pf-warning-fg`| `#FFFFFF` | Alerts, streak indicators |
| **Warning Surface** | `--pf-warning-bg` | `#FFFBEB` | `--pf-warning` | `#B45309` | Soft amber badge background |
| **AI (Arthur) Fill** | `--pf-ai` | `#6D28D9` | `--pf-ai-fg` | `#FFFFFF` | Arthur AI copilot CTA buttons |
| **AI Surface** | `--pf-ai-bg` | `#F5F3FF` | `--pf-ai-text` | `#5B21B6` | Arthur insight card background |
| **Info Fill** | `--pf-info` | `#0369A1` | `--pf-info-fg` | `#FFFFFF` | Informational status indicators |
| **Info Surface** | `--pf-info-bg` | `#EFF6FF` | `--pf-info` | `#0369A1` | Soft blue badge background |

**Brand scale (light):** `--pf-brand-50` … `--pf-brand-900` with `--pf-brand-600` as the canonical fill (`#2D5A41`). Use lighter steps for selected tabs and hover wells; darker steps for pressed primary buttons.

**Semantic separation:** Brand green (`--pf-brand`) = product identity & primary actions. Income emerald (`--pf-income`) = positive cash flow only. AI violet (`--pf-ai`) = Arthur / intelligence layer. Never use brand green for income chart series.

**Surface primitives:** `.pf-hero-wealth` (Level 1), `.pf-kpi-card--{income|expense|brand|ai}` (Level 2 accents), `.pf-card-elevated` / `.pf-card-interactive` (Level 3+), `.pf-dashboard-shell` (subtle page decoration).

---

### 2.2 Dark Theme (`:root` / `.theme-dark` / `.dark`)
*Philosophy: Deep charcoal/pine terminal with mint accessible brand accents and low-luminance semantic surfaces.*

| Purpose | Background Token | Background Hex | Paired Foreground Token | Foreground Hex | Usage Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Canvas Background** | `--pf-page` | `#0B1210` | `--pf-text` | `#F3F7F5` | Deep pine/charcoal canvas |
| **Primary Surface** | `--pf-surface` | `#111B17` | `--pf-text` | `#F3F7F5` | Dark cards, panels, dialogs |
| **Muted Surface** | `--pf-surface-muted` | `#18231E` | `--pf-text-secondary` | `#C5D2CB` | Secondary panels, table wells |
| **Selected Surface** | `--pf-surface-strong`| `#22312A` | `--pf-brand` | `#74C69D` | Selected control cards, highlighted rows |
| **Brand Surface** | `--pf-surface-brand` | `#163A2A` | `--pf-brand` | `#74C69D` | Brand badge surfaces |
| **Standard Border** | `--pf-border` | `#2D3D35` | — | — | Standard card and input borders |
| **Strong Border** | `--pf-border-strong` | `#42564B` | — | — | Active borders and focus rings |
| **Subtle Border** | `--pf-border-subtle` | `#212F28` | — | — | Table and card dividers |
| **Primary Typography**| `--pf-text` | `#F3F7F5` | — | — | Main headings, primary numbers |
| **Secondary Text** | `--pf-text-secondary`| `#C5D2CB` | — | — | Supporting text, descriptions |
| **Muted Text** | `--pf-text-muted` | `#91A39A` | — | — | Timestamps, metadata |
| **Brand Fill** | `--pf-brand` | `#74C69D` | `--pf-brand-fg` | `#07130D` | Primary accessible mint brand buttons |
| **Brand Selected Pill**| `--pf-brand-bg` | `#163A2A` | `--pf-brand` | `#74C69D` | Brand badge surfaces |
| **Income Fill** | `--pf-income` | `#34D399` | `--pf-income-fg` | `#052E1B` | Positive cash flow credit fill |
| **Income Surface** | `--pf-income-bg` | `#0A2B1D` | `--pf-income` | `#34D399` | Deep emerald badge background |
| **Expense Fill** | `--pf-expense` | `#FB7185` | `--pf-expense-fg`| `#450A0A` | Debit and expense fill |
| **Expense Surface** | `--pf-expense-bg` | `#3B0D14` | `--pf-expense` | `#FB7185` | Deep rose badge background |
| **Warning Fill** | `--pf-warning` | `#FBBF24` | `--pf-warning-fg`| `#422006` | Warning and streak fill |
| **Warning Surface** | `--pf-warning-bg` | `#331D08` | `--pf-warning` | `#FBBF24` | Deep amber badge background |
| **AI (Arthur) Fill** | `--pf-ai` | `#A78BFA` | `--pf-ai-fg` | `#1E1038` | Arthur AI CTA fill |
| **AI Surface** | `--pf-ai-bg` | `#24183A` | `--pf-ai-text` | `#F3EEFF` | High-contrast AI text on `--pf-ai-bg` |
| **Info Fill** | `--pf-info` | `#38BDF8` | `--pf-info-fg` | `#082F49` | Informational status fill |
| **Info Surface** | `--pf-info-bg` | `#0C2D3E` | `--pf-info` | `#38BDF8` | Deep sky blue badge background |

---

## 3. UI Primitive Architecture (`src/components/ui/`)

| Primitive Component | Role & Behavioral Contract | States Supported |
| :--- | :--- | :--- |
| **`Button` / `IconButton`** | Primary, secondary, soft, ghost, danger, AI CTA actions | Idle, Hover, Active, Loading, Disabled |
| **`Input` / `Select` / `Textarea`** | Form inputs with 3px focus ring and tabular numeral formatting | Idle, Hover, Focus, Error, Disabled |
| **`LoadingState`** | Shape-matched or inline loading indicator (replaces generic spinners) | Pulse, hero, chart, metric variants |
| **`AsyncStateView`** | Renders loading/empty/error/pending/success from `AsyncState<T>` | All async lifecycle branches |
| **`Toast` / `Snackbar`** | Global floating notifications with automatic dismissal & queueing | Success, Info, Warning, Error, Pending |
| **`Skeleton`** | Content-shaped loading placeholders preventing layout shift | Pulse animation, shape-matched |
| **`EmptyState`** | Zero-data onboarding guidance with illustration & primary CTA | Actionable guidance |
| **`ErrorState`** | Failure container with plain-language explanation & Retry button | Offline, Network, Unhandled, Stale |
| **`BottomSheet` / `FilterSheet`** | Mobile slide-over sheets for complex multi-attribute filtering | Open, Dragging, Dismissed |
| **`ConfirmDialog`** | High-friction modal for destructive actions (e.g. typing DELETE) | Intent, Warning, Verified Confirm |
| **`SegmentedControl` / `Tabs`** | Dual-theme tab pills consuming `.pf-tab-selected` and `.pf-tab-idle` | Selected, Idle, Hover |
| **`StatusIndicator`** | Combined icon + badge indicator (e.g. AA Sync, DB Health) | Healthy, Degraded, Action Required |

---

## 4. Master Screen Interaction & Hierarchy Blueprints

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│ 1. DASHBOARD COMMAND CENTER                                                            │
│ • Level 1: Signature Wealth Hero (.pf-hero-wealth)                                     │
│ • Level 2: Primary Financial KPI Tiles (Income, Expenses, Health Score)                │
│ • Level 3: Proactive Arthur AI Insight (.pf-banner-ai)                                 │
│ • Level 4: Interactive Donut & Trend Analytics Charts                                  │
│ • Level 5: Dismissible Daily Habit Quest (localStorage: `pocketfi.questBanner.dismissed.v1`) │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 2. TRANSACTION LEDGER                                                                  │
│ • Desktop: Double-entry journal table with inline audit history toggle                 │
│ • Mobile: Card-based transaction stream + Bottom FilterSheet + Active filter chips     │
│ • CSV Ingestion: Multi-stage progress bar (Uploading -> Parsing -> Validating)        │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 3. 50/30/20 BUDGETING & CASH ENVELOPES                                                 │
│ • Combined 50/30/20 proportional top bar (Needs | Wants | Savings)                    │
│ • Predictive budget burn meters (0-70% Brand, 70-90% Warning, >100% Expense)           │
│ • Inline envelope adjustment with numerical incrementers ([-] Amount [+])              │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 4. GOALS & MONTE CARLO FIRE SIMULATION                                                 │
│ • Progressive disclosure: Top-level Corpus & % Probability -> Expandable Assumptions   │
│ • Probabilistic framing: Plain-language simulation disclaimer                          │
│ • Debounced Monte Carlo calculations (300-500ms) with stale request aborts             │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 5. ARTHUR AI COPILOT CONSOLE                                                           │
│ • Structured message stream: FACT | CALCULATION | ASSUMPTION | GUARDRAIL               │
│ • Real-time daily AI credit consumption meter (e.g. 18 / 30 Credits Used)              │
│ • Proposal Cards with two-phase commit & 15-second server-backed undo window           │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 6. SYSTEM SETTINGS & DPDP 2025 PRIVACY                                                 │
│ • Mobile view: Clean list navigation (Profile > Banks & Sync > Privacy & DPDP)         │
│ • Purpose-oriented DPDP consent toggles explaining why data is collected               │
│ • 2-Step account erasure flow requiring explicit typing of "DELETE"                    │
│ • ReBIT AA status indicators with timestamped "Last Synced" and "Reconnect" triggers   │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Implementation Roadmap (Sprints 1–10)

```
Sprint 1: UX Foundation (Global Primitives, AsyncState, Toast System, Tokens) . [P0]
Sprint 2: Dashboard Flagship (Wealth Hero, Skeletons, Zero-State Onboarding) .. [P0]
Sprint 3: Ledger & Portfolio (Mobile Cards, FilterSheet, CSV Multi-Step) ...... [P0]
Sprint 4: Goals/FIRE & Budget (Progressive Disclosure, Combined 50/30/20 Bar) .. [P0]
Sprint 5: Arthur Copilot Console (Structured Messages, Quota Meter, Revert) ... [P0]
Sprint 6: Settings, Billing & Onboarding (DPDP Notice, Razorpay Pending, Skip) [P0]
Sprint 7: Global Navigation Polish (Sidebar Persistence, Mobile Drawers) ...... [P1]
Sprint 8: Mobile Viewport Certification (375px, 390px, 430px) ................. [P0]
Sprint 9: Accessibility & Keyboard Navigation (WCAG AAA/AA Contrast Audit) ... [P0]
Sprint 10: Production UX 2.0 Certification (All 12 Screens & 6 Global Modals) . [P0]
```
