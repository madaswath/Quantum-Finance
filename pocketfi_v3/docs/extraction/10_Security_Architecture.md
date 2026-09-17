# PocketFi v3 — Security Architecture & Isolation Specification (10)

## 1. Multi-Layered Security Overview

PocketFi v3 enforces zero-trust identity verification, cryptographic JWT signatures, Clerk JWKS RS256 validation, horizontal multi-tenant isolation, vertical admin authorization, and DPDP 2025 privacy controls.

```mermaid
graph TD
    ClientReq[Incoming HTTP Request] --> CaddyProxy[Caddy Reverse Proxy]
    
    subgraph Edge Layer
        CaddyProxy -->|10MB Body Cap Check| BodyCap[Payload Size Enforcement]
        CaddyProxy -->|Sliding Window 100 req/min| RateLimiter[Redis / In-Memory Rate Limiter]
        CaddyProxy -->|HSTS, CSP, X-Frame-Options| SecHeaders[Security Headers Injection]
    end

    BodyCap --> FastAPI[FastAPI Monolith Router]
    RateLimiter --> FastAPI
    SecHeaders --> FastAPI

    subgraph Authentication & Identity Guard
        FastAPI --> AuthHeader{Bearer Token Present?}
        AuthHeader -->|No| Reject401[401 Unauthorized]
        AuthHeader -->|Yes| TokenVerifier{Verify Token Type}
        TokenVerifier -->|PocketFi Signed JWT| HS256Verify[HS256 Signature + Expiration Check]
        TokenVerifier -->|Clerk Session Token| RS256Verify[Clerk JWKS RS256 + Issuer + Audience]
        HS256Verify --> UserLookup[Lookup User Profile in PostgreSQL]
        RS256Verify --> UserLookup
        UserLookup --> DeletedCheck{Is Email in deleted_emails?}
        DeletedCheck -->|Yes| RejectZombie[401 Deleted Account Tombstone]
        DeletedCheck -->|No| SuspendedCheck{status == 'suspended'?}
        SuspendedCheck -->|Yes| Reject403[403 Forbidden - Suspended]
        SuspendedCheck -->|No| InjectedUser[Injected dict context: user_id, email, is_admin]
    end

    subgraph Authorization & Isolation
        InjectedUser --> TenantFilter[Enforce DB Query: WHERE user_id = current_user.user_id]
        InjectedUser --> AdminCheck{Route Requires SuperAdmin?}
        AdminCheck -->|Yes & is_admin=False| RejectAdmin[403 Forbidden - Admin Required]
        AdminCheck -->|Yes & is_admin=True| AllowAdmin[200 OK Admin Execute]
        AdminCheck -->|No| TenantFilter
    end
```

---

## 2. Authentication & Cryptographic Standards

### 1. PocketFi Signed JWTs (`backend/app/core/security.py`)
- **Algorithm:** `HS256` using `SECRET_KEY`
- **Required Claims:** `sub` (user_id), `email`, `is_admin`, `exp`, `iat`
- **Expiration:** 1440 minutes (24 hours)
- **Startup Secret Validation (`validate_production_security()`):** The server refuses to start in `production` if `SECRET_KEY` contains default/weak values or is under 32 characters.

### 2. Clerk SSO JWKS Verification
- **Algorithm:** `RS256` verified against Clerk `.well-known/jwks.json`
- **Key Resolution:** Dynamically derived from `CLERK_JWKS_URL`, `CLERK_ISSUER`, or decoded `CLERK_PUBLISHABLE_KEY`.
- **Validation:** Cryptographic key signature verification + Issuer and Audience claim validation.

---

## 3. Multi-Tenant Horizontal & Vertical Isolation (P0-02)

| Threat Vector | Defense Mechanism | Automated Verification Test |
| :--- | :--- | :--- |
| **Cross-Tenant Data Tampering (IDOR)** | Every query (`accounts`, `transactions`, `goals`, `budgets`) explicitly filters by authenticated `current_user["user_id"]`. Client-supplied `user_id` in request body is strictly overwritten by token `sub`. | `test_authorization_isolation.py::test_horizontal_isolation_ledger_transactions` |
| **Privilege Escalation to Admin** | `check_admin(current_user)` validates `current_user["is_admin"] == True` or email membership in `admin_emails_set`. Non-admins receive `403 Forbidden`. | `test_authorization_isolation.py::test_vertical_privilege_isolation_admin_endpoints` |
| **Zombie Session Re-Access** | Upon account deletion (`/api/v1/auth/delete-account`), user email is recorded in `deleted_emails`. Subsequent login attempts fail closed with 401. | `test_dpdp_privacy_consent.py::test_dpdp_right_to_erasure_account_deletion` |
| **Payment Webhook Forgery** | All incoming Razorpay webhooks verify `X-Razorpay-Signature` HMAC-SHA256 signature against `RAZORPAY_WEBHOOK_SECRET`. | `test_durable_worker_and_webhooks.py::test_webhook_event_id_replay_protection` |
| **Webhook Event Replay Attack** | Unique `event_id` is registered in `processed_webhook_events`. Duplicate events are skipped with 200 OK without re-granting credits. | `test_durable_worker_and_webhooks.py::test_webhook_event_id_replay_protection` |

---

## 4. Edge Security & Rate Limiting

- **Edge Proxy:** Caddy with TLS 1.3 automated certificate renewal.
- **Request Body Limit:** $10\text{ MB}$ strict cap enforced at middleware (`security_and_tracing_middleware`).
- **Sliding-Window Rate Limiter:**
  - $100\text{ req/minute}$ per IP across standard API endpoints.
  - $5\text{ req/minute}$ on authentication endpoints (`/auth/login`, `/auth/signup`).
  - Implemented via Redis `INCR` with 60-second TTL + in-memory sliding window fallback.
