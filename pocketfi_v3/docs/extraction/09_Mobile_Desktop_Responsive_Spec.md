# PocketFi — Mobile & Desktop Responsive Specification (09)

## Status

| Layout | Version | Reference |
|--------|---------|-----------|
| **Current implementation** | VS 2.0 | §3–4 below |
| **Target shell** | VS 3.0 “Calm Wealth OS” | [`VISUAL_SYSTEM_3.md`](../../VISUAL_SYSTEM_3.md) · §3–4 |

Checklist: [`10_VS3_Implementation_Checklist.md`](10_VS3_Implementation_Checklist.md)

---

## 1. Breakpoint hierarchy

| Viewport | Width | Navigation | Grid |
|----------|-------|------------|------|
| Mobile (S) | 0–479px | Bottom nav | 1 column |
| Mobile (M) | 480–767px | Bottom nav + center **＋** | 1 column |
| Tablet | 768–1023px | Collapsible grouped sidebar | 2 columns |
| Desktop | 1024–1439px | Fixed grouped sidebar + TopBar | 3–4 columns |
| Desktop (L) | 1440px+ | Same; max container ~1440px | 4 columns |

Touch: all controls ≥ 44×44px · bottom nav safe-area insets.

---

## 2. VS 3.0 desktop shell (target)

```text
┌───────────────────────────────────────────────────────────────────────┐
│ ◈ PocketFi    Search / Ask Arthur…              🔔   ₹14.2L   👤    │
├──────────────┬────────────────────────────────────────────────────────┤
│ OVERVIEW     │  Good morning, {name}                                  │
│   ◉ Home     │  Here's what changed in your money this month          │
│ MONEY        │  [ Net worth hero + chart ]                            │
│   Ledger     │  [ Cash flow narrative ]                               │
│   Accounts   │  [ Goals progress ]                                    │
│   Wealth     │  [ One Arthur insight ]                                │
│ PLAN         │                                                        │
│   Budget     │                                                        │
│   Goals      │                                                        │
│   FIRE       │                                                        │
│ INTELLIGENCE │                                                        │
│   Arthur     │                                                        │
│   Analytics  │                                                        │
│ ───────────  │                                                        │
│ Learning     │                                                        │
│ Settings     │                                                        │
└──────────────┴────────────────────────────────────────────────────────┘
```

**TopBar:** wealth summary optional · notifications · profile — not streak/XP as primary chrome.

---

## 3. VS 3.0 mobile shell (target)

```text
┌─────────────────────────────────┐
│ PocketFi              🔔   👤   │
├─────────────────────────────────┤
│                                 │
│ Net Worth                       │
│ ₹14,20,500                      │
│ ↑ ₹42,500 this month            │
│                                 │
│ … narrative sections …          │
│                                 │
├─────────────────────────────────┤
│  Home   Ledger   ＋   Goals   More│
└─────────────────────────────────┘
```

### Bottom nav (mandatory VS 3.0)

| # | Tab | Route |
|---|-----|-------|
| 1 | Home | `/app/overview` |
| 2 | Ledger | `/app/ledger` |
| 3 | **＋** | Mutation bottom sheet |
| 4 | Goals | `/app/goals` |
| 5 | More | Accounts · Wealth · Budget · FIRE · Arthur · Analytics · Learning · Settings |

### Center **＋** sheet

Expense · Income · Transfer · Account · Scan statement — see `VISUAL_SYSTEM_3.md` §4.

---

## 4. Current implementation (VS 2.0 baseline)

**File:** `MobileNav.tsx`

| Placement | Items |
|-----------|-------|
| Primary tabs | Home · **Portfolio** · Ledger |
| More sheet | Budget · Goals & FIRE · Settings · Admin |
| FAB | Quick actions + Arthur widget |

**Migration:** Portfolio tab → More; add center **＋**; add Goals tab; rename Portfolio → Wealth in More.

**File:** `Sidebar.tsx` — flat list (Overview, Portfolio, Ledger, Budget, Goals, Admin, Settings).  
**Migration:** grouped sections per VS 3.0.

---

## 5. Screen-specific responsive rules

| Screen | Mobile | Desktop |
|--------|--------|---------|
| **Home** | Single column narrative | Hero chart wider; side-by-side cash flow optional |
| **Ledger** | Timeline cards by day | Dense table mode toggle |
| **Wealth** | Stacked allocation | Chart + table split |
| **Goals** | Full-width goal cards | 2-column grid |
| **FIRE** | Summary first; details in sheet | Sliders + chart panel |
| **Arthur** | Full-page or sheet | Side panel / dedicated layout |

---

## 6. Motion (VS 3.0)

Stable finance UI: number transitions, progress fills, sheet spring, undo countdown.  
Avoid decorative motion on dashboard chrome.

---

## 7. Public website

Marketing routes (`/`, `/pricing`, …) use `PublicLayout` — no app sidebar.  
See UAT sheets 18–21 · `e2e/public-site.spec.ts`.
