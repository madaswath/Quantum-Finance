# Sprint -1.1 — Design Token Audit

**Date:** 2026-08-06  
**Scope:** `frontend/src/app` + `frontend/src/styles.css`  
**Status:** Read-only audit (no migrations applied)

---

## Executive summary

The design token **files exist** but are **not consumed** by components. Every UI surface still uses inline Tailwind hex classes. Token adoption is **0%** outside `shared/design-system/tokens/`.

**Recommendation:** Story -1.1b should add missing tokens, wire CSS variables in `styles.css`, then migrate `shared/ui/*` before any feature work.

---

## Current token inventory

| File | Exports | Gaps |
|------|---------|------|
| `colors.ts` | `bgApp`, `cardBg`, `cardBorder`, text, 5 accents | No `surfaceElevated`, `inputBg`, `overlayBg`, `highlightBg`; no semantic success/warning/error |
| `spacing.ts` | `xs`–`xxl` (4px–48px) | No `3xl`, no component-specific spacing (card padding, chip gap) |
| `typography.ts` | 3 font families, 7 sizes | `fontDisplay` says Outfit but `styles.css` uses Space Grotesk; no line-height or weight tokens |

**Missing token categories:**

- Elevation (shadow, z-index layers)
- Border radius scale
- Motion (duration, easing)
- Opacity / overlay scrim
- Semantic colors (income, expense, transfer)

---

## Hardcoded hex violations

**Total:** ~141 hex literals across 16 files (excluding token source file duplicates).

### Top 10 files by violation count

| Rank | File | Count | Severity |
|------|------|-------|----------|
| 1 | `features/finances/finances.ts` | 58 | Blocker (monolith) |
| 2 | `features/goals/goals.ts` | 18 | High |
| 3 | `features/portfolio/portfolio.ts` | 15 | High |
| 4 | `app.html` | 14 | High (onboarding shell) |
| 5 | `features/settings/settings.ts` | 8 | Medium |
| 6 | `features/dashboard/overview.ts` | 4 | Medium |
| 7 | `shared/ui/glass-panel.ts` | 3 | **Blocker** (shared primitive) |
| 8 | `features/arthur/arthur.ts` | 3 | Medium (legacy) |
| 9 | `components/budgets/budgets.ts` | 3 | Low (dead code candidate) |
| 10 | `shared/charts/donut-chart.ts` | 2 | Medium |

### Most repeated raw colors (should become tokens)

| Hex | Occurrences | Proposed token |
|-----|-------------|----------------|
| `#080b11` | 26+ | `surface.app` / `--bg-app` (already in themes) |
| `#121620` | 12+ | `surface.card` / `ColorTokens.cardBg` |
| `#0b0e14` | 4+ | `surface.input` |
| `#0e1726` | 4+ | `surface.highlight` |
| `#10b981` / `#34d399` | 15+ | `semantic.income` |
| `#ef4444` | chart only | `semantic.expense` |

---

## Token adoption check

```text
ColorTokens / SpacingTokens / TypographyTokens imports in app code: 0
```

Tokens are defined but never imported. Components rely on Tailwind utility classes with literal hex values.

---

## Inline modal / overlay duplication

**7 inline `fixed inset-0 z-50` overlays** found — candidates for `pf-dialog` / `pf-bottom-sheet`:

| File | Count |
|------|-------|
| `features/finances/finances.ts` | 5 |
| `features/portfolio/portfolio.ts` | 1 |
| `components/budgets/budgets.ts` | 1 |
| `app.html` | 1 (mobile profile sheet) |

**Status:** `shared/ui/overlays/` now provides `BottomSheetComponent` and `DialogComponent` (Story -1.7). Migration is a separate story.

---

## Typography inconsistency

| Source | Display font |
|--------|--------------|
| `typography.ts` | Outfit |
| `styles.css` `@theme` | Space Grotesk |
| Components | `font-display` class (resolves to Space Grotesk) |

**Action:** Pick one display font and update `TypographyTokens.fontDisplay` to match.

---

## Magic pixel / micro-type violations

~36 files use arbitrary Tailwind sizes (`text-[10px]`, `text-[9px]`) instead of `TypographyTokens.fontSize.micro/xs`.

Shared components affected: `insight-card`, `metric-card`, `severity-badge`, `empty-state`, `smart-filter-chips`.

---

## Proposed token additions (Story -1.1b)

```typescript
// colors.ts additions
surface: {
  app: 'var(--bg-app)',
  card: 'var(--card-bg)',
  input: 'var(--surface-input, #0b0e14)',
  highlight: 'var(--surface-highlight, #0e1726)',
  overlay: 'var(--surface-overlay, rgba(2, 6, 23, 0.8))',
},
semantic: {
  income: 'var(--semantic-income, #34d399)',
  expense: 'var(--semantic-expense, #f43f5e)',
  transfer: 'var(--semantic-transfer, #60a5fa)',
},
```

```typescript
// elevation.ts (new)
export const ElevationTokens = {
  card: '0 8px 32px 0 rgba(0, 0, 0, 0.37)',
  overlay: 50,
  sheet: 50,
  toast: 60,
};
```

```typescript
// motion.ts (new)
export const MotionTokens = {
  fast: '150ms',
  normal: '280ms',
  easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
};
```

---

## Migration order (Story -1.1b through -1.2)

1. Extend token files + CSS variables in `styles.css`
2. Migrate `shared/ui/*` (glass-panel, insight-card, metric-card)
3. Migrate `experience/*` (health-strip, executive-hero)
4. Defer legacy monoliths (`finances.ts`, `goals.ts`, `portfolio.ts`) until workspace sprints

---

## Story -1.1 Definition of Done

- [x] Token inventory documented
- [x] Violation files ranked by severity
- [x] Proposed token additions listed
- [x] Migration order defined
- [ ] No code changes (audit only)

**Next story:** -1.1b — Add missing tokens + CSS variable bridge (no feature migration)
