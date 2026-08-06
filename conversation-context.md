# PocketFi (Quantum-Finance) — Conversation Context

**Last updated:** 2026-08-06  
**Branch:** `feature/local-dev`  
**Product:** PocketFi — AI-native Financial Operating System (Angular + FastAPI + PostgreSQL/Supabase + Arthur AI)

---

## Mission

PocketFi is an **AI-Native Personal Financial Operating System**.

Every implementation decision must improve:

1. **What is happening?**
2. **Why does it matter?**
3. **What should I do next?**

**Goal:** Users understand their financial life within 60 seconds.

**Constraints:** No architectural rewrites. No new frameworks, state management, routing, or backend architecture. UX elevation only.

---

## Development Guidelines (authoritative)

| Source doc | Cursor rule | Applied |
|------------|-------------|---------|
| `docs/ai/AI_ENGINEERING_CHARTER.md` | `.cursor/rules/00-engineering-charter.mdc` | Every session |
| `docs/ai/AI_CODING_STANDARDS.md` | `.cursor/rules/01-coding-standards.mdc` | Every session |
| `docs/ai/DEFINITION_OF_DONE.md` | `.cursor/rules/02-definition-of-done.mdc` | Every session |
| `docs/ai/CURSOR_SYSTEM_PROMPT.md` | `.cursor/rules/03-implementation-engineer.mdc` | Every session |
| `docs/ai/GEMINI_SYSTEM_PROMPT.md` | `.cursor/rules/04-product-architect.mdc` | Every session |
| Frontend | `.cursor/rules/10-frontend-workspace.mdc` | When editing `frontend/**` |
| Backend | `.cursor/rules/11-backend-layers.mdc` | When editing `backend/**` |

### Layer stack (implementation order)

```text
Core → Shared → Experience → Workspace → Feature → Component
```

### Architecture Freeze v1.0

**Do not add** unless explicitly requested:

- New `core/` services, repositories, buses, stores, or widget-engine abstractions
- New experience primitives (extend existing `PageShell` contract)
- Backend repositories / services / buses

**Do add** when building product:

- `workspaces/{name}/` orchestrators implementing `WorkspaceContext`
- `features/{name}/` domain components and pages
- `shared/ui/` primitives (compose, don't duplicate)
- Registry entries in `workspaces/registry/`

---

## Cursor workflow (every story)

```text
Planning → Repository scan → Impact analysis → Implementation
→ Self-review → Tests → Architecture verification → Build verification → Commit
```

**Rules:**

- One story per Cursor session (≤ ~300 LOC, ≤ 8 files)
- One story = one commit
- Never say "Implement Sprint N" — say "Implement Story N.M"

---

## v1.0 Launch Sprint Roadmap (LOCKED)

```text
Sprint -1   UI Foundation Freeze (JIT — overlays ✅)
Sprint 0    Repository Stabilization ✅
        ↓
Architecture Freeze Review ✅ APPROVED — Conditional GO (2026-08-06)
        ↓
Sprint 0.7b PR stack (5 PRs) → merge → tag platform-freeze-v1
        ↓
Sprint 1    Interactive Onboarding
Sprint 2    Arthur Intelligence
Sprint 3    Executive Dashboard
Sprint 4    Financial Health Engine
Sprint 5    Ledger Workspace
Sprint 6    Portfolio Workspace
Sprint 7    Goals Workspace
Sprint 8    Achievements & Delight
Sprint 9    Monthly Review
        ↓
tag feature-freeze-v1  (no new features)
        ↓
Sprint 10A  Quality Engineering
Sprint 10B  Release Engineering
        ↓
RC1 → bug fixes only → RC2 → Production (v1.0 GA)
        ↓
Sprint 11   Principal Architect Audit (final sign-off)
```

**⛔ Sprint 1 blocked until `platform-freeze-v1` tag exists.**

Review: `docs/engineering/ARCHITECTURE_FREEZE_REVIEW_RESULTS.md`

**Architecture phase: complete.** Governance frozen. Product development begins after `platform-freeze-v1`.

### Release program documents

| Document | Gate |
|----------|------|
| `docs/engineering/SPRINT_0.1_ENGINEERING_BASELINE.md` | Engineering KPIs (frozen) |
| `docs/engineering/V1_RELEASE_CRITERIA.md` | 120 auditable gates + RC timeline |
| `docs/engineering/TELEMETRY_CONTRACT.md` | 35 product events |
| `docs/engineering/ARCHITECTURE_FREEZE_REVIEW_RESULTS.md` | **APPROVED** — post-0.7 → pre-1.1 |
| `docs/architecture/ARCHITECTURE_DECISIONS.md` | ADR registry (deviations require entry) |
| `docs/architecture/NAVIGATION_CONTRACT.md` | Frozen nav order |
| `docs/engineering/PR_NO_REGRESSION_GATE.md` | Every PR checklist |
| `docs/engineering/SPRINT_EXIT_CRITERIA.md` | Per-sprint done definition |
| `docs/engineering/RC_READINESS_BOARD.md` | Post-10B → pre-Beta |

### Cross-cutting epics (threaded through sprints)

| Epic | Focus | Examples |
|------|-------|----------|
| **A — Delight** | First impressions | Animated counters, swipe, pull-to-refresh, badge unlock |
| **B — Trust** | Financial confidence | Privacy mode, sync timestamp, AI disclaimer, error recovery |
| **C — Storytelling** | OS consistency | Hero → Health → Insights → Recommendations → Actions |

**Epic C PR gate:** Every workspace PR must prove all four narrative layers.

---

## Sprint -1 — UI Foundation Freeze

**Goal:** Freeze reusable UI kit before product sprints.

| Story | Deliverable | Status |
|-------|-------------|--------|
| -1.1 | Design token audit | ✅ See `docs/design/SPRINT_-1.1_TOKEN_AUDIT.md` |
| -1.1b | Add missing tokens + CSS variable bridge | Pending |
| -1.2 | Standardize buttons, inputs, chips, badges | Pending |
| -1.3 | Skeleton loader library (variants) | Pending |
| -1.4 | Guided empty states | Pending |
| -1.5 | Insight cards (Arthur variant) | Pending |
| -1.6 | Animated metric card | Pending |
| -1.7 | Bottom sheet & dialog primitives | ✅ `shared/ui/overlays/` |
| -1.8 | Progress & timeline components | Pending |

**Target structure:**

```text
shared/
├── design-system/tokens/
├── ui/
│   ├── cards/
│   ├── feedback/
│   ├── loading/
│   ├── overlays/     ← bottom-sheet, dialog (frozen)
│   └── navigation/
└── charts/
```

**JIT token strategy:** Do not run Sprint -1.1b until a feature needs new tokens (likely Sprint 1 onboarding).

---

## Engineering baseline (Sprint 0.1 — frozen 2026-08-06)

| Metric | Value |
|--------|-------|
| Frontend build | PASS (590.45 kB initial, +90 kB over budget) |
| Backend tests | PASS (16/16, 3 Pydantic warnings) |
| ESLint | FAIL (~200 errors, mostly selector prefix) |
| Circular deps | 0 |
| PageShell workspaces | 2/7 |
| Git state | Large uncommitted migration |

### Sprint 0 — status

| Story | Status |
|-------|--------|
| 0.1 Engineering baseline | ✅ |
| 0.2 Dead route audit | ✅ |
| 0.2b Navigation fixes | ✅ |
| 0.3 Legacy purge | ✅ |
| 0.4 Monolith inventory | ✅ |
| 0.5 Barrel export audit | ✅ |
| 0.6 Circular deps | ✅ (0 cycles) |
| 0.7 Git triage | ✅ |
| **0.7b PR stack** | **Next — blocks Sprint 1** |
| **Architecture Freeze Review** | ✅ **CONDITIONAL GO** (2026-08-06) |

**Gate to Sprint 1:** Merge 5 PRs → `git tag platform-freeze-v1`

- ~~**2 Critical:** `/ledger` route referenced but does not exist~~ → **Fixed in 0.2b**
- ~~**1 High:** `quick_action` query broken when finances inbox is default view~~ → **Fixed in 0.2b**
- ~~**2 Orphans:** `components/budgets/budgets.ts`, `features/arthur/arthur.ts`~~ → **Removed in 0.3**
- **1 Layer violation:** `dashboard/overview.ts` imports `arthur-snapshot` from features

Full report: `docs/engineering/SPRINT_0.2_DEAD_ROUTE_AUDIT.md`

---

## Sprint 0 — Repository Stabilization

| Story | Deliverable | Status |
|-------|-------------|--------|
| 0.1 | Engineering Health Baseline | ✅ See `docs/engineering/SPRINT_0.1_ENGINEERING_BASELINE.md` |
| 0.2 | Dead route / import audit | ✅ See `docs/engineering/SPRINT_0.2_DEAD_ROUTE_AUDIT.md` |
| 0.2b | Fix `/ledger` nav + `quick_action` inbox wiring | ✅ |
| 0.3 | Legacy directory purge (`components/budgets/`, `arthur.ts`) | ✅ See `docs/engineering/SPRINT_0.3_LEGACY_PURGE.md` |
| 0.4 | Monolith inventory (`finances.ts` 2913 LOC, etc.) | ✅ See `docs/engineering/SPRINT_0.4_MONOLITH_INVENTORY.md` |
| 0.5 | Barrel export audit | ✅ See `docs/engineering/SPRINT_0.5_BARREL_EXPORT_AUDIT.md` |
| 0.5b | Barrel import migration (optional) | Pending |
| 0.6 | Circular dependency scan | ✅ Baseline: 0 cycles (`madge`) |
| 0.7 | Uncommitted work triage | ✅ See `docs/engineering/SPRINT_0.7_GIT_TRIAGE.md` |
| 0.7b | Execute PR stack (5 PRs) | **Next — user action** |

**⛔ Do not start Sprint 1 until `platform-freeze-v1` tag exists.**

Checklist: `docs/engineering/ARCHITECTURE_FREEZE_REVIEW.md`  
Results: `docs/engineering/ARCHITECTURE_FREEZE_REVIEW_RESULTS.md`

**Release criteria:** `docs/engineering/V1_RELEASE_CRITERIA.md` (120 gates + 3 program checkpoints)

---

## Sprint 1 — Interactive Onboarding

**Blocked until:** Architecture Freeze Review (post Sprint 0.7) approves GO.

**Note:** Onboarding currently embedded in `app.ts` / `app.html`. Sprint 1 = **extract + elevate**.

**Depends on:** Sprint -1.7 (overlays), -1.8 (step indicator)

| Story | Deliverable |
|-------|-------------|
| 1.1 | `OnboardingStore` (signals, local persistence) |
| 1.2 | Six step components |
| 1.3 | Wizard shell page |
| 1.4 | `workspaces/onboarding/` + route |
| 1.5 | Remove onboarding from `app.ts` |
| 1.6 | Completion animation + mock health score → Dashboard |
| 1.7 | Auth guard redirect for new users |

---

## Sprint 2 — Arthur Intelligence

Arthur is the **narrative source**. Dashboard and workspaces **consume** Arthur insights.

| Story | Deliverable |
|-------|-------------|
| 2.1 | Canonical `ArthurInsightCard` |
| 2.2 | `ArthurGuidancePanel` (experience wrapper) |
| 2.3 | Migrate Arthur workspace to `PageShell` |
| 2.4 | Top 3 insights + recommendations + wins + warnings |
| 2.5 | Wire guidance into Dashboard, Ledger, Portfolio, Goals |

---

## Sprints 3–11 (summary)

| Sprint | Focus |
|--------|-------|
| 3 | Executive Dashboard storytelling (assembly, not invention) |
| 4 | Financial Health Engine (extend existing `dashboard_service` weights) |
| 5 | Ledger Workspace (reuse inbox components + overlays) |
| 6 | Portfolio Workspace ("Bloomberg Lite") |
| 7 | Goals Workspace ("Planning Platform") |
| 8 | Achievements & Delight |
| 9 | Monthly Review narrative |
| 10A | Quality (a11y, perf, telemetry, bundle) |
| 10B | Release engineering (checklists, monitoring, sign-off) |
| — | **RC Readiness Board** → Beta |
| 11 | Principal Architect audit → v1.0 release |

---

## Frontend Architecture (current)

```text
Application
├── core/           Auth, API, Platform, Storage, Guards
├── experience/     PageShell, ExecutiveHero, HealthStrip, ContextBar, …
├── workspaces/     Orchestrators + Registry (WorkspaceContext builders)
├── features/       Domain UI (feeds, charts, forms) — NO layout ownership
├── shared/         UI primitives, charts, design tokens
└── store/          Signal stores (state only)
```

### Universal workspace layout

```text
Executive Hero → Health Strip → Context Bar → Quick Actions → Tabs
→ Main Content → Arthur Guidance → Timeline → Activity → Related Workspaces
```

### Workspace Registry

| ID | Personality | Route | Nav label |
|----|-------------|-------|-----------|
| `dashboard` | Financial Overview | `/dashboard` | Dashboard |
| `finances` | Financial Inbox | `/finances` | Inbox |
| `portfolio` | Wealth Desk | `/portfolio` | Wealth |
| `goals` | Future Planner | `/goals` | Goals |
| `arthur` | Financial Advisor | `/arthur` | Arthur |
| `activity` | Financial Timeline | `/activity` | Activity |
| `reports` | Monthly Financial Review | `/dashboard` | Review |
| `settings` | Control Center | `/settings` | Settings |

### Completed workspaces (reference)

| Workspace | Orchestrator | Page |
|-----------|--------------|------|
| Dashboard | `workspaces/dashboard/` | `features/dashboard/overview.ts` |
| Financial Inbox | `workspaces/finances/` | `features/finances/pages/financial-inbox.page.ts` |

### Insight rule

```typescript
insightService.forWorkspace('dashboard' | 'finances' | 'portfolio' | 'goals' | …)
```

Never recompute analytics in components.

---

## Backend (stable)

```text
Routes → Services → Repositories → PostgreSQL (Supabase)
```

**Intelligence pipeline:**

```text
Transactions → Facts → Analyzers → Insights → Dashboard / Arthur / Activity / Workspaces
```

### Key APIs

| Domain | Endpoints |
|--------|-----------|
| Dashboard | `GET /api/dashboard/summary`, `briefing`, `health`, `trends`, `widgets`, `monthly-review` |
| Insights | `GET /api/insights`, `high-priority`, `history`; `POST …/dismiss`, `…/complete` |
| Notifications | `GET /api/notifications`, `summary`, `timeline`; `POST …/read`, `pin`, `dismiss`, `complete` |
| Transactions | `GET/POST /api/transactions` |

---

## Legacy / technical debt

| Item | Notes |
|------|-------|
| `features/finances/finances.ts` | ~2,913 lines; spreadsheet mode — extraction plan Sprint 5 |
| `features/portfolio/portfolio.ts` | Legacy; extraction plan Sprint 6 |
| `features/goals/goals.ts` | Legacy; extraction plan Sprint 7 |
| `app.ts` / `app.html` | Onboarding embedded — extract Sprint 1 |
| `components/budgets/budgets.ts` | ~~Orphan~~ removed Sprint 0.3 |
| Design tokens | Defined but 0% adoption — see Sprint -1.1 audit |
| Inline modals | 7 duplicates — migrate to `pf-dialog` / `pf-bottom-sheet` |

---

## Key Commands

```bash
# Backend
cd backend && source .venv/bin/activate && pytest -q

# Frontend
cd frontend && npm run build && npm run dev   # port 3000
```

---

## How to Continue in a New Chat

```
@conversation-context.md
@docs/engineering/V1_RELEASE_CRITERIA.md
```

Example:

> "Execute Sprint 0.7b PR 1 per SPRINT_0.7_GIT_TRIAGE.md (after CONDITIONAL GO)"

**Token-saving:** one story per chat; `@file` over full codebase.

---

## Git / PR Notes

- **Do not commit** unless user explicitly asks
- One story = one commit when committing
