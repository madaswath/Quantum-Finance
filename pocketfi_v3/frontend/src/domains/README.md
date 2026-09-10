# Domain modules

Incremental migration from flat `pages/` + `components/` to bounded contexts.

| Domain | Path | Notes |
|--------|------|-------|
| arthur | `domains/arthur/` | Review & apply proposals |
| billing | `domains/billing/` | Entitlements cache only |
| dashboard | `domains/dashboard/` | Wealth cockpit |
| engagement | `domains/engagement/` | Gamification (below financial KPIs) |
| ledger | `domains/ledger/` | Transactions + proposals |

Import from domain barrels in new code; legacy imports remain valid during migration.
