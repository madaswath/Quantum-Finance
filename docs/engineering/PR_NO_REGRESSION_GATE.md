# PR No-Regression Gate

**Applies to:** Every PR after `platform-freeze-v1`  
**Also applies to:** Sprint 0.7b PR stack (5 PRs)

Every pull request must complete this checklist in the PR description.

---

## Required checks

| Question | Required answer | How to verify |
|----------|-----------------|---------------|
| Builds successfully? | ✅ Yes | `npm run build` (frontend) / `pytest -q` (backend) |
| Tests pass? | ✅ Yes | Same commands; note count if backend |
| Architecture rule broken? | ❌ No | Layer boundaries, no cross-feature imports, PageShell for workspaces |
| Bundle size changed? | Report delta | Compare initial bundle vs baseline (590.45 kB) |
| New public API? | Explain or N/A | List endpoints / exported symbols |
| New npm/pip dependency? | Justify or N/A | Why frozen stack insufficient |
| New waiver? | Approval required | Add to Waiver Register + ADR if architectural |
| Navigation changed? | ADR required if yes | See `NAVIGATION_CONTRACT.md` |
| New `core/` service or bus? | ADR required | Architecture freeze |

---

## PR template (copy into description)

```markdown
## No-Regression Gate

- [ ] `npm run build` passes
- [ ] `pytest -q` passes (if backend touched)
- [ ] No architecture violations (layers, cross-feature imports)
- [ ] Bundle delta: ___ kB (or N/A)
- [ ] New public API: N/A | [list]
- [ ] New dependency: N/A | [justify]
- [ ] New waiver: N/A | W___ approved
- [ ] Navigation change: No | ADR-___

## Story reference

Sprint __, Story __.__

## Verification

[commands run, screenshots if UX]
```

---

## Fail criteria (block merge)

| Condition | Action |
|-----------|--------|
| Build or tests fail | Fix before merge |
| New cross-feature import | Refactor or ADR |
| New top-level nav route without ADR | Block until ADR accepted |
| New state management library | Block until ADR accepted |
| Initial bundle +50 kB without justification | Review required |

---

## Sprint 0.7b PR stack

Each of the 5 stabilization PRs must pass this gate independently before merge.

| PR | Build | Tests | Arch |
|----|-------|-------|------|
| 1 Docs | N/A | N/A | N/A |
| 2 Backend | optional | ✅ required | ✅ |
| 3 Platform | ✅ required | optional | ✅ |
| 4 Features | ✅ required | optional | ✅ |
| 5 Git hygiene | ✅ required | optional | N/A |
