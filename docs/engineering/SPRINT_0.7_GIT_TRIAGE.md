# Sprint 0.7 — Git Working Tree Triage

**Generated:** 2026-08-06  
**Branch:** `feature/local-dev`  
**Remote:** `origin/feature/local-dev` — **4 commits ahead, 0 behind**  
**Method:** Read-only triage + stabilization plan (no commits applied)

---

## Executive Summary

| Metric | Value | Severity |
|--------|-------|----------|
| Total changed paths | **62** | 🔴 Critical (C1) |
| Modified (tracked) | 24 | |
| Deleted (tracked) | 10 | |
| Untracked | 28 top-level entries (~**115+ TS files**) | |
| Net diff (tracked only) | **+1,094 / −7,419** lines | |
| Unpushed commits | **4** (all docs) | 🟡 |
| Uncommitted platform migration | **~95% of v1.0 architecture** | 🔴 |
| `npm run build` | PASS | 🟢 |
| `pytest -q` | 16/16 PASS | 🟢 |

**Verdict:** Working tree is **not release-ready**. Platform migration must be committed in reviewable PRs before Architecture Freeze Review or Sprint 1.

---

## 1. Branch State

```text
* feature/local-dev  124e929  (ahead 4 of origin/feature/local-dev)
  main               6855aa7  (origin/main)
```

### Unpushed commits (safe to push — docs only)

| Commit | Message |
|--------|---------|
| `124e929` | docs(architecture): Staff Principal Architect Review |
| `1691316` | docs(architecture): Engineering Architecture Review |
| `aa1aee3` | docs(architecture): Repository Architecture Audit |
| `fbbc2ec` | docs(ai): AI Engineering Charter + prompts + DoD |

**Action:** Push these 4 commits immediately — low risk, establishes doc baseline on remote.

---

## 2. Uncommitted Work Breakdown

### Tier A — Platform migration (MUST commit)

| Path | Files (approx) | Description |
|------|----------------|-------------|
| `frontend/src/app/core/` | ~35 | API client, models, guards, config, platform |
| `frontend/src/app/experience/` | ~20 | PageShell, ExecutiveHero, layouts |
| `frontend/src/app/workspaces/` | ~8 | Registry, dashboard + finances orchestrators |
| `frontend/src/app/shared/` | ~18 | UI primitives, overlays, design tokens |
| `frontend/src/app/store/` | 8 | Signal stores |
| `frontend/src/app/features/` | ~45 | Migrated features (dashboard, inbox, arthur, etc.) |
| `frontend/src/app/services/` (new) | 4 | insight, notification, arthur-workspace, experience |
| `backend/app/services/insights/` | ~10 | Facts, analyzers, insight engine |
| `backend/app/routes/insights.py` | 1 | Insights API |
| `backend/app/routes/notifications.py` | 1 | Notifications API |
| `backend/app/repositories/*.py` | 2 | dashboard + insight repos |
| `backend/tests/services/test_*.py` | 3 | Service tests |

### Tier B — Integration glue (MUST commit with Tier A)

| File | Change |
|------|--------|
| `frontend/src/app/app.ts` | Shell + registry nav |
| `frontend/src/app/app.html` | Workspace shell layout |
| `frontend/src/app/app.config.ts` | Router + HTTP interceptors |
| `frontend/src/app/app.routes.ts` | Re-export from core/routing |
| `frontend/src/styles.css` | Overlay animations |
| `backend/app/api/router.py` | Insights + notifications routes |
| `backend/app/dependencies.py` | DI wiring |
| `backend/app/services/dashboard_service.py` | Dashboard enhancements |
| Modified services (6) | API client migration |

### Tier C — Legacy deletions (MUST commit)

| Deleted path | Notes |
|--------------|-------|
| `frontend/src/app/components/*` (8 files) | Migrated to `features/` |
| `frontend/src/app/donut-chart.ts` | Moved to `shared/charts/` |
| `components/budgets/budgets.ts` | Sprint 0.3 purge (staged as delete from old path) |

### Tier D — Engineering program docs (SHOULD commit)

| Path | Description |
|------|-------------|
| `conversation-context.md` | Session continuity |
| `docs/engineering/` | Baseline, audits, release criteria |
| `docs/design/` | Token audit |
| `docs/architecture/ADR-001-*.md` | Platform ADR |
| `docs/ai/*.md` (modified) | Charter updates |

### Tier E — Cursor rules (SHOULD commit)

| Path | Description |
|------|-------------|
| `.cursor/rules/` | Project rules (8 `.mdc` files) |

### Tier F — DO NOT commit

| Path | Reason | Action |
|------|--------|--------|
| `frontend/.angular/cache/**` | Build artifact; in `.gitignore` but **still tracked** | `git rm --cached` |
| `frontend/node_modules/` | Already ignored | — |
| `.env` | Secrets | Never commit |

---

## 3. Git Hygiene Issues

### Issue G1 — Tracked build cache (High)

```
frontend/.angular/cache/21.2.17/app/.tsbuildinfo  ← tracked, shows as modified
```

`.gitignore` has `.angular/cache` but file was committed before ignore rule.

**Fix (Sprint 0.7b):**
```bash
git rm -r --cached frontend/.angular/cache
```

### Issue G2 — Entire platform untracked (Critical)

The architecture migration lives only on disk. A machine loss or `git checkout .` would destroy months of work.

### Issue G3 — Mixed concerns in one diff

Current uncommitted state mixes:
- Backend intelligence pipeline
- Frontend platform layers
- Sprint 0.2b navigation fixes
- Sprint 0.3 legacy purge
- Engineering audit docs
- Overlay primitives

**Cannot be one commit.** See PR stack below.

---

## 4. Recommended PR Stack

Split into **5 reviewable PRs** (order matters):

### PR 1 — `chore(docs): engineering program + cursor rules`

```text
docs/ai/*.md (modified)
docs/architecture/ADR-001-*.md
docs/engineering/**
docs/design/**
conversation-context.md
.cursor/rules/**
```

**Risk:** None. **Size:** ~15 files.

---

### PR 2 — `feat(backend): insights + notifications pipeline`

```text
backend/app/services/insights/**
backend/app/services/notification_service.py
backend/app/routes/insights.py
backend/app/routes/notifications.py
backend/app/repositories/dashboard_repository.py
backend/app/repositories/insight_repository.py
backend/app/schemas/insight.py
backend/app/schemas/notification.py
backend/app/exceptions/insight.py
backend/app/exceptions/notification.py
backend/app/api/router.py
backend/app/dependencies.py
backend/app/routes/dashboard.py
backend/app/schemas/dashboard.py
backend/app/services/dashboard_service.py
backend/tests/services/test_*.py
```

**Verify:** `pytest -q`  
**Risk:** Low — tests pass.

---

### PR 3 — `feat(frontend): platform core + experience + shared`

```text
frontend/src/app/core/**
frontend/src/app/experience/**
frontend/src/app/shared/**
frontend/src/app/store/**
frontend/src/styles.css (overlay animations only)
```

**Verify:** `npm run build`  
**Risk:** Medium — foundation layer.

---

### PR 4 — `feat(frontend): workspaces + features migration`

```text
frontend/src/app/workspaces/**
frontend/src/app/features/**
frontend/src/app/services/arthur-workspace.service.ts
frontend/src/app/services/experience.service.ts
frontend/src/app/services/insight.service.ts
frontend/src/app/services/notification.service.ts
frontend/src/app/services/*.ts (modified)
frontend/src/app/app.ts
frontend/src/app/app.html
frontend/src/app/app.config.ts
frontend/src/app/app.routes.ts
+ deletions: frontend/src/app/components/**
+ deletions: frontend/src/app/donut-chart.ts
```

**Verify:** `npm run build`, manual smoke test all routes  
**Risk:** High — largest PR. Consider splitting features/ per domain if review is slow.

---

### PR 5 — `chore(git): untrack angular cache`

```text
git rm -r --cached frontend/.angular/cache
```

**Risk:** None.

---

## 5. Alternative: Single "Platform v1.0" PR

If review bandwidth is limited, one PR is acceptable **only if**:

- [ ] `pytest -q` passes
- [ ] `npm run build` passes
- [ ] PR description links to `SPRINT_0.1` baseline
- [ ] Reviewer uses PR stack sections as review guide
- [ ] Known issues documented (lint 200 errors, PageShell 2/7)

**Not recommended** — defeats sprint discipline.

---

## 6. Risk Register Resolution

| ID | Risk | Resolution |
|----|------|------------|
| **C1** | Uncommitted migration | Execute PR stack above |
| G1 | Tracked `.angular/cache` | PR 5 |
| G2 | Platform untracked | PR 3 + PR 4 |

---

## 7. Pre–Architecture Freeze Review Checklist

Before scheduling Architecture Freeze Review (`ARCHITECTURE_FREEZE_REVIEW.md`):

| # | Gate | Status |
|---|------|--------|
| 1 | All Tier A–D work committed to `feature/local-dev` | ☐ |
| 2 | 4 doc commits pushed to `origin/feature/local-dev` | ☐ |
| 3 | `.angular/cache` removed from tracking | ☐ |
| 4 | `npm run build` PASS on clean checkout | ☐ |
| 5 | `pytest -q` PASS on clean checkout | ☐ |
| 6 | No secrets in diff (`git diff` grep `.env`) | ☐ |
| 7 | Sprint 0.1–0.7 audit docs committed | ☐ |
| 8 | `conversation-context.md` reflects locked roadmap | ☐ |

---

## 8. What NOT to do

| Action | Why |
|--------|-----|
| `git checkout .` or `git reset --hard` | Destroys untracked platform migration |
| One giant commit | Unreviewable, blocks bisect |
| Commit `.angular/cache` | Build noise on every compile |
| Start Sprint 1 before commit | Onboarding work builds on uncommitted foundation |
| Force push `feature/local-dev` | 4 unpushed doc commits would need recovery |

---

## 9. Immediate Next Actions (for user)

**Option A — Push docs now (2 minutes):**
```bash
git push -u origin feature/local-dev
```

**Option B — Begin PR 1 (when ready to commit):**
```bash
git add docs/ conversation-context.md .cursor/rules/
git commit -m "docs: add engineering program, release criteria, and cursor rules"
```

**Option C — Full stack:** Execute PRs 1→5 sequentially. Ask Cursor: *"Create PR 1 per Sprint 0.7 triage"* (one at a time).

---

## 10. Definition of Done — Sprint 0.7

- [x] Working tree inventoried (62 paths)
- [x] Tier classification (commit / ignore / fix)
- [x] PR stack defined (5 PRs)
- [x] Git hygiene issues identified
- [x] Pre-freeze-review checklist created
- [x] Risk C1 resolution path documented
- [ ] Commits created — **deferred to user / 0.7b**

**Next:** User chooses PR execution OR Architecture Freeze Review after PRs land.

**Sprint 0 complete when:** PRs 1–4 merged + PR 5 applied → Architecture Freeze Review → GO for Sprint 1.1.
