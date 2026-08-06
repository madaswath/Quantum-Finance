# Sprint 0.1 — Engineering Health Baseline

**Generated:** 2026-08-06  
**Branch:** `feature/local-dev`  
**Purpose:** Release benchmark — compare all future sprints against this snapshot  
**Method:** Read-only audit + automated scans (no fixes applied)

---

## Executive Summary

| Area | Status | Score |
|------|--------|-------|
| Frontend build | **PASS** (with warnings) | 🟡 |
| Backend tests | **PASS** (16/16) | 🟢 |
| Code health | Moderate debt | 🟡 |
| Architecture | Strong foundation, partial adoption | 🟡 |
| UX debt | High on legacy workspaces | 🔴 |
| Design system | Audited; 0% token adoption | 🟡 |
| Performance | Initial bundle over budget | 🟡 |
| Git hygiene | Large uncommitted migration | 🔴 |

**Verdict:** Safe to proceed with Sprint 0.2–0.7 stabilization, then Sprint 1.1 (Onboarding Store). **Do not ship RC** until Critical/High items in the Risk Register are resolved.

---

## 1. Build Status

### Frontend

| Metric | Value |
|--------|-------|
| Command | `npm run build` |
| Result | **PASS** |
| Build time | ~5.8s |
| Output | `frontend/dist/app` |
| Total dist size | **5.9 MB** (includes SSR/prerender artifacts) |

### Initial Bundle

| Metric | Raw | Transfer (gzip) |
|--------|-----|-----------------|
| **Initial total** | **590.45 kB** | **139.79 kB** |
| Budget warning threshold | 500 kB | — |
| **Over budget by** | **+90.45 kB** | — |
| `main-*.js` | 57 kB | — |

### Largest Chunks

| Chunk | Route / Name | Raw | Transfer |
|-------|--------------|-----|----------|
| `chunk-4RPOIDS7.js` | Shared vendor | 234.21 kB | 66.63 kB |
| `chunk-TNKAX2CR.js` | `finances-shell-page` | 131.25 kB | 24.97 kB |
| `chunk-BOTIM2EY.js` | Shared | 83.64 kB | 20.77 kB |
| `chunk-XHRPMM2G.js` | Shared (finances deps) | 76.53 kB | 20.91 kB |
| `chunk-X62QZZZY.js` | `goals` | 32.04 kB | 7.03 kB |
| `chunk-XHATSYE3.js` | `portfolio` | 28.12 kB | 6.50 kB |
| `chunk-NX6TYV2L.js` | `overview` (dashboard) | 15.54 kB | 4.60 kB |
| `chunk-KTBLSQAP.js` | `workspace-page` (Arthur) | 18.14 kB | 4.31 kB |

### Build Warnings

| Warning | Severity | Notes |
|---------|----------|-------|
| Initial bundle exceeds 500 kB budget | **High** | 590.45 kB raw; target Sprint 10A |
| CommonJS: `debug`, `agent-base` | Medium | https-proxy-agent chain |
| CommonJS: `node-domexception`, `web-streams-polyfill` | Medium | fetch-blob chain |
| Node.js v23.11.0 (odd version) | Low | Use LTS (22.x) in CI/production |

### Unused Assets

Not formally measured (no `depcheck` / bundle analyzer run). **Deferred to Sprint 10A.**

---

## 2. Backend Health

### Test Suite

| Metric | Value |
|--------|-------|
| Command | `pytest -q` |
| Result | **PASS** |
| Tests | **16 passed** |
| Duration | ~0.42–0.86s |
| Slowest test | `test_register_user_raises_duplicate_email` (0.01s) |

### Test Files

| File | Domain |
|------|--------|
| `test_auth_wallet_services.py` | Auth + wallet |
| `test_dashboard_service.py` | Dashboard |
| `test_insight_service.py` | Insights |
| `test_notification_service.py` | Notifications |
| `test_transaction_service.py` | Transactions |

### Coverage

| Metric | Value |
|--------|-------|
| `pytest-cov` | **Not installed** |
| Coverage % | **Unknown** — install for Sprint 10A |

### Warnings (3)

All Pydantic V2 deprecation — class-based `config` should migrate to `ConfigDict`:

| File |
|------|
| `app/config.py` |
| `app/schemas/auth.py` |
| `app/schemas/wallet.py` |

---

## 3. Code Health

| Metric | Count | Notes |
|--------|-------|-------|
| `TODO` / `FIXME` / `HACK` | **0** | Clean |
| `@ts-ignore` / `@ts-nocheck` | **0** | Clean |
| `eslint-disable` | **1 file** | `donut-chart.ts` |
| `any` usage (`: any`, `as any`) | **~50** across 14 files | Worst: `finances.ts` (12), `donut-chart.ts` (12), `app.ts` (8) |
| ESLint (`npm run lint`) | **~200 errors** | Mostly `pf-*` selector prefix vs `app` rule |
| Python `deprecated` markers | **2** | `auth_service.py`, `ai_engine.py` |

### Dead / Orphan Code Candidates

| Item | Evidence | Sprint |
|------|----------|--------|
| `components/budgets/budgets.ts` | Not routed; duplicate of finances budget logic | 0.3 |
| `features/arthur/arthur.ts` | Legacy chat UI; route uses `workspace.page.ts` | 0.3 |
| `ExperienceService` | Only referenced from `app.ts` | 0.4 review |
| Deleted `components/*` ghosts | Git shows deletions; verify no imports remain | 0.2 |

### Duplicate Utilities

| Pattern | Occurrences |
|---------|-------------|
| Inline modal overlays (`fixed inset-0 z-50`) | **7** in features + 2 in new overlays |
| Budget calculation logic | `finances.ts`, `budgets.ts`, `inbox.utils.ts` |
| `glass-card` CSS class (vs `pf-glass-panel`) | **~100+** usages in legacy features |

---

## 4. Architecture Health

### Circular Dependencies

| Scan | Result |
|------|--------|
| `madge --circular src/main.ts` | **✔ No circular dependencies** (117 files) |

### Largest Components (LOC)

| File | Lines | Workspace contract |
|------|-------|-------------------|
| `features/finances/finances.ts` | **2,913** | ❌ Legacy spreadsheet monolith |
| `features/goals/goals.ts` | 763 | ❌ No PageShell |
| `features/portfolio/portfolio.ts` | 664 | ❌ No PageShell |
| `features/settings/settings.ts` | 406 | ❌ No PageShell |
| `features/dashboard/overview.ts` | 368 | ✅ PageShell |
| `app.ts` | 316 | ⚠️ Onboarding embedded |
| `components/budgets/budgets.ts` | 259 | ❌ Orphan |

### Largest Services (LOC)

| File | Lines |
|------|-------|
| `services/arthur-workspace.service.ts` | 313 |
| `services/import.service.ts` | 284 |
| `services/wealth.service.ts` | 208 |
| `backend/services/dashboard_service.py` | 482 |

### Largest Stores (LOC)

| File | Lines |
|------|-------|
| `store/wealth.store.ts` | 95 |
| `store/auth.store.ts` | 69 |
| `store/notification.store.ts` | 50 |
| `store/insight.store.ts` | 49 |

### PageShell Adoption

| Route | PageShell | Workspace orchestrator |
|-------|-----------|------------------------|
| `/dashboard` | ✅ | ✅ `DashboardWorkspace` |
| `/finances` | ✅ (inbox mode) | ✅ `FinancesWorkspace` |
| `/portfolio` | ❌ | ❌ |
| `/goals` | ❌ | ❌ |
| `/arthur` | ❌ | ❌ (custom layout) |
| `/activity` | ❌ | ❌ |
| `/settings` | ❌ | ❌ |

**2 of 7 primary workspaces** on the full contract.

### Barrel Exports

| Barrel | Status |
|--------|--------|
| `core/api/index.ts` | ✅ 11 APIs exported |
| `experience/index.ts` | ✅ Complete |
| `workspaces/index.ts` | ⚠️ Only dashboard + finances orchestrators |
| `shared/ui/index.ts` | ✅ Includes overlays |
| `features/*/index.ts` | ⚠️ Partial (arthur only) |

### Cross-Feature Imports

| Check | Result |
|-------|--------|
| `features/*` importing other `features/*` | **None found** ✅ |

### Layer Violations

| Check | Result |
|-------|--------|
| `experience/` importing `features/` | **None** ✅ |
| `shared/` importing `features/` | **None** ✅ |
| Business logic in `shared/ui` | **None** ✅ |
| Onboarding in root `app.ts` | ⚠️ Violates workspace pattern |

---

## 5. UX Debt Inventory

| Category | Count / Status | Notes |
|----------|----------------|-------|
| **Loading spinners** (`animate-spin`, `mat-spinner`) | **3 files** | `app.html`, `finances.ts`, `feedback.ts` |
| **Skeleton loaders** | **7 usages** | Dashboard hero, Arthur, activity, insight-feed |
| **Empty states** (`pf-empty-state`) | **4 usages** | Financial feed, insight-feed, workspace-empty |
| **Inline modals** | **7** | Not using `pf-dialog` / `pf-bottom-sheet` yet |
| **Overlay primitives** | **2** | Built in Sprint -1.7; **0 feature adoptions** |
| **HTML tables** | **11** across 4 files | Legacy finances, portfolio, admin, feedback |
| **Forms (inline)** | Heavy | All legacy workspaces |
| **Mobile layouts** | Partial | Inbox + app shell; legacy pages are shrunk desktop |
| **Accessibility** | **Low** | Only overlay components have `aria-*` (~8 total in app) |
| **Pull-to-refresh** | ❌ | Not implemented |
| **Swipe actions** | ❌ | Not implemented |

---

## 6. Design System Health

> Full audit: [`docs/design/SPRINT_-1.1_TOKEN_AUDIT.md`](../design/SPRINT_-1.1_TOKEN_AUDIT.md)

| Metric | Status |
|--------|--------|
| Token files exist | ✅ colors, spacing, typography |
| Token adoption in components | **0%** |
| Hardcoded hex colors | **~141** across 16 files |
| Typography drift | Outfit (tokens) vs Space Grotesk (CSS) |
| Spacing drift | Arbitrary `text-[10px]` in ~36 files |
| Motion consistency | Partial — overlays animated; legacy uses ad hoc `animate-fade-in` |
| Overlay primitives | ✅ Sprint -1.7 complete |

**JIT token strategy approved** — bridge tokens when onboarding requires them (Sprint 1+).

---

## 7. Performance Baseline

| Metric | Value | Target (v1.0) |
|--------|-------|----------------|
| Initial bundle (raw) | 590.45 kB | ≤ 500 kB |
| Initial bundle (gzip) | 139.79 kB | TBD |
| Largest lazy chunk | 131.25 kB (`finances-shell`) | TBD |
| Lighthouse Performance | **Not measured** | ≥ 90 |
| LCP | **Not measured** | < 2.5s |
| CLS | **Not measured** | < 0.1 |
| INP / FID | **Not measured** | < 200ms |

**Action:** Capture Lighthouse in Sprint 10A against `npm run dev` with auth stub.

---

## 8. Git / Working Tree

| Metric | Value |
|--------|-------|
| Modified files | ~33 tracked |
| Untracked paths | ~27 top-level entries |
| Net diff | +1,093 / −7,159 lines |
| State | **Large in-flight migration** — not baseline-committed |

**Sprint 0.7** must stabilize: commit or split into reviewable PRs before Sprint 1.

---

## 9. Production Risk Register

### Critical — Must fix before RC

| ID | Risk | Evidence |
|----|------|----------|
| C1 | Uncommitted architecture migration | 60+ changed/untracked files on `feature/local-dev` |
| C2 | Onboarding in root app shell | `app.ts` / `app.html` — blocks workspace pattern |
| C3 | 5 of 7 workspaces off contract | No PageShell on portfolio, goals, arthur, activity, settings |

### High — Fix in Sprint 0–2

| ID | Risk | Evidence | Sprint |
|----|------|----------|--------|
| H1 | `finances.ts` monolith (2,913 LOC) | Largest frontend file | 0.4 / 5 |
| H2 | Initial bundle over budget | +90 kB over 500 kB warning | 10A |
| H3 | 7 duplicate inline modals | Not using overlay primitives | 5 |
| H4 | ESLint 200 errors | Blocks clean lint gate | 10A |
| H5 | Zero test coverage reporting | pytest-cov missing | 10A |
| H6 | Pydantic V2 deprecation warnings | 3 schema files | 10A |

### Medium — Post-v1 candidate

| ID | Risk | Evidence |
|----|------|----------|
| M1 | Token adoption 0% | JIT migration during feature sprints |
| M2 | `any` types (~50) | Type safety debt |
| M3 | CommonJS optimization bailouts | 4 node_modules warnings |
| M4 | Legacy `arthur.ts` + `budgets.ts` | Dead code |
| M5 | Node.js v23 in dev | Use LTS in CI |
| M6 | Low a11y coverage | 8 aria attributes app-wide |

### Low — Technical debt

| ID | Risk | Evidence |
|----|------|----------|
| L1 | `eslint-disable` in donut-chart | 1 file |
| L2 | Incomplete feature barrel exports | Only arthur has index |
| L3 | `ExperienceService` underused | 2 references |
| L4 | Font family naming inconsistency | Outfit vs Space Grotesk |

---

## 10. Sprint 0.2–0.7 Recommended Order

| Sprint | Story | Priority |
|--------|-------|----------|
| 0.2 | Dead route + import audit | Next |
| 0.3 | Remove `components/budgets/`, `features/arthur/arthur.ts` | High |
| 0.4 | Monolith inventory + extraction plan | High |
| 0.5 | Barrel export completion | Medium |
| 0.6 | Circular dependency scan | ✅ Done (baseline) |
| 0.7 | Git working tree stabilization | **Critical** |

---

## 11. Verification Commands (Baseline Snapshot)

```bash
# Frontend
cd frontend && npm run build          # PASS (590.45 kB initial, 5 warnings)
cd frontend && npm run lint             # FAIL (~200 errors)

# Backend
cd backend && source .venv/bin/activate && pytest -q   # PASS (16 passed, 3 warnings)

# Architecture
cd frontend && npx madge --circular --extensions ts src/main.ts  # PASS (0 cycles)
```

---

## 12. Definition of Done — Sprint 0.1

- [x] Frontend build status recorded
- [x] Backend test status recorded
- [x] Code health metrics captured
- [x] Architecture health assessed
- [x] UX debt inventoried
- [x] Design system health summarized (references -1.1 audit)
- [x] Performance baseline recorded (bundle sizes; Lighthouse deferred)
- [x] Production risk register created
- [x] No code fixes applied (baseline only)

**Next story:** Sprint 0.2 — Dead Route Audit

**Principal Architect review (2026-08-06):** Baseline accepted. Product success metrics, telemetry contract, AI gates, operational readiness, and UAT scenarios added to release criteria. Architecture Freeze Review required before Sprint 1.
