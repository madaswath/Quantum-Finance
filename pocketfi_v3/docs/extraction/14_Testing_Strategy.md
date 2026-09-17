# PocketFi v3 — Testing Strategy & Verification Suite (14)

## 1. Five-Layer Testing Pyramid

PocketFi v3 enforces rigorous automated test coverage across 5 verification layers:

```mermaid
graph TD
    subgraph Testing Pyramid
        L5[Layer 5: Disaster Recovery & Restore Drills<br/>WAL replay, DB drop & restore]
        L4[Layer 4: End-to-End User Journey Tests<br/>Signup -> Ledger -> Budget -> Goals -> Billing]
        L3[Layer 3: Security & Multi-Tenant Isolation Tests<br/>Horizontal IDOR, Admin 403, DPDP Erasure]
        L2[Layer 2: Integration & Scale Invariant Tests<br/>1k Ledger Rebuild, Redis Queue, Razorpay Webhook]
        L1[Layer 1: Deterministic Unit Tests<br/>Monte Carlo seeds, PII regex, Password salts]
    end

    L1 --> L2
    L2 --> L3
    L3 --> L4
    L4 --> L5
```

---

---

## 2. Automated Test Suite Inventory (42 Tests in `backend/tests/`)

Executed in **2.18 seconds** via `python3 -m pytest backend/tests/ -q`:

| Test Module | Tests | Focus Area & Verified Gates |
| :--- | :--- | :--- |
| **`test_security_jwt_sso.py`** | 3 | **P0-01:** JWT generation/decoding, Clerk JWKS verification, weak secret startup rejection. |
| **`test_authorization_isolation.py`** | 5 | **P0-02:** Horizontal tenant isolation, non-admin 403 rejection, zero trust on client user_id. |
| **`test_ledger_invariants_scale.py`** | 2 | **P0-03:** Double-entry transfers, 1,000-transaction randomized stress test ($\Delta = ₹0.00$). |
| **`test_durable_worker_and_webhooks.py`**| 3 | **P0-04/05:** Idempotency key, worker claiming, exponential backoff, webhook replay rejection. |
| **`test_arthur_safety_quotas.py`** | 3 | **P0-06:** PII scrubbing (PAN/Aadhaar/Account masking), context minimization, tier quotas. |
| **`test_monte_carlo_fire.py`** | 3 | **P0-07:** Seeded deterministic reproducibility, log-normal return boundedness, extreme market parameters. |
| **`test_engagement_and_learning.py`** | 8 | **P0-08:** Gamification XP caps, daily quest lifecycle, streak saves, quiz curriculum, 1000 XP milestone claims & credit redemptions. |
| **`test_dpdp_privacy_consent.py`** | 2 | **P0-09:** Full JSON data portability export (`/account/export`), right-to-erasure account purge requiring `"DELETE"` friction. |
| **`test_account_aggregator.py`** | 4 | **P0-10:** Sandbox consent initiation, status synchronization, data deduplication, provenance. |
| **`test_audit_and_reconciliation.py`** | 3 | **P0-11:** Append-only ledger audit logs, balance auto-reconciliation engine, background job queue. |
| **`test_backend_release_contracts.py`**| 4 | **P0-12:** Reversible operations undo token lifecycle, entity restoration, and UX data contract endpoints. |
| **`test_razorpay_payments.py`** | 2 | **P0-04:** Razorpay checkout order generation and HMAC signature payment verification. |

---

## 3. High-Volume Ledger Stress Testing Specification (`test_ledger_invariants_scale.py`)

The high-volume test simulates realistic user activity over a multi-year horizon:
- **Test Invariant:** $1,000$ sequential and interleaved income, expense, and account transfer transactions are executed across multiple bank accounts.
- **Rebuild Engine:** Re-aggregates raw transactions from scratch and compares the calculated balance against the stored `account.balance`.
- **Pass Criterion:**
  $$\left| \text{Calculated Balance} - \text{Stored Balance} \right| = 0.00$$

---

## 4. Frontend Build & Static Verification (`npm run build`)

- **Compiler:** `tsc -b && vite build`
- **Output:** 0 TypeScript compilation errors, 0 Rollup chunk warnings.
- **Main Entry Target:** $\le 250\text{ kB}$ (Actual: **$214\text{ kB}$** gzip).
