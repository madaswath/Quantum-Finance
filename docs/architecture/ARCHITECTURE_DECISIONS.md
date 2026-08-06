# Architecture Decision Records (ADR)

**Status:** Active governance — architecture frozen at `platform-freeze-v1`  
**Rule:** Any deviation from the frozen platform requires an ADR entry **before** implementation.

---

## When to write an ADR

| Requires ADR | Does NOT require ADR |
|--------------|----------------------|
| New state library, router, or DI pattern | New component in `features/` |
| New backend repository or service domain | New workspace using PageShell |
| Cross-feature direct imports | JIT design token in a feature sprint |
| Top-level navigation change | New insight analyzer (approved pipeline) |
| New public API breaking contract | Bug fix within layer boundaries |
| New `core/` service or bus | Composing existing APIs in UI |

---

## ADR Template

Copy for each new decision:

```markdown
# ADR-NNN: [Title]

* **Status**: Proposed | Accepted | Superseded | Rejected
* **Date**: YYYY-MM-DD
* **Sprint**: Sprint N / Story N.M
* **Approved by**: Principal Architect

## Need

What problem requires deviating from the frozen architecture?

## Decision

What will we do?

## Alternatives considered

1. …
2. …

## Consequences

- **Positive**: …
- **Negative**: …
- **Waivers created**: W… (if any)
```

---

## ADR Index

| ID | Title | Status | Date |
|----|-------|--------|------|
| [ADR-001](./ADR-001-Platform-Architecture-v1.0.md) | Platform Architecture & Governance Rules | **Accepted** | 2026-08-05 |
| [ADR-002](./ADR-002-Architecture-Freeze-Conditional-GO.md) | Architecture Freeze — Conditional GO | **Accepted** | 2026-08-06 |
| [ADR-003](./ADR-003-Navigation-Contract-v1.md) | Top-Level Navigation Contract | **Accepted** | 2026-08-06 |
| [ADR-004](./ADR-004-JIT-Design-System.md) | JIT Design System (no Sprint -1.1b) | **Accepted** | 2026-08-06 |

---

## Active Waivers (tracked debt — not ADRs)

Waivers are **known debt with a close sprint**. They do not change architecture; they schedule fixes.

| ID | Description | Close by | ADR ref |
|----|-------------|----------|---------|
| W1 | `experience/` → `workspaces/registry` import | Sprint 0.5b | — |
| W2 | `admin.py` routes → repositories directly | Post-v1 | — |
| W3 | `feedback` / `admin-console` direct API import | Post-v1 | — |
| W4 | Dashboard → arthur cross-feature import | Sprint 2.1 | — |
| W5 | Analytics in `finances.ts` insight tab | Sprint 5 | — |
| W6 | `ArthurWorkspaceService` parallel to `InsightService` | Sprint 2 | — |
| W7 | 5/7 workspaces off PageShell contract | Sprints 2–7 | — |

Source: [`ARCHITECTURE_FREEZE_REVIEW_RESULTS.md`](../engineering/ARCHITECTURE_FREEZE_REVIEW_RESULTS.md)

---

## Process

1. Engineer identifies need that violates freeze charter or navigation contract.
2. Draft ADR using template above; set status **Proposed**.
3. Principal Architect reviews in PR or Architecture Freeze checkpoint.
4. If **Accepted**, implement in the sprint cited. Update ADR index.
5. If **Rejected**, find composition solution using frozen platform.

**No informal architecture changes.**
