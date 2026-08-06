# Sprint Exit Criteria

**Purpose:** Objective definition of "sprint done" — complements [`V1_RELEASE_CRITERIA.md`](./V1_RELEASE_CRITERIA.md) (release gates).

Every sprint closes when **all exit criteria pass** + PR merged with [No-Regression Gate](./PR_NO_REGRESSION_GATE.md).

---

## Sprint 0.7b — Platform Stabilization

- [ ] PR 1–5 merged to `feature/local-dev`
- [ ] Each PR passed No-Regression Gate
- [ ] `git tag platform-freeze-v1` created
- [ ] `npm run build` + `pytest -q` pass on tagged commit
- [ ] C1 (uncommitted tree) resolved

---

## Sprint 1 — Interactive Onboarding

- [ ] Onboarding extracted from `app.ts` / `app.html`
- [ ] `features/onboarding/` + `OnboardingStore` (signals, local persistence)
- [ ] Route `/onboarding` registered
- [ ] 6-step wizard (or documented MVP subset with ADR)
- [ ] Completion flow → Dashboard with mock health score
- [ ] **C2 resolved:** no onboarding state in root app
- [ ] Build + tests pass; no architecture regressions
- [ ] Telemetry: `onboarding_started`, `onboarding_completed` wired (if `track()` exists)

---

## Sprint 2 — Arthur Intelligence

- [ ] Canonical `ArthurInsightCard` in `shared/ui`
- [ ] `ArthurGuidancePanel` in experience layer
- [ ] Arthur workspace on `PageShell`
- [ ] Dashboard, Ledger consume shared Arthur surfaces
- [ ] **W4 closed:** no dashboard → arthur cross-feature import
- [ ] **W6 closed:** single insight narrative via `InsightService`
- [ ] Top 3 insights + recommendations visible (not chatbot-first)

---

## Sprint 3 — Executive Dashboard

- [ ] Dashboard tells executive story (What / Why / Next)
- [ ] Assembles Arthur insights — does not duplicate intelligence
- [ ] All sections use shared components (no new card primitives without ADR)
- [ ] Build pass; Lighthouse baseline captured

---

## Sprint 4 — Financial Health Engine

- [ ] Weighted health score endpoint (extends `dashboard_service`)
- [ ] Frontend health score explained on Dashboard
- [ ] `computed()` signals; recalculates on data change
- [ ] Backend tests for weight logic

---

## Sprint 5 — Ledger Workspace

- [ ] Ledger on `PageShell` (inbox default preserved)
- [ ] Spreadsheet monolith decomposed OR < 500 LOC behind toggle
- [ ] Inline modals migrated to `pf-dialog` / `pf-bottom-sheet`
- [ ] **W5 closed:** no analytics in spreadsheet insight tab components

---

## Sprint 6 — Portfolio Workspace

- [ ] `workspaces/portfolio/` orchestrator
- [ ] `wealth.page.ts` on `PageShell`
- [ ] Allocation ring + diversification health (product MVP)
- [ ] Legacy `portfolio.ts` behind toggle or removed

---

## Sprint 7 — Goals Workspace

- [ ] `workspaces/goals/` orchestrator
- [ ] Goals page on `PageShell`
- [ ] Timeline journey + milestone bars
- [ ] **W7 partial:** Goals on workspace contract

---

## Sprint 8 — Achievements & Delight

- [ ] Achievement engine (backend) + badge UI
- [ ] Animated unlock on at least 3 achievement types
- [ ] No new architecture (ADR if new service domain)

---

## Sprint 9 — Monthly Review

- [ ] Narrative story view (not static charts only)
- [ ] `reports` workspace gets dedicated route OR ADR documents alias
- [ ] Arthur summary section in review

---

## Sprint 10A — Quality Engineering

- [ ] ESLint zero errors (or documented exceptions)
- [ ] Lighthouse ≥ 90 performance + a11y
- [ ] Telemetry contract ≥ 80% events wired
- [ ] pytest-cov ≥ 70%

---

## Sprint 10B — Release Engineering

- [ ] RC Readiness Board checklist complete
- [ ] Release notes, deployment checklist, rollback plan
- [ ] Beta sign-off

---

## Sprint 11 — Architect Audit

- [ ] Principal Architect Final Report
- [ ] All Critical + High risks resolved or waived
- [ ] **W7 closed:** 7/7 workspaces on PageShell contract

---

## Waiver closure tracking

| Waiver | Close sprint |
|--------|--------------|
| W1 | 0.5b |
| W4, W6 | 2 |
| W5 | 5 |
| W7 | 11 (or incrementally 2–7) |
| W2, W3 | Post-v1 |
