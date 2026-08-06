# Sprint 0.3 — Legacy Directory Purge

**Completed:** 2026-08-06  
**Scope:** Remove orphan legacy components with zero importers  
**Method:** Delete + verify build

---

## Summary

| Action | Path | LOC removed | Importers |
|--------|------|-------------|-----------|
| Deleted | `components/budgets/budgets.ts` | 259 | 0 |
| Deleted | `features/arthur/arthur.ts` | ~136 | 0 |
| Removed | `src/app/components/` directory | — | Empty after purge |

**Total removed:** ~395 lines of dead code

---

## Pre-delete verification

| Check | Result |
|-------|--------|
| `BudgetsComponent` / `app-budgets` references | 0 |
| `features/arthur/arthur` imports | 0 |
| `features/arthur/index.ts` exports legacy arthur | No — only workspace.page + snapshot |
| Route to legacy arthur | No — `/arthur` → `workspace.page.ts` |
| Budget logic duplication | Retained in `finances.ts` + `inbox.utils.ts` |

---

## Post-delete verification

```bash
cd frontend && npm run build    # PASS
rg "app/components/" frontend/src          # 0 matches
rg "budgets/budgets|arthur/arthur" frontend/src  # 0 matches
```

| Check | Result |
|-------|--------|
| `npm run build` | **PASS** |
| `src/app/components/` exists | **No** |
| Orphan grep | **0 matches** |

---

## Not in scope (deferred)

| Item | Sprint | Reason |
|------|--------|--------|
| `app.spec.ts` stale tests | 0.4+ | Separate from directory purge |
| Dashboard → arthur cross-feature import | 2.1 | Active code, not dead |
| Client 404 wildcard route | 0.4+ | Enhancement |

---

## Risk register updates

| ID | Status |
|----|--------|
| R5 Orphan `budgets.ts` | ✅ Resolved |
| R6 Orphan legacy `arthur.ts` | ✅ Resolved |

---

## Definition of Done — Sprint 0.3

- [x] Orphan files identified in 0.2 audit removed
- [x] `src/app/components/` directory eliminated
- [x] Zero import references to deleted files
- [x] `npm run build` passes
- [x] No new code added

**Next story:** Sprint 0.4 — Monolith inventory
