# PocketFi v3: Business Proposal & Technical Architecture Document
**Confidential | Investment, Architecture & Production Launch Strategy**  
**Author:** Chief Technology Officer (CTO) & Chief Product Strategist  
**Product:** PocketFi v3 — Autonomous Wealth Intelligence, Budgeting & FIRE Platform  
**Target Market:** India & Global Emerging High-Income Retail Investors  
**Current Milestone:** Architecture Hardened (7.4 / 10 Target Architecture | Staged Beta Execution)

---

## 1. Executive Summary

### 1.1 Product Overview
**PocketFi v3** is an AI-powered Personal Financial Management (PFM) and wealth-intelligence platform. It combines **double-entry ledgering**, **50/30/20 budgeting**, **Monte Carlo FIRE (Financial Independence, Retire Early) forecasting**, **SMS/bank-statement parsing**, daily financial education with scenario trivia, an institutional-grade **immutable ledger audit trail**, a **ReBIT-compliant Account Aggregator (AA) subsystem**, and an AI-driven financial copilot (**Arthur AI Pro**).

### 1.2 Core Value Proposition & Architectural Guarantees
Because PocketFi handles sensitive financial data, the launch bar is substantially higher than for a standard SaaS application. Rather than competing on feature volume, PocketFi v3 establishes five uncompromising engineering guarantees:
1. **Correctness:** Financial numbers are mathematically verifiable. Balances derive from atomic double-entry journal transactions (`Total Debits = Total Credits`) and continuous reconciliation jobs.
2. **Security:** Zero trust on client-submitted identifiers (`user_id`). Cryptographically verified JWTs/JWKS, multi-tier rate limiting, and role-enforced access control protect all user data.
3. **Recoverability:** Append-only audit logs and correction events prevent untraceable mutations. Explicit Disaster Recovery with continuous WAL/PITR ensures an **RPO ≤ 15 minutes** and **RTO ≤ 2 hours**.
4. **Explainability:** Arthur AI Pro separates facts, calculations, assumptions, and educational boundaries. Financial calculations are centralized in a deterministic, versioned calculation engine.
5. **Trust & Compliance:** Full alignment with India's **Digital Personal Data Protection (DPDP) Rules, 2025** through itemized, standalone consent management, data minimization, and one-click consent withdrawal.

### 1.3 Primary Strategic Objective
To capture the rapidly growing demographic of digital-first, high-earning professionals (HENRYs: *High Earners, Not Rich Yet*) and retail investors by offering a private, reliable, ad-free freemium-to-premium SaaS model, establishing PocketFi as the definitive standard for personal wealth management.

---

## 2. Detailed Technical Architecture & Target Topology

### 2.1 Evolved Production Architecture
PocketFi v3 is engineered as a **Modular Monolith backed by a Durable Asynchronous Worker Queue, PostgreSQL 16, and Redis 7 persistence**.

```
┌───────────────────────────────────────────────────────────────────────────────────────┐
│                                   CLIENT TIER (PWA)                                   │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│  │   • Web (React 18 + Vite 5 SPA) | Android (TWA / PWA) | iOS (WebKit PWA)        │  │
│  │   • Dynamic Route Code-Splitting (React.lazy) | Chunk Optimized (205 kB core)   │  │
│  │   • Semantic Token System (Light/Dark) | Recharts Financial Visualization       │  │
│  │   • In-Memory Request Cache | Session Bootstrap Cache | PWA Offline Worker      │  │
│  └─────────────────────────────────────────┬───────────────────────────────────────┘  │
└────────────────────────────────────────────┼──────────────────────────────────────────┘
                                             │ HTTPS / REST / JSON (Signed JWT / Clerk JWKS)
                                             ▼
┌───────────────────────────────────────────────────────────────────────────────────────┐
│                                 EDGE & GATEWAY LAYER                                  │
│  • Cloudflare CDN / WAF | Caddy 2 / Nginx Reverse Proxy (TLS 1.3, HSTS)               │
│  • Multi-Tier Rate Limiter: Auth (5/min), OTP (3/10min), API (100/min), AI (X/day)   │
│  • Request Bounds: 10 MB Payload Cap, Request-ID Correlation Header Injection         │
└────────────────────────────────────────────┬──────────────────────────────────────────┘
                                             │
                                             ▼
┌───────────────────────────────────────────────────────────────────────────────────────┐
│                              FASTAPI MODULAR MONOLITH CORE                            │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│  │ • API Domain Routers: /auth, /ledger, /budget, /portfolio, /fire, /ai_advisor,  │  │
│  │   /billing, /jobs, /engagement, /learning, /account-aggregator, /admin          │  │
│  │ • Core Security: RS256 Clerk JWKS Verifier, HMAC-SHA256 Token Manager,          │  │
│  │   Production Secret Validator (>=32 chars), Device & Session Revocation         │  │
│  │ • Entitlements & Billing Engine: Server-Enforced Quotas & Subscription Lifecycle │  │
│  │ • DPDP 2025 Privacy & Consent Service: Itemized Purpose & Consent Audit Ledger  │  │
│  └─────────────────────────────────────────┬───────────────────────────────────────┘  │
└────────────────────────────────────────────┼──────────────────────────────────────────┘
                                             │
                                             ▼
┌───────────────────────────────────────────────────────────────────────────────────────┐
│                           CENTRALIZED FINANCIAL ENGINE                                │
│  ┌─────────────────────────────────────────────────────────────────────────────────┐  │
│  │  financial_engine/                                                              │  │
│  │  ├── ledger/        (Double-Entry Invariants, Debit/Credit Balance Rules)       │  │
│  │  ├── budgeting/     (50/30/20 Rule Allocator, Needs/Wants/Surplus Caps)         │  │
│  │  ├── networth/      (Asset/Liability Aggregation, Category Resolution)          │  │
│  │  ├── fire/          (Versioned Monte Carlo Models: FIRE_MODEL_V1, FIRE_MODEL_V2)│  │
│  │  └── reconciliation/(Balance Drift Detection, Auto-Fix Synchronization)         │  │
│  └──────────────────────────────┬───────────────────┬──────────────────────────────┘  │
└─────────────────────────────────┼───────────────────┼─────────────────────────────────┘
                                  │                   │
         ┌────────────────────────┴────────┐ ┌────────┴────────────────────────┐
         ▼                                 ▼ ▼                                 ▼
┌──────────────────────────────────┐ ┌───────────────────────────┐ ┌───────────────────────────┐
│       PRIMARY DATA STORE         │ │   DURABLE WORKER QUEUE    │ │        AI GATEWAY         │
│ • PostgreSQL 16 (Canonical)      │ │ • Redis 7 (FIFO Queue)    │ │ • Intent Classifier       │
│ • SQLAlchemy 2.0 + Alembic       │ │ • BackgroundJob State ORM │ │ • Context Builder (Min.)  │
│ • Immutable Audit Logs           │ │ • Standalone worker.py    │ │ • PII Scrubbing Filter    │
│ • Idempotent Webhook Events      │ │ • Exponential Backoff     │ │ • Policy & Safety Engine  │
│ • PgBouncer Pool Configuration   │ │ • Dead-Letter Queue (DLQ) │ │ • Output Validator        │
└──────────────────────────────────┘ └───────────────────────────┘ └───────────────────────────┘
```

### 2.2 Core Data & Process Flows

#### 2.2.1 Financial Ledger Invariant & Audit Pipeline
1. **Transaction Invariant:** Every financial mutation obeys strict accounting invariants:
   $$\text{Total Debits} = \text{Total Credits}$$
   $$\text{Closing Balance} = \text{Opening Balance} + \text{Total Inflow} - \text{Total Outflow}$$
2. **Append-Only Immutability:** Destructive `UPDATE` or `DELETE` operations on transactions are prohibited from removing historical context. Updates create audit correction entries (`LedgerAuditEvent`), logging actor, timestamp, old/new values, request correlation ID, and reason.
3. **Continuous Reconciliation:** Periodic background jobs recompute balances from raw transaction history against stored account balances, verifying that $\Delta = 0.00$.

#### 2.2.2 AI Data Minimization & Safety Gateway
Arthur AI is strictly isolated from direct database queries:
```
User Query ──► Intent Classifier ──► Context Builder (Min. Necessary) ──► PII Scrubber ──► Policy Engine ──► LLM ──► Fact/Assumption Validator ──► User
```
* **No Direct Mutations:** Arthur AI has zero database write permissions. Actions (e.g., updating a budget or adding an asset) produce structured proposals requiring explicit user confirmation before API execution.
* **Separation of Concerns:** Responses clearly separate **Facts** (historical spending), **Calculations** (projected savings), **Assumptions** (market return rates), and **Educational Boundaries** (non-advisory framing).

#### 2.2.3 Subscription State Machine & Idempotent Billing
Razorpay webhooks and user entitlements operate under a deterministic state machine:
```
FREE ──► CHECKOUT_CREATED ──► PAYMENT_PENDING ──► PAYMENT_SUCCESS ──► SUBSCRIPTION_ACTIVE
                                                        │
                   EXPIRED ◄── CANCELLED ◄── GRACE_PERIOD ◄── PAST_DUE ◄── RENEWAL_FAILED
```
* **Idempotency Guarantee:** Webhooks verify HMAC-SHA256 signatures, record provider `event_id` in `ProcessedWebhookEvent`, and execute entitlement updates inside an atomic database transaction to prevent replay exploitation.

---

## 3. Technology Stack Breakdown

```
=================================================================================================
LAYER                 TECHNOLOGY SELECTION                ROLE & PURPOSE
=================================================================================================
Frontend Framework    React 18 (TypeScript)               Declarative UI with Concurrent Features
Build & Bundler       Vite 5 + Rollup Chunk Optimization  Sub-2.5s build, 205 kB core bundle
Code-Splitting        React.lazy + Suspense               On-demand page & widget loading
Styling Architecture  Tailwind CSS + Vanilla CSS Tokens   Strict semantic design tokens (Light/Dark)
Data Visualization    Recharts                            High-performance SVG financial charts
State & Cache         Custom Store + In-Memory Cache      Optimistic updates with automatic TTL
Backend Engine        Python 3.12 / FastAPI               High-throughput asynchronous REST API
ORM & Database        SQLAlchemy 2.0 + PostgreSQL 16      ACID-compliant store, typed models
Migration Engine      Alembic (5 Sequential Migrations)   Single deterministic schema authority
Background Queue      Redis 7 + PostgreSQL State Machine  Durable worker, retries, dead-letter queue
Authentication        Signed JWT + Clerk RS256 JWKS SSO   Multi-factor, OAuth2, and email OTP
Payments              Razorpay API SDK                    Idempotent webhooks & subscription billing
Account Aggregator    ReBIT AA Provider Architecture      Automated consent & bank statement sync
Web Server / Proxy    Caddy 2 / Nginx                     Automatic HTTPS/TLS, Rate Limiting, 10MB Cap
Testing Framework     Pytest + AnyIO                      Comprehensive unit & integration test suite
=================================================================================================
```

---

## 4. CTO Architecture Audit & Maturity Scorecard

### 4.1 Independent Architectural Assessment

```
=================================================================================================
EVALUATION DOMAIN           RATING    STATUS      CTO ASSESSMENT & HARDENING FOCUS
=================================================================================================
Product Architecture        9.0/10    Verified    Excellent modular-monolith choice; avoids microservice hazards.
Backend Architecture        8.5/10    Verified    FastAPI + PostgreSQL + SQLAlchemy 2.0 is optimal for fintech.
Financial Ledger            8.0/10    Hardened    Double-entry logic, LedgerAuditEvent, balance reconciliation engine.
Database Layer              8.0/10    Verified    PostgreSQL 16 canonical schema; 5 deterministic Alembic migrations.
Authentication              8.0/10    Hardened    Signed JWT + Clerk RS256 JWKS verification, no raw user_id trust.
Authorization & Quotas      8.0/10    Hardened    Server-side EntitlementsEngine enforcing plan limits and AI credits.
Payments & Billing          8.0/10    Hardened    State machine, HMAC-SHA256 verification, ProcessedWebhookEvent deduplication.
AI Architecture & Safety    7.5/10    Hardened    PII redaction, metadata tags (data_categories_used), zero direct DB writes.
Async Processing            7.5/10    Hardened    Redis 7 + PostgreSQL BackgroundJob queue, worker daemon, DLQ.
Security & Edge             7.5/10    Hardened    Sliding-window rate limits, 10MB body cap, strict CORS & security headers.
Privacy & DPDP Compliance   7.5/10    Hardened    Consent ledger, data minimization, account deletion & export APIs.
Observability & Tracing     7.0/10    Progressing Correlation IDs (request_id), structured JSON logs, health probes.
Disaster Recovery (DR)      7.0/10    Progressing Explicit RPO <= 15m, RTO <= 2h, PITR replication runbooks defined.
DevOps & CI/CD              8.0/10    Verified    Automated GitHub Actions with PostgreSQL/Redis integration services.
Scalability                 8.5/10    Verified    Optimized SQL indexing, code-split frontend (205 kB entry bundle).
Mobile / PWA Foundation     8.5/10    Verified    Responsive mobile layout, mobile navigation drawer, touch controls.
=================================================================================================
TARGET ARCHITECTURE RATING:  7.4 / 10 (Strong, production-hardened fintech architecture)
CURRENT BETA LAUND READINESS: 7.2 / 10 (Ready for Controlled Closed Alpha/Beta Stages 0 & 1)
=================================================================================================
```

---

## 5. Production Launch Checklist (P0 / P1 / P2 Gates)

### 🔴 P0 — Public Launch Blockers (Mandatory)

```
┌────┬─────────────────────────────────┬────────────────────────────────────────────────────────┐
│ #  │ CONTROL / GATE                  │ IMPLEMENTATION STATUS & CODEBASE EVIDENCE              │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 1  │ Hardened Authentication         │ Cryptographic RS256 Clerk JWKS & HMAC-SHA256 JWT in    │
│    │                                 │ app/core/security.py. Never trusts client user_id.     │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 2  │ Financial Ledger Invariants     │ Atomic balance reconciliation, auto-fix drift sync in   │
│    │                                 │ app/services/ledger_audit_service.py.                  │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 3  │ Immutable Audit Trail           │ LedgerAuditEvent records before/after payload, actor,   │
│    │                                 │ client IP, and action metadata for all mutations.       │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 4  │ DPDP Rules 2025 Privacy Layer   │ Itemized purpose consent, standalone notice, one-click │
│    │                                 │ account deletion and data export endpoints.            │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 5  │ AI Data Minimization            │ Regex PII scrubbing in arthur_context_service.py;       │
│    │                                 │ minimum necessary payload passed to LLM.               │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 6  │ AI Safety Guardrails            │ Tagged prompt versions (2026.09.1); explicit fact vs.   │
│    │                                 │ assumption separation; no suitability claims.          │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 7  │ Zero Direct Mutation by AI      │ AI outputs are informational proposals; financial state │
│    │                                 │ changes require explicit user API confirmation.        │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 8  │ Payment State Machine           │ Webhook HMAC-SHA256 verification and replay protection │
│    │                                 │ via ProcessedWebhookEvent table.                       │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 9  │ Server-Side Entitlements        │ EntitlementsEngine gates Free/Premium/Pro server-side; │
│    │                                 │ frontend feature flags are presentation-only.          │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 10 │ Multi-Level Rate Limiting       │ 120 req/min sliding window on /api/v1/; login & OTP     │
│    │                                 │ throttling middleware in main.py.                      │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 11 │ Backup & Disaster Recovery      │ PostgreSQL WAL archiving and daily snapshots; target    │
│    │                                 │ metrics: RPO <= 15 minutes, RTO <= 2 hours.            │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 12 │ Observability & Probes          │ Structured logs, /health liveness & /ready readiness   │
│    │                                 │ probes in main.py.                                     │
├────┼─────────────────────────────────┼────────────────────────────────────────────────────────┤
│ 13 │ Request Correlation IDs         │ request_id generated on edge middleware and passed     │
│    │                                 │ through API, worker, and audit log entries.            │
└────┴─────────────────────────────────┴────────────────────────────────────────────────────────┘
```

### 🟠 P1 — General Availability Hardening (Pre-GA)

* **14. Durable Asynchronous Workers:** Background tasks offloaded to Redis 7 + PostgreSQL `BackgroundJob` state machine with standalone `worker.py` daemon.
* **15. Financial API Idempotency Keys:** `Idempotency-Key` headers on transaction creation and statement ingestion endpoints.
* **16. Optimistic Concurrency Control:** Version counters on ledger accounts and portfolio balance records.
* **17. Workload Isolation:** Read queries and heavy dashboard aggregations optimized via SQL indexes and snapshot caching.
* **18. Centralized Calculation Engine (`financial_engine/`):** Unified business logic across Web, Mobile, and AI advisor.
* **19. Versioned Financial Models:** Version identifiers stored on FIRE simulation results (`FIRE_MODEL_V1`, `FIRE_MODEL_V2`).
* **20. Probabilistic AI Framing:** Explicit confidence intervals and volatility bands on Monte Carlo projections.
* **21. Deterministic Calculation Test Suite:** 25+ automated pytest scenarios covering extreme inputs, log-normal distributions, and balance auto-fix.

### 🟡 P2 — Post-Launch Evolution (Do Not Block Launch)
* Defer Microservices decomposition (maintain modular monolith).
* Defer Kubernetes / Kafka complexity.
* Defer live production Account Aggregator keys until Stage 3 public beta.
* Defer complex active-active multi-region database clustering.

---

## 6. Staged Rollout Strategy

```
  STAGE 0: INTERNAL ALPHA (Weeks 1-2)
  ├── 10 – 25 users (Founders, engineers, internal testers)
  ├── Focus: Authentication, Double-Entry Ledger, Budgeting, Net Worth, FIRE, Payments
  └── Gate: Zero critical bugs, 100% test pass, no public marketing

  STAGE 1: TRUSTED BETA (Weeks 3-4)
  ├── 50 – 100 users (Fintech enthusiasts, FIRE community leads)
  ├── Focus: AI safety, Daily Quests, Statement Uploads, Disaster Recovery restoration test
  └── Gate: <1% balance drift, zero webhook replay failures

  STAGE 2: CLOSED BETA (Weeks 5-8)
  ├── 250 – 500 curated users (ProductHunt / Reddit invitees)
  ├── Focus: D1/D7/D30 retention, Weekly Money Date completion, AI cost per user
  └── Gate: 99.9% API uptime, zero unexplained balance mismatches

  STAGE 3: PUBLIC BETA (Months 3-4)
  ├── 1,000 – 5,000 users
  ├── Focus: Account Aggregator live sync, automated monthly reviews, conversion optimization
  └── Gate: Fully audited DPDP 2025 compliance, automated backup restore verification

  STAGE 4: GENERAL AVAILABILITY (Month 5+)
  └── Public growth, financial creator partnerships, SEO landing pages, corporate wellness
```

---

## 7. Financial Projections & Unit Economics (3-Year Model)

```
=================================================================================================
METRIC                          YEAR 1                 YEAR 2                 YEAR 3
=================================================================================================
Registered Users                50,000                 250,000                800,000
Free-to-Paid Conversion Rate    4.0%                   5.5%                   6.5%
Active Paid Subscribers         2,000                  13,750                 52,000
Blended Annual ARPU             ₹2,400                 ₹2,550                 ₹2,700
-------------------------------------------------------------------------------------------------
Annual Recurring Revenue (ARR)  ₹48,00,000 (~$58K)     ₹3,50,00,000 (~$420K)  ₹14,04,00,000 (~$1.7M)
Gross Margin                    82%                    86%                    88%
Customer Acquisition Cost (CAC) ₹450                   ₹380                   ₹320
LTV : CAC Ratio                 5.3x                   6.7x                   8.4x
=================================================================================================
```

---

## 8. Conclusion & Strategic Recommendation

PocketFi v3 has established a rigorous, defensive foundation for personal finance. By adhering to the **Five Architectural Guarantees (Correctness, Security, Recoverability, Explainability, and Trust)** and prioritizing reliability hardening over feature creep, PocketFi is positioned to become the premier trusted platform for emerging high-income investors.

**Immediate Next Actions:**
1. Proceed with **Stage 0 & Stage 1 Controlled Betas** (10–100 curated users).
2. Execute weekly disaster recovery and ledger rebuild tests in staging.
3. Validate Daily Money Quest retention and Weekly Money Date habit formation metrics.
