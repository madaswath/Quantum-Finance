# PocketFi 4.0 — Implementation Phases

**Spec:** `POCKETFI_4_UI.md`  
**Governance:** `FRONTEND_ARCHITECTURE_GOVERNANCE.md`  
**Prior art:** `VISUAL_SYSTEM_3.md`, `docs/extraction/10_VS3_Implementation_Checklist.md`

Track status in PR descriptions; do not rewrite the entire app in one PR.

---

## Phase 1 — Foundation

| # | Item | Status | Notes |
|---|------|--------|-------|
| 1 | Design tokens (4.0 palette) | 🟡 | `index.css` — light/dark semantic tokens |
| 2 | Spacing scale (`--pf-space-*`) | 🟡 | 4–80px scale |
| 3 | Surface levels (1/2/3) | 🟡 | `pf-surface-level-*` |
| 4 | Typography + tabular-nums | 🟡 | `.pf-num`, Money component |
| 5 | Button system (4 types) | 🟡 | `pf-btn-*` |
| 6 | Tabs component contract | ⬜ | Domain tabs only |
| 7 | Inputs | ⬜ | Align with tokens |
| 8 | Modal / bottom-sheet | 🟡 | MutationSheet exists |
| 9 | Navigation shell | 🟡 | Grouped sidebar + 5-tab mobile |
| 10 | Dark / light / system themes | 🟡 | Settings + `themeDocument.ts` |
| 11 | Command palette | 🟡 | `CommandPalette.tsx` + ⌘K |
| 12 | Sidebar plan footer | 🟡 | Tier + usage hint |

---

## Phase 2 — Core experience

| # | Item | Status | Notes |
|---|------|--------|-------|
| 13 | Narrative dashboard | 🟡 | Net worth · This month · Health · Goals |
| 14 | Ledger timeline | ⬜ | Day groups · swipe actions |
| 15 | Accounts control center | ⬜ | AA sync/consent states |
| 16 | Portfolio / wealth tree | ⬜ | Assets vs liabilities |
| 17 | Goals “on track” UX | ⬜ | Pace + scenarios |

---

## Phase 3 — Intelligence

| # | Item | Status | Notes |
|---|------|--------|-------|
| 18 | Arthur UI grammar | ⬜ | FACT/CALCULATION/INSIGHT/… |
| 19 | Scenario engine UI | ⬜ | Goals + FIRE |
| 20 | FIRE progressive disclosure | ⬜ | Summary → sensitivity → Monte Carlo |
| 21 | Analytics | ⬜ | Dedicated route or embedded |

---

## Phase 4 — Product polish

| # | Item | Status |
|---|------|--------|
| 22 | Global `+` action launcher | 🟡 FAB exists |
| 23 | Offline states | ⬜ |
| 24 | Skeletons | 🟡 partial |
| 25 | Empty states | 🟡 partial |
| 26 | Undo / revert UX | ⬜ |
| 27 | Responsive certification | ⬜ |
| 28 | Accessibility automation | 🟡 Playwright invariants |

---

## Phase 5 — Conversion

| # | Item | Status |
|---|------|--------|
| 29 | Public website polish | 🟡 |
| 30 | Pricing | 🟡 |
| 31 | Onboarding | 🟡 |
| 32 | Upgrade / paywall | 🟡 |
| 33 | Billing result states | 🟡 |

---

## Route migration (parallel track)

1. Document nested tree in `routeRegistry.ts` (`parentId`, `navGroup`)
2. Add redirects when nested URLs ship (`/app/money/ledger` → `/app/ledger`)
3. Update architecture tests when paths change

---

## Definition of done (4.0 screen)

- [ ] Answers the four-question loop for its domain
- [ ] Uses semantic tokens only (no raw Tailwind palette for meaning)
- [ ] Respects surface level 1/2/3
- [ ] Tabular nums on financial figures
- [ ] Mobile + desktop layouts per `09_Mobile_Desktop_Responsive_Spec.md`
- [ ] Premium gates via entitlements, not hard-coded UI
