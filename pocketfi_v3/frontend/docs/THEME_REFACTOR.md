# PocketFi v2 — Theme Refactor Specification

**Status:** Implemented (Phases 1–3). Remaining: decorative gradients, chart axis hex in 2 files, slate branches in light-mode ternaries.

**Related:** [`UI_IMPLEMENTATION_CONTRACT.md`](./UI_IMPLEMENTATION_CONTRACT.md)

---

## 1. Problem statement

PocketFi currently runs **three overlapping color systems**:

```text
1. --pf-* semantic CSS tokens          (index.css :root / .light-mode)
2. Tailwind semantic aliases           (primary, cyanAccent → var(--pf-primary))
3. Hardcoded Tailwind palette utilities (text-purple-300, bg-emerald-500/20, text-white)
```

Dark mode masks the inconsistency. Light mode exposes it: invisible borders, low-contrast buttons, broken `text-white` on colored backgrounds, and `cyanAccent` meaning green as a background but cyan as text.

### Root causes in current code

| Issue | Location | Effect |
|-------|----------|--------|
| `--pf-surface-glass`, `--pf-border-subtle` not overridden in light | `index.css` `:root` only | Translucent dark tokens on light page |
| Global `.light-mode .text-white → var(--pf-text)` | `index.css` ~L306 | Breaks white labels on primary/danger buttons and icons |
| 200+ `.light-mode .bg-*-500/20` patch rules | `index.css` L257–280 | Unmaintainable; strips semantic tint entirely |
| `cyanAccent: 'var(--pf-primary)'` in Tailwind | `tailwind.config.js` L22 | Name implies cyan; value is brand green |
| `.light-mode .text-cyanAccent → #0e7490` | `index.css` L330 | Same token = green bg, cyan text |
| Forms hardcode `#ffffff` / `rgba(255,255,255,0.06)` | `.pf-field`, `.pf-select` | Light mode needs separate overrides |
| Chart colors inline in components | Various pages | Not theme-token driven |

---

## 2. Target architecture

```text
                 POCKETFI DESIGN TOKENS
                         │
          ┌──────────────┴──────────────┐
          │                             │
       DARK MODE                    LIGHT MODE
    :root / .theme-dark              .light-mode
          │                             │
          └──────────────┬──────────────┘
                         ↓
                 SEMANTIC TOKENS (--pf-*)
                         │
       ┌─────────────────┼─────────────────┐
       │                 │                 │
     Brand           Semantic           Surface
   (PocketFi)      success/danger/      page/card/
                   warning/info/ai      elevated/modal
                         │
                         ↓
                   COMPONENT CLASSES
              (.pf-btn-*, .pf-banner-*, .pf-chip-*)
```

### Golden rules

1. **`text-white` always means white.** Never globally remap palette utilities by theme.
2. **Semantic UI uses `--pf-*` tokens or `.pf-*` component classes.** Not `bg-emerald-500/20`.
3. **Chart colors ≠ UI semantic colors.** Separate `--pf-chart-*` tokens.
4. **Light mode defines every token explicitly.** No "not overridden" entries.
5. **Rename `cyanAccent` → `brand`.** Deprecate `emeraldAccent`, `purpleAccent` as Tailwind color names.

---

## 3. Token catalog

### 3.1 Core surfaces & text

| Token | Dark | Light |
|-------|------|-------|
| `--pf-page` | `#121212` | `#F6F8F7` |
| `--pf-surface` | `rgba(255,255,255,0.03)` | `#FFFFFF` |
| `--pf-surface-muted` | `rgba(255,255,255,0.04)` | `#F1F5F3` |
| `--pf-surface-elevated` | `rgba(255,255,255,0.06)` | `#FFFFFF` |
| `--pf-surface-overlay` | `rgba(0,0,0,0.6)` | `rgba(16,32,24,0.42)` |
| `--pf-border` | `rgba(255,255,255,0.10)` | `#D7E0DB` |
| `--pf-border-subtle` | `rgba(255,255,255,0.08)` | `#E6ECE8` |
| `--pf-border-strong` | `rgba(255,255,255,0.18)` | `#BFD5C7` |
| `--pf-text` | `#F8FAFC` | `#102018` |
| `--pf-text-secondary` | `#CBD5E1` | `#405248` |
| `--pf-text-muted` | `#86868B` | `#687970` |
| `--pf-text-disabled` | `#64748B` | `#94A3B8` |

**Migration:** `--pf-surface-glass` → `--pf-surface-elevated` (remove "glass" from semantic layer).

**Migration:** `--pf-primary` → `--pf-brand` (keep `--pf-primary` as alias during transition).

### 3.2 Brand (PocketFi green)

| Token | Dark | Light |
|-------|------|-------|
| `--pf-brand` | `#58D68D` | `#2D5A41` |
| `--pf-brand-hover` | `#70E0A0` | `#234A34` |
| `--pf-brand-active` | `#3FC77A` | `#1B3C2A` |
| `--pf-brand-fg` | `#07110B` | `#FFFFFF` |
| `--pf-brand-bg` | `rgba(88,214,141,0.12)` | `#E8F2EC` |
| `--pf-brand-border` | `rgba(88,214,141,0.28)` | `#BFD5C7` |
| `--pf-brand-muted` | `rgba(88,214,141,0.14)` | `#E8F2EC` |

### 3.3 Success / Income

Distinct from brand — finance apps must not conflate "PocketFi" with "money in."

| Token | Dark | Light |
|-------|------|-------|
| `--pf-success` | `#34D399` | `#047857` |
| `--pf-success-fg` | `#ECFDF5` | `#047857` |
| `--pf-success-bg` | `rgba(52,211,153,0.12)` | `#ECFDF5` |
| `--pf-success-border` | `rgba(52,211,153,0.28)` | `#A7F3D0` |

**Alias during migration:** `--pf-income` → `--pf-success` (same values).

### 3.4 Danger / Expense

| Token | Dark | Light |
|-------|------|-------|
| `--pf-danger` | `#FB7185` | `#BE123C` |
| `--pf-danger-fg` | `#FFF1F2` | `#BE123C` |
| `--pf-danger-bg` | `rgba(251,113,133,0.12)` | `#FFF1F2` |
| `--pf-danger-border` | `rgba(251,113,133,0.28)` | `#FECDD3` |

**Alias:** `--pf-expense` → `--pf-danger`.

### 3.5 Warning / FIRE

| Token | Dark | Light |
|-------|------|-------|
| `--pf-warning` | `#FBBF24` | `#B45309` |
| `--pf-warning-fg` | `#FFFBEB` | `#B45309` |
| `--pf-warning-bg` | `rgba(251,191,36,0.12)` | `#FFFBEB` |
| `--pf-warning-border` | `rgba(251,191,36,0.28)` | `#FDE68A` |

### 3.6 Info

| Token | Dark | Light |
|-------|------|-------|
| `--pf-info` | `#67E8F9` | `#0E7490` |
| `--pf-info-fg` | `#ECFEFF` | `#0E7490` |
| `--pf-info-bg` | `rgba(103,232,249,0.12)` | `#ECFEFF` |
| `--pf-info-border` | `rgba(103,232,249,0.28)` | `#A5F3FC` |

### 3.7 Investment

| Token | Dark | Light |
|-------|------|-------|
| `--pf-investment` | `#60A5FA` | `#1D4ED8` |
| `--pf-investment-fg` | `#EFF6FF` | `#1D4ED8` |
| `--pf-investment-bg` | `rgba(96,165,250,0.12)` | `#EFF6FF` |
| `--pf-investment-border` | `rgba(96,165,250,0.28)` | `#BFDBFE` |

### 3.8 AI (Arthur)

| Token | Dark | Light |
|-------|------|-------|
| `--pf-ai` | `#A855F7` | `#6D28D9` |
| `--pf-ai-fg` | `#FFFFFF` | `#FFFFFF` |
| `--pf-ai-bg` | `rgba(168,85,247,0.12)` | `#F5F3FF` |
| `--pf-ai-surface` | `rgba(168,85,247,0.06)` | `#FAF8FF` |
| `--pf-ai-border` | `rgba(168,85,247,0.28)` | `#DDD6FE` |
| `--pf-ai-muted` | `#D8B4FE` | `#7C3AED` |

### 3.9 Elevation (shadows)

| Token | Value (both themes, rgba base `#102018`) |
|-------|---------------------------------------------|
| `--pf-shadow-card` | `0 1px 2px rgba(16,32,24,0.04)` |
| `--pf-shadow-elevated` | `0 8px 24px rgba(16,32,24,0.08)` |
| `--pf-shadow-modal` | `0 20px 60px rgba(16,32,24,0.16)` |

Dark mode may use stronger modal shadow: `0 20px 60px rgba(0,0,0,0.45)`.

### 3.10 Chart palette (UI-independent)

| Token | Dark | Light |
|-------|------|-------|
| `--pf-chart-income` | `#34D399` | `#059669` |
| `--pf-chart-expense` | `#FB7185` | `#E11D48` |
| `--pf-chart-investment` | `#60A5FA` | `#2563EB` |
| `--pf-chart-transfer` | `#67E8F9` | `#0891B2` |
| `--pf-chart-grid` | `rgba(255,255,255,0.08)` | `#E6ECE8` |
| `--pf-chart-axis` | `#86868B` | `#687970` |
| `--pf-chart-tooltip-bg` | `#18181C` | `#FFFFFF` |
| `--pf-chart-tooltip-border` | `#3F3F46` | `#D7E0DB` |
| `--pf-chart-tooltip-text` | `#F8FAFC` | `#102018` |

**Category segment colors** (donut only — never for UI text):

Keep existing fixed palette in `chartTheme.ts` / category config. Do not reuse `#f97316` etc. for buttons or labels.

### 3.11 Controls (chips, filters, nav idle)

| Token | Dark | Light |
|-------|------|-------|
| `--pf-control-bg` | `rgba(255,255,255,0.06)` | `#FFFFFF` |
| `--pf-control-border` | `rgba(255,255,255,0.10)` | `#D7E0DB` |
| `--pf-control-hover-bg` | `rgba(255,255,255,0.10)` | `#F1F5F3` |
| `--pf-control-active-bg` | `rgba(88,214,141,0.18)` | `#E8F2EC` |
| `--pf-control-active-border` | `rgba(88,214,141,0.40)` | `#2D5A41` |
| `--pf-control-active-fg` | `#F8FAFC` | `#234A34` |

**Sidebar active (light)** — use control-active tokens, **not** solid `--pf-brand` fill:

```css
.light-mode .pf-nav-active {
  background: var(--pf-control-active-bg);
  color: var(--pf-control-active-fg);
  border-color: var(--pf-control-active-border);
}
```

Reserve solid `--pf-brand` for primary CTAs only.

---

## 4. CSS implementation (`index.css`)

### 4.1 Replace `:root` block

```css
:root,
.theme-dark {
  /* Core — see §3.1 */
  --pf-page: #121212;
  --pf-surface: rgba(255, 255, 255, 0.03);
  /* … all dark tokens from §3 … */

  /* Back-compat aliases (remove in Phase 3) */
  --pf-primary: var(--pf-brand);
  --pf-primary-foreground: var(--pf-brand-fg);
  --pf-primary-muted: var(--pf-brand-muted);
  --pf-income: var(--pf-success);
  --pf-expense: var(--pf-danger);
  --pf-surface-card-bg: var(--pf-surface);
  --pf-surface-card-border: var(--pf-border);
  --pf-surface-glass: var(--pf-surface-elevated);
}

.light-mode {
  /* Every token explicitly set — see §3 tables */
  --pf-page: #F6F8F7;
  --pf-surface: #FFFFFF;
  --pf-surface-muted: #F1F5F3;
  --pf-surface-elevated: #FFFFFF;
  --pf-border-subtle: #E6ECE8;
  /* … */
}
```

### 4.2 Delete (Phase 1)

Remove these anti-patterns from `index.css`:

```css
/* DELETE */
.light-mode .text-white { color: var(--pf-text) !important; }
.light-mode .text-purple-300 { color: #6d28d9 !important; }
.light-mode .text-emerald-300 { color: #047857 !important; }
/* … all .light-mode .text-{palette}-{shade} overrides … */
.light-mode .bg-emerald-500\/20 { background-color: var(--pf-surface) !important; }
/* … all .light-mode .bg-{palette}-500\/{opacity} overrides … */
```

Replace with component classes that read semantic tokens directly.

### 4.3 Keep (temporarily)

Until components migrate:

- `.light-mode .glass-card` → map to `--pf-surface-elevated` + `--pf-shadow-card`
- Form control light overrides (`.pf-field`, `.pf-select`) — refactor to token-based defaults
- Modal overlay `rgba(15,23,42,0.42)` → `--pf-surface-overlay`

---

## 5. Tailwind config migration

### 5.1 Target `tailwind.config.js`

```js
colors: {
  brand: {
    DEFAULT: 'var(--pf-brand)',
    foreground: 'var(--pf-brand-fg)',
    muted: 'var(--pf-brand-bg)',
    border: 'var(--pf-brand-border)',
  },
  success: {
    DEFAULT: 'var(--pf-success)',
    foreground: 'var(--pf-success-fg)',
    muted: 'var(--pf-success-bg)',
    border: 'var(--pf-success-border)',
  },
  danger: { /* … */ },
  warning: { /* … */ },
  info: { /* … */ },
  ai: { /* … */ },
  investment: { /* … */ },
  /* Surfaces */
  page: 'var(--pf-page)',
  surface: {
    DEFAULT: 'var(--pf-surface)',
    muted: 'var(--pf-surface-muted)',
    elevated: 'var(--pf-surface-elevated)',
  },
  /* Back-compat — deprecate */
  primary: 'var(--pf-brand)',
  cyanAccent: 'var(--pf-brand)', // @deprecated use brand
},
```

### 5.2 Do not add

- Global `@apply` that remaps `text-white`
- Theme-specific Tailwind plugins that rewrite palette utilities

---

## 6. Component classes (new `@layer components`)

### 6.1 Buttons

```css
.pf-btn {
  @apply inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold touch-manipulation min-h-[44px];
  transition: background-color 150ms, border-color 150ms, color 150ms;
}

.pf-btn-primary {
  background: var(--pf-brand);
  color: var(--pf-brand-fg);
  border: 1px solid var(--pf-brand-border);
}
.pf-btn-primary:hover { background: var(--pf-brand-hover); }

.pf-btn-secondary {
  background: var(--pf-control-bg);
  color: var(--pf-text);
  border: 1px solid var(--pf-control-border);
}
.pf-btn-secondary:hover { background: var(--pf-control-hover-bg); }

.pf-btn-success {
  background: var(--pf-success-bg);
  color: var(--pf-success);
  border: 1px solid var(--pf-success-border);
}

.pf-btn-danger {
  background: var(--pf-danger-bg);
  color: var(--pf-danger);
  border: 1px solid var(--pf-danger-border);
}

.pf-btn-ghost {
  background: transparent;
  color: var(--pf-text-muted);
  border: 1px solid transparent;
}
.pf-btn-ghost:hover {
  background: var(--pf-control-hover-bg);
  color: var(--pf-text);
}
```

**Replaces patterns like:**

```html
<!-- BEFORE -->
<button class="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 …">

<!-- AFTER -->
<button class="pf-btn pf-btn-success text-xs px-2.5 py-1 min-h-[44px]">
```

### 6.2 Banners & badges

```css
.pf-banner {
  @apply rounded-xl border px-3 py-2 text-xs;
}

.pf-banner-success {
  background: var(--pf-success-bg);
  color: var(--pf-success);
  border-color: var(--pf-success-border);
}

.pf-banner-danger { /* danger tokens */ }
.pf-banner-warning { /* warning tokens */ }
.pf-banner-info { /* info tokens */ }
.pf-banner-ai {
  background: var(--pf-ai-bg);
  color: var(--pf-ai);
  border-color: var(--pf-ai-border);
}
```

### 6.3 Chips / filters

```css
.pf-chip {
  @apply rounded-full px-3 py-2 text-xs font-bold border touch-manipulation min-h-[44px];
  background: var(--pf-control-bg);
  color: var(--pf-text-muted);
  border-color: var(--pf-control-border);
}

.pf-chip:hover {
  background: var(--pf-control-hover-bg);
  color: var(--pf-text);
}

.pf-chip-active {
  background: var(--pf-control-active-bg);
  color: var(--pf-control-active-fg);
  border-color: var(--pf-control-active-border);
}
```

**Migrate:** `.pf-filter-bar`, `.pf-filter-active`, `.pf-filter-idle` → use `--pf-control-*` tokens (already partially done).

### 6.4 Cards

```css
.pf-card {
  background: var(--pf-surface);
  border: 1px solid var(--pf-border);
  border-radius: var(--mobile-card-radius, 0.75rem);
  box-shadow: var(--pf-shadow-card);
  color: var(--pf-text);
}

.pf-card-elevated {
  background: var(--pf-surface-elevated);
  border-color: var(--pf-border-subtle);
  box-shadow: var(--pf-shadow-elevated);
}
```

**Migrate:** `.glass-card` / `.glass-card-elevated` → `.pf-card` / `.pf-card-elevated` (keep glass blur as dark-only enhancement via `@media` if desired).

### 6.5 Modals & dropdowns

```css
.pf-modal {
  background: var(--pf-surface-elevated);
  border: 1px solid var(--pf-border);
  color: var(--pf-text);
  box-shadow: var(--pf-shadow-modal);
  border-radius: 1rem;
}

.pf-popover {
  background: var(--pf-surface-elevated);
  border: 1px solid var(--pf-border);
  box-shadow: var(--pf-shadow-elevated);
}
```

### 6.6 Semantic text utilities

```css
.pf-text-brand { color: var(--pf-brand); }
.pf-text-success { color: var(--pf-success); }
.pf-text-danger { color: var(--pf-danger); }
.pf-text-warning { color: var(--pf-warning); }
.pf-text-info { color: var(--pf-info); }
.pf-text-ai { color: var(--pf-ai); }
.pf-text-investment { color: var(--pf-investment); }
```

**Keep existing:** `.pf-text`, `.pf-text-muted`, `.pf-section-label`, `.pf-amount-income`, `.pf-amount-expense` (remap to success/danger tokens).

---

## 7. Migration phases

### Phase 0 — Spec & inventory (this document)

- [x] Document tokens and component classes
- [ ] Run grep audit (§9) and attach counts to PR

### Phase 1 — P0 token foundation (index.css only)

| Task | Detail |
|------|--------|
| P0.1 | Add full token set to `:root` and `.light-mode` |
| P0.2 | **Remove** `.light-mode .text-white` global override |
| P0.3 | Add `--pf-surface-elevated`, `--pf-border-subtle` light values |
| P0.4 | Add back-compat aliases (`--pf-primary` → `--pf-brand`) |
| P0.5 | Update `body:has(.light-mode)` background to `--pf-page` |
| P0.6 | Refactor `.pf-field` / `.pf-select` to use tokens (no `#ffffff` hardcode) |

**Do not** delete all `.light-mode .bg-*` patches until Phase 2 component migration begins.

### Phase 2 — P1 component classes

| Task | Detail |
|------|--------|
| P1.1 | Add `.pf-btn-*`, `.pf-banner-*`, `.pf-chip-*`, `.pf-card-*` |
| P1.2 | Update `tailwind.config.js` semantic colors |
| P1.3 | Migrate TopBar notification actions (Confirm/Delete) to `.pf-btn-success` / `.pf-btn-danger` |
| P1.4 | Migrate Sidebar active state to `.pf-nav-active` |
| P1.5 | Migrate `pf-filter-bar` to `--pf-control-*` |
| P1.6 | Update `chartTheme.ts` to read `--pf-chart-*` CSS vars |
| P1.7 | Arthur widget → `--pf-ai-*` tokens |

### Phase 3 — P2 page migration (grep-driven)

Migrate file-by-file using checklist (§9). Order:

1. `TopBar.tsx` (visible regression)
2. `Sidebar.tsx`, `MobileNav.tsx`
3. Shared: `PremiumGate`, `GlassCard`, modals
4. Pages: Dashboard → Ledger → Budget → Goals → Portfolio → Settings → Admin

### Phase 4 — P3 cleanup

| Task | Detail |
|------|--------|
| P3.1 | Remove `.light-mode .text-{color}-{shade}` patch block (~L301–360) |
| P3.2 | Remove `.light-mode .bg-{color}-500/{opacity}` patch block (~L257–280) |
| P3.3 | Remove `cyanAccent`, `emeraldAccent`, `purpleAccent` from Tailwind |
| P3.4 | Remove `--pf-surface-glass` alias |
| P3.5 | Visual polish: gradients, Arthur bubble, glass blur (dark only) |

---

## 8. Naming migration map

| Current | Target | Notes |
|---------|--------|-------|
| `--pf-primary` | `--pf-brand` | Alias during Phases 1–3 |
| `cyanAccent` (Tailwind) | `brand` | 40+ usages in src |
| `text-cyanAccent` | `text-brand` or `pf-text-brand` | Never cyan for brand text |
| `bg-cyanAccent` | `bg-brand` | Primary CTA |
| `emeraldAccent` | remove | Use `success` |
| `purpleAccent` | remove | Use `ai` |
| `glass-card` | `pf-card` | Semantic, not material |
| `text-white` on body copy | `pf-text` | Keep `text-white` only on colored buttons |
| `text-emerald-300` (semantic) | `pf-text-success` | |
| `bg-emerald-500/20` (semantic) | `pf-btn-success` / `pf-banner-success` | |
| `#86868b` hardcoded | `var(--pf-text-muted)` | |

---

## 9. Grep audit checklist

Run from `pocketfi_v2/frontend/src`:

```bash
# P0 — forbidden semantic patterns (should → 0 after Phase 3)
rg 'text-white' --glob '*.{tsx,ts,css}' -c
rg 'bg-emerald-500/|bg-rose-500/|bg-purple-500/|bg-amber-500/|bg-cyan-500/' --glob '*.tsx' -c
rg 'text-emerald-300|text-rose-300|text-purple-300|text-amber-300|text-cyan-300' --glob '*.tsx' -c
rg 'border-emerald-500/|border-rose-500/|border-purple-500/' --glob '*.tsx' -c

# Naming debt
rg 'cyanAccent|emeraldAccent|purpleAccent' --glob '*.{tsx,js,css}' -c

# Hardcoded greys (migrate to pf-text-muted)
rg '#86868b|#64748b' --glob '*.{tsx,css}' -c

# Glass / white opacity surfaces
rg 'bg-white/\[0\.|bg-white/20|border-white/' --glob '*.tsx' -c

# Light-mode patch dependency (should shrink)
rg '\.light-mode \.' src/index.css -c
```

### Current baseline (2026-03-07)

| Pattern | Approx. file hits |
|---------|-------------------|
| `text-white` | 35 files |
| `cyanAccent` | 19 files |
| `bg-emerald-500/20` etc. | 25+ files |
| `text-emerald-300` / `text-rose-300` | 20+ files |
| `.light-mode .` rules in index.css | ~150 lines |

### High-impact files (migrate first)

| File | Why |
|------|-----|
| `TopBar.tsx` | Notification Confirm/Delete buttons |
| `Sidebar.tsx` | Heavy green active fill in light |
| `index.css` | Global overrides |
| `SettingsPage.tsx` | 56+ color utility hits |
| `LedgerPage.tsx` | Income/expense semantic colors |
| `OnboardingWizard.tsx` | Many hardcoded states |
| `ArthurAIChatbotWidget.tsx` | Purple system |
| `AdminPage.tsx` / `AdminBillingPanel.tsx` | Tab active states |

---

## 10. Acceptance criteria

### Token layer

- [ ] Every `--pf-*` token has explicit dark **and** light values
- [ ] No token uses "not overridden" in light mode
- [ ] `text-white` is never globally remapped
- [ ] `--pf-brand` and `--pf-info` are distinct colors in both themes

### Component layer

- [ ] Primary CTA: `pf-btn-primary` — white/dark-fg on brand bg in both themes
- [ ] Success action (Confirm): readable in light without patch rules
- [ ] Danger action (Delete): readable in light without patch rules
- [ ] Filter chips: selected state visible at a glance in light
- [ ] Sidebar active: soft green tint in light, not solid fill
- [ ] Modals: elevation via shadow tokens, not border stacking

### Chart layer

- [ ] Recharts tooltips/axes use `--pf-chart-*`
- [ ] Category donut colors unchanged graphically but not reused for UI text

### Regression suite (manual)

| Screen | Light mode check |
|--------|------------------|
| TopBar | Settings, theme, bell, profile all visible |
| Notifications dropdown | Confirm & Delete buttons readable |
| Sidebar | Active item visible, not overpowering |
| Ledger filters | Active chip clearly selected |
| Budget 50/30/20 | Income/expense/ invest colors distinct from brand |
| Goals FIRE | Amber warning readable |
| Arthur FAB | Purple consistent with AI tokens |
| PremiumGate lock card | Text and CTA readable |
| Settings forms | Inputs, labels, borders visible |

---

## 11. Visual philosophy (reference)

### Dark — cyberpunk finance terminal

Near-black surfaces → mint PocketFi brand → emerald income → rose expense → blue investment → cyan info → violet Arthur → amber FIRE.

### Light — premium wealth dashboard

Green-neutral page (`#F6F8F7`) → white cards → forest brand → deep semantic accents with tinted backgrounds.

**Light is not "dark with lighter colors."** It is a separately designed system with the same semantic meaning.

---

## 12. What not to do

```html
<!-- ❌ Semantic UI with palette opacity utilities -->
<button class="bg-emerald-500/20 text-emerald-300">

<!-- ❌ Theme-via-global-override -->
<!-- .light-mode .text-purple-300 { color: #6d28d9 } -->

<!-- ❌ Brand as cyan -->
<span class="text-cyanAccent">PocketFi</span>

<!-- ❌ Chart color as label -->
<span class="text-orange-500">Food & Dining</span>
```

```html
<!-- ✅ Semantic component classes -->
<button class="pf-btn pf-btn-success">Confirm & Keep</button>
<div class="pf-banner pf-banner-ai">Arthur insight</div>
<span class="pf-text-success">+₹12,400</span>
<span class="pf-text-muted">Food & Dining</span>
```

---

## 13. File reference

```text
frontend/
├── docs/THEME_REFACTOR.md          ← this file
├── tailwind.config.js              ← semantic color aliases
├── src/index.css                   ← token definitions + component classes
├── src/utils/chartTheme.ts         ← migrate to --pf-chart-*
└── src/components/GlassCard.tsx    ← migrate to pf-card
```

---

## 14. Change control

PRs touching colors must:

1. State which phase (P0–P3) they belong to
2. Not add new `.light-mode .text-{palette}` patch rules
3. Not add new `bg-{color}-500/{opacity}` for semantic UI
4. Update grep baseline in PR description
5. Include light-mode screenshot for affected screens
