# PocketFi v3 — Launch Readiness Review

**Verdict:** Strong product architecture (~7.4/10 target design). **Do not launch to the general public yet.** Proceed toward a **controlled beta** after hardening — not feature expansion.

| Area | Rating | Notes |
|------|-------:|-------|
| Product architecture | 9/10 | Modular monolith is the right call |
| Backend / DB | 8–8.5/10 | FastAPI + PostgreSQL + Alembic fit well |
| Financial ledger | 8/10 | Double-entry direction good; formal invariants still needed |
| Auth | 6/10 | **Launch blocker** — JWT/JWKS verification must be exhaustive |
| Payments / entitlements | 7.5/10 | Razorpay direction good; webhook/idempotency needs prod test matrix |
| AI / Arthur | 7/10 | Context builder exists; policy layer must be hard-coded |
| Security / privacy | 5.5–6/10 | DPDP purpose-based consent incomplete |
| Observability / DR | 5–5.5/10 | Not sufficient for financial production |
| **Launch readiness** | **~6/10** | Harden before GA |

## What to do next (engineering priority)

**Stop adding features.** Next 4–6 sprints should focus on five guarantees:

1. **Correctness** — ledger rebuild tests, reconciliation jobs, balance invariants  
2. **Security** — authZ on every route, tenant isolation tests, rate limits  
3. **Recoverability** — WAL/PITR backups, tested restore, RPO/RTO documented  
4. **Explainability** — audit trail for mutations, AI fact vs assumption separation  
5. **Trust** — purpose-based consent, export/delete, AI data minimization  

## P0 launch blockers (must pass)

| Gate | Status in v3 |
|------|----------------|
| JWT signature + issuer + audience validation | Partial — verify production config |
| Server-side entitlements on every paid endpoint | Implemented — needs exhaustive tests |
| Payment webhook idempotency | Implemented — needs replay tests |
| Immutable financial audit trail | Partial (`ledger_audit_events`) — no full correction model |
| Balance reconciliation job | Partial (`reconcile_user_balances`) — needs scheduled prod runs |
| Purpose-based DPDP consent | Partial (Settings privacy tab) — needs backend consent service |
| AI cannot mutate ledger directly | Enforced — keep in CI/security tests |
| DB backup + **tested restore** | Ops — not verified in repo |
| Structured logging + error monitoring | Partial |
| Correlation ID (`X-Request-ID`) | Implemented in middleware |

## P1 before GA

- Async workers for OCR, Monte Carlo, heavy imports  
- Idempotency keys on `POST /transactions`, payments, imports  
- Central `financial_engine/` for shared calculations  
- Optimistic concurrency on editable records  
- Load testing + financial regression suite (100k txn rebuild)  

## P2 (defer)

- Microservices, Kubernetes, Kafka  
- Full Account Aggregator production rollout  
- Autonomous AI financial actions  

## Recommended rollout

| Stage | Users | Focus |
|-------|------:|-------|
| Internal alpha | 10–25 | Auth, ledger, budget, payments |
| Trusted beta | 50–100 | AI, Premium, daily engagement, CSV |
| Closed beta | 250–500 | Reconciliation, support load, conversion |
| Public beta | 1k–5k | 99.9% API, 0 unexplained balance mismatches |
| GA | — | AA, advanced AI, acquisition |

## Mapping to repo modules

| Concern | Location |
|---------|----------|
| Entitlements | `backend/app/core/entitlements.py` |
| Reversible ops | `backend/app/services/operation_service.py` |
| Audit | `backend/app/services/ledger_audit_service.py` |
| Engagement / streaks | `backend/app/services/engagement_service.py` |
| Learning / trivia | `backend/app/services/learning_service.py` |
| Billing | `backend/app/services/billing_service.py` |
| AI context | `backend/app/services/arthur_context_service.py` |
| Privacy UI | `frontend/src/pages/SettingsPage.tsx` |

See also: `PRODUCTION_LAUNCH_IMPLEMENTATION_PLAN.md`, `docs/AI_CONTEXT.md`.
