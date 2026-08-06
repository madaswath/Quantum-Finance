# ADR-002: Architecture Freeze — Conditional GO

* **Status**: Accepted
* **Date**: 2026-08-06
* **Sprint**: Sprint 0 / Architecture Freeze Review
* **Approved by**: Principal Architect

## Need

Before committing the platform migration (~115 untracked TS files) and beginning product sprints, an independent review must confirm the migration is architecturally coherent and safe to split into reviewable PRs.

## Decision

Issue **CONDITIONAL GO**:

1. Platform migration is architecturally coherent and safe to commit via 5-PR stack.
2. Sprint 1 is blocked until `platform-freeze-v1` git tag exists.
3. Seven waivers (W1–W7) are tracked; not release blockers.
4. Critical risks C1–C3 are the only blockers to product work.

## Alternatives considered

1. **Hard NO-GO** until all 7 workspaces on PageShell — rejected; delays shipping without architectural benefit.
2. **Unconditional GO** — start Sprint 1 on uncommitted tree — rejected; C1 data-loss risk.
3. **Single giant commit** — rejected; unreviewable, breaks bisect.

## Consequences

- **Positive**: Clear gate between architecture and product phases; PR stack preserves reviewability.
- **Negative**: Sprint 1 delayed until PR merge + tag (~1–2 days execution).
- **Waivers created**: W1–W7 documented in freeze review.

Full evidence: [`ARCHITECTURE_FREEZE_REVIEW_RESULTS.md`](../engineering/ARCHITECTURE_FREEZE_REVIEW_RESULTS.md)
