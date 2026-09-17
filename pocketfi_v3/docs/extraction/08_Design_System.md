# PocketFi — Design System Specification (08)

## Status

| Version | Direction | Doc |
|---------|-----------|-----|
| **Visual System 2.0** | Terminal-grade wealth OS · semantic tokens · 12 invariants | This file (baseline **implemented**) |
| **Visual System 3.0** | Calm Wealth OS · narrative home · grouped nav · flat surfaces | [`VISUAL_SYSTEM_3.md`](../../VISUAL_SYSTEM_3.md) (**target**) |

Implementation checklist: [`10_VS3_Implementation_Checklist.md`](10_VS3_Implementation_Checklist.md)

---

## 1. VS 2.0 philosophy (current codebase)

PocketFi v3 uses a **Semantic Tokenized Dual-Theme System** in `frontend/src/index.css`: paired fg/bg tokens, glass/hero surfaces, dashboard KPI cards, engagement in TopBar.

---

## 2. VS 3.0 delta (what changes)

| Area | VS 2.0 | VS 3.0 |
|------|--------|--------|
| Dashboard | Widget grid (4 KPI cards + charts) | Narrative: greeting → hero net worth → cash flow story |
| Navigation | Flat sidebar / Home·Portfolio·Ledger·More | Grouped: Overview · Money · Plan · Intelligence · More |
| Mobile nav | Home · Portfolio · Ledger · More | **Home · Ledger · ＋ · Goals · More** |
| Cards | Glass + hover lift on many surfaces | Flat surface + border; hero gradient only |
| Pills | Used broadly | Status · filters · categories only |
| Arthur | Purple chat widget | Neutral AI layer; structured Fact/Insight blocks |
| Engagement | TopBar streak/XP | Below financial state on Home |
| Portfolio label | Portfolio & Debt | **Wealth** (UI copy) |

**Foundation unchanged:** React, TypeScript, Vite, domain modules, route registry, 12 UX invariants.

---

## 3. The 12 UX System Invariants (unchanged)

1. **Trust Precedes Intelligence** — verified facts before AI forecasts  
2. **Purpose-Built Mobile Layouts** — cards + bottom sheets on mobile  
3. **Universal AsyncState Lifecycle** — idle → loading → empty | success | error | pending  
4. **Friction on Destructive Actions** — explicit confirmation  
5. **Reversible Mutations** — undo window via operation_id  
6. **Paired Foreground/Background Tokens** — every filled surface has fg token  
7. **Restrained Color Rhythm** — max 1 primary + 2 semantic families visible  
8. **Universal Touch Target** — ≥ 44×44px  
9. **Color-Independent Status** — icon + text, not color alone  
10. **Progressive Disclosure** — FIRE/MC/details in expandable layers  
11. **Authoritative Backend State** — entitlements from API  
12. **Independent Light/Dark Palettes** — hand-tuned, not invert-only  

VS 3.0 adds: **System appearance**, **financial typography hierarchy (L1–L4)**, **one primary button per section**, **pill restraint**.

---

## 4. Color tokens

### VS 2.0 (implemented — `index.css`)

See paired token tables below for current `--pf-*` values.

### VS 3.0 target neutrals

**Light:** Background `#F6F8F7` · Surface `#FFFFFF` · Border `#DDE5E0` · Text `#132019`  
**Dark:** Background `#09110D` · Surface `#101A15` · Border `#293A31` · Text `#F3F7F5`

**Brand:** `#2D5A41` · light `#3F7658` · dark `#1D3D2C`  
**Semantic:** Income `#15803D` · Expense `#BE123C` · Warning `#B45309` · Info `#0369A1`  
**Arthur (sparing):** surface `#F5F3FF` · accent `#6D5AE6`

Full spec: `VISUAL_SYSTEM_3.md` §7–9.

---

## 5. VS 2.0 paired token matrix (current)

### Light Theme (`.light-mode` / `html.light`)

| Role | Token | Hex | Paired FG |
|------|-------|-----|-----------|
| Page | `--pf-page` | `#F7F9F8` | `--pf-text` |
| Surface | `--pf-surface` | `#FFFFFF` | `--pf-text` |
| Brand CTA | `--pf-brand` | `#2D5A41` | `--pf-brand-fg` |
| Income | `--pf-income` | `#047857` | on `--pf-income-bg` |
| Expense | `--pf-expense` | `#BE123C` | on `--pf-expense-bg` |

### Dark Theme (`:root`)

| Role | Token | Hex |
|------|-------|-----|
| Page | `--pf-page` | `#0B1210` |
| Surface | `--pf-surface` | `#111B17` |
| Brand | `--pf-brand` | `#74C69D` |

(Full matrix preserved in codebase — migrate incrementally to VS 3.0 neutrals.)

---

## 6. Button hierarchy (VS 3.0)

| Level | Usage |
|-------|-------|
| Primary | One filled brand action per section |
| Secondary | Outlined / tonal |
| Tertiary | Text link `View all →` |
| Destructive | Never competes with primary |

---

## 7. Component library roadmap

VS 2.0: ad hoc page components + `components/ui/*`  
VS 3.0 target: Foundation · Layout · Data · Financial · Feedback · Overlays · AI — see `VISUAL_SYSTEM_3.md` §14.

---

## 8. Verification

- Vitest: route registry, billing entitlements, token pairing  
- Playwright: touch targets, public site, premium gates  
- Manual: UAT workbook sheets 18–24 (`PocketFi_v3_UAT_Testcase.xlsx`)
