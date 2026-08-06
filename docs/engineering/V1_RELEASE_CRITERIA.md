# PocketFi v1.0 — Release Criteria

**Created:** 2026-08-06  
**Baseline:** [`SPRINT_0.1_ENGINEERING_BASELINE.md`](./SPRINT_0.1_ENGINEERING_BASELINE.md)  
**Process:** Every sprint story updates relevant checkboxes with evidence (PR link, metric, screenshot).

---

## Mission Gate

PocketFi v1.0 ships when this document is **100% checked**, the **RC Readiness Board** approves, and the **Sprint 11 Principal Architect audit** signs off.

**Product bar:** Users understand their financial life within 60 seconds. PocketFi feels like an AI-powered financial operating system — not an expense tracker.

**Release program docs:**

| Document | Purpose |
|----------|---------|
| [`SPRINT_0.1_ENGINEERING_BASELINE.md`](./SPRINT_0.1_ENGINEERING_BASELINE.md) | Engineering KPI snapshot |
| [`TELEMETRY_CONTRACT.md`](./TELEMETRY_CONTRACT.md) | Product analytics event catalog |
| [`ARCHITECTURE_FREEZE_REVIEW_RESULTS.md`](./ARCHITECTURE_FREEZE_REVIEW_RESULTS.md) | Gate: **APPROVED** — post-0.7, pre-1.1 |
| [`ARCHITECTURE_DECISIONS.md`](../architecture/ARCHITECTURE_DECISIONS.md) | ADR registry — deviations require entry |
| [`NAVIGATION_CONTRACT.md`](../architecture/NAVIGATION_CONTRACT.md) | Frozen top-level nav order |
| [`PR_NO_REGRESSION_GATE.md`](./PR_NO_REGRESSION_GATE.md) | Required PR checklist |
| [`SPRINT_EXIT_CRITERIA.md`](./SPRINT_EXIT_CRITERIA.md) | Per-sprint done definition |
| [`RC_READINESS_BOARD.md`](./RC_READINESS_BOARD.md) | Gate: after Sprint 10B, before Beta + Sprint 11 |

---

## Release Timeline (locked)

```text
platform-freeze-v1          ← Sprint 0.7b PR stack merged + tagged
        ↓
Sprint 1–9                  ← Product features (no new architecture)
        ↓
feature-freeze-v1           ← No new features; bug fixes + polish only
        ↓
RC1                         ← Beta cohort; telemetry + feedback
        ↓
Bug fixes only              ← No feature PRs without ADR
        ↓
RC2                         ← Release candidate
        ↓
Production                  ← v1.0 GA
        ↓
Sprint 11 Architect Audit   ← Final sign-off (can overlap RC2)
```

| Tag / gate | Trigger | Owner |
|------------|---------|-------|
| `platform-freeze-v1` | Sprint 0.7b complete | Engineering |
| `feature-freeze-v1` | Sprint 9 merged | Engineering |
| RC1 | RC Readiness Board partial pass + Beta cohort | Product + Eng |
| RC2 | RC Readiness Board 100% + Sprint 10A/10B | Release Eng |
| v1.0 GA | Sprint 11 audit + UAT scenarios | Principal Architect |

---

## 1. Engineering Baseline

| # | Criterion | Baseline (2026-08-06) | Target | Status |
|---|-----------|----------------------|--------|--------|
| 1.1 | Frontend `npm run build` passes | PASS | PASS | ☐ |
| 1.2 | Initial bundle ≤ 500 kB (warning budget) | 590.45 kB | ≤ 500 kB | ☐ |
| 1.3 | Backend `pytest -q` all pass | 16/16 | 100% | ☐ |
| 1.4 | Backend test coverage reported | Not installed | ≥ 70% | ☐ |
| 1.5 | `npm run lint` zero errors | ~200 errors | 0 | ☐ |
| 1.6 | Zero circular dependencies | 0 cycles | 0 | ☑ |
| 1.7 | Git working tree committed / PR-ready | Uncommitted migration | Clean | ☐ |
| 1.8 | No Critical risks in risk register | 3 Critical | 0 | ☐ |

---

## 2. Architecture

| # | Criterion | Baseline | Target | Status |
|---|-----------|----------|--------|--------|
| 2.1 | All primary workspaces use `PageShell` | 2/7 | 7/7 | ☐ |
| 2.2 | All workspaces have orchestrator in `workspaces/` | 2/7 | 7/7 | ☐ |
| 2.3 | Zero cross-feature imports | 0 | 0 | ☑ |
| 2.4 | Zero layer violations (experience → features) | 0 | 0 | ☑ |
| 2.5 | No analytics in components (InsightService only) | Partial | 100% | ☐ |
| 2.6 | No business logic in `shared/ui` | Pass | Pass | ☑ |
| 2.7 | Onboarding extracted from `app.ts` | Embedded | Dedicated workspace | ☐ |
| 2.8 | Legacy monoliths decomposed or behind shell toggle | `finances.ts` 2913 LOC | < 500 LOC per file | ☐ |

---

## 3. Design System

| # | Criterion | Baseline | Target | Status |
|---|-----------|----------|--------|--------|
| 3.1 | Overlay primitives adopted (no inline modals) | 0/7 migrated | 7/7 | ☐ |
| 3.2 | Shared skeleton replaces spinners | 3 spinner files | 0 | ☐ |
| 3.3 | Guided empty states on all primary feeds | Partial | 100% | ☐ |
| 3.4 | Token adoption in `shared/ui` | 0% | 100% shared | ☐ |
| 3.5 | No new hardcoded hex in feature PRs | ~141 violations | 0 new | ☐ |

---

## 4. Product Experience — Core Journeys

| # | Criterion | Evidence required | Status |
|---|-----------|-------------------|--------|
| 4.1 | Onboarding completes in < 60 seconds | Timed walkthrough | ☐ |
| 4.2 | Onboarding → Dashboard flow works without errors | E2E or manual QA | ☐ |
| 4.3 | Dashboard answers: What / Why / Next | UX review checklist | ☐ |
| 4.4 | Arthur provides proactive Top 3 insights | Screenshot + API proof | ☐ |
| 4.5 | Arthur provides Top 3 recommendations (not chatbot-first) | UX review | ☐ |
| 4.6 | Financial Health Score visible and explained | Dashboard + API | ☐ |
| 4.7 | Ledger workspace: inbox UX on PageShell | Workspace review | ☐ |
| 4.8 | Portfolio workspace: allocation + health on PageShell | Workspace review | ☐ |
| 4.9 | Goals workspace: timeline journey on PageShell | Workspace review | ☐ |
| 4.10 | Monthly Review narrative (not static charts) | Story view demo | ☐ |

---

## 5. Epic A — Delight

| # | Criterion | Status |
|---|-----------|--------|
| 5.1 | Animated metric counters on dashboard | ☐ |
| 5.2 | Smooth card transitions (60fps) | ☐ |
| 5.3 | Pull-to-refresh on mobile feeds | ☐ |
| 5.4 | Swipe actions on transaction cards | ☐ |
| 5.5 | Achievement unlock animations | ☐ |
| 5.6 | Confetti used sparingly (≤ 2 surfaces) | ☐ |

---

## 6. Epic B — Trust

| # | Criterion | Status |
|---|-----------|--------|
| 6.1 | Privacy mode toggle | ☐ |
| 6.2 | Last sync timestamp visible | ☐ |
| 6.3 | Secure session indicator | ☐ |
| 6.4 | AI insight disclaimer on Arthur surfaces | ☐ |
| 6.5 | Error recovery UI (no blank screens) | ☐ |
| 6.6 | Global error handler + user-facing message | ☐ |

---

## 7. Epic C — Storytelling Contract

Every primary workspace must render:

```text
Hero → Health → Insights → Recommendations → Actions
```

| Workspace | Contract verified | Status |
|-----------|-------------------|--------|
| Dashboard | | ☐ |
| Onboarding | | ☐ |
| Arthur | | ☐ |
| Ledger / Finances | | ☐ |
| Portfolio | | ☐ |
| Goals | | ☐ |
| Monthly Review | | ☐ |
| Settings | | ☐ |

---

## 8. Mobile

| # | Criterion | Status |
|---|-----------|--------|
| 8.1 | Touch targets ≥ 44px | ☐ |
| 8.2 | Bottom navigation functional | ☐ |
| 8.3 | Bottom sheets on mobile detail views | ☐ |
| 8.4 | FAB on action-heavy workspaces | ☐ |
| 8.5 | No shrunk desktop tables on mobile | ☐ |
| 8.6 | Landscape mode verified | ☐ |

---

## 9. Quality Engineering (Sprint 10A)

| # | Criterion | Baseline | Target | Status |
|---|-----------|----------|--------|--------|
| 9.1 | Lighthouse Performance | Not measured | ≥ 90 | ☐ |
| 9.2 | Lighthouse Accessibility | Not measured | ≥ 90 | ☐ |
| 9.3 | LCP | Not measured | < 2.5s | ☐ |
| 9.4 | CLS | Not measured | < 0.1 | ☐ |
| 9.5 | INP | Not measured | < 200ms | ☐ |
| 9.6 | Telemetry events on key journeys | Partial | Complete | ☐ |
| 9.7 | ARIA labels on interactive elements | ~8 app-wide | All primary actions | ☐ |
| 9.8 | Keyboard navigation on primary flows | Not audited | Pass | ☐ |
| 9.9 | No console errors in happy path | Not audited | 0 | ☐ |

---

## 10. Release Engineering (Sprint 10B)

| # | Criterion | Status |
|---|-----------|--------|
| 10.1 | Release notes drafted | ☐ |
| 10.2 | Deployment checklist complete | ☐ |
| 10.3 | Rollback plan documented | ☐ |
| 10.4 | Production environment config verified | ☐ |
| 10.5 | Monitoring / alerting checklist | ☐ |
| 10.6 | Smoke test suite passes | ☐ |
| 10.7 | Beta sign-off | ☐ |
| 10.8 | Production sign-off | ☐ |

---

## 11. RC Readiness Board

Formal checkpoint after Sprint 10B, before Beta and Sprint 11. Full board: [`RC_READINESS_BOARD.md`](./RC_READINESS_BOARD.md).

| # | Criterion | Status |
|---|-----------|--------|
| 11.1 | All Section 1–10 gates reviewed on board | ☐ |
| 11.2 | Product success metrics measured (beta cohort) | ☐ |
| 11.3 | AI quality gates verified | ☐ |
| 11.4 | Operational readiness verified | ☐ |
| 11.5 | User acceptance scenarios passed (3/3) | ☐ |
| 11.6 | Board approves RC1 tag | ☐ |

---

## 12. Security

| # | Criterion | Status |
|---|-----------|--------|
| 12.1 | No secrets in repository | ☐ |
| 12.2 | Auth guard on all protected routes | ☐ |
| 12.3 | Admin guard on `/admin` | ☐ |
| 12.4 | Permissions not hardcoded (backend roles) | ☐ |
| 12.5 | Security review completed | ☐ |

---

## 13. Sprint 11 — Architect Sign-off

| # | Criterion | Status |
|---|-----------|--------|
| 13.1 | Principal Architect Final Report generated | ☐ |
| 13.2 | All Critical risks resolved | ☐ |
| 13.3 | All High risks resolved or accepted with waiver | ☐ |
| 13.4 | RC1 tag created (post-board approval) | ☐ |
| 13.5 | Known issues document published | ☐ |

---

## 14. Product Success Metrics

Did users succeed — not just did we build it correctly?

| # | Metric | Target | Baseline | Status |
|---|--------|--------|----------|--------|
| 14.1 | Time to first dashboard | < 60 sec | Not measured | ☐ |
| 14.2 | Onboarding completion rate | > 90% | Not measured | ☐ |
| 14.3 | Dashboard load time | < 2 sec | Not measured | ☐ |
| 14.4 | Arthur insight viewed (per session) | > 80% | Not measured | ☐ |
| 14.5 | Monthly review opened (MAU) | > 60% | Not measured | ☐ |
| 14.6 | First transaction added (new users) | > 75% | Not measured | ☐ |
| 14.7 | Return next day (D1 retention) | > 35% | Not measured | ☐ |
| 14.8 | Return after 7 days (D7 retention) | > 25% | Not measured | ☐ |

*Measured via [`TELEMETRY_CONTRACT.md`](./TELEMETRY_CONTRACT.md) events. Baseline captured at Beta.*

---

## 15. Telemetry Contract

Every important action emits a structured event. Full catalog: [`TELEMETRY_CONTRACT.md`](./TELEMETRY_CONTRACT.md).

| # | Criterion | Baseline | Target | Status |
|---|-----------|----------|--------|--------|
| 15.1 | `TelemetryService.track()` API implemented | In-memory logs only | Product event API | ☐ |
| 15.2 | Onboarding events wired (5 events) | 0/5 | 5/5 | ☐ |
| 15.3 | Arthur events wired (6 events) | 0/6 | 6/6 | ☐ |
| 15.4 | Transaction / ledger events wired (5 events) | 0/5 | 5/5 | ☐ |
| 15.5 | AI ops events wired (`ai_token_usage`, `ai_prompt_failed`) | 0/2 | 2/2 | ☐ |
| 15.6 | No PII in event properties | Not audited | Verified | ☐ |
| 15.7 | Session ID on all events | Not implemented | 100% | ☐ |

---

## 16. AI Quality Gates

Arthur is the operating system — not a chatbot feature.

| # | Criterion | Target | Baseline | Status |
|---|-----------|--------|----------|--------|
| 16.1 | Insight generation latency | < 2 sec | Not measured | ☐ |
| 16.2 | Hallucination guard active | Verified | Unknown | ☐ |
| 16.3 | No empty recommendation cards (happy path) | 0 | Not audited | ☐ |
| 16.4 | Recommendation confidence available | Shown where applicable | Not implemented | ☐ |
| 16.5 | Token usage logged per AI call | `ai_token_usage` events | Not implemented | ☐ |
| 16.6 | Prompt failures handled gracefully | No blank Arthur UI | Partial | ☐ |
| 16.7 | AI insight disclaimer visible | All Arthur surfaces | Not implemented | ☐ |
| 16.8 | Insights sourced from `InsightService` only | No component-side AI math | Partial | ☐ |

---

## 17. Operational Readiness

Infrastructure verification before RC. Distinct from Sprint 10B process checklists.

| # | Criterion | Status |
|---|-----------|--------|
| 17.1 | Database backups configured and documented | ☐ |
| 17.2 | Restore procedure tested successfully | ☐ |
| 17.3 | Secrets in secure store (not in repository) | ☐ |
| 17.4 | API rate limits configured | ☐ |
| 17.5 | Structured logging in production | ☐ |
| 17.6 | Monitoring dashboards operational | ☐ |
| 17.7 | Health check endpoint verified (`/health`) | ☐ |
| 17.8 | Crash reporting wired (frontend + backend) | ☐ |
| 17.9 | Alerting rules configured and tested | ☐ |

---

## 18. User Acceptance Checklist

Scenario-based acceptance — Pass / Fail per scenario. Becomes demo script and QA script.

### 18.1 New User

| Step | Action | Pass |
|------|--------|------|
| 1 | Open app (first visit) | ☐ |
| 2 | Complete onboarding (all steps) | ☐ |
| 3 | Understand health score (what it means) | ☐ |
| 4 | See Arthur proactive insights (not empty chat) | ☐ |
| 5 | Add first expense / transaction | ☐ |
| 6 | User feels confident (qualitative sign-off) | ☐ |

**Scenario result:** ☐ Pass ☐ Fail

### 18.2 Existing User

| Step | Action | Pass |
|------|--------|------|
| 1 | Login | ☐ |
| 2 | Dashboard loads with executive story | ☐ |
| 3 | Review Arthur insights | ☐ |
| 4 | Check goals progress | ☐ |
| 5 | Logout cleanly | ☐ |

**Scenario result:** ☐ Pass ☐ Fail

### 18.3 Investor Demo

| Step | Action | Pass |
|------|--------|------|
| 1 | Demo starts (logged in, clean state) | ☐ |
| 2 | Dashboard — health + narrative | ☐ |
| 3 | Arthur — proactive guidance | ☐ |
| 4 | Health Score — explained | ☐ |
| 5 | Monthly Review — story view | ☐ |
| 6 | Portfolio — allocation view | ☐ |
| 7 | Demo finishes without errors (< 10 min) | ☐ |

**Scenario result:** ☐ Pass ☐ Fail

---

## How to Update This Document

1. Complete a sprint story
2. Find the matching criterion row
3. Change `☐` → `☑` with PR link or metric in commit message
4. If baseline metric improves, update the Baseline column for traceability

**Example commit message:**

```text
docs(release): mark 1.1 build gate passed (Sprint 10B prep)

Evidence: npm run build — initial 485 kB (was 590 kB baseline)
```

---

## Current Progress Summary

| Section | Checked | Total |
|---------|---------|-------|
| Engineering Baseline | 1 | 8 |
| Architecture | 3 | 8 |
| Design System | 0 | 5 |
| Product Experience | 0 | 10 |
| Delight | 0 | 6 |
| Trust | 0 | 6 |
| Storytelling | 0 | 8 |
| Mobile | 0 | 6 |
| Quality Engineering | 0 | 9 |
| Release Engineering | 0 | 8 |
| RC Readiness Board | 0 | 6 |
| Security | 0 | 5 |
| Architect Sign-off | 0 | 5 |
| Product Success Metrics | 0 | 8 |
| Telemetry Contract | 0 | 7 |
| AI Quality Gates | 0 | 8 |
| Operational Readiness | 0 | 9 |
| User Acceptance | 0 | 3 scenarios |
| **Total gates** | **4** | **120** |

**Release readiness: 3.3%** (baseline engineering gates only)

**Program gates (not counted above):**

| Gate | Status |
|------|--------|
| Architecture Freeze Review (post-0.7) | ☑ **APPROVED** (Conditional GO) |
| RC Readiness Board (post-10B) | ☐ Pending |
| Sprint 11 Architect Audit | ☐ Pending |
