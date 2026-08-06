# RC Readiness Board

**Gate position:** After Sprint 10B, before Beta and Sprint 11 Architect Audit  
**Owner:** Release Engineer + Principal Architect  
**Outcome:** RC1 candidate approved for beta / final audit

---

## Purpose

Formal checkpoint between **release engineering** and **architectural sign-off**.

Answers: *Are we ready to tag RC1 and invite beta users?*

---

## Board checklist

### Engineering gates (from baseline)

| # | Gate | Baseline | Current | Pass |
|---|------|----------|---------|------|
| E1 | `npm run build` clean | PASS | | ☐ |
| E2 | Initial bundle ≤ 500 kB | 590 kB | | ☐ |
| E3 | `pytest -q` 100% | 16/16 | | ☐ |
| E4 | `npm run lint` zero errors | ~200 | | ☐ |
| E5 | Zero circular dependencies | 0 | | ☐ |
| E6 | Zero Critical risks | 3 | | ☐ |

### Product gates

| # | Gate | Target | Current | Pass |
|---|------|--------|---------|------|
| P1 | PageShell workspaces | 7/7 | 2/7 | ☐ |
| P2 | Onboarding < 60s | < 60s | — | ☐ |
| P3 | Dashboard What/Why/Next | Verified | — | ☐ |
| P4 | Arthur proactive (not chatbot-first) | Verified | — | ☐ |
| P5 | Monthly Review story live | Demo-ready | — | ☐ |

### Product success metrics (beta targets)

| Metric | Target | Beta actual | Pass |
|--------|--------|-------------|------|
| Time to first dashboard | < 60 sec | | ☐ |
| Onboarding completion | > 90% | | ☐ |
| Dashboard load | < 2 sec | | ☐ |
| Arthur insight viewed (session) | > 80% | | ☐ |
| Monthly review opened (MAU) | > 60% | | ☐ |
| First transaction added | > 75% | | ☐ |
| Return next day | > 35% | | ☐ |
| Return after 7 days | > 25% | | ☐ |

*Beta targets may be measured with smaller cohort; document sample size.*

### AI quality gates

| # | Gate | Target | Pass |
|---|------|--------|------|
| A1 | Insight generation latency | < 2 sec | ☐ |
| A2 | Hallucination guard active | Verified | ☐ |
| A3 | No empty recommendation cards | 0 in happy path | ☐ |
| A4 | Recommendation confidence shown | Where applicable | ☐ |
| A5 | Token usage logged | `ai_token_usage` events | ☐ |
| A6 | Prompt failures handled gracefully | No blank Arthur UI | ☐ |

### Operational readiness

| # | Gate | Pass |
|---|------|------|
| O1 | Database backups configured | ☐ |
| O2 | Restore procedure tested | ☐ |
| O3 | Secrets in secure store (not repo) | ☐ |
| O4 | Rate limits configured | ☐ |
| O5 | Structured logging in production | ☐ |
| O6 | Monitoring dashboards live | ☐ |
| O7 | `/health` endpoint verified | ☐ |
| O8 | Crash reporting wired | ☐ |
| O9 | Alerting rules configured | ☐ |

### User acceptance scenarios

| Scenario | Tester | Date | Pass |
|----------|--------|------|------|
| New User (onboarding → confident) | | | ☐ |
| Existing User (login → review → logout) | | | ☐ |
| Investor Demo (7-stop script) | | | ☐ |

See Section 18 in `V1_RELEASE_CRITERIA.md` for scenario steps.

### Release artifacts

| Artifact | Location | Pass |
|----------|----------|------|
| Release notes | | ☐ |
| Deployment checklist | | ☐ |
| Rollback plan | | ☐ |
| Known issues | | ☐ |
| QA sign-off | | ☐ |

---

## Decision

| Outcome | Next step |
|---------|-----------|
| **APPROVE RC** | Tag `v1.0.0-rc1` → Beta cohort → Sprint 11 audit |
| **CONDITIONAL** | Fix listed blockers → re-board in 48h |
| **REJECT** | Return to sprint backlog; do not tag RC |

### Blockers

| ID | Blocker | Severity | Owner |
|----|---------|----------|-------|
| | | | |

---

## Board history

| Date | Outcome | RC tag | Notes |
|------|---------|--------|-------|
| — | Pending | — | Scheduled after Sprint 10B |
