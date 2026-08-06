# AI Coding Standards & Prohibitions

> **Cursor agents:** Mirrored in `.cursor/rules/01-coding-standards.mdc` (`alwaysApply: true`). Update both when changing standards.

The following prohibitions apply strictly to all AI agents working on PocketFi:

## ABSOLUTE NO LIST

- ❌ Business logic in components
- ❌ HTTP requests inside components
- ❌ Analytics calculations inside components
- ❌ Hardcoded backend endpoints
- ❌ Hardcoded hex colors (use design tokens)
- ❌ Hardcoded pixel spacing (use spacing tokens)
- ❌ Duplicate TypeScript interfaces or models
- ❌ Duplicate DTO schemas
- ❌ Duplicate signal stores
- ❌ Duplicate calculations
- ❌ Duplicate CSS utility classes
- ❌ Duplicate Signals
- ❌ Duplicate API mappings
- ❌ Duplicate chart components
- ❌ Duplicate card components
- ❌ Duplicate dialog overlays

---

## FILE OWNERSHIP & BOUNDARIES

- **`core/`**: Platform services, HTTP client API wrappers, Interceptors, Global Models, Guards, Configuration. *Nothing else.*
- **`shared/`**: Reusable UI components, Charts, Dialog wrappers, Input fields, Cards, Tables. *Never business logic.*
- **`experience/`**: Workspace layout primitives (`PageShell`, `ExecutiveHero`, `HealthStrip`, `Timeline`, `Activity`, `Guidance`). *No business logic.*
- **`workspaces/`**: Workspace orchestrators (`WorkspaceContext` builders) and `WorkspaceRegistry`. *Journey composition only — no HTTP, no feature UI.*
- **`features/`**: Domain behavior, feed items, tables, forms, local feature services. *No layout ownership.*
- **`services/`**: Business behavior and domain analytics logic.
- **`store/`**: Reactive signals state. *Only state.*
- **`api/`**: HTTP communication calls only.
