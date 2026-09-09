# PocketFi v3 — Production Launch Implementation Plan

**Confidential | Engineering Execution, Verification & Staged Release Plan**  
**Derived from:** PocketFi v3 Technical Architecture & CTO Audit Review  
**Target Release Rating:** 7.4 / 10 Architecture Baseline | Verified Stage 0–4 Rollout  
**Core Directive:** *Zero unverified feature expansion; verify and harden correctness, security, recoverability, privacy, payments, AI safety, and observability.*

---

## 1. Executive Launch Position

* **Target Architecture Rating:** **7.4 / 10** (Modular Monolith with Durable Worker, PostgreSQL 16 & Redis 7).
* **Launch Philosophy:** A financial application requires a substantially higher release bar than a generic SaaS product. PocketFi is cleared for controlled internal execution (Stage 0 and Stage 1), but every production milestone is gated strictly by **objective verification evidence** (automated test outputs, staging demonstrations, configuration audits, and restore drills) rather than by static code presence alone.
* **Key Principle:** Do not introduce additional product complexity until financial correctness, tenant security, disaster recovery, DPDP 2025 privacy compliance, payment state machine reliability, AI safety boundaries, and full-stack observability are proven in staging.

---

## 2. Baseline Architecture: Implemented vs. Verification Requirements

```
======================================================================================================
DOMAIN               DOCUMENTED IMPLEMENTATION                   OBJECTIVE VERIFICATION EVIDENCE
======================================================================================================
Architecture         FastAPI Modular Monolith, PostgreSQL 16,    Containerized compose setup, clean probe
                     Redis 7 durable worker queue.               responses (/health, /ready), zero startup DDL.
Frontend             React 18 + Vite 5, route lazy loading,      205 kB main entry chunk, 0 build warnings,
                     semantic CSS tokens, Recharts, PWA.         zero dynamic-import warnings.
Authentication       Signed HMAC-SHA256 JWT, Clerk RS256 JWKS    Negative test suite (rejection of raw user_id,
                     verification, production secret validator.  expired tokens, forged signatures, bad issuer).
Authorization        Server-side EntitlementsEngine for Free,    Horizontal/vertical tenant isolation tests
                     Premium Wealth, and Arthur AI Pro tiers.    proving User A cannot access User B.
Ledger Integrity     Double-entry invariants, LedgerAuditEvent   Continuous balance drift auto-reconciliation
                     append-only logs, auto-reconciliation.      and 100k-transaction ledger rebuild test.
Financial Engine     Centralized financial_engine/ components,   Deterministic financial test suite covering
                     versioned FIRE models (FIRE_MODEL_V1/V2).   edge cases, extreme inputs, and bounds.
AI Safety Gateway    Intent classifier, minimum-necessary data,  PII scrubber test suite, prompt versioning,
                     PII redaction, zero direct DB writes.       and red-team prompt injection evaluation.
Async Workers        Redis FIFO queue, BackgroundJob model,      Job idempotency, retry backoff, worker claim
                     standalone worker.py, heartbeat & DLQ.      locking, and DLQ replay verification.
Edge Security        Caddy 2 reverse proxy, TLS 1.3, 10MB cap,   Rate limit trigger tests (auth, OTP, API),
                     120 req/min sliding-window rate limit.      10MB body rejection (413 Payload Too Large).
Privacy & Consent    Itemized purpose consent, standalone notice,Account deletion & export validation under
                     DPDP 2025 compliance, audit ledger.         India's Digital Personal Data Protection Rules.
Operations & DR      Structured logs, correlation ID (req_id),   Staging PostgreSQL WAL restore drill
                     continuous WAL/PITR targets (RPO<=15m).     demonstrating RPO <= 15m and RTO <= 2h.
======================================================================================================
```

---

## 3. P0 Launch Blockers — Mandatory Before Public Release

```
┌───────┬────────────────────────────┬───────────────────────────────────────┬────────────────────────┬──────────────────────────────────────────┐
│ ID    │ WORKSTREAM                 │ TECHNICAL REQUIREMENTS                │ OWNER                  │ RELEASE GATE EXIT CRITERIA               │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-01 │ Identity Verification      │ Verify JWT signature, issuer,         │ Security / Backend     │ All negative auth tests pass; raw        │
│       │                            │ audience, expiration, and JWKS key    │                        │ client user_id in body is rejected;     │
│       │                            │ rotation; reject unverified tokens.   │                        │ session revocation is instantaneous.     │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-02 │ Authorization Isolation    │ Build automated horizontal and        │ Backend / Security     │ User A cannot read/mutate User B data;   │
│       │                            │ vertical privilege tests for every v1 │                        │ non-admin cannot access admin APIs.      │
│       │                            │ endpoint.                             │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-03 │ Financial Ledger Invariants│ Validate Total Debits = Total Credits │ Financial Engine / DB  │ Rebuild ledger from scratch across       │
│       │                            │ and Opening + Inflow - Outflow =      │                        │ 100,000 transactions; difference = 0.00. │
│       │                            │ Closing balance invariants.           │                        │ Zero unexplained balance drift.          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-04 │ Immutable Financial Audit  │ Ensure every financial mutation       │ Backend / DB           │ Financial mutation audit coverage = 100%;│
│       │                            │ generates a LedgerAuditEvent record;  │                        │ destructive raw updates prohibited.      │
│       │                            │ preserve before/after context.        │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-05 │ Payment State & Webhooks   │ Test success, failure, delayed,       │ Billing / Backend      │ Webhooks are idempotent; duplicate event │
│       │                            │ duplicate, and replayed Razorpay      │                        │ IDs do not generate duplicate credits.   │
│       │                            │ webhooks with HMAC-SHA256 signatures. │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-06 │ Entitlement Enforcement    │ Enforce Free, Premium, and Pro access │ Billing / Backend      │ No paid feature or quota bypass via API; │
│       │                            │ strictly server-side; test expiry,    │                        │ UI and backend entitlement parity.       │
│       │                            │ downgrade, and quota exhaustion.      │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-07 │ Secrets & Config Hardening │ Ensure backend fails closed in prod   │ DevOps / Security      │ Zero hardcoded default secrets in repo;  │
│       │                            │ if SECRET_KEY (<32 chars) or required │                        │ automated secrets scan passes cleanly.   │
│       │                            │ environment variables are missing.    │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-08 │ Granular Rate Limiting     │ Enforce limits: Auth (5/min), OTP     │ Edge / DevOps          │ Multi-tier limits trigger predictably;   │
│       │                            │ (3/10min), API (100/min), AI (X/day), │                        │ no bypass paths via header manipulation. │
│       │                            │ CSV upload (X/day), FIRE (X/min).     │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-09 │ DPDP 2025 Privacy Layer    │ Implement purpose-based standalone    │ Privacy / Backend      │ User consent capture, consent withdrawal,│
│       │                            │ notices, itemized collection consent, │                        │ account deletion, and export verified.   │
│       │                            │ and one-click deletion/export APIs.   │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-10 │ AI Data Boundary & Safety  │ Prove Arthur receives minimum-needed  │ AI / Security          │ Context scrubber tests pass; zero PII in │
│       │                            │ context, PII is scrubbed, and AI has  │                        │ LLM logs; zero direct DB write ability.  │
│       │                            │ zero write permissions to the DB.     │                        │                                          │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-11 │ Backup & Disaster Recovery │ Execute real PostgreSQL restore drill │ DevOps / DB            │ Demonstrated RPO <= 15 minutes and       │
│       │                            │ from WAL/PITR archives.               │                        │ RTO <= 2 hours with verification logs.   │
├───────┼────────────────────────────┼───────────────────────────────────────┼────────────────────────┼──────────────────────────────────────────┤
│ P0-12 │ Observability & Tracing    │ Validate structured JSON logging,     │ DevOps / SRE           │ Critical incidents are detectable and    │
│       │                            │ request_id correlation propagation,   │                        │ traceable across API, worker, and DB.    │
│       │                            │ and /health & /ready probes.          │                        │                                          │
└───────┴────────────────────────────┴───────────────────────────────────────┴────────────────────────┴──────────────────────────────────────────┘
```

---

## 4. P1 Workstream — Pre-General Availability Hardening

* **P1-13 — Financial API Idempotency Keys:** Enforce `Idempotency-Key` headers on `POST /transactions`, `POST /payments`, and statement import endpoints to prevent duplicate processing on client retries.
* **P1-14 — Optimistic Concurrency Control:** Introduce version counters on ledger accounts and portfolio balance records to reject conflicting concurrent writes.
* **P1-15 — Workload Isolation & Read Optimization:** Optimize heavy dashboard aggregations and Monte Carlo workloads via indexed views and Redis cache layers.
* **P1-16 — Centralized Calculation Engine (`financial_engine/`):** Maintain a single source of truth for budgeting, net worth, debt schedules, and FIRE math across Web, Mobile, and AI.
* **P1-17 — Model Versioning & Assumption Persistence:** Explicitly record model version (`FIRE_MODEL_V2`) and all assumed inflation/return rates alongside every simulation result.
* **P1-18 — Probabilistic AI Framing:** Replace deterministic claims ("You will retire at 47") with confidence intervals and explicit volatility distributions.
* **P1-19 — Deterministic Financial Test Suite:** Expand automated test coverage to 100+ scenarios covering negative corrections, refunds, leap years, month-ends, and currency rounding.
* **P1-20 — Durable Worker Operational Hardening:** Establish poison-job handling, DLQ replay runbooks, and worker heartbeat alerting.
* **P1-21 — Load & Stress Testing:** Profile API throughput, connection pool saturation, Redis memory usage, and Monte Carlo compute latency under high concurrency.

---

## 5. Dependency-Aware Execution Levels

```
Level 0: Baseline Freeze
├── Freeze schema and API contracts for launch-critical domains.
├── Establish branch/release strategy and test environment.
└── Exit Condition: Required before executing hardening sprints.
     │
     ├──► Level 1: Financial Correctness (Ledger Invariants, Audit Trail, Reconciliation)
     │    └── Exit Condition: Must be green before trusted beta.
     │
     ├──► Level 2: Identity & Security (JWT/JWKS, Access Isolation, Rate Limits, Secrets)
     │    └── Exit Condition: Must be green before any external users.
     │
     ▼
Level 3: Payments & DPDP Privacy
├── Razorpay state machine, webhook replay tests, server entitlements.
├── DPDP 2025 consent ledger, data export/deletion, and processor inventory.
└── Exit Condition: Must be green before charging real users.
     │
     ▼
Level 4: Reliability & Disaster Recovery
├── Automated WAL archiving, staging restore drills (RPO<=15m, RTO<=2h).
├── Worker retry backoff, DLQ handling, and structured log tracing.
└── Exit Condition: Required before Stage 1 rollout.
     │
     ▼
Level 5: AI Safety & Policy Gateway
├── Context minimization, regex PII scrubbing, prompt versioning.
├── Fact vs. assumption separation, zero direct DB mutation rules.
└── Exit Condition: Required before enabling Arthur AI for beta users.
     │
     ▼
Level 6: Stage 0 / 1 Controlled Betas (10–25 internal, then 50–100 trusted users)
Level 7: Stage 2 Closed Beta (250–500 curated users; measure D7/D30 retention & drift)
Level 8: Stage 3 Public Beta (1,000–5,000 users; live Account Aggregator provisioning)
Level 9: Stage 4 General Availability (Public marketing, creators, SEO moats)
```

---

## 6. Stage-by-Stage Rollout Plan

```
======================================================================================================
STAGE          USER VOLUME    CORE OBJECTIVE                             RELEASE GATE CRITERIA
======================================================================================================
Stage 0        10 – 25        Internal dogfooding of core auth,          100% critical test pass rate;
Internal Alpha Users          ledger, budget, net worth, and billing.    0 critical security defects;
(Weeks 1-2)                   Zero marketing.                            0 balance drift in testing.
------------------------------------------------------------------------------------------------------
Stage 1        50 – 100       AI safety validation, Daily Money Quest,   <1% balance drift target;
Trusted Beta   Users          statement parsers, DR restore drill.       0 webhook replay errors;
(Weeks 3-4)                                                              DR restore drill verified.
------------------------------------------------------------------------------------------------------
Stage 2        250 – 500      Retention measurement (D1/D7/D30),         99.9% API uptime target;
Closed Beta    Curated Users  Weekly Money Date habit formation,         0 unexplained balance mismatches;
(Weeks 5-8)                   AI cost per subscriber profiling.          support ticket SLAs met.
------------------------------------------------------------------------------------------------------
Stage 3        1,000 – 5,000  Live Account Aggregator bank sync,         Audited DPDP 2025 compliance;
Public Beta    Users          automated monthly reviews, conversion.     automated restore verification;
(Months 3-4)                                                             load test signed off.
------------------------------------------------------------------------------------------------------
Stage 4        Public Scale   Organic & paid growth, creator             Sustained multi-month uptime;
General Avail. (Unlimited)    partnerships, corporate financial wellness.proven unit economics.
(Month 5+)
======================================================================================================
```

---

## 7. Recommended Ownership Model

* **Product / Founder:** Launch scope, feature acceptance criteria, pricing tiers, user feedback loops, and incident escalation decisions.
* **Backend / Financial Engineer:** Financial ledger invariants, `financial_engine/` calculations, reconciliation jobs, idempotency headers, and API access authorization.
* **Security & Privacy Lead:** Identity infrastructure, Clerk JWKS verification, DPDP 2025 consent compliance, threat modeling, and vulnerability testing.
* **DevOps / SRE:** Infrastructure automation, secret rotation, WAL continuous backups, restore drills, rate limiting, APM tracing, and zero-downtime deployments.
* **AI Safety Engineer:** Arthur context builder, regex PII scrubber, policy engine, output validator, prompt/model versioning, and red-team evaluation.
* **QA & Test Automation:** Regression suites, E2E payment lifecycle tests, browser/mobile performance, and release gate evidence verification.
* **Finance & Compliance Reviewer:** Regulatory disclosures, tax calculation accuracy, terms of service, and educational boundary disclaimers.

---

## 8. Explicit Anti-Patterns & Defers (What NOT to Build Yet)

```
┌───────────────────────────────────────┬────────────────────────────────────────────────────────┐
│ ANTI-PATTERN / PREMATURE SCOPE        │ ARCHITECTURAL RATIONALE & DEFERRAL POLICY              │
├───────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ Microservices Decomposition           │ Avoid distributed transaction hazards and network      │
│                                       │ partition latency; maintain the hardened monolith.     │
├───────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ Kubernetes / Kafka Orchestration      │ Unnecessary operational overhead for <1M users; Redis  │
│                                       │ and PostgreSQL handle all asynchronous queue workloads.│
├───────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ Active-Active Multi-Region Clustering │ Unneeded complexity; managed single-region PostgreSQL  │
│                                       │ with cross-region read backups meets all RPO/RTO goals.│
├───────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ Live Production AA Keys Before Beta   │ Sandbox only until Stage 3 public beta; prevents data  │
│                                       │ leakage before security & audit controls mature.       │
├───────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ Autonomous Financial Money Movement   │ Arthur AI must never move money, change SIPs, or edit  │
│                                       │ accounts without explicit user API confirmation.       │
├───────────────────────────────────────┼────────────────────────────────────────────────────────┤
│ "Financial Advisor" Legal Claims      │ Position Arthur strictly as an "AI Financial Planning   │
│                                       │ & Education Assistant" under SEBI/RBI regulations.     │
└───────────────────────────────────────┴────────────────────────────────────────────────────────┘
```

---

## 9. Weekly Release Review Cadence

Every Friday, the engineering and leadership team conducts an evidence-based launch gate review assessing:
1. **P0 / P1 Completion:** Number of closed vs. open launch blockers.
2. **Financial Ledger Drift:** Aggregate balance discrepancy rate across all active users ($\Delta \text{ must} = 0.00$).
3. **Security Audit:** Zero unauthorized tenant access attempts, 100% token signature verification pass rate.
4. **Payment Reconciliation:** 100% parity between Razorpay captured transactions and active database subscriptions.
5. **Disaster Recovery Drill Evidence:** Timestamped proof of the most recent automated database backup and restore validation.
6. **Observability & Error Metrics:** API 5xx error rate (<0.1%), P95 response latency (<150ms), and worker queue depth.
7. **AI Safety & Privacy:** Zero PII leakage incidents, 100% compliance on user account deletion and data export requests.

A launch gate is marked **GREEN** only when verified by repeatable test evidence and operational logs.
