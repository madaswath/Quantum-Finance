# PocketFi — Figma Build Prompt

Master prompt for rebuilding the entire PocketFi product in Figma (design system, app
screens, auth, admin, marketing site).

**How to use**

- **Figma Make / Figma AI:** paste Part 0–2 first (design system), then feed one screen
  part per generation. Tools truncate very long prompts.
- **Human designer:** hand over the whole document as the brief.

Source of truth for tokens and copy: `pocketfi_v3/frontend/src/index.css`,
`tailwind.config.js`, `src/routing/routeRegistry.ts`, `src/routing/navigationGroups.ts`,
`src/core/billing/featureMeta.ts`, and the page/component files under `src/`.

---

## PART 0 — PROJECT BRIEF

Design a complete, production-ready UI kit and screen set for **PocketFi**, an Indian
personal-finance "wealth operating system" (₹ INR, en-IN number formatting).
Product tagline in-app: "Calm wealth OS". On auth screens: "financial operating system".

Positioning: a calm, high-clarity wealth terminal — not a playful fintech toy, not a
banking dashboard. Dense but breathable. Dark mode is the DEFAULT theme; light mode is a
first-class second mode.

Product surface:

- A **marketing website** (public, unauthenticated)
- An **authenticated web app** at `/app/*` (responsive: desktop ≥1024px + mobile PWA)
- **Auth flows** (email+password, OTP, SSO via Google/Apple)
- An **admin console** (internal)

Audience: Indian salaried professionals, 25–45, tracking net worth, budgets, goals, and
FIRE (financial independence / retire early).

Deliverables:

1. A Figma **design system** file page with variables, styles, and components
2. **Desktop (1440×1024)** frames for every app screen
3. **Mobile (390×844)** frames for every app screen
4. **Marketing site** frames (desktop 1440 + mobile 390)
5. **Prototype flows** for: onboarding, add transaction, upgrade/paywall, Arthur AI
6. Every screen in **both Dark and Light** modes using Figma variable modes

---

## PART 1 — FIGMA FILE STRUCTURE

Create these Figma pages, in this order, named exactly:

1. `00 · Cover`
2. `01 · Foundations` (color variables, type, spacing, radius, elevation, grids, icons)
3. `02 · Components` (the component library)
4. `03 · App — Desktop`
5. `04 · App — Mobile`
6. `05 · Auth & Onboarding`
7. `06 · Admin`
8. `07 · Marketing Site`
9. `08 · States & Edge Cases` (loading, empty, error, offline, paywall)
10. `09 · Prototypes`

Naming conventions:

- Frames: `Screen / Dashboard / Desktop / Dark`
- Components: `Card / KPI`, `Button / Primary`, `Nav / Sidebar Item`
- Use Auto Layout everywhere. No absolute positioning except overlays/FABs.
- Use component **properties** (boolean/variant/instance-swap/text) instead of duplicating.

---

## PART 2 — DESIGN SYSTEM FOUNDATIONS

### 2.1 Color variables (Figma variable collection: `PocketFi`, modes: `Dark`, `Light`)

Create semantic variables ONLY. Never use raw hex on layers. Group them as below.
Left value = Dark mode, right value = Light mode.

**Surfaces**

- `page`: #09110D / #F6F8F7
- `surface`: #101A15 / #FFFFFF
- `surface-muted`: #17231D / #F0F3F1
- `surface-strong`: #1F2E26 / #E5ECE8
- `surface-elevated`: #101A15 / #FFFFFF
- `surface-overlay`: rgba(0,0,0,0.75) / rgba(19,32,25,0.42)

**Borders**

- `border`: #293A31 / #DDE5E0
- `border-strong`: #3A4F44 / #C8D5CE
- `border-subtle`: #1F2E26 / #EDF2EE

**Text**

- `text`: #F3F7F5 / #132019
- `text-secondary`: #B8C7BE / #53635A
- `text-muted`: #84958B / #7A8981
- `text-disabled`: #5D7267 / #94A39A

**Brand (forest green)**

- `brand`: #3F7658 / #2D5A41
- `brand-hover`: #4D8A68 / #244A35
- `brand-active`: #2D5A41 / #193B2A
- `brand-fg`: #F3F7F5 / #FFFFFF
- `brand-bg`: #1D3D2C / #E4F1E9
- `brand-border`: #2D5A41 / #C9E3D3
- Light-mode brand ramp: 50 #F1F8F4, 100 #E4F1E9, 200 #C9E3D3, 300 #A5CFB7,
  400 #6FA889, 500 #3F7658, 600 #2D5A41, 700 #244A35, 800 #193B2A, 900 #102C20

**Application states** (each has base / fg / bg / border)

- `success`: #34D399 / #047857 · bg #0A2B1D / #ECFDF5 · border #165A3B / #A7F3D0
- `danger`: #FB7185 / #BE123C · bg #3B0D14 / #FFF1F2 · border #881337 / #FECDD3
- `warning`: #FBBF24 / #B45309 · bg #331D08 / #FFFBEB · border #78350F / #FDE68A
- `info`: #38BDF8 / #0369A1 · bg #0C2D3E / #EFF6FF · border #0369A1 / #BAE6FD
- `investment`: #818CF8 / #1D4ED8 · bg #1E1B4B / #EFF6FF · border #3730A3 / #BFDBFE

**AI layer (Arthur)** — a violet accent, visually distinct from brand green

- `ai`: #6D5AE6 / #6D28D9
- `ai-bg`: #24183A / #F5F3FF
- `ai-surface`: #1E1430 / #FAF8FF
- `ai-border`: #4C3570 / #DDD0FF
- `ai-text`: #F3EEFF / #5B21B6

**Financial semantics — CRITICAL RULE**

Money direction uses its own tokens, separate from app state colors.

- `income` (money received): #15803D / #047857 · bg #0A2B1D / #ECFDF5
- `expense` (money spent): #BE123C / #BE123C · bg #3B0D14 / #FFF1F2

Never render an income amount with `success` or an expense with `danger`. A red
"expense" means money spent, not an error.

**Controls** (inputs, selects, toggles, segmented buttons)

- `control-bg`: #111B17 / #FFFFFF
- `control-border`: #2D3D35 / #E1E8E4
- `control-hover-bg`: #18231E / #F2F5F3
- `control-active-bg`: #163A2A / #E4F1E9
- `control-active-border` & `control-active-fg` & `control-focus`: #74C69D / #2D5A41
- `control-focus-ring`: rgba(116,198,157,0.25) / #E4F1E9
- `disabled-bg`: #18231E / #F2F5F3 · `disabled-fg`: #5D7267 / #94A39A

**Charts — a SEPARATE palette. Never use chart colors for UI text.**

- `chart-primary`: #74C69D / #2D5A41
- `chart-secondary`: #52B788 / #6FA889
- `chart-tertiary`: #40916C / #A5CFB7
- `chart-income`: #34D399 / #047857
- `chart-expense`: #FB7185 / #BE123C
- `chart-warning`: #FBBF24 / #B45309
- `chart-ai`: #A78BFA / #6D28D9
- `chart-investment`: #818CF8 / #0369A1
- `chart-transfer`: #38BDF8 / #0369A1
- `chart-neutral`: #91A39A / #94A39B
- `chart-grid`: #212F28 / #EDF2EE · `chart-axis`: #91A39A / #687970
- Chart tooltip: bg #111B17 / #FFFFFF, border #2D3D35 / #E1E8E4, text #F3F7F5 / #102018

### 2.2 Typography

- **Sans: Inter** — all UI text. Enable stylistic sets cv02, cv03, cv04, cv11 if available.
- **Mono: JetBrains Mono** — currency amounts, tabular data, OTP inputs, section eyebrows.

Text styles to create:

| Style | Size / Line / Weight | Use |
|---|---|---|
| `Display` | 40 / 48 / 700 | Marketing hero |
| `H1` | 30 / 38 / 700 | Page titles, marketing sections |
| `H2` | 24 / 32 / 700 | Card group headers |
| `H3` | 18 / 26 / 700 | Card titles |
| `Body L` | 16 / 24 / 400 | Marketing body, form inputs (16px min on mobile — prevents iOS zoom) |
| `Body` | 14 / 20 / 400 | App default |
| `Body S` | 13 / 18 / 400 | Secondary |
| `Caption` | 12 / 16 / 500 | Helper text, table meta |
| `Micro` | 11 / 14 / 600 | Chips, badges, nav labels |
| `Nano` | 10 / 12 / 700 | Bottom-nav labels, plan badges |
| `Section Label` | 11 / 14 / 700, **Mono**, uppercase, letter-spacing 0.06em, color `text-muted` | Eyebrow above card groups |
| `Amount L` | 28 / 34 / 700, **Mono**, tabular figures | Hero net worth |
| `Amount` | 18 / 24 / 700, **Mono**, tabular | KPI values |
| `Amount S` | 14 / 20 / 600, **Mono**, tabular | Table/row amounts |

### 2.3 Spacing, radius, elevation

- Spacing scale (use as Figma number variables): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80
- Radius: `sm` 8, `md` 12, `lg` 16, `xl` 20, `2xl` 24 (cards use 12–24; pills fully rounded)
- Shadows:
  - `shadow-card`: Dark `0 1 3 rgba(0,0,0,0.40)` / Light `0 4 16 rgba(16,32,24,0.06)`
  - `shadow-elevated`: Dark `0 8 32 rgba(0,0,0,0.60)` / Light `0 10 30 rgba(16,32,24,0.08)`
  - `shadow-modal`: Dark `0 20 60 rgba(0,0,0,0.70)` / Light `0 20 60 rgba(16,32,24,0.14)`
- Dark mode expresses elevation mainly through **border + subtle surface shift**, not big
  shadows. Light mode uses soft shadows and pure-white cards on a #F6F8F7 canvas.

### 2.4 Grids & breakpoints

- Desktop frame: **1440×1024**. Sidebar 240px (collapsed 72px), content max-width 1280,
  12-column grid, 24px gutters, 24–32px page padding.
- Tablet: 768–1023 — sidebar hidden, mobile bottom nav appears.
- Mobile frame: **390×844**. Single column, 16px page padding, 4-column grid.
- The breakpoint where desktop chrome appears is **1024px (`lg`)**.

### 2.5 Icons & imagery

- Icon set: **Lucide**, 1.5–2px stroke. Sizes 16 / 20 / 24.
- Key icons: LayoutDashboard (Home), ArrowUpDown (Ledger), PieChart (Portfolio),
  Sliders (Budget), Target (Goals), Sparkles (Arthur), BookOpen (Learning),
  Settings, ShieldCheck (Admin), Crown (upgrade), Lock (gated), Flame (streak),
  Trophy (level), Bot (Arthur avatar), Plus (FAB).
- No stock photography in the app. Marketing site may use abstract gradient/mesh art only.
- Logo: wordmark "PocketFi" + a gradient mark. Design a simple geometric mark (a pocket /
  upward arc) in brand green with a subtle gradient; provide `Full`, `Mark only`, and
  `With tagline` variants.

### 2.6 Motion

Keep it restrained: 150–250ms, ease-out. Sidebar collapse 300ms. Bottom sheets slide up
with a spring feel. No bouncing, no confetti except a single subtle XP claim animation.

### 2.7 Accessibility (non-negotiable)

- Body text contrast ≥ 4.5:1; large text/icons ≥ 3:1 — verify in BOTH modes.
- Minimum touch target 44×44px; list rows on mobile 48px.
- Visible focus ring on every interactive element (`control-focus-ring`, 3px).
- Never encode meaning in color alone: pair income/expense color with a +/− sign and label.
- Mobile form inputs at 16px font size.
- Respect iOS safe areas: bottom nav and sheets add `env(safe-area-inset-bottom)` padding.

---

## PART 3 — COMPONENT LIBRARY (page `02 · Components`)

Build each with variants + component properties. State matrix for every interactive
component: `Default · Hover · Active/Pressed · Focus · Disabled · Loading`.

**Foundations**

1. `Button` — variants: Primary (brand fill), Secondary (outline), Tertiary (ghost/text),
   Destructive. Sizes: sm 32 / md 40 / lg 48. Props: leading icon, trailing icon, loading.
2. `Icon Button` — 32/40/44, ghost + outline.
3. `Input` — text, password (eye toggle), number/currency (₹ prefix, mono), date, textarea.
   States incl. error with message, helper text, required asterisk.
4. `Select` / `Dropdown`, `Checkbox`, `Radio`, `Toggle`, `Segmented control`.
5. `OTP input` — 6 boxes, mono, extra-bold, letter-spaced, brand-tinted border.
6. `Chip / Pill` — filter chip (selected/unselected/dismissible), status pill
   (Income / Exp. / Transfer), plan badge (Free / Premium / Pro / Founding Member).
7. `Badge` — count badge, "Best Value", "20% off", "ADMIN".
8. `Progress bar` — linear (brand / warning / danger), segmented (50/30/20), circular ring.
9. `Avatar` — user initials, Arthur bot avatar (ai-tinted).
10. `Tooltip`, `Divider`, `Skeleton` (line, card, chart).

**Containers**

11. `Card` — props: padding (16/20/24), elevated (bool), radius, header slot (title +
    section label + right action), footer slot.
12. `Glass Card` — radius 24, padding 24, used for auth screens over a soft brand glow.
13. `Section` — Section Label eyebrow + title + optional right-aligned text link (e.g.
    "View portfolio →").
14. `Table` — header row (Micro, uppercase, `text-muted`), zebra-free rows with
    `border-subtle` dividers, right-aligned mono amounts, row hover, pagination footer
    ("Page X of Y", "Per Page: 5/10/25", Prev/Next).
15. `Modal` — sm 480 / md 640 / lg 800; header with title + close, scrollable body,
    right-aligned footer actions. Max height 90dvh with internal scroll.
16. `Bottom Sheet` (mobile) — drag handle, title, description, scrollable body, sticky
    footer. **Same component becomes a centered Modal at ≥1024px.**
17. `Toast` — success / error / warning / info / pending; title + message + action + dismiss;
    stacks top-right.
18. `Confirm Dialog` — destructive variant with typed-keyword confirmation (e.g. type
    "DELETE").

**App chrome**

19. `Sidebar` (desktop) — 240px expanded / 72px collapsed. Logo + tagline "Calm wealth OS".
    Grouped nav with Section Label group headers:
    - **Overview**: Home
    - **Money**: Ledger, Portfolio
    - **Plan**: Budget, Goals
    - **Intelligence**: Arthur, Learning
    - **More**: Settings, Admin (admin only)

    Nav item states: default / hover / active (brand-bg fill + brand icon + left accent).
    Gated items show a small warning-colored Lock. Footer = plan card ("Free" → "Upgrade").
20. `Top Bar` — left: sidebar toggle (desktop) or logo mark (mobile); center: search field
    "Search anything…" with `⌘K` hint (desktop only); right: engagement icons (Trophy with
    level badge, Flame with streak badge), theme toggle (desktop only), notification bell
    with dot, profile menu.
21. `Notifications panel` — desktop dropdown / mobile bottom sheet. Sections:
    "One thing to know" (Arthur insight, ai-tinted, with "Explore insight"),
    "Profile missions", "System alerts". Empty: "No system alerts".
22. `Profile menu` — name, email, "Authenticated" line, ADMIN/USER chip, "Sign out".
23. `Mobile Bottom Nav` — 5 slots, height 52px + safe area: **Home · Ledger · [Add FAB] ·
    Goals · More**. Center Add is a 44px circular brand-filled button with a Plus.
    "More" opens a sheet listing Portfolio, Budget, Arthur, Learning, Analytics, Settings,
    Admin.
24. `Sub-nav shell` — desktop: a left rail of section tabs (fixed ~200px, does not stretch
    with content) with active chevron; mobile: a horizontally scrolling chip bar.
    Used by Portfolio, Settings, and Admin.
25. `Quick Actions FAB` (desktop, bottom-right column) — expands to: "Add Transaction",
    "Import CSV", "Parse SMS", "Add Account", "Quick Goal". Rotates to X when open.
26. `Mutation Sheet` (mobile) — title "Add to money"; group **Record**: Expense, Income,
    Transfer, Account; group **Import**: CSV, SMS.
27. `Command Palette` — dialog titled "Search PocketFi", hint
    `Try "ledger", "goals", or "add expense"`; sections "Recent" and "Actions"; empty
    "No matches."

**Domain components**

28. `KPI Card` — Section Label title, `Amount` value, optional delta (+/− with income/
    expense color), optional footnote row (e.g. "Assets · Liabilities"), optional
    **Locked** variant (Lock icon, blurred/omitted value, "Unlock score" link).
29. `Money` text — mono, tabular, ₹ prefix, en-IN grouping (₹12,34,567), color by direction,
    compact variant (₹12.3L / ₹1.2Cr).
30. `50/30/20 Bar` — three proportional segments labeled "50% Needs", "30% Wants",
    "20% Savings" with ₹ amounts beneath.
31. `Goal Card` — title, "Target {year} · {n}y left", progress bar with %, current →
    inflation-adjusted target, optional gated "Required Monthly SIP" row.
32. `Transaction Row` — desktop table row and mobile card variant (category · account,
    merchant/note, right-aligned amount, direction pill; transfers render "A → B").
33. `Account Row` — name, type badge, asset/liability tag, balance, "As of {date}".
34. `Chart shells` — Bar (grouped income vs expense), Composed (bars + net-savings line),
    Donut with legend, Stacked area (category trajectory), Monte Carlo band chart
    (shaded p10–p90 band + median line). Each with title, subtitle, legend, chip stats,
    empty state, and loading skeleton.
35. `Premium Gate` — Lock icon, title, benefit paragraph, optional price hint, CTA button.
    Layouts: `section` (replaces a whole block), `inline` (replaces one control),
    `default` (card).
36. `Usage Meter` — label + "{used}/{limit}" + bar. Labels used: Accounts, Goals, Arthur,
    CSV imports. Hidden when unlimited.
37. `Arthur message` — user bubble vs Arthur bubble (ai-surface, ai-border). Arthur
    supports **structured blocks** labeled `Fact`, `Calculation`, `Assumption`,
    `Guardrail` — each a small labeled block with its own tint.
38. `Arthur proposal review` — two-step: (1) summary with "Change:", "To:", "Reason:" +
    [Cancel] [Review & apply]; (2) side-by-side "Current" vs "Proposed" + [Back]
    [Confirm change].
39. `Empty State` — icon tile, title, description, primary + secondary action.
40. `Error State` — title, message, "Try again".
41. `Streak / Level popovers` — "Your level" (XP ring + progress) and "Streak & credits"
    (flame, day count, credit points, "Open Learning").

---

## PART 4 — APP SCREENS (Desktop + Mobile, Dark + Light)

Global shell: Sidebar (desktop) + Top Bar; mobile = Top Bar + Bottom Nav. Content is
vertically stacked cards with 16–24px gaps, grouped under Section Label eyebrows.

### 4.1 Home / Overview — `/app/overview`

Desktop, top to bottom:

1. **Greeting header (in-page, not top bar)**: "Good morning" / "Good afternoon" /
   "Good evening" + first name (H1). Lead line: "Here's what changed with your money this
   month." (or "Add transactions to see how your money is moving.")
2. **Time filter chips**: `This Month · Last Month · 3M · 6M · 12M · YTD` (YTD default)
3. **KPI row** — 4 across on desktop, 2×2 on mobile:
   - **Net worth** (hero, large mono; footer shows Assets · Liabilities on one line)
   - **Income** · **Expenses** · **Financial score** ("{score}/100", grade hint
     "Pending data"). Free users see the **Locked** variant: "Financial score",
     "Unlock score", "PocketFi health metric".
4. **Section "Your financial health"** (only when income > 0): the 50/30/20 bar plus a
   note — "You're saving X% more than your 20% target." / "You're X% below your 20%
   savings target." and a tertiary link "Budget details →".
5. **Two-column grid**:
   - **Portfolio** card with collapsible **Assets** and **Liabilities** account lists.
     Empty: "No asset accounts yet…" / "No liabilities yet…". Link "View portfolio →".
   - **Goal progress** — up to 2 goals. Empty: "Create a goal to track what you're
     building toward." Link "All goals →".
6. **Section "Category breakdown"** — two donuts side by side: **Expenses** ("By
   category") and **Income** ("By category"). Empty: "No expense data" / "No income data".
7. **Section "Trends"**:
   - Composed chart: "Monthly Trend • Income vs Expenses", subtitle "Bars show cash flow;
     line tracks net savings each month", with chips `{income} in`, `{expenses} out`,
     `{net} net`.
   - **Premium-gated** stacked area: "Monthly Spending by Category • Trajectory" (top 6
     categories). Free users see a section-level Premium Gate: "Full PocketFi Score
     breakdown" / "Unlock the complete 5-dimension score breakdown…" / CTA "Upgrade to
     Wealth".
8. Optional **Engagement hub** card: "Welcome back", streak + level chips, dual XP/credit
   progress, "Profile missions", "Today's quest".

Empty/onboarding variant of this screen: time filters + hero
"Your wealth starts here" / "Connect your first account to see your complete financial
picture — net worth, cash flow, and personalized insights." with [Connect account]
[Add manually].
Loading: "Loading your dashboard…". Error: "Could not load dashboard data." + retry.

Mobile: same order, single column, KPIs 2×2, donuts stacked, charts full-bleed within card.

### 4.2 Ledger — `/app/ledger`

Desktop:

- Summary row, 3 cards: "{Month} Total Income" (+₹, income color), "{Month} Total Expense"
  (−₹, expense color), "{Month} Net Cash Flow".
- Table card. Toolbar: "Showing transactions for" + `{Month} {Year}` with ‹ › steppers;
  "Per Page: 5/10/25"; "Page X of Y".
- Columns: **Period · Accounts (filter) · Category (filter) · Subcategory · Note ·
  Income/Expense (filter: All Directions / Income / Expense / Transfer) · Amount (INR)**.
- Row pills: Income / Exp. / Transfer; transfers show "A → B".
- Empty: "No transactions found for {Month} {Year}. Use the + menu to add, import CSV, or
  parse SMS."
- There is **no import button on the page** — all mutations come from the FAB (desktop) or
  the Add sheet (mobile).

Modals: **"Record New Transaction"** (tabs Expense / Income / Transfer; [Cancel]
[Save Record]); **"Modify Transaction Entry"** ([Delete] [Save Changes]); **"Instant Bank
SMS Alert Parser"** ([Parse & Pre-fill Transaction]); **"CSV Account Conflict Resolution
Wizard"** ([Skip duplicate transactions] [Commit N Transactions]).

Mobile: 3-up Income / Expense / Net Flow; month picker + "Filters" button with count badge;
dismissible active-filter chips; chip bar `All · Income · Expense · Transfer`; section
"Transactions" with day headers (TODAY / YESTERDAY / date) and card rows; pagination
[Previous] "Page X / Y" [Next]. Filter sheet titled "Filters" with "All categories" /
"All accounts". Empty: "No transactions yet" + "Tap Add below to add, import CSV, or parse
SMS for {month}".

### 4.3 Portfolio — `/app/assets`

- KPI row (3): "Total Assets (Holdings + Accounts)", "Total Liabilities & Debt",
  "Consolidated Net Worth".
- **Premium section "Allocation" / "Asset allocation & rebalancing"**: donut + legend
  (Equity, Debt, Real Estate, Commodities, Cash & Savings); a **Target vs Actual** table
  (Category · Actual · Cur Val · Target · Tgt Val · Gap · Action → "Add ₹…", "Reduce ₹…",
  "Balanced"); insight cards ("No Real Estate & Commodities", "Trim Cash & Savings",
  "Boost Equity", "Next Investment"). Locked state: "Advanced portfolio analytics" /
  "See allocation, risk, and long-term insights" / "Upgrade to Wealth".
- **Sub-nav tabs**: "Assets & Holdings ({n})" · "Liabilities & Debt ({n})" ·
  "Accounts & Cash ({n})".
  - Assets table: Asset Name · Asset Class / Subcategory · Invested Capital · Interest /
    Rate · Current Value · Unrealized P&L · Allocation %
  - Liabilities table: Liability Name · Loan Type · Original Principal · Interest & EMI ·
    Outstanding Amount · Repayment Progress Bar
  - Accounts tab: header "Integrated Bank Accounts & Wallets", primary "Add Asset /
    Liability", columns Account Name · Account Type · Asset / Liability · Opening Balance ·
    Balance As Of · Current Ledger Balance · Actions
- Empty: "No assets recorded. Click \"+ Add Asset / Liability\" to open the 2-Step Wizard."
- Optional re-auth banner above the hero: bank connection needs re-linking.
- Mobile: Net Worth hero + Assets / Debt; chip bar `Assets · Debt · Accounts`; full-width
  "Add {asset|liability|account}"; list cards; "+N more on desktop" when >12 rows.

### 4.4 Budget — `/app/budget`

- "50 / 30 / 20 Framework Allocation" card with "Monthly Inflow: ₹…" and the proportional bar.
- Three pool cards: **Need (50%)** · **Want (30%)** · **Invest (20% surplus)** with
  allocated / SIP copy.
- "Budget Allocations" header with [Auto-Allocate] (premium) and [Add Budget Limit].
  Free users get an inline gate: "Auto-Allocate is a Wealth feature" / "Apply the 50/30/20
  rule instantly" / "Upgrade to Wealth".
- Free hint line: "Free plan: {n}/7 main categories · up to 3 sub-caps per category".
- Expandable category rows: pool badge, spent vs allocated bar, warning badges
  "₹… over budget" (danger) and "Near limit ({pct}%)" (warning), sub-rows with
  "Set Sub-Cap" / "Edit Sub-Cap".
- Empty: "No budgets created yet. Click \"+ Add Budget Limit\" or \"Auto-Allocate\" above
  to begin."
- Modal: "Add Category / Subcategory Budget Limit" → [Save Budget Limit].
- Mobile: same blocks stacked; section "Categories"; empty "No budgets yet" / "Add caps or
  auto-allocate" / "+ Add cap".

### 4.5 Goals & FIRE — `/app/goals`

- **FIRE card**: "FIRE target" — "Retire at {age} · {readiness}% ready". Inputs: Your age,
  Monthly inflow (settings), Monthly expense, Retire at age.
- Three metrics: "Standard FIRE Target Corpus (25x)" · "Current Portfolio Assets" ·
  "Timeline to FIRE" ("{n} Years"). Then "FIRE Progress (Current Assets vs. Target Corpus)"
  with "{pct}% Achieved".
- **Monte Carlo FIRE Check** (collapsible; collapsed badge "{n}% on track"):
  - Free → section gate: "Monte Carlo FIRE is a Wealth feature" / "Model your path to
    financial independence" / "Upgrade to Wealth".
  - Premium → "How the calculation works"; "Your plan"; risk segmented control
    `Conservative · Balanced · Aggressive`; [Recalculate]; a big
    "Chance of reaching FIRE on time" percentage; chart "Portfolio over time" (percentile
    band + median line); three outcome cards "Conservative case" / "Most likely case" /
    "Optimistic case"; "Quick what-if checks" chips: "+₹10K/month savings", "Retire 2 years
    later", "Spend 10% less"; and an ai-tinted "Arthur's take" block.
- **Investment category allocation** (collapsible, badge "₹…/mo") — gated:
  "Investment allocations are a Wealth feature"; cards per type (Equity & Direct Stocks,
  Mutual Funds, Debt, Gold) with Target / Set / Gap.
- **"Your Financial Goals"** — subtitle "Track current progress & inflated future targets.
  Required monthly SIPs are a Wealth feature." [Add Goal] (gated at 2 goals free:
  "You've reached your goal limit"). Goal cards hide "Required Monthly SIP" behind a gate.
- Empty: "No goals created yet. Click \"+ Add Goal\" above to create your first goal."
- Modals: "Create New Financial Goal" / "Modify Goal Details" → [Save Goal].
- Mobile: compact FIRE block (target ₹, portfolio %, timeline bar, Age / Retire at /
  Inflow / Expense, "Surplus …/mo") then Goals; **no Monte Carlo panel on mobile**.

### 4.6 Arthur AI — `/app/arthur`

- Top: Arthur credits meter — "Arthur credits today", "{used} / {limit}", warnings
  "Arthur usage is getting close to today's limit." / "Daily credits exhausted."
  (hidden for premium).
- Chat card: message list with 32px avatars (user = brand, Arthur = ai). Arthur's seed
  message: "Hello! I am Arthur. Ask me about budgets, goals, net worth, or spending — I
  only use your logged-in profile data."
- Thinking state: "Arthur is reviewing your profile…" with a pulsing Sparkles icon.
- Sticky composer: "Ask Arthur about your money…" + send icon button.
- Footer disclaimer (Caption, `text-muted`): "Guardrail: Arthur provides educational
  guidance from your PocketFi profile only — not legal, tax, or investment advice. Arthur
  does not execute transactions without your confirmation."
- Design the **structured answer** layout: labeled Fact / Calculation / Assumption /
  Guardrail blocks.
- Design the **floating Arthur widget**: FAB bottom-right; panel max 420×520 with header
  "Arthur AI Advisor", badge "GROQ · YOUR DATA ONLY", subtitle "{name} · Inflow ₹{x}/mo",
  free-tier quota strip, suggestion chips ("Analyze my monthly surplus and investment
  plan", "How close am I to my Standard FIRE target?", "Review my budget vs actual
  spending", "Suggest tax-saving optimizations"), and a locked state: "Monthly Arthur limit
  reached — upgrade for 100+ chats".
- Mobile: widget becomes near-full-width; page composer sits above the bottom nav.

### 4.7 Learning — `/app/learning`

- Header: "Financial Learning" / "Micro-lessons and interactive trivia — earn XP as you go".
- Horizontally scrolling lesson tabs ("50/30/20 Cash Framework", "Monte Carlo & FIRE",
  "Index Investing").
- Two-column: lesson card (category + difficulty chips, "+{xp} XP", body, disclaimer) and
  "Knowledge check" with numbered questions and option buttons.
- Result states: "Passed — {score}% (+{xp} XP)" / "Score: {score}%. Review the lesson and
  try again." Footer hint "Pass with 50%+ to claim XP" + [Submit answers].
- Footer note: "Completed lessons sync to your XP progress automatically."
- Also design: **Daily check-in modal** (mobile = bottom sheet) — "Daily check-in",
  "{n}-day streak", "Today's financial tip", "Daily trivia" + options, [Submit answer],
  feedback "Correct!" / "Not quite.", a Plans grid (Free/Premium/Pro with [Upgrade] /
  [Go Pro]), and [Continue to PocketFi]. Plus **Weekly Money Date Recap** modal
  ("Total Inflow", "Expenses", "Savings Rate", "Weekly Highlights & Observations",
  "Completing awards +50 XP", [Mark Reviewed (+50 XP)]).

### 4.8 Settings — `/app/settings`

Sub-nav shell with 8 tabs (desktop label / mobile label):
Profile & Inflow / Profile · Privacy & Consent / Privacy · PocketFi Wealth / Wealth ·
Theme & Appearance / Theme · Recurring Entries / Recurring · Custom Categories /
Categories · Exempt Rules / Rules · Feedback & Support / Support.

- **Profile**: "Personal Profile & Monthly Take-Home Salary Inflow" — Full Name, Email
  Address (Readonly), Date of Birth, Occupation / Profession, Organisation / Company,
  "Monthly Take-Home Salary (₹ Inflow) *". Actions [Export JSON] (quota-gated),
  [Save Profile]. Danger zone: "Account Security & Danger Zone" with [Suspend Account] and
  [Delete Account & Reset Data] → confirm dialogs ("Permanently Delete Account", type
  "DELETE").
- **Privacy**: "Privacy & Consent (DPDP)" with toggles "Personalized insights" and
  "Arthur AI profile context".
- **Wealth**: plan chip (Free / PocketFi Premium / PocketFi Pro / Founding Member);
  sub-tabs Overview · Plans & Promo (free) or Overview · Subscription · Change Plan (paid);
  usage meters (Accounts, Goals, Arthur, CSV imports); plan sections "Premium plans",
  "Founding member", "Pro plans"; promo field "Promo code (e.g. pocketfi100)" +
  [Apply Promo]; note "Secure checkout powered by Razorpay…"; subscription management with
  [Keep plan] / [Cancel plan].
- **Appearance**: "Theme & Interface Density" — appearance tiles Light / Dark / System;
  density Cozy Fit / Compact Fit. Show real mini-previews in the tiles.
- **Recurring**: form (Title, Amount (₹), Type: Expense (Debit) / Income (Credit), account,
  Next Due Date) + [Add Entry]; empty "No recurring entries yet."
- **Categories**: custom category creator + "System Categories" taxonomy editors; empty
  "No custom categories yet."
- **Rules**: "Budget Exemption Rules" — "Exempt Expense from Budget Cap" / "Exempt Income
  from Inflow Rule" + [Add Exemption]; empty "No exemption rules yet."
- **Support**: ticket form (Subject / Topic *, category: General Inquiry / Bug Report /
  Feature Request / Budgeting & FIRE Support) + [Submit Support Ticket]; "Your Support
  Tickets" list with Replied / Open statuses; empty "No support tickets yet."

### 4.9 Billing result — `/app/billing/{success|failure|pending}`

Single centered card, four states: "Confirming payment…", "Payment successful",
"Payment processing…", "Payment not completed". Buttons: [Return to Dashboard],
[Refresh status], [Open Settings] / [Retry payment].

### 4.10 Upgrade & paywall

- **Upgrade modal** — title "Upgrade your PocketFi plan", subtitle "Free · Premium · Pro —
  pick the intelligence level you need." Three benefit columns (Free / Premium / Pro), then
  a plan tile grid, then [Maybe later] [Upgrade to Premium|Pro].

  Plans: Premium Monthly ₹99/mo · Premium Quarterly ₹299/qtr · Premium Half-year ₹499/6 mo ·
  **Premium Yearly ₹899/yr (badge "Best Value")** · Pro Monthly ₹199/mo · Pro Quarterly
  ₹499/qtr · Pro Half-year ₹899/6 mo · **Pro Yearly ₹1,199/yr (badge "20% off")**.

  Premium benefits: "Unlimited accounts & goals", "Unlimited CSV imports & exports",
  "100 Arthur AI credits / month", "Advanced health score & insights", "Monte Carlo FIRE
  simulations", "Investment category allocation planner", "Monthly financial review".

  Pro benefits: "Everything in Premium", "500 Arthur AI credits / month", "AI scenario
  planning & what-if reviews", "Priority structured Arthur responses", "Learning center +
  daily trivia XP".

  **Mobile: this modal is a bottom sheet with safe-area padding and internal scroll — it
  must never overlap the bottom nav or get clipped.**
- **Feature paywall modal** — feature-specific title/subtitle, a Free vs Wealth comparison
  (e.g. "8 accounts" vs "Unlimited accounts"), [Maybe later] [View plans] + CTA; footer
  "Secure payments powered by Razorpay · Your data stays private".
- Free-plan limits to reflect in comparisons: 8 accounts · 2 goals · 5 Arthur chats/month ·
  1 CSV import/month · 1 export/month · 7 budget categories with 3 sub-caps each.

---

## PART 5 — AUTH & ONBOARDING (page `05`)

A centered Glass Card on the page canvas with a soft brand-green radial glow behind it.
Logo above with tagline "financial operating system". Trust line at the bottom:
"End-to-End Encrypted Session · Support: support@pocketfi.in".

Five modes, each its own frame (desktop + mobile, dark + light):

1. **Sign in** — "Sign in to PocketFi"; SSO buttons [Continue with Google]
   [Continue with Apple]; divider "Or login with credentials"; fields "Username or Email
   Address *", "Password *"; "Forgot password?"; [Sign In] / "Authenticating...".
2. **Sign up** — "Create Your Account"; Username *, Email, Password, Confirm Password;
   [Send OTP Verification Email]. Footer toggle: "Already have an account? Sign In".
3. **OTP** — titles vary: "Verify Your Email (OTP)" / "Account Reactivation (OTP)" /
   "Verify Reset Code". Label "6-Digit Verification Code (OTP) *", placeholder "e.g.
   482910"; [Verify OTP & Activate Account]; a secondary **[Resend verification code]** that
   shows a live cooldown "Resend code in {n}s" (30s); "← Back to Sign In".
4. **Forgot password** — "Forgot Password"; email; [Send Password Reset OTP].
5. **Reset password** — "Reset Password"; OTP + New Password + Re-enter Password;
   [Reset Password & Sign In].

Also design:

- **SSO callback screen** — logo + spinner with progressive status text ("Signing you in…",
  "Verifying your secure session…", "Activating session…", "Linking your PocketFi
  account…") and a sub-line "Verifying your secure session with PocketFi." Timeout state:
  "This is taking longer than expected" + [Try again] + "Return to login".
- **Error/lockout states**: inline danger banner for "Invalid email address or password."
  and "Too many failed sign-in attempts. Try again in about 5 minute(s)."; OTP errors
  "Verification code has expired. Please request a new code."
- **Onboarding wizard** — full-screen modal (max 800 wide), 4 steps with a progress bar and
  "Skip for now":
  1. "Personal & Financial Profile" — goal tiles **Home · FIRE · Safety · Wealth**,
     demographics, income → [Continue]
  2. "Connect Your Money" — manual / CSV tabs, assets & liabilities → [Continue to Tour]
  3. "Your Financial Snapshot" — generated summary
  4. "Interactive App Tour" — carousel ("Welcome to PocketFi", "Executive Dashboard", …,
     "Arthur AI Assistant") → [Get Started & Open Dashboard]

All auth inputs use **16px** font on mobile.

---

## PART 6 — ADMIN CONSOLE (page `06`) — `/app/admin`

Sub-nav shell, 4 tabs: "Billing & P&L" (mobile "Billing") · "Payments" · "Users & plans"
(mobile "Users") · "Support".

- **Billing & P&L**: KPI cards "Total Revenue", "MRR / ARR", "AI Token Cost",
  "Gross Profit", "Premium Users", "Captured Payments", "Gateway Fees (est.)"; a
  "Global Custom Pricing" editor (Wealth Monthly, etc.) with [Save Global Pricing]; an
  ai-tinted "Arthur Ops — Company Performance" insight block.
- **Payments**: table — User · Plan · Amount · Status · Provider · Paid At; empty
  "No payment records yet."; [Prev] [Next].
- **Users & plans**: a simple table with a plan select per row and actions [Apply plan],
  "7-day trial", "Set free", "Custom price", "Reset data", "Delete". Keep it deliberately
  plain — dense rows, no cards.
- **Support**: KPI cards "Registered users", "Tickets raised", "Open queries", "Replied";
  a "System health" block; ticket table (desktop) / cards (mobile); reply modal
  "Reply to {email}" with "Admin reply *" + [Send reply]; empty "No user support tickets
  raised yet."; destructive modal "Reset all user data" + [Confirm reset].

Admin styling: same tokens, but visually calmer — no gradients, no engagement elements.

---

## PART 7 — MARKETING WEBSITE (page `07`)

Header nav: **Product · Pricing · Security · About · FAQ · Contact**, plus [Sign In] and a
primary CTA **[Start Using PocketFi]**. Mobile: horizontally scrolling pill nav.
Footer columns: Product (Features, Pricing, FAQ) · Trust (Security, Privacy) ·
Company (About, Contact) · Legal (Terms, Privacy, Refund, Cancellation) + © PocketFi.

Pages to design (desktop + mobile, both modes):

1. **Home** — hero eyebrow "PocketFi", headline **"Your money, clearly understood."**,
   CTAs [Start Using PocketFi] [Explore Features]; a financial-picture KPI showcase;
   pillars **Track · Budget · Plan · Understand · Learn · Ask Arthur**; a 5-step
   "How PocketFi works"; "Built around trust."; a PWA/install section; a pricing teaser
   (Free / Premium / Pro); an FAQ teaser; and a final CTA band
   "Take control of your financial picture."
2. **Features** — grouped: Financial Overview · Money Management · Budgeting ·
   Goals & Planning · Wealth · Intelligence & Learning; closing "Ready to get started?"
3. **Pricing** — plan cards (with the exact prices from Part 4.10), a
   "Feature comparison" table (horizontally scrollable on mobile), and
   "Billing & policies".
4. **Security** — six approach blocks + policy links.
5. **About** — "The problem", "The PocketFi approach", philosophy list,
   "What PocketFi is / isn't".
6. **Contact** — "General support" / "Billing support" cards + form (Name, Email, Category,
   Subject, Message, [Send Message]).
7. **FAQ** — accordion sections: General · Accounts & data · Budgeting & planning ·
   Arthur · Subscription · Privacy & security.
8. **Legal** — Terms, Privacy, Refund Policy, Cancellation Policy (numbered sections).
9. **404** — "We couldn't find that page."
10. **Offline banner** — "You're offline…" + [Try Again].

The marketing site should feel like the app's calmer, more spacious sibling: same tokens,
larger type, more whitespace, no dense tables except pricing comparison.

---

## PART 8 — STATES, EDGE CASES, PROTOTYPES

### 8.1 Build an explicit state set for each major screen (page `08`)

- **Loading** — skeletons that match the real layout (never a centered spinner for a full
  page), plus the specific copy where it exists ("Loading your dashboard…",
  "Loading portfolio…").
- **Empty / first-run** — every empty string quoted in Part 4.
- **Error** — inline card with message + "Try again".
- **Paywall / locked** — the three Premium Gate layouts applied in context.
- **Offline** — a top banner (PWA).
- **Long values** — design ₹1,23,45,678 and a 40-character goal name without breaking layout.
- **Dense data** — a ledger table with 25 rows, a portfolio with 12 accounts.

### 8.2 Prototype these flows (page `09`)

1. **New user**: Marketing Home → Sign up → OTP (incl. resend cooldown) → Onboarding 4
   steps → Dashboard empty → Connect account → Dashboard populated
2. **Add a transaction**: Mobile Home → bottom-nav Add → Mutation sheet → Expense form →
   Toast → Ledger updated
3. **Paywall**: Goals → Monte Carlo locked → Upgrade modal → plan select → checkout →
   Billing success → Goals unlocked
4. **Arthur**: Dashboard → Arthur FAB → ask a question → structured answer → proposal →
   Review & apply → Confirm change → Toast
5. **Theme switch**: Settings → Appearance → Light → whole app re-renders in Light mode

---

## PART 9 — RULES, CONSTRAINTS, ACCEPTANCE

Hard rules:

1. **Dark mode is the default.** Design dark first, then verify light.
2. **Never** use a raw hex on a layer; only semantic variables.
3. Income is `income` green, expense is `expense` red — never the success/danger state
   tokens. These are different variables on purpose.
4. Chart colors never appear as text colors.
5. All money is JetBrains Mono with tabular figures and ₹ + en-IN grouping.
6. Mobile inputs ≥16px; touch targets ≥44px; list rows ≥48px.
7. Every gated feature shows what the user gets, not just a lock: title + benefit + CTA.
8. The Arthur/AI layer is always violet-tinted and visually separate from brand green so
   users can tell "AI said this" from "your data says this".
9. Mobile modals are bottom sheets with safe-area padding and internal scroll; they must
   never be clipped or overlap the bottom nav.
10. Sub-nav rails are fixed-width and do not stretch with content.

Acceptance checklist — the file is done when:

- [ ] Every route in the app (Overview, Ledger, Portfolio, Budget, Goals, Arthur, Learning,
      Settings, Admin, Billing results, Login, Signup, SSO callback) exists as a desktop AND
      a mobile frame, in dark AND light
- [ ] All 41 components exist with full state matrices and component properties
- [ ] All colors come from the `PocketFi` variable collection with working Dark/Light modes
- [ ] Contrast verified in both modes
- [ ] The 5 prototype flows are clickable end to end
- [ ] Every empty, loading, error, and paywall state has a frame
- [ ] The marketing site is complete with header/footer nav matching the link list
