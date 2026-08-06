# ADR-004: JIT Design System (No Speculative Sprint -1.1b)

* **Status**: Accepted
* **Date**: 2026-08-06
* **Sprint**: Sprint -1 / Architecture Freeze
* **Approved by**: Principal Architect

## Need

Sprint -1.1b proposed migrating all hardcoded tokens before feature work. Risk: weeks building primitives not validated by real UI.

## Decision

**Just-in-Time design system:**

- Core kit frozen: GlassPanel, MetricCard, InsightCard, Skeleton, EmptyState, SeverityBadge, overlays.
- Buttons, inputs, chips, step indicators: extract when a feature sprint needs them.
- Token bridge (`-1.1b`): only when onboarding or another sprint requires new semantic tokens.
- No speculative `shared/ui/button` until second consumer exists.

## Alternatives considered

1. **Full Sprint -1.1b token migration** — rejected; unvalidated work.
2. **No design system freeze** — rejected; inconsistent UI across sprints.

## Consequences

- **Positive**: Faster path to product; primitives proven by usage.
- **Negative**: ~141 hex violations remain in legacy monoliths until workspace sprints.
- **Waivers created**: None (policy, not debt).

Source: [`SPRINT_-1.1_TOKEN_AUDIT.md`](../design/SPRINT_-1.1_TOKEN_AUDIT.md)
