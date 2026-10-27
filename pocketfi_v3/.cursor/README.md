# Cursor rules (`pocketfi_v3/.cursor/rules/`)

Project rules are **`.mdc` files** with YAML frontmatter. Cursor loads them automatically when you work in this repo.

| Rule file | `alwaysApply` | Globs | Purpose |
|-----------|---------------|-------|---------|
| `01-token-efficient-development.mdc` | **yes** | — | Small context, narrow file scope, PocketFi invariants, when to use deep reasoning |
| `02-minimal-change.mdc` | **yes** | — | Smallest correct diff; no drive-by refactors |
| `03-task-scope.mdc` | **yes** | — | Scope levels 1–4; expand only with evidence |
| `pocketfi-ui-contract.mdc` | no | `pocketfi_v3/frontend/**/*` | Responsive UX, mobile vs desktop, PremiumGate, touch targets |
| `pocketfi-theme-refactor.mdc` | no | `pocketfi_v3/frontend/**/*` | Semantic tokens; no ad-hoc Tailwind color patches |

## Always-on (every chat)

1. **Token-efficient development** — prefer `@file` over whole repo; ignore `node_modules`, `dist`, etc. (see repo root `.cursorignore`).
2. **Minimal change** — only touch files required for the task.
3. **Task scope** — start at Level 1; widen only when needed.

## Frontend-only (when editing matching files)

4. **UI contract** — `lg` breakpoint split, bottom nav, `useAsyncState`, backend authority for money/entitlements.
5. **Theme refactor** — `--pf-*` tokens, paired foregrounds, `.pf-btn-*` / `.pf-card-*` classes.

## Related docs (referenced by rules)

- `docs/architecture/DOMAIN_ARCHITECTURE.md`
- `frontend/docs/UI_IMPLEMENTATION_CONTRACT.md`
- `frontend/docs/THEME_REFACTOR.md`
- `docs/README.md` — ops and deploy docs index

## Root `.cursorignore`

At **`Quantum-Finance/.cursorignore`**: keeps Cursor index small (deps, build output, caches, large binaries). Does not affect git.
