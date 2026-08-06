# PocketFi Cursor Rules

Cursor loads `.mdc` files from this folder automatically. They mirror `docs/` so agents apply the same standards every session.

## Doc → Rule mapping

| Source doc | Cursor rule | `alwaysApply` |
|------------|-------------|---------------|
| `docs/ai/AI_ENGINEERING_CHARTER.md` | `00-engineering-charter.mdc` | ✅ |
| `docs/ai/AI_CODING_STANDARDS.md` | `01-coding-standards.mdc` | ✅ |
| `docs/ai/DEFINITION_OF_DONE.md` | `02-definition-of-done.mdc` | ✅ |
| `docs/ai/CURSOR_SYSTEM_PROMPT.md` | `03-implementation-engineer.mdc` | ✅ |
| `docs/ai/GEMINI_SYSTEM_PROMPT.md` | `04-product-architect.mdc` | ✅ |
| Frontend conventions | `10-frontend-workspace.mdc` | When `frontend/**` in context |
| Backend conventions | `11-backend-layers.mdc` | When `backend/**` in context |

**Architecture ADRs** (`docs/architecture/`) are reference-only — not mirrored as Cursor rules. Use `@docs/architecture/ADR-001-...` for structural decisions.

## Project state

Current roadmap and workspace status: `conversation-context.md` (reference with `@conversation-context.md` in chat).

## Maintenance

When you change standards in `docs/`, update the matching `.mdc` file so Cursor and docs stay in sync.
