# PocketFi v3 — Application Architecture Specification (01)

## 1. System Overview & Topological Blueprint

PocketFi v3 is engineered as a **High-Throughput Financial Intelligence Modular Monolith**. It provides unified personal wealth tracking, double-entry financial ledger accounting, automated 50/30/20 envelope budgeting, stochastic Monte Carlo FIRE projections, context-minimized AI financial guidance (Arthur AI), Account Aggregator sync, gamification & engagement loops, and financial literacy learning modules.

```mermaid
graph TD
    Client[Web / Mobile / PWA Client<br/>React 18 + Vite 5 + Paired Design Tokens] -->|HTTPS / WSS / TLS 1.3| Edge[Edge Proxy<br/>Caddy / Port 80, 443]
    Edge -->|X-Request-ID, 10MB Cap, Rate Limiting| Monolith[PocketFi v3 Modular Monolith<br/>FastAPI / Port 8000]
    
    subgraph Monolith Core Subsystems
        AuthModule[Identity & Auth Router]
        LedgerModule[Double-Entry Ledger Engine]
        PortfolioModule[Portfolio & Net Worth Engine]
        FIREModule[Monte Carlo FIRE Simulator]
        ArthurModule[Arthur AI Safety Gateway]
        AAModule[Account Aggregator Engine]
        BillingModule[Razorpay Billing State Machine]
        EngagementModule[Gamification & Credits Engine]
        LearningModule[Financial Literacy Academy]
        OperationsModule[Reversible Operations Engine]
        DPDPModule[DPDP 2025 Privacy Engine]
    end

    Monolith --> AuthModule
    Monolith --> LedgerModule
    Monolith --> PortfolioModule
    Monolith --> FIREModule
    Monolith --> ArthurModule
    Monolith --> AAModule
    Monolith --> BillingModule
    Monolith --> EngagementModule
    Monolith --> LearningModule
    Monolith --> OperationsModule
    Monolith --> DPDPModule

    Monolith -->|Sync Connection Pool / Port 5432| Postgres[(PostgreSQL 16 Engine<br/>39 Relational Tables + ACID)]
    Monolith -->|FIFO Queue / State Cache / Port 6379| Redis[(Redis 7 In-Memory Broker)]
    
    WorkerDaemon[Durable Worker Daemon<br/>worker.py / Exponential Backoff] -->|Claim Tasks & Replay| Redis
    WorkerDaemon -->|Status Updates & Job Ledger| Postgres

    ArthurModule -.->|PII Masked Payload| GroqLLM[External LLM Gateway<br/>Groq / Llama 3.3 70B Versatile]
    BillingModule -.->|Webhook Verification| RazorpayGW[Razorpay Payment Gateway]
    AuthModule -.->|JWKS RS256 Verification| ClerkAuth[Clerk Auth Platform]
```

---

## 2. Core Architectural Principles & Invariants

1. **Modular Monolith over Microservices:** All domain contexts (Ledger, Portfolio, FIRE, AI, Billing, AA, Engagement, Learning) run in a unified FastAPI process with isolated database session boundaries, eliminating network latency and distributed transaction hazards.
2. **Dual Entry Point Routing:** Unauthenticated traffic is routed to the high-converting `PublicSite.tsx` marketing shell with SEO metadata, while authenticated traffic enters the rich `PocketFiApp.tsx` application workspace with persistent state (`DOMAIN_ARCHITECTURE.md`).
3. **Single Calculation Engine:** Web, Mobile, and AI consume identical calculation services from `app/services/`—preventing calculation drift.
4. **Double-Entry Balance Invariant:** Every financial transaction mutation maintains strict balance conservation:
   $$\text{Closing Balance} = \text{Opening Balance} + \sum \text{Inflows} - \sum \text{Outflows}$$
5. **Zero Direct AI DB Mutations:** Arthur AI has read-only analytical access to minimized context; it cannot execute direct SQL mutations or trigger funds movement.
6. **Reversible Mutations & Safety:** High-impact bulk and destructive changes support undo contracts through the `reversible_operations` engine.
7. **Fail-Closed Security & Configuration:** Missing production JWT signing keys or weak secrets immediately halt server startup (`validate_production_security()`).

---

## 3. Top-Level Physical Directory Structure

```text
/Users/aswath/Quantum-Finance/pocketfi_v3/
├── backend/                  # FastAPI Application, SQLAlchemy Models, Worker Daemon, Tests
│   ├── app/
│   │   ├── api/v1/           # 22 REST Controllers (~85 endpoints)
│   │   ├── core/             # Configuration, Database Engine, Security, Entitlements
│   │   ├── models/           # 38 SQLAlchemy ORM Model Definitions + Base
│   │   ├── schemas/          # Pydantic DTOs & Validation Schemas
│   │   ├── services/         # 26 Domain Services
│   │   ├── data/             # Trivia question bank (210 curated questions)
│   │   └── workers/          # Redis Queue Dispatcher & Worker Service
│   ├── alembic/              # 7 Database Migrations (Schema Versions 0001-0007)
│   ├── tests/                # 42 Pytest Automated Verification Tests
│   ├── main.py               # Application Root, Middleware, Route Aggregation
│   └── worker.py             # Standalone Async Worker Process
├── frontend/                 # React 18 + TypeScript + Vite 5 Client
│   ├── src/
│   │   ├── pages/            # 12 Core Application Views + PublicSite
│   │   ├── components/       # Reusable UI Primitives (ui/), Modals, Financial Widgets
│   │   ├── services/         # API Interceptors & Clerk Token Bridges
│   │   ├── core/billing/     # Client Entitlement & Paywall State
│   │   ├── context/          # Auth & UI State Providers
│   │   └── index.css         # Visual System 2.0 Paired-Token Design System
│   ├── build.sh              # Production build verification
│   └── vite.config.ts        # Rollup vendor chunking & PWA configuration
├── db/                       # DDL Schema Generator & Constraint Validator
├── deploy/                   # Caddyfile & Automated Host Setup Scripts
├── docker-compose.yml        # Multi-Container Orchestration Definition
└── run_tests.sh              # Unified Test Execution Runner
```

---

## 4. End-to-End Request Pipeline & Middleware Chain

```mermaid
sequenceDiagram
    autonumber
    actor User as Client (Web/Mobile/PWA)
    participant Caddy as Caddy Edge Proxy
    participant MW as Security Middleware
    participant Auth as Auth & Security Guard
    participant Controller as API Controller (v1)
    participant Service as Business Domain Service
    participant DB as PostgreSQL 16
    participant Redis as Redis 7 Broker

    User->>Caddy: HTTPS Request (Token / Payload)
    Caddy->>Caddy: Enforce TLS 1.3, Rate Limit, 10MB Body Cap
    Caddy->>MW: Forward Request + Headers
    MW->>MW: Generate X-Request-ID, Set CORS, Rate Limit Check
    MW->>Auth: Invoke Depends(get_current_user)
    Auth->>Auth: Verify Signed JWT / Clerk RS256 JWKS
    Auth->>DB: Query Active Profile by sub / email
    DB-->>Auth: Profile Record (active, non-deleted)
    Auth->>Controller: Injected Authenticated User Context
    Controller->>Service: Call Domain Logic (e.g., create_transaction)
    Service->>DB: Execute Transaction & Apply Balance Delta
    Service->>DB: Append LedgerAuditEvent (Actor, Source, Payload)
    opt Async Job Enqueued
        Service->>Redis: Enqueue Job ID & Payload (LPUSH)
        Service->>DB: Insert BackgroundJob (status: queued)
    end
    DB-->>Controller: Commit Verified ACID Transaction
    Controller-->>MW: Format Response Schema (Pydantic)
    MW-->>Caddy: Attach Trace Headers
    Caddy-->>User: 200 OK / 201 Created (JSON Payload)
```

---

## 5. Architectural Quality Attributes & SLA Thresholds

| Metric | Target SLA | Implementation Enforcement |
| :--- | :--- | :--- |
| **API Error Rate (5xx)** | $< 0.1\%$ | Exception handling wrappers + Global error middleware |
| **P95 API Latency** | $< 150\text{ ms}$ | Indexed lookups, non-blocking async handlers, connection pooling |
| **Ledger Balance Drift** | $\Delta = ₹0.00$ | Double-entry transaction atomic blocks + `test_ledger_invariants_scale.py` |
| **Recovery Point Objective (RPO)** | $\le 15\text{ minutes}$ | Continuous WAL archiving |
| **Recovery Time Objective (RTO)** | $\le 2\text{ hours}$ | Point-In-Time-Recovery (PITR) restore automation |
| **Client Bundle Size** | $\le 250\text{ kB}$ | Rollup vendor chunking (`vite.config.ts`), currently 214 kB gzip |
