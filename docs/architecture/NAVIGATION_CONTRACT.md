# Navigation Contract v1.0 (Frozen)

**Status:** Frozen — changes require ADR  
**ADR:** [ADR-003](./ADR-003-Navigation-Contract-v1.md)  
**Source of truth:** `frontend/src/app/workspaces/registry/workspace.registry.ts`

---

## Primary navigation (desktop sidebar)

| Order | Nav label | Workspace ID | Route | Mobile nav |
|------:|-----------|--------------|-------|:----------:|
| 1 | Dashboard | `dashboard` | `/dashboard` | ✅ |
| 2 | Inbox | `finances` | `/finances` | ✅ |
| 3 | Wealth | `portfolio` | `/portfolio` | ✅ |
| 4 | Goals | `goals` | `/goals` | ❌ |
| 5 | Arthur | `arthur` | `/arthur` | ❌ |
| 6 | Activity | `activity` | `/activity` | ❌ |
| 7 | Settings | `settings` | `/settings` | ❌ |

## Outside primary nav (utility)

| Route | Purpose | Registry entry |
|-------|---------|----------------|
| `/feedback` | Support feedback | None |
| `/admin` | Admin console | `admin` (adminOnly) |
| `/dashboard` | Monthly Review alias | `reports` (hidden nav) |

## Change process

1. Propose ADR in `docs/architecture/`.
2. Principal Architect approval.
3. Update `workspace.registry.ts` + this document.
4. Verify mobile + desktop nav via `WorkspaceRegistryService`.

## PR check

Every PR touching navigation must answer: **Does this change top-level nav order or routes?** If yes → ADR required.
