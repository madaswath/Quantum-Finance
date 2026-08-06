# ADR-001: PocketFi v1.0 Platform Architecture & Governance Rules

* **Status**: Accepted
* **Date**: 2026-08-05
* **Author**: Engineering Lead & PocketFi Architecture Team

---

## Context
As PocketFi transitions from an MVP transaction tracker to a multi-device **Financial Operating System**, cross-domain coupling and ad-hoc state signals could reduce developer velocity and introduce circular dependency bugs.

## Decision
We establish **PocketFi v1.0 Platform Architecture** with strict unidirectional governance rules and a 5-layer execution model:

1. **Unidirectional Layering**: `Presentation` -> `Feature` -> `Platform` -> `Infrastructure` -> `Backend Services`.
2. **Forbidden Dependencies**:
   - Features MUST NOT import other features directly.
   - Shared UI/Design System components MUST NOT import feature business logic.
   - Stores across different feature domains MUST NOT import each other directly.
3. **Decoupled Event Bus & Command Model**:
   - Cross-domain state notifications pass through the typed `EventBus`.
   - Action triggers (state changes) pass through explicit `Commands`.
4. **Architecture Decision Records (ADRs)**: All structural decisions will be recorded under `docs/architecture/`.

## Consequences
- **Positive**: Eliminates circular dependency bugs, allows multi-developer parallel work, simplifies testing, and enables Arthur AI automation workflows.
- **Negative**: Requires small overhead when adding new cross-domain features (defining domain events and typed commands).
