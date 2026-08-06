# Sprint 0.5 — Barrel Export Audit

**Generated:** 2026-08-06  
**Scope:** `frontend/src/app` public export surfaces and import conventions  
**Method:** Read-only audit (no migrations applied)

---

## Executive Summary

| Barrel | Exists | Complete | Adoption | Status |
|--------|--------|----------|----------|--------|
| `core/api/index.ts` | ✅ | ✅ | **0%** (0/11) | 🔴 Unused |
| `core/models/index.ts` | ✅ | ✅ | **~11%** (5/46) | 🟡 Mostly deep imports |
| `experience/index.ts` | ✅ | ✅ | **~20%** (2/10) | 🟡 Models bypass barrel |
| `workspaces/index.ts` | ✅ | Partial | **~75%** (3/4) | 🟢 Good |
| `workspaces/registry/index.ts` | ✅ | ✅ | **~25%** (1/4) | 🟡 Mixed |
| `shared/ui/index.ts` | ✅ | ✅ | **~46%** (13/28) | 🟡 Arthur uses deep paths |
| `shared/ui/overlays/index.ts` | ✅ | ✅ | 100% (via ui barrel) | 🟢 |
| `features/arthur/index.ts` | ✅ | Partial | **0%** | 🔴 Orphan barrel |
| `store/index.ts` | ❌ | — | — | Missing |
| `shared/charts/index.ts` | ❌ | — | — | Missing |
| `shared/design-system/index.ts` | ❌ | — | — | Missing |
| `services/index.ts` | ❌ | — | — | N/A (no barrel by design) |
| `features/finances/index.ts` | ❌ | — | — | Missing (add Sprint 5) |

**Verdict:** Barrels exist for core layers but are **largely bypassed**. No build breakage. Standardize imports in Sprint 0.5b (optional) or enforce via lint rule before Sprint 1.

---

## 1. Existing Barrels — Inventory

### `core/api/index.ts` — 11 exports

```typescript
dashboard.api, api-client, api-context, auth.api, transaction.api,
wallet.api, advisor.api, feedback.api, admin.api, insight.api, notification.api
```

| Includes | Mappers (`*Mapper`) | ApiClient | SKIP_AUTH token |
|----------|---------------------|-----------|-----------------|
| ✅ All API classes | ✅ Re-exported | ✅ | ✅ |

**Consumers using barrel:** 0  
**Consumers using deep path (`core/api/*.api`):** 11

| File | Deep import |
|------|-------------|
| `services/auth.service.ts` | `auth.api` |
| `services/ledger.service.ts` | `transaction.api` |
| `services/wealth.service.ts` | `wallet.api` |
| `services/dashboard.service.ts` | `dashboard.api` |
| `services/insight.service.ts` | `insight.api` |
| `services/notification.service.ts` | `notification.api` |
| `services/ai.service.ts` | `advisor.api` |
| `features/feedback/feedback.ts` | `feedback.api` |
| `features/admin-console/admin-console.ts` | `admin.api` |
| `app.ts` | `feedback.api` |

---

### `core/models/index.ts` — 10 modules

Exports: `account`, `transaction`, `goal`, `auth`, `advisor`, `dashboard`, `portfolio`, `insight`, `arthur-workspace`, `notification`

| Import style | Count |
|--------------|-------|
| Barrel `from '.../core/models'` | ~5 |
| Deep `from '.../core/models/{file}'` | ~41 |

**Deep import is dominant** — especially in stores, experience layer, and shared UI.

**Not missing from barrel:** All model files are re-exported.

---

### `experience/index.ts` — 20+ exports

Exports: workspace types, `PageShell`, all experience primitives, layouts.

| Import style | Count | Examples |
|--------------|-------|----------|
| Barrel `from '.../experience'` | 2 | `overview.ts`, `financial-inbox.page.ts` |
| Deep `from '.../experience/models/*'` | 8 | workspaces, `insight.service.ts` |
| Deep `from '.../experience/{component}'` | 0 | — |

**Gap:** Workspace model types (`WorkspaceContext`, `WorkspaceAction`, etc.) are frequently imported from `experience/models/` instead of the barrel.

---

### `workspaces/index.ts`

```typescript
export type {WorkspaceOrchestrator}
export {DashboardWorkspace, FinancesWorkspace}
export * from './registry'
```

| Consumer | Import |
|----------|--------|
| `app.ts` | `WorkspaceRegistryService` from `./workspaces` ✅ |
| `overview.ts` | `DashboardWorkspace` from `../../workspaces` ✅ |
| `financial-inbox.page.ts` | `FinancesWorkspace` from `../../../workspaces` ✅ |
| `workspace-personalities.ts` | `WORKSPACE_REGISTRY` from `../../workspaces/registry/workspace.registry` ❌ deep |

**Missing orchestrators (expected — not built yet):** `PortfolioWorkspace`, `GoalsWorkspace`, `ArthurWorkspace`, `OnboardingWorkspace`

---

### `workspaces/registry/index.ts`

Full registry API exported. Only `workspace-personalities.ts` bypasses it with a deep import to `workspace.registry.ts`.

---

### `shared/ui/index.ts` — 11 components + overlays

| Exported | In barrel |
|----------|-----------|
| GlassPanel, Skeleton, SectionHeader, SeverityBadge | ✅ |
| MetricCard, EmptyState, InsightCard, InsightFeed | ✅ |
| ActivityTimeline, NotificationCard | ✅ |
| BottomSheet, Dialog | ✅ |

| Import style | Count |
|--------------|-------|
| Barrel `from '.../shared/ui'` | 13 |
| Deep `from '.../shared/ui/{file}'` | 15 |

**Deep import offenders:** All 8 Arthur sub-components + `insight-strip.ts` + `workspace.page.ts`

---

### `features/arthur/index.ts` — orphan

```typescript
export * from './models/arthur-capability';
export * from './pages/workspace.page';
export * from './components/arthur-snapshot/arthur-snapshot';
```

| Metric | Value |
|--------|-------|
| Imports from `features/arthur` barrel | **0** |
| `dashboard/overview.ts` imports snapshot | Deep: `../arthur/components/arthur-snapshot/...` |

**Action:** Either adopt barrel in dashboard (Sprint 2.1) or delete unused barrel (Sprint 0.5b).

---

## 2. Missing Barrels

| Proposed barrel | Files | Priority | Sprint |
|-----------------|-------|----------|--------|
| `store/index.ts` | 8 stores | Medium | 0.5b |
| `shared/charts/index.ts` | `donut-chart.ts` | Low | 0.5b |
| `shared/design-system/index.ts` | 3 token files | Low | -1.1b |
| `shared/index.ts` | ui + charts + tokens | Low | Post-v1 |
| `features/finances/index.ts` | pages + components | Medium | Sprint 5 |
| `features/dashboard/index.ts` | overview + widgets | Low | Sprint 3 |
| `core/platform/index.ts` | event-bus, command-bus | Low | Optional |

**Not recommended:** `services/index.ts` — services are injected singletons; deep imports per service are acceptable.

---

## 3. Import Convention Violations

### Cross-feature via deep path (not barrel)

| From | Import | Severity |
|------|--------|----------|
| `features/dashboard/overview.ts` | `../arthur/components/arthur-snapshot/...` | **High** (layer + cross-feature) |

**Fix:** Export `ArthurSnapshotComponent` from `shared/ui` or consume via `features/arthur` barrel after moving component.

### Experience → workspaces deep import

| File | Import |
|------|--------|
| `experience/models/workspace-personalities.ts` | `workspaces/registry/workspace.registry` |

**Fix:** `from '../../workspaces/registry'` (barrel exists).

### Design tokens — no barrel, zero adoption

| Token file | Imported anywhere |
|------------|-------------------|
| `colors.ts`, `spacing.ts`, `typography.ts` | **0 imports** |

Tokens exist but are unused (confirmed Sprint -1.1).

---

## 4. Barrel Completeness Check

### APIs — all files exported? ✅

| File | In `core/api/index.ts` |
|------|------------------------|
| All 11 API modules | ✅ |

### Models — all files exported? ✅

| File | In `core/models/index.ts` |
|------|---------------------------|
| All 10 model modules | ✅ |

### Shared UI — all components exported? ✅

| Component | In `shared/ui/index.ts` |
|-----------|-------------------------|
| All 11 primitives + overlays | ✅ |

### Experience — all public components exported? ✅

PageShell, ExecutiveHero, HealthStrip, ContextBar, etc. — all in `experience/index.ts`.

### Workspaces — orchestrators exported?

| Orchestrator | In `workspaces/index.ts` |
|--------------|--------------------------|
| DashboardWorkspace | ✅ |
| FinancesWorkspace | ✅ |
| Portfolio, Goals, Arthur, Onboarding | ❌ Not built |

---

## 5. Recommended Import Standard

```typescript
// ✅ Preferred
import {AuthApi, DashboardApi} from '../core/api';
import {Transaction, Insight} from '../core/models';
import {PageShellComponent, WorkspaceAction} from '../experience';
import {GlassPanelComponent, InsightCardComponent} from '../shared/ui';
import {DashboardWorkspace, WorkspaceRegistryService} from '../workspaces';

// ⚠️ Acceptable within same feature package
import {FinancialFeedComponent} from '../components/financial-feed/financial-feed';

// ❌ Avoid
import {AuthApi} from '../core/api/auth.api';
import {ArthurSnapshotComponent} from '../features/arthur/components/...';
import {Insight} from '../core/models/insight';
```

---

## 6. Sprint 0.5b — Optional Migration Plan

**Do not block Sprint 1.** Batch migrations when touching files.

| Batch | Files | Change |
|-------|-------|--------|
| A | 10 service + feature files | `core/api/*` → `core/api` |
| B | 8 Arthur components | `shared/ui/*` → `shared/ui` |
| C | 1 file | `workspace-personalities.ts` → registry barrel |
| D | Create `store/index.ts` | New file only |
| E | `features/arthur/index.ts` | Wire dashboard import OR delete barrel |

**Estimated LOC:** ~30 import line changes across 20 files. One story.

---

## 7. ESLint Enforcement (future)

Add rule or custom lint check (Sprint 10A):

```text
Ban: from '**/core/api/*.api'
Ban: from '**/core/models/*' (except within core/models/)
Ban: from '**/shared/ui/*' (except within shared/ui/)
Ban: features/** importing features/**
```

---

## 8. Findings Table

| ID | Severity | Finding | Sprint |
|----|----------|---------|--------|
| B1 | **High** | `core/api` barrel unused (0% adoption) | 0.5b |
| B2 | **High** | `features/arthur/index.ts` orphan barrel | 0.5b |
| B3 | **Medium** | `core/models` 89% deep imports | 0.5b gradual |
| B4 | **Medium** | Arthur components 100% deep `shared/ui` imports | 0.5b |
| B5 | **Medium** | No `store/index.ts` | 0.5b |
| B6 | **Low** | No `shared/charts/index.ts` | 0.5b |
| B7 | **Low** | `workspace-personalities` bypasses registry barrel | 0.5b |
| B8 | **Low** | Design tokens have no barrel | -1.1b |
| B9 | **Info** | Missing feature barrels (finances, dashboard) | Sprints 3, 5 |

---

## 9. Definition of Done — Sprint 0.5

- [x] All `index.ts` barrels catalogued
- [x] Export completeness verified
- [x] Barrel vs deep import counts measured
- [x] Missing barrels identified
- [x] Import standard documented
- [x] Migration plan for 0.5b defined
- [x] No code changes (audit only)

**Next story:** Sprint 0.6 — Circular dependency scan (baseline: 0 cycles) OR Sprint 0.5b — barrel migration batch A
