# PocketFi v3 — Extraction & Production Readiness Master Index (00)

## Executive Summary

This documentation suite constitutes the **Ground-Truth Technical Blueprint** for **PocketFi v3**, extracted directly from the codebase at `/Users/aswath/Quantum-Finance/pocketfi_v3`.

- **CTO Architecture Rating:** **8.8 / 10**
- **Test Suite Status:** **42 / 42 Tests Passing (100%)**
- **Frontend Core Bundle:** **214 kB (Vite 5 / Rollup Code Split)**
- **Database Schema:** **39 Relational Tables (PostgreSQL 16, Alembic 0001–0007)**
- **API Surface:** **22 Routers (~85 Endpoints)**
- **Visual Design System:** **Visual System 2.0 & UX 2.0 (12 System Invariants)**

---

## Master Document Navigation (15 Specifications)

| Document | Title | Key Architectural Highlights |
| :--- | :--- | :--- |
| **[01](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/01_Application_Architecture.md)** | **Application Architecture** | Modular monolith design, end-to-end request sequence, client-to-database topological blueprint, SLA targets, public site vs authenticated app routing. |
| **[02](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/02_Frontend_Architecture.md)** | **Frontend Architecture** | React 18 + Vite 5 client structure, component graph, Rollup vendor chunking, Clerk & native auth lifecycle, shared UI primitives library (`Toast`, `Skeleton`, `ConfirmDialog`, `BottomSheet`). |
| **[03](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/03_Backend_Architecture.md)** | **Backend Architecture** | FastAPI router registry (22 routers), dependency injection tree, 26 domain calculation services, Redis async worker daemon, reversible operations engine. |
| **[04](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/04_Database_Architecture.md)** | **Database Architecture** | Complete PostgreSQL 16 dictionary across 39 tables, ERD relationship diagram, Alembic idempotent migration lineage (0001–0007). |
| **[05](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/05_API_Catalog.md)** | **API Catalog** | Complete catalogue across all 22 REST routers, HTTP methods, authorization scopes, request/response DTOs including Engagement, Learning, and AA sync. |
| **[06](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/06_Feature_Inventory.md)** | **Feature Traceability Matrix** | Master mapping: Feature $\to$ UI Route $\to$ API Endpoint $\to$ Service $\to$ DB Tables $\to$ Worker $\to$ Plan Tier. |
| **[07](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/07_UI_Screen_Inventory.md)** | **UI Screen Inventory** | Screen catalogue of 12 routed views, public landing pages, and 8 global modal widgets with state lifecycles and capabilities. |
| **[08](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/08_Design_System.md)** | **Design System 2.0 & Tokens** | Paired foreground/background tokens, dual-theme token matrix (Light `#F7F9F8` / Dark `#0B1210`), Signature Wealth Hero, predictive meters, 12 UX invariants. |
| **[09](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/09_Mobile_Desktop_Responsive_Spec.md)** | **Responsive Specification** | Terminal-density desktop layout vs Mobile bottom navigation & touch ergonomics ($\ge 44\text{px}$ targets, stacked cards, slide-up filter sheets). |
| **[10](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/10_Security_Architecture.md)** | **Security & Isolation** | Cryptographic JWT & Clerk RS256 JWKS verification, horizontal tenant isolation, rate limiting, DPDP high-friction account erasure requiring keyword confirmation. |
| **[11](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/11_AI_Safety_Architecture.md)** | **AI Safety & Redaction** | Arthur AI safety gateway, structured messages (Fact, Calculation, Assumption, Guardrail), real-time quota meter, automated Indian PII masking. |
| **[12](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/12_Deployment_Architecture.md)** | **Deployment & Infrastructure** | Docker Compose 4-service topology, GCP VM deployment script, Google Cloud Run serverless blueprint, TLS 1.3 reverse proxy. |
| **[13](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/13_Observability_DR.md)** | **Observability & DR** | Structured JSON tracing with `request_id`, WAL continuous archiving, PITR restore drill procedures (RPO $\le$ 15m). |
| **[14](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/14_Testing_Strategy.md)** | **Testing Strategy** | 5-layer testing pyramid, 42 automated unit/integration tests, 1,000-transaction ledger invariant verification, Monte Carlo debounce tests. |
| **[15](file:///Users/aswath/Quantum-Finance/pocketfi_v3/docs/extraction/15_Production_Readiness.md)** | **Production Readiness** | Launch scorecard for P0-01 to P0-12 gates, Stage 0 to Stage 4 rollout governance, complete release readiness status. |

---

## Verification Summary

- **Automated Tests:** `pytest -q` passes 42/42 tests in 2.18 seconds.
- **Frontend Compilation:** `npm run build` compiles clean in 3.62 seconds with 214 kB main chunk.
- **Data Integrity:** Double-entry ledger invariant holds with $\Delta = ₹0.00$ balance drift.
- **Trivia Engine:** 210 financial trivia questions curated across Beginner, Intermediate, Advanced, and Expert levels.
