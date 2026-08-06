# Sprint 0.2 — Dead Route & Import Audit

**Generated:** 2026-08-06  
**Scope:** Frontend routes, workspace registry, navigation references, orphan modules  
**Method:** Read-only audit (no fixes applied)  
**Build verification:** `npm run build` — PASS (post-audit)

---

## Executive Summary

| Category | Finding |
|----------|---------|
| Registered routes | 9 active + 1 root redirect |
| Broken navigation targets | **2 references to `/ledger`** (route does not exist) |
| Orphan components | **2 files** (never imported) |
| Cross-feature imports | **1 violation** (dashboard → arthur) |
| Missing client 404 route | No `**` fallback in `app.routes.ts` |
| Registry gaps | `feedback` not in workspace registry; `reports` aliases `/dashboard` |
| Stale tests | `app.spec.ts` references removed `App` API |

**Verdict:** No build-breaking import errors. **2 runtime navigation bugs** (Critical). Proceed to Sprint 0.3 after 0.2b fixes.

---

## 1. Route ↔ Registry Matrix

| Path | Route file | Lazy component | Registry workspace | Nav | Status |
|------|------------|----------------|-------------------|-----|--------|
| `''` | ✅ | redirect guard | — | — | ✅ Root → `/dashboard` if authed |
| `/dashboard` | ✅ | `OverviewComponent` | `dashboard` | Primary + mobile | ✅ |
| `/finances` | ✅ | `FinancesShellPage` | `finances` | Primary + mobile | ✅ |
| `/portfolio` | ✅ | `PortfolioComponent` | `portfolio` | Primary + mobile | ✅ |
| `/goals` | ✅ | `GoalsComponent` | `goals` | Primary | ✅ |
| `/activity` | ✅ | `ActivityCenterPage` | `activity` | Primary | ✅ |
| `/arthur` | ✅ | `ArthurWorkspacePage` | `arthur` | Primary | ✅ |
| `/settings` | ✅ | `SettingsComponent` | `settings` | Primary | ✅ |
| `/admin` | ✅ | `AdminConsoleComponent` | `admin` | Primary (admin) | ✅ |
| `/feedback` | ✅ | `FeedbackComponent` | ❌ none | Sidebar link in `app.html` | 🟡 Utility route |
| `/ledger` | ❌ | — | ❌ | Referenced in code | 🔴 **DEAD TARGET** |
| `/onboarding` | ❌ | — | ❌ | Planned Sprint 1 | 🟡 Not yet implemented |
| `/reports` | ❌ | — | `reports` → `/dashboard` | Hidden nav | 🟡 Intentional alias (Sprint 9) |
| `**` (404) | ❌ | — | — | — | 🟡 Unknown paths unhandled |

### Lazy-load export verification

All `loadComponent` targets resolve to exported classes — **no broken lazy imports**.

| Route | Export | File |
|-------|--------|------|
| `/dashboard` | `OverviewComponent` | `features/dashboard/overview.ts` |
| `/finances` | `FinancesShellPage` | `features/finances/pages/finances-shell.page.ts` |
| `/portfolio` | `PortfolioComponent` | `features/portfolio/portfolio.ts` |
| `/goals` | `GoalsComponent` | `features/goals/goals.ts` |
| `/activity` | `ActivityCenterPage` | `features/notifications/pages/activity-center.page.ts` |
| `/arthur` | `ArthurWorkspacePage` | `features/arthur/pages/workspace.page.ts` |
| `/settings` | `SettingsComponent` | `features/settings/settings.ts` |
| `/feedback` | `FeedbackComponent` | `features/feedback/feedback.ts` |
| `/admin` | `AdminConsoleComponent` | `features/admin-console/admin-console.ts` |

---

## 2. Broken Navigation References

### Critical — `/ledger` route does not exist

| File | Line | Code | Impact |
|------|------|------|--------|
| `app.ts` | 278 | `this.router.navigate(['/ledger'])` | Onboarding CSV import → blank/redirect |
| `portfolio/portfolio.ts` | 659 | `this.router.navigate(['/ledger'])` | Portfolio CSV import → blank/redirect |

**Expected target:** `/finances` (with optional `?quick_action=import` or spreadsheet mode toggle).

### High — `quick_action` query param not handled in inbox mode

| Source | Behavior |
|--------|----------|
| `app.ts:69` | Navigates to `/finances?quick_action={action}` |
| `finances-shell.page.ts` | Defaults to **inbox** view |
| `financial-inbox.page.ts` | Does **not** read `quick_action` |
| `finances.ts` | Reads `quick_action` — only loaded in **spreadsheet** mode |

**Impact:** Shell quick actions (add expense, import) silently fail when inbox is default UX.

---

## 3. Orphan Modules (no importers)

| File | Selector | LOC | Sprint |
|------|----------|-----|--------|
| `components/budgets/budgets.ts` | `app-budgets` | 259 | 0.3 delete |
| `features/arthur/arthur.ts` | `app-arthur` | ~136 | 0.3 delete |

**Verified:** Zero `import` statements reference either file.

### Deleted legacy paths — clean

No remaining imports to `src/app/components/{admin,arthur,feedback,finances,goals,overview,portfolio,settings}` or `src/app/donut-chart.ts`. Git deletions are safe to finalize in 0.3.

---

## 4. Architecture Import Violations

| Severity | From | To | File |
|----------|------|-----|------|
| **High** | `features/dashboard` | `features/arthur/components/arthur-snapshot` | `overview.ts:20` |

**Rule violated:** Features MUST NOT import other features directly.

**Recommended fix (Sprint 0.2b or 2.1):** Move `ArthurSnapshotComponent` to `shared/ui/` or export via a workspace-level facade; dashboard consumes shared primitive only.

### Clean boundaries (verified)

| Layer | Imports features? |
|-------|-------------------|
| `experience/` | ❌ No |
| `shared/` | ❌ No |
| `core/` | ❌ No |
| Cross-feature (other) | ❌ None besides dashboard→arthur |

---

## 5. Registry ↔ Navigation Consistency

### Registry workspaces without dedicated routes

| Workspace ID | Registry route | Notes |
|--------------|----------------|-------|
| `reports` | `/dashboard` | Shares dashboard route until Sprint 9 monthly review page |

### Routes without registry entries

| Route | In nav? | Recommendation |
|-------|---------|----------------|
| `/feedback` | Sidebar + mobile sheet | Add utility entry to registry OR document as non-workspace route |

### `WorkspaceId` type coverage

```typescript
'dashboard' | 'finances' | 'portfolio' | 'goals' | 'arthur' | 'reports' | 'activity' | 'settings' | 'admin'
```

`feedback` is correctly **excluded** — not a workspace.

---

## 6. SSR / Server Routes

| File | Config | Risk |
|------|--------|------|
| `app.routes.server.ts` | `path: '**'` → prerender | Low — prerenders all client routes including non-existent `/ledger` paths |

No server-only dead routes found.

---

## 7. Stale Test References

| File | Issue | Severity |
|------|-------|----------|
| `app.spec.ts` | References `activeTab()`, `autoSignInDemo()`, `token()`, `user()` on `App` — **removed from `app.ts`** | High |

Frontend test suite could not be verified (`ng test --run` unsupported). Tests likely fail if executed.

---

## 8. Findings Table (Severity-Ordered)

| ID | Severity | Finding | Files | Sprint fix |
|----|----------|---------|-------|------------|
| R1 | **Critical** | `/ledger` navigations hit non-existent route | `app.ts`, `portfolio.ts` | 0.2b |
| R2 | **Critical** | `quick_action` broken in inbox-default mode | `app.ts`, `finances-shell.page.ts` | 0.2b |
| R3 | **High** | Cross-feature import dashboard→arthur | `overview.ts` | 2.1 or 0.2b |
| R4 | **High** | `app.spec.ts` stale — tests reference removed API | `app.spec.ts` | 0.2b |
| R5 | **Medium** | Orphan `budgets.ts` component | `components/budgets/` | 0.3 |
| R6 | **Medium** | Orphan legacy `arthur.ts` | `features/arthur/arthur.ts` | 0.3 |
| R7 | **Medium** | No client-side 404 / wildcard route | `app.routes.ts` | 0.2b |
| R8 | **Low** | `/feedback` not in workspace registry | `workspace.registry.ts` | 0.5 |
| R9 | **Low** | `reports` workspace shares `/dashboard` route | registry | Sprint 9 |
| R10 | **Low** | `/onboarding` route missing | — | Sprint 1.4 |

---

## 9. Recommended Story 0.2b (Fixes)

Max 5 files per story discipline:

**Batch A — Navigation fixes (2 files):**
1. `app.ts` — `/ledger` → `/finances?quick_action=import`
2. `portfolio.ts` — `/ledger` → `/finances?quick_action=import`

**Batch B — Quick action wiring (1–2 files):**
3. `finances-shell.page.ts` — read `quick_action` query param; switch to spreadsheet or delegate to inbox handler

**Batch C — Optional in 0.2b or defer:**
4. `app.routes.ts` — add `{ path: '**', redirectTo: 'dashboard' }` or NotFound component
5. `app.spec.ts` — update or remove stale tests

---

## 10. Verification

```bash
# Build (must pass)
cd frontend && npm run build

# Grep checks (post-fix)
rg "navigate\(\['/ledger'\]" frontend/src   # expect 0 matches
rg "app/components/" frontend/src          # expect 0 matches
rg "from ['\"].*features/arthur" frontend/src/app/features/dashboard  # expect 0 after fix
```

---

## 11. Definition of Done — Sprint 0.2

- [x] Route ↔ registry matrix documented
- [x] Lazy-load targets verified
- [x] Dead navigation targets identified
- [x] Orphan modules identified
- [x] Cross-feature imports scanned
- [x] Severity-ordered findings table
- [x] Story 0.2b scope defined
- [x] No code changes (audit only)

**Next story:** Sprint 0.3 — Legacy directory purge

---

## 12. Sprint 0.2b — Resolution (2026-08-06)

| ID | Fix | File |
|----|-----|------|
| R1 | `/ledger` → `/finances?quick_action=import` | `app.ts`, `portfolio.ts` |
| R2 | Shell switches to spreadsheet when `quick_action` or pending CSV | `finances-shell.page.ts` |

**Verification:** `npm run build` PASS; `rg "navigate\(\['/ledger'\]"` → 0 matches.

**Deferred:** R3 (cross-feature import), R4 (stale tests), R7 (404 route) → Sprint 0.3+ / 2.1
