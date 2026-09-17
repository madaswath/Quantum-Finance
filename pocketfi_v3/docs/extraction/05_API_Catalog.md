# PocketFi v3 — API Catalog & Endpoint Specification (05)

## 1. Overview & Authentication Protocol

- **Base URL:** `/api/v1`
- **Protocol:** HTTP/1.1 & HTTP/2 over TLS 1.3
- **Authentication Scheme:** `Bearer <JWT_TOKEN>` (Signed PocketFi JWT or verified Clerk JWKS RS256 token)
- **Standard Error Format:** `{"detail": "<Error message string>"}`
- **Tracing Header:** `X-Request-ID` propagated through all responses

---

## 2. API Router Catalog (22 Routers, ~85 Endpoints)

### 1. Authentication Router (`/api/v1/auth`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `POST` | `/signup` | Trigger email signup & OTP verification flow | Public |
| `POST` | `/login` | Authenticate with email & password | Public |
| `POST` | `/sso-login` | Authenticate with verified Clerk SSO token | Public |
| `POST` | `/verify-otp` | Verify 6-digit OTP code | Public |
| `GET` | `/me` | Retrieve authenticated user profile & onboarding state | Authenticated |
| `PUT` | `/profile` | Update user profile & financial baselines | Authenticated |
| `DELETE` | `/delete-account` | DPDP 2025 Right to Erasure (requires `"DELETE"` confirmation) | Authenticated |

### 2. Double-Entry Ledger Router (`/api/v1/ledger`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/transactions` | List paginated transactions with date/category filters | Authenticated |
| `POST` | `/transactions` | Create ledger transaction & update account balances | Authenticated |
| `PUT` | `/transactions/{id}` | Update transaction and adjust balance deltas | Authenticated |
| `DELETE` | `/transactions/{id}` | Delete transaction and reverse balance deltas | Authenticated |
| `GET` | `/audit-trail` | Retrieve immutable ledger audit log entries | Authenticated |
| `POST` | `/reconcile` | Reconcile running account balances against ledger | Authenticated |

### 3. Accounts & Cards Router (`/api/v1/accounts`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/` | List all user bank, credit card, cash accounts with sync status | Authenticated |
| `POST` | `/` | Create new account and auto-link portfolio holding | Authenticated |
| `PUT` | `/{id}` | Update account details and synchronize balances | Authenticated |
| `DELETE` | `/{id}` | Delete account and purge linked holdings | Authenticated |
| `POST` | `/{id}/sync` | Trigger manual/AA synchronization on specific account | Authenticated |

### 4. Portfolio & Net Worth Router (`/api/v1/portfolio`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/summary` | Retrieve total assets, liabilities, and net worth | Authenticated |
| `GET` | `/assets` | List asset holdings by asset class | Authenticated |
| `POST` | `/assets` | Create custom investment asset holding | Authenticated |
| `PUT` | `/assets/{id}` | Update asset valuation and units | Authenticated |
| `DELETE` | `/assets/{id}` | Delete asset holding | Authenticated |
| `GET` | `/liabilities` | List outstanding loans and credit cards | Authenticated |
| `POST` | `/liabilities` | Add loan liability and interest schedule | Authenticated |

### 5. Budget & Envelope Router (`/api/v1/budget`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/current` | Retrieve current month 50/30/20 budget breakdown | Authenticated |
| `POST` | `/allocate` | Configure monthly budget targets for categories | Authenticated |
| `GET` | `/categories` | List budget categories and taxonomy mappings | Authenticated |
| `POST` | `/rules` | Add automated merchant-category rule | Authenticated |

### 6. Goals & FIRE Routers (`/api/v1/goals` & `/api/v1/fire`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/goals` | List financial targets and progress percentages | Authenticated |
| `POST` | `/goals` | Create goal with target year and monthly SIP | Authenticated |
| `DELETE` | `/goals/{id}` | Delete goal target | Authenticated |
| `POST` | `/fire/simulate` | Execute stochastic Monte Carlo FIRE projection | Authenticated (Premium/Pro) |
| `GET` | `/fire/assumptions` | Get inflation, return, and withdrawal rate defaults | Authenticated |

### 7. Arthur AI Advisor Router (`/api/v1/ai`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `POST` | `/chat` | Send prompt to Arthur AI with sanitized context | Authenticated |
| `GET` | `/quota` | Check remaining monthly AI interaction quota | Authenticated |
| `GET` | `/history` | Retrieve recent conversational threads | Authenticated |
| `POST` | `/proposals/apply` | Apply Arthur structured advice proposal | Authenticated |

### 8. Account Aggregator Router (`/api/v1/account-aggregator`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `POST` | `/consent/initiate` | Initiate consent handle with Financial Information Provider | Authenticated |
| `GET` | `/consent/{handle_id}` | Poll or sync consent authorization status | Authenticated |
| `POST` | `/consent/{handle_id}/revoke` | Revoke active AA consent | Authenticated |
| `POST` | `/sessions/{handle_id}/fetch` | Fetch and ingest bank data into ledger | Authenticated |

### 9. Billing & Payments Routers (`/api/v1/billing` & `/api/v1/payments`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/billing/plans` | Retrieve plan tiers (`free`, `premium`, `pro`) and pricing | Public / Auth |
| `GET` | `/billing/entitlements` | Retrieve user active plan features & limits | Authenticated |
| `POST` | `/payments/create-order` | Create Razorpay payment order for upgrade | Authenticated |
| `POST` | `/payments/verify-payment` | Verify payment signature and grant entitlement | Authenticated |
| `POST` | `/payments/webhook` | Handle asynchronous Razorpay payment webhooks | Public (HMAC) |

### 10. Engagement & Gamification Router (`/api/v1/engagement`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/engagement/state` | Retrieve XP, Level, streak, credits, and badges | Authenticated |
| `POST` | `/engagement/quests/{id}/claim` | Claim daily quest completion XP | Authenticated |
| `POST` | `/engagement/milestones/claim-1000-xp`| Claim 1000 XP milestone credit points bonus | Authenticated |
| `POST` | `/engagement/credits/redeem` | Redeem accumulated credits toward subscription | Authenticated |
| `POST` | `/engagement/streak/freeze` | Apply streak freeze protection | Authenticated |

### 11. Learning Academy & Daily Trivia Router (`/api/v1/learning`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/learning/lessons` | List financial literacy learning bites | Authenticated |
| `GET` | `/learning/trivia/daily` | Get deterministic daily financial trivia question | Authenticated |
| `POST` | `/learning/trivia/submit` | Submit daily trivia answer and receive XP bonus | Authenticated |
| `POST` | `/learning/quizzes/{id}/submit` | Submit lesson quiz answers | Authenticated |

### 12. Reversible Operations Router (`/api/v1/operations`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `POST` | `/operations/undo` | Undo operation by `operation_id` within time window | Authenticated |
| `GET` | `/operations/status/{id}` | Inspect operation state and rollback eligibility | Authenticated |

### 13. Statement & SMS Parser Router (`/api/v1/parser`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `POST` | `/parser/sms` | Parse bank SMS text into transaction candidates | Authenticated |
| `POST` | `/parser/statement` | Ingest CSV/Excel statement file for batch creation | Authenticated |

### 14. Background Jobs Router (`/api/v1/jobs`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/jobs/{job_id}` | Check async job status, progress, and result | Authenticated |
| `POST` | `/jobs/{job_id}/retry` | Retry failed background job | Authenticated |

### 15. Dashboard & Analytics Routers (`/api/v1/dashboard` & `/api/v1/analytics`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/dashboard/summary` | Aggregated wealth, cash flow, and quest overview | Authenticated |
| `GET` | `/analytics/cashflow` | Monthly income vs expense time-series | Authenticated |
| `GET` | `/analytics/networth-history`| Historical net worth trend data | Authenticated |

### 16. Data Portability, Notifications & Feedback Routers
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/account/export` | Full structured JSON financial data export (DPDP 2025) | Authenticated |
| `GET` | `/notifications` | List user alerts and recommendations | Authenticated |
| `PUT` | `/notifications/{id}/read` | Mark notification as read | Authenticated |
| `POST` | `/feedback` | Submit user feedback or support ticket | Authenticated |

### 17. Superadmin Router (`/api/v1/admin`)
| Method | Path | Description | Scope / Tier |
| :--- | :--- | :--- | :--- |
| `GET` | `/admin/users` | List all platform profiles and plan tiers | SuperAdmin Only |
| `GET` | `/admin/health` | System health, database connection, queue depth | SuperAdmin Only |
| `GET` | `/admin/billing/overview` | Platform ARR, MRR, paying user breakdown | SuperAdmin Only |
| `POST` | `/admin/users/{id}/reset-data` | Purge and reset user financial records | SuperAdmin Only |
| `DELETE` | `/admin/users/{id}` | Hard delete user profile & record tombstone | SuperAdmin Only |

