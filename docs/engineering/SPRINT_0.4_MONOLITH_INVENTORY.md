# Sprint 0.4 — Monolith Inventory & Extraction Plan

**Generated:** 2026-08-06  
**Scope:** Frontend files > 300 LOC with multi-responsibility components  
**Method:** Read-only inventory (no extractions applied)

---

## Executive Summary

| Tier | Files | Total LOC | Strategy |
|------|-------|-----------|----------|
| **P0 Critical** | 2 | 3,682 | Extract before/at assigned product sprint |
| **P1 High** | 3 | 1,833 | Workspace scaffold + incremental decomposition |
| **P2 Medium** | 2 | 722 | Extract with dedicated sprint or post-v1 |
| **Already decomposed** | 4 | ~650 | Inbox path — do not duplicate |

**Rule:** Do not decompose monoliths ahead of their product sprint. Inbox-first UX is already live; spreadsheet monolith stays behind toggle until Sprint 5.

---

## 1. Monolith Rankings

| Rank | File | LOC | Template | Class | PageShell | Owner sprint |
|------|------|-----|----------|-------|-----------|--------------|
| 1 | `features/finances/finances.ts` | **2,913** | ~1,262 | ~1,610 | ❌ | Sprint 5 (Ledger) |
| 2 | `app.html` | **769** | — | — | N/A (shell) | Sprint 1 (onboarding section) |
| 3 | `features/goals/goals.ts` | **763** | ~520 | ~240 | ❌ | Sprint 7 |
| 4 | `features/portfolio/portfolio.ts` | **664** | ~380 | ~280 | ❌ | Sprint 6 |
| 5 | `features/settings/settings.ts` | **406** | ~280 | ~125 | ❌ | Post-S7 / Settings sprint |
| 6 | `features/dashboard/overview.ts` | **368** | — | — | ✅ | Sprint 3 (polish only) |
| 7 | `app.ts` | **316** | — | — | N/A (shell) | Sprint 1 (onboarding logic) |

### Services approaching monolith scale

| File | LOC | Notes |
|------|-----|-------|
| `services/arthur-workspace.service.ts` | 313 | Acceptable; orchestration |
| `services/import.service.ts` | 284 | CSV helpers; overlaps `finances.ts` import wizard |
| `services/wealth.service.ts` | 208 | Domain service — OK |

---

## 2. P0 — `finances.ts` (Spreadsheet Ledger Monolith)

**Current role:** Legacy spreadsheet UX toggled from `finances-shell.page.ts`. Primary user path is `financial-inbox.page.ts` (249 LOC, PageShell ✅).

### Internal structure

| Section | Main tab | ~LOC | Responsibilities |
|---------|----------|------|------------------|
| Transactions | `transaction` | ~220 template + ~400 class | Table, filters, bulk edit, SMS parser |
| Budget | `budget` | ~100 + ~150 | Category budgets, progress bars |
| Accounts | `account` | ~85 + ~200 | Account CRUD table |
| Insights | `insight` | ~190 + ~100 | Donut charts, spending analytics |
| Modals | — | ~300 template | 5 inline `fixed inset-0` dialogs |
| CSV wizard | overlay | ~310 template + ~450 class | Multi-step import, mapping |

### Signals & methods (density)

| Metric | Count |
|--------|-------|
| `signal()` / `computed()` | ~25 |
| Public methods | ~81 |
| Inline modals | **5** (`add tx`, `add budget`, `add account`, `bulk edit`, `CSV wizard`) |
| `any` usages | ~12 |

### Extraction plan (Sprint 5 — Ledger Workspace)

```text
features/finances/finances.ts (orchestrator shell, < 200 LOC)
├── components/
│   ├── transaction-toolbar/          ← search, overflow, quick actions
│   ├── transaction-table/            ← table + selection
│   ├── transaction-form/             ← add/edit modal → pf-dialog
│   ├── budget-panel/                 ← budget tab (extend budget-overview)
│   ├── account-panel/                ← account tab
│   ├── insight-panel/                ← insight tab + charts
│   ├── sms-parser-panel/             ← inline panel → sheet
│   ├── bulk-edit-dialog/             ← pf-dialog
│   └── csv-import-wizard/            ← pf-dialog (multi-step)
├── services/
│   └── spreadsheet-ledger.service.ts ← move CSV routeCSVImport, export PDF
└── pages/
    └── spreadsheet.page.ts           ← replaces inline FinancesComponent template
```

| Story | Deliverable | Target LOC/file |
|-------|-------------|-----------------|
| 5.1 | `spreadsheet.page.ts` shell + toolbar | < 150 |
| 5.2 | Transaction table + form (pf-dialog) | < 300 each |
| 5.3 | Budget + account panels | < 250 each |
| 5.4 | CSV wizard extraction | < 400 |
| 5.5 | Migrate 5 inline modals → `pf-dialog` | 0 inline modals |
| 5.6 | Retire `finances.ts` monolith | < 500 or delete |

**Do not start before Sprint 5.** Inbox components already cover primary ledger UX.

---

## 3. P0 — `app.ts` + `app.html` (Application Shell)

### Responsibilities mixed in root

| Concern | `app.ts` | `app.html` |
|---------|----------|------------|
| Auth / login | ✅ | ~150 LOC |
| Sidebar / mobile nav | partial | ~200 LOC |
| Onboarding wizard (3 steps) | signals + logic | ~200 LOC |
| AI chat overlay | ✅ | ~80 LOC |
| Feedback modal | ✅ | ~40 LOC |
| Quick actions FAB | ✅ | ~30 LOC |
| Profile / theme / density | ✅ | ~50 LOC |

**Note:** Sprint 1 plan defines **6 onboarding steps**; current implementation has **3 steps** (asset types, file upload, PIN). Sprint 1 replaces entirely — do not extend current wizard.

### Extraction plan (Sprint 1)

| Story | Deliverable |
|-------|-------------|
| 1.1 | `OnboardingStore` |
| 1.2–1.3 | 6 step components + wizard page |
| 1.4 | `workspaces/onboarding/` + `/onboarding` route |
| 1.5 | Remove onboarding from `app.ts` / `app.html` (~200 LOC reduction each) |
| 1.6 | Completion flow |

**Post-Sprint 1 target:** `app.ts` < 200 LOC (shell only), onboarding section removed from `app.html`.

---

## 4. P1 — `goals.ts` (Future Planner Monolith)

### Structure

| Sub-tab | Content |
|---------|---------|
| `planner` | FIRE tracker, projection charts, milestone viability |
| `milestones` | Milestone CRUD, journey cards |
| `retirement` | Retirement calculator inputs + results |

| Metric | Value |
|--------|-------|
| LOC | 763 |
| Inline modals | 0 (forms inline) |
| Arthur banner | Duplicated pattern |
| PageShell | ❌ |

### Extraction plan (Sprint 7)

```text
workspaces/goals/goals.workspace.ts
features/goals/pages/goals.page.ts          ← PageShell
features/goals/components/
├── goal-planner/                           ← FIRE + projections
├── milestone-journey/                      ← timeline bars
├── retirement-story/                       ← narrative retirement
└── arthur-goal-banner/                   ← or shared ArthurRecommendationBanner
```

| Story | Deliverable |
|-------|-------------|
| 7.1 | `GoalsWorkspace` + `goals.page.ts` PageShell |
| 7.2 | Planner tab component |
| 7.3 | Milestone journey component |
| 7.4 | Retirement story component |
| 7.5 | Legacy `goals.ts` behind toggle → delete |

---

## 5. P1 — `portfolio.ts` (Wealth Desk Monolith)

### Structure

| Sub-tab | Content |
|---------|---------|
| `assets` | Allocation matrix + accounts table |
| `liabilities` | Liability accounts table |
| `performance` | Scenario analysis simulator |

| Metric | Value |
|--------|-------|
| LOC | 664 |
| Inline modals | 1 (add account) |
| PageShell | ❌ |

### Extraction plan (Sprint 6)

```text
workspaces/portfolio/portfolio.workspace.ts   (or wealth.workspace.ts)
features/portfolio/pages/wealth.page.ts       ← PageShell
features/portfolio/components/
├── allocation-ring/                          ← Sprint 6 product goal
├── diversification-health/
├── scenario-simulator/                       ← from performance tab
├── risk-meter/
├── rebalancing-suggestions/
└── account-form/                             ← pf-dialog
```

| Story | Deliverable |
|-------|-------------|
| 6.1 | Workspace scaffold + PageShell |
| 6.2 | Allocation ring + health score |
| 6.3 | Scenario simulator extraction |
| 6.4 | Account form → pf-dialog |
| 6.5 | Retire legacy `portfolio.ts` |

---

## 6. P2 — `settings.ts`

| Metric | Value |
|--------|-------|
| LOC | 406 |
| Sections | Profile, categories, subscription, danger zone |
| PageShell | ❌ |
| Assigned sprint | Not in v1.0 roadmap (Sprint 5–7 are Ledger/Portfolio/Goals) |

**Recommendation:** Schedule **Sprint 5B** or fold into post-v1. Defer decomposition until Settings workspace is prioritized.

---

## 7. Already Decomposed (do not re-extract)

| Component | LOC | Sprint | Status |
|-----------|-----|--------|--------|
| `financial-inbox.page.ts` | 249 | S2 | ✅ PageShell |
| `finances-shell.page.ts` | 52 | S2 | ✅ Toggle |
| `financial-feed/` | ~60 | S2 | ✅ |
| `transaction-card/` | ~80 | S2 | ✅ |
| `smart-filter-chips/` | 50 | S2 | ✅ |
| `budget-overview/` | ~40 | S2 | ✅ |
| `financial-inbox.service.ts` | ~80 | S2 | ✅ |
| `inbox.utils.ts` | 214 | S2 | ✅ Shared helpers |

**Risk:** Re-implementing inbox logic inside `finances.ts` decomposition. Always import from `features/finances/components/` and `inbox.utils.ts`.

---

## 8. Cross-Monolith Duplication

| Pattern | Occurrences | Extract to | Sprint |
|---------|-------------|------------|--------|
| Arthur recommendation banner | `finances.ts`, `goals.ts`, `settings.ts` | `shared/ui/arthur-recommendation-banner.ts` | 2.1 |
| Inline `fixed inset-0` modals | `finances.ts` (5), `portfolio.ts` (1) | `pf-dialog` / `pf-bottom-sheet` | 5, 6 |
| `glass-card` + hardcoded hex | All monoliths | JIT tokens | Feature sprints |
| CSV import routing | `finances.ts`, `import.service.ts` | `spreadsheet-ledger.service.ts` | 5.4 |
| Budget CRUD logic | `finances.ts`, `inbox.utils.ts` | Single service | 5.3 |

---

## 9. Dependency Graph

```text
Sprint 1  → app.ts/html onboarding OUT
Sprint 2  → ArthurRecommendationBanner (unblocks dashboard cross-import fix)
Sprint 5  → finances.ts decomposition (spreadsheet path)
Sprint 6  → portfolio.ts → wealth.page.ts
Sprint 7  → goals.ts → goals.page.ts
Settings  → TBD post-S7
```

**Architecture Freeze Review gate:** Confirm this order before Sprint 1.1.

---

## 10. Extraction Constraints (charter)

| Rule | Applies to |
|------|------------|
| No analytics in components | insight tab in `finances.ts` — move to `InsightService` |
| No new stores without justification | Prefer extend `LedgerStore` / services |
| PageShell required for workspace pages | All P0/P1 monolith replacements |
| ≤ 500 LOC per file post-extraction | Release criteria 2.8 |
| Legacy behind toggle until parity | `finances-shell` pattern |

---

## 11. Risk Register Updates

| ID | Finding | Sprint |
|----|---------|--------|
| M7 | `finances.ts` 2,913 LOC | Sprint 5 |
| M8 | Onboarding in app shell | Sprint 1 |
| M9 | 3 workspace monoliths off PageShell | Sprints 6–7 |
| M10 | 6 duplicated Arthur banners | Sprint 2.1 |
| M11 | 6 inline modals remain | Sprint 5–6 |

---

## 12. Verification

```bash
# Re-run inventory after each decomposition sprint
wc -l frontend/src/app/features/finances/finances.ts
wc -l frontend/src/app/features/goals/goals.ts
wc -l frontend/src/app/features/portfolio/portfolio.ts
wc -l frontend/src/app/app.ts frontend/src/app/app.html

# Target after all sprints
# finances.ts: deleted or < 500
# goals.ts: deleted or < 500
# portfolio.ts: deleted or < 500
# app.ts: < 200
```

---

## 13. Definition of Done — Sprint 0.4

- [x] All files > 300 LOC inventoried
- [x] Internal structure documented per monolith
- [x] Extraction targets defined with sprint ownership
- [x] Already-decomposed components catalogued
- [x] Duplication patterns identified
- [x] Dependency graph documented
- [x] No code changes (inventory only)

**Next story:** Sprint 0.5 — Barrel export audit
