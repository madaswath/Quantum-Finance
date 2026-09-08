# PocketFi v3 — Semantic Color & Theme Architecture

## 1. Architecture Overview

PocketFi v3 replaces hardcoded palette classes (e.g. `emerald-500`, `rose-500`, `cyan-400`, `purple-500`, `slate-*`, `zinc-*`, `bg-white/10`) and ad-hoc ternary light-mode branches with a **semantic, CSS token-driven design system**.

Tokens are defined as CSS custom properties in `src/index.css` under `:root` (dark default) and `html.light` / `html[data-theme="light"]`, and mapped to Tailwind utility classes in `tailwind.config.js`.

---

## 2. Token Specification

### Surface & Page
| Utility / Token | Dark Value | Light Value | Purpose |
|-----------------|------------|-------------|---------|
| `bg-page` / `--pf-page-bg` | `#0f1117` | `#f4f6fb` | Application canvas background |
| `bg-surface` / `--pf-surface` | `#161922` | `#ffffff` | Standard card / panel surface |
| `bg-surface-elevated` / `--pf-surface-elevated` | `#1e2230` | `#ffffff` | Modals, dropdowns, popovers |
| `bg-surface-muted` / `--pf-surface-muted` | `#1a1e2b` | `#f1f4f9` | Table headers, secondary controls |

### Borders
| Utility / Token | Dark Value | Light Value | Purpose |
|-----------------|------------|-------------|---------|
| `border-border` / `--pf-border` | `#252b3b` | `#e2e8f0` | Standard card & container borders |
| `border-border-subtle` / `--pf-border-subtle` | `#1e2333` | `#f1f5f9` | Row dividers, subtle separators |

### Typography
| Utility / Token | Dark Value | Light Value | Purpose |
|-----------------|------------|-------------|---------|
| `pf-text` / `--pf-text` | `#e8edf5` | `#0f172a` | High-contrast primary headings & body |
| `pf-text-secondary` / `--pf-text-secondary` | `#94a3b8` | `#475569` | Secondary labels, descriptions |
| `pf-text-muted` / `--pf-text-muted` | `#64748b` | `#64748b` | Timestamps, metadata, hints |

### Financial Semantics (Income vs Expense)
| Token Group | Dark Token | Light Token | Purpose |
|-------------|------------|-------------|---------|
| **Income** | `--pf-income: #34d399` | `--pf-income: #059669` | Financial credit / positive cashflow |
| | `--pf-income-muted: rgba(52, 211, 153, 0.12)` | `--pf-income-muted: rgba(5, 150, 105, 0.10)` | Income pill/badge background |
| | `--pf-income-border: rgba(52, 211, 153, 0.25)` | `--pf-income-border: rgba(5, 150, 105, 0.25)` | Income pill border |
| **Expense** | `--pf-expense: #f87171` | `--pf-expense: #dc2626` | Financial debit / spending |
| | `--pf-expense-muted: rgba(248, 113, 113, 0.12)` | `--pf-expense-muted: rgba(220, 38, 38, 0.10)` | Expense pill/badge background |
| | `--pf-expense-border: rgba(248, 113, 113, 0.25)` | `--pf-expense-border: rgba(220, 38, 38, 0.25)` | Expense pill border |

### State Semantics (Success / Danger / Warning / Info / AI)
- `pf-badge-success` / `text-success` vs `pf-badge-danger` / `text-danger` for operation state.
- `pf-btn-ai` / `pf-badge-ai` / `--pf-ai` for Arthur AI actions and suggestions.
- `pf-btn-primary` / `bg-primary` for brand actions.

---

## 3. Chart Color Utilities

All charts (Recharts) consume semantic hex and CSS variable tokens from `src/utils/chartColors.ts`:
- `CHART_COLORS.income`
- `CHART_COLORS.expense`
- `CHART_COLORS.investment`
- `CHART_COLORS.series` (50/30/20 budget breakdown, asset allocations)
- `CHART_COLORS.grid` & `CHART_COLORS.axis`

---

## 4. Verification

Run the TypeScript build to ensure zero compilation or type errors:
```bash
cd frontend && npm run build
```
Result: `tsc -b && vite build` completes with exit code 0.
