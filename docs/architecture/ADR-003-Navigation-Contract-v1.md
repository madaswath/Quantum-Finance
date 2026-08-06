# ADR-003: Top-Level Navigation Contract v1

* **Status**: Accepted
* **Date**: 2026-08-06
* **Sprint**: Architecture Freeze
* **Approved by**: Principal Architect

## Need

During Sprints 1–9, feature work could reorder or add top-level navigation entries, breaking user muscle memory and workspace registry consistency.

## Decision

**Freeze top-level primary navigation order** for v1.0:

```text
1. Dashboard      /dashboard
2. Ledger (Inbox) /finances
3. Portfolio      /portfolio   (nav label: Wealth)
4. Goals          /goals
5. Arthur         /arthur
6. Activity       /activity
7. Settings       /settings
```

### Rules

| Rule | Detail |
|------|--------|
| Order | `navOrder` in `workspace.registry.ts` is frozen |
| Labels | Nav labels may polish copy; routes must not change |
| New top-level item | Requires ADR + registry update |
| Utility routes | `/feedback`, `/admin` remain outside primary nav |
| Mobile bottom nav | Subset only: Dashboard, Inbox, Wealth (per registry `showInMobileNav`) |
| Reports workspace | Remains alias to `/dashboard` until Sprint 9 |

## Alternatives considered

1. **Free-form nav per sprint** — rejected; inconsistent UX.
2. **Arthur first** — rejected; Dashboard remains home anchor.

## Consequences

- **Positive**: Predictable IA; registry is single source of truth.
- **Negative**: Monthly Review (Sprint 9) cannot get own route without ADR.
- **Waivers created**: None.

Implementation: [`workspace.registry.ts`](../../frontend/src/app/workspaces/registry/workspace.registry.ts)
