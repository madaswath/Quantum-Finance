# PocketFi v3 — Architecture Governance & Pre-Launch Decisions

**Status:** Approved direction (action list)  
**Scope:** Engineering boundaries, billing model, Arthur AI, DPDP, compliance  
**Related:** `POCKETFI_V3_MASTER_ARCHITECTURE_SPECIFICATION.md`, `DOMAIN_ARCHITECTURE.md`, `PRODUCTION_LAUNCH_IMPLEMENTATION_PLAN.md`

This document records **target architecture decisions** following an external architectural review. It does **not** require a microservices rewrite. The focus is making boundaries **enforceable**, not merely documented.

---

## Executive summary

| Area | Decision | Priority |
|------|----------|----------|
| Modular monolith | **Keep** | — |
| Module boundaries | Enforce at code + CI level | 🔴 High |
| `user_subscriptions` vs `user_entitlements` | Consolidate before broad live launch | 🔴 High |
| Audit tables | Define explicit responsibility | 🟠 Medium |
| Reversible operations | **Keep** the pattern | 🟢 Good |
| 12 UX invariants | **Keep**; automate where possible | 🟠 Medium |
| Arthur AI | **Remove direct mutation authority** | 🔴 Critical |
| DPDP / retention | Formalize policy + legal review | 🔴 Critical |
| SEBI / advisory boundary | Formalize product behavior and language | 🔴 Critical |

**Bottom line:** The engineering foundation is sound. Next work is **enforceable boundaries**, not a platform rewrite.

---

## 1. Modular monolith (keep)

PocketFi remains a **modular monolith** (FastAPI + PostgreSQL + worker). Do not split into microservices pre-GA.

### Target module layout

```text
backend/app/modules/          # target layout (incremental migration)
├── ledger/
├── budgets/
├── goals/
├── investments/              # portfolio, assets, liabilities
├── subscriptions/            # billing, payments, webhooks
├── notifications/
├── ai/                       # Arthur — read-only + proposals only
├── users/
└── shared/                   # kernel: auth, config, db, events
```

### Dependency rules (CI-enforced)

```text
ledger      → may depend on shared kernel
ledger      → must NOT import budgets internals
budgets     → must NOT directly query ledger ORM models
ai          → must NOT mutate ledger (no write SQL, no ledger service bypass)
any module  → must NOT import another module's ORM models across boundaries
```

**Principle:**

> Modules communicate through **application/domain interfaces**, not through each other's ORM internals.

### CI enforcement (required)

Add an architecture test (e.g. `tests/test_module_boundaries.py` or `import-linter`) that **fails the build** when:

- `app/modules/ai/` imports `app/models/finance` mutation paths
- `app/modules/budgets/` imports `app/models/finance.Transaction` directly
- Cross-module imports violate the allowed dependency graph

Until the folder migration completes, enforce the same rules on current paths (`app/api/v1/*`, `app/services/*`, `app/models/*`) with an explicit allow-list.

---

## 2. Billing & subscription state (consolidate)

**Problem:** `user_subscriptions` (legacy) and `user_entitlements` (current) can represent overlapping commercial state.

**Decision:** Do not launch broadly with two competing subscription-state systems.

### Target `billing/` module

```text
billing/
├── subscriptions/     # commercial relationship with provider
├── entitlements/      # what the user may actually use
├── payments/          # Razorpay orders, captures, refunds
└── webhook_events/    # idempotent webhook processing
```

### Semantic split (keep both concepts, one source of truth each)

**Subscription = commercial relationship**

```text
user_id
plan_id
provider                 # razorpay | manual_beta | …
status                   # active | cancelled | past_due | …
started_at
renewal_at
cancelled_at
provider_subscription_id # optional
```

**Entitlement = effective product access**

```text
user_id
plan_tier                # free | premium | pro | wealth
feature_flags / limits   # arthur quota, FIRE, AA, …
source                   # subscription | promo | admin | credits
valid_from
valid_until
lifetime                 # bool
```

**Migration rule:** `user_subscriptions` becomes read-only legacy or is merged into `user_subscriptions_v2` under `billing/subscriptions`. All paywall checks read **`user_entitlements`** (already partially true via `entitlements.py`).

**Live payments (Razorpay):** webhook + verify path must update **subscription + entitlement atomically** in one DB transaction.

---

## 3. Financial immutability & reversible operations (keep)

One of the strongest parts of the architecture. Preserve explicitly:

```text
Original transaction
        ↓
Correction / reversal (compensating entry)
        ↓
New transaction
```

**Not:**

```text
UPDATE transactions SET amount = …   -- forbidden for audit-critical fields
```

**Rule:**

> **Financial records are immutable; corrections create compensating or reversal records.**

Tables involved:

- `transactions` — append-oriented lifecycle
- `ledger_audit_events` — mutation audit trail
- `reversible_operations` — user-visible undo window with snapshots

**Medium-term:** document which table owns which audit concern (see § Security & Compliance).

---

## 4. Arthur AI — mutation authority (critical change)

### Current target behavior (must match code before Arthur beta expansion)

Arthur is a **read-only advisor**. It may analyze, explain, simulate, and propose. It may **not** hold write authority over financial data.

### Forbidden (Arthur / LLM layer)

```text
ledger.write()
transaction.create()
transaction.update()
transaction.delete()
account.transfer()
direct SQL against finance tables
```

### Allowed flow

```text
Arthur
  ↓
Read-only context (aggregates + user-consented detail)
  ↓
Structured proposal (JSON)
  ↓
User review + explicit confirm in UI
  ↓
POST /api/v1/ledger/proposals/{id}/apply   # or domain-equivalent
  ↓
Existing ledger domain service (same as manual edit)
  ↓
ACID DB transaction + audit + optional reversible_operation
```

### Proposal payload (example)

```json
{
  "proposal_type": "expense_correction",
  "payload": {
    "transaction_id": "…",
    "proposed_category": "Groceries"
  },
  "reason": "…",
  "confidence": 0.91,
  "expires_at": "2026-09-11T12:00:00Z"
}
```

The **frontend must not** execute proposal JSON directly against ledger APIs. It sends a **user-initiated, authenticated apply command**; the backend:

1. Verifies authenticated user
2. Verifies tenant ownership
3. Verifies proposal exists, not expired, not already applied
4. Validates operation against domain rules
5. Checks entitlements / authorization
6. Executes via **ledger service** inside a transaction
7. Writes audit + optional reversal metadata
8. Returns updated ledger state

**Documentation invariant:**

> **Arthur has zero direct write access to financial data. “Apply proposal” is a user-initiated request that passes through the same authorization, validation, domain-service, and transactional controls as an equivalent manual operation.**

### Arthur permission matrix

| Capability | Arthur (LLM path) | User via app API |
|------------|:-----------------:|:----------------:|
| Read financial summary | ✅ | ✅ |
| Read categorized transactions (consented) | ✅ | ✅ |
| Analyze budgets / goals | ✅ | ✅ |
| Generate projections / simulations | ✅ | ✅ |
| Generate recommendations (non-regulated guidance) | ✅* | — |
| Create ledger records | ❌ | ✅ |
| Modify ledger records | ❌ | ✅ |
| Delete transactions | ❌ | ✅ |
| Transfer money / execute investments | ❌ | ❌** |
| Access another tenant | ❌ | ❌ |

\* Recommendations stay within **observe → analyze → explain → simulate → suggest** — not specific securities advice.  
\*\* PocketFi is PFM/SaaS, not a broker or payment initiator.

### Investment-advice boundary (product language)

**Good (Arthur):**

- “Your dining expenses increased 24% vs your three-month average.”
- “At this rate, monthly surplus may fall below your savings target.”
- “Reducing discretionary spend by ₹5,000 would increase projected savings.”

**Avoid (regulated / SEBI-adjacent):**

- “You should buy this mutual fund.”
- “Sell your existing shares.”
- “Invest ₹50,000 in this security.”

Position Arthur as **AI financial planning assistance**, not registered investment advice. Legal review required before expanding recommendation classes.

---

## 5. Security, compliance & AI governance

### 5.1 Data classification

| Class | Examples | Handling |
|-------|----------|----------|
| PII | name, email, phone | encrypt in transit; minimize in AI context |
| Financial | transactions, balances | tenant-isolated; immutable ledger rules |
| Authentication | tokens, OTP | short retention; never log secrets |
| AI | prompts, replies | consent-gated; retention-limited |
| Billing | Razorpay IDs, invoices | restricted deletion; legal retention |
| Audit | admin actions, ledger audit | append-only; restricted deletion |

### 5.2 DPDP data lifecycle & retention matrix

**Engineering implements policy; legal/accounting confirms durations.** Do not hard-code “delete user = delete everything.”

| Data | Purpose | Retention (draft) | Deletion behavior |
|------|---------|-------------------|-------------------|
| Account profile | Service delivery | TBD — legal | Delete / anonymize |
| Ledger & balances | Financial history | TBD — legal / tax | **Restricted** |
| Ledger audit events | Integrity / dispute | TBD — legal | **Restricted** |
| Reversible operations | Undo / support | TBD | Delete after window + archive policy |
| AI conversations | Product feature | TBD (e.g. 90 days) | Delete |
| AI-generated insights | Product | TBD (e.g. 12 months) | Delete |
| Payment records | Billing / legal | TBD — legal | **Restricted** |
| Webhook event log | Idempotency / audit | TBD | **Restricted** |
| Authentication logs | Security | TBD (e.g. 90 days) | Delete |
| Engagement / XP | Gamification | TBD | Delete with profile or anonymize |

**Action:** Legal + finance sign-off on retention before marketing Arthur or AA at scale.

### 5.3 Tenant isolation

Already required (P0-02): every query scoped by JWT `user_id`. Client-supplied `user_id` in body is ignored. Extend tests when new modules are added.

### 5.4 Payment controls (live Razorpay)

- Secrets backend-only (`RAZORPAY_KEY_SECRET`, webhook secret)
- HMAC verify on callback; fetch payment status in **live** mode before fulfill
- Idempotent webhooks via `processed_webhook_events`
- Entitlement grant in same transaction as payment capture

See `RAZORPAY.md`.

### 5.5 Audit table responsibilities (medium priority)

| Table | Owns |
|-------|------|
| `ledger_audit_events` | Field-level ledger mutation history |
| `system_logs` | Superadmin / platform actions |
| `reversible_operations` | User undo snapshots & expiry |
| `processed_webhook_events` | Payment webhook idempotency |
| `xp_ledger_entries` | Gamification point provenance |

Document in schema README; avoid duplicate audit streams without clear ownership.

---

## 6. UX invariants (keep + automate)

Reference: `FRONTEND_LAYOUT_ARCHITECTURE.md` (navigation completeness, Arthur FAB, billing shell, etc.).

**Automation targets:**

- CI grep / custom lint for banned route patterns
- Storybook or Playwright smoke for shell invariants
- Architecture test for duplicate Arthur state (FAB vs page)

---

## 7. Implementation roadmap (ordered)

| # | Work item | Owner | Blocks |
|---|-----------|-------|--------|
| 1 | Module boundary CI test + dependency graph | Backend | Clean imports |
| 2 | Billing consolidation design + migration | Backend | Live scale |
| 3 | Arthur proposal store + `POST …/proposals/{id}/apply` via ledger service | Backend + Frontend | Arthur beta |
| 4 | Remove/ban any direct AI → ledger write paths | Backend | Arthur beta |
| 5 | DPDP retention matrix — legal sign-off | Legal + Product | Marketing claims |
| 6 | SEBI/advisory language review (Arthur + public site) | Legal + Product | Arthur expansion |
| 7 | Audit table ownership doc in `db/README.md` | Backend | Compliance audit |

---

## 9. Frontend architecture (companion doc)

Full frontend pre-lock checklist: **`FRONTEND_ARCHITECTURE_GOVERNANCE.md`**

| Topic | Location |
|-------|----------|
| Canonical routes | `frontend/src/routing/routeRegistry.ts` |
| Route CI test | `frontend/src/tests/architecture/routeRegistry.test.ts` |
| UX invariants | `FRONTEND_LAYOUT_ARCHITECTURE.md` + planned `tests/ux-invariants/` |
| Shell & nav | `FRONTEND_LAYOUT_ARCHITECTURE.md` |

---

## 8. Document cross-references

| Topic | Document |
|-------|----------|
| URL / deploy / Razorpay funnel | `DOMAIN_ARCHITECTURE.md` |
| Full system spec | `POCKETFI_V3_MASTER_ARCHITECTURE_SPECIFICATION.md` |
| Launch gates | `PRODUCTION_LAUNCH_IMPLEMENTATION_PLAN.md` |
| Frontend shell rules | `FRONTEND_LAYOUT_ARCHITECTURE.md` |
| Payments | `RAZORPAY.md` |

---

*Last updated: September 2026 — reflects CTO/product decision to treat architectural review as an action list, not a rewrite.*
