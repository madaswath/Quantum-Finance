# PocketFi v3 — Backend Architecture Specification (03)

## 1. Backend Modular Monolith Structure

The backend is built as an asynchronous modular monolith with FastAPI, SQLAlchemy ORM, and PostgreSQL 16.

```text
backend/
├── main.py                               # Application initialization, middleware, 22-router registry
├── worker.py                             # Standalone durable async worker process
├── requirements.txt                      # Dependencies
├── Dockerfile                            # Production container definition
├── docker-entrypoint.sh                  # Migration and server startup runner
├── alembic.ini                           # Alembic configuration
│
├── alembic/versions/                     # Schema Version History (0001 to 0007)
│   ├── 20260905_0001_initial_canonical_schema.py
│   ├── 20260905_0002_billing_pricing_tables.py
│   ├── 20260909_0003_jobs_and_audit_trail.py
│   ├── 20260909_0004_engagement_and_learning.py
│   ├── 20260909_0005_account_aggregator_schema.py
│   ├── 20260909_0006_ux_contracts_and_operations.py
│   └── 20260909_0007_engagement_credits.py
│
├── app/
│   ├── core/                             # Core Security & Database Engine
│   │   ├── config.py                     # Settings, environment validation, secret length checks
│   │   ├── database.py                   # Engine setup (NullPool / QueuePool), Base, get_db
│   │   ├── security.py                   # Token decoding, Clerk JWKS verification, get_current_user
│   │   ├── entitlements.py               # Tier quota limits, plan entitlement checks
│   │   ├── password.py                   # Password hashing and salt verification
│   │   └── admin_auth.py                 # check_admin authorization guard
│   │
│   ├── models/                           # 38 ORM Model Definitions
│   │   ├── __init__.py                   # Model registration exports
│   │   ├── user.py                       # Profile, DeletedEmail, OTPVerification, SupportTicket, SystemLog, UserSubscription
│   │   ├── finance.py                    # Account, Transaction, Asset, Liability, Goal, Budget, LedgerAuditEvent, etc.
│   │   ├── billing.py                    # Payment, UserEntitlement, UserPricingOverride, ProcessedWebhookEvent, AIUsageLog, BillingPricingConfig
│   │   ├── engagement.py                 # UserEngagementState, XPLedgerEntry, DailyQuest, WeeklyRecap
│   │   ├── learning.py                   # LearningLesson, LearningQuizQuestion, UserLearningProgress
│   │   ├── account_aggregator.py         # AAConsentHandle, AADataSession, AATransactionProvenance
│   │   └── operations.py                 # ReversibleOperation (undo/rollback engine)
│   │
│   ├── schemas/                          # Pydantic Schemas & DTOs
│   │   ├── finance.py                    # Financial payloads and responses
│   │   ├── user.py                       # User profile and auth payloads
│   │   ├── engagement.py                 # Gamification & XP schemas
│   │   └── learning.py                   # Learning bites and trivia schemas
│   │
│   ├── data/                             # Static Data Banks
│   │   └── trivia_questions.py           # 210 Financial Planning trivia questions (Beginner/Inter/Adv/Expert)
│   │
│   ├── api/v1/                           # 22 REST Controllers (~85 endpoints)
│   │   ├── auth.py                       # Auth lifecycle & DPDP account deletion
│   │   ├── admin.py                      # Admin user management & company analytics
│   │   ├── ledger.py                     # Double-entry transaction ledger
│   │   ├── accounts.py                   # Account creation & automatic asset sync
│   │   ├── portfolio.py                  # Real-time net worth and asset breakdown
│   │   ├── budget.py                     # 50/30/20 envelope budgeting
│   │   ├── goals.py                      # Goal planner and SIP calculator
│   │   ├── fire.py                       # Monte Carlo FIRE projection engine
│   │   ├── ai_advisor.py                 # Arthur AI chatbot & context builder
│   │   ├── account_aggregator.py         # Sandbox AA consent and sync
│   │   ├── billing.py                    # Plan catalog, tier management
│   │   ├── payments.py                   # Razorpay checkout and webhook handling
│   │   ├── parser.py                     # Bank statement / SMS parsing
│   │   ├── jobs.py                       # Asynchronous background job API
│   │   ├── engagement.py                 # Gamification quests, XP ledger, streak freezes & credit redemptions
│   │   ├── learning.py                   # Financial literacy lessons, trivia questions & quizzes
│   │   ├── account_data.py               # DPDP data portability export
│   │   ├── notifications.py              # User alerts and notification triggers
│   │   ├── analytics.py                  # Financial metrics and cash flow analytics
│   │   ├── feedback.py                   # User feedback and support ticketing
│   │   ├── dashboard.py                  # Aggregated wealth overview & summary metrics
│   │   └── operations.py                 # Reversible operations rollback & undo API
│   │
│   ├── services/                         # 26 Business Domain Services
│   │   ├── ledger_audit_service.py       # Append-only audit logs & balance reconciliation
│   │   ├── monte_carlo_fire_service.py   # Seeded stochastic Monte Carlo simulations
│   │   ├── arthur_context_service.py     # Arthur AI PII scrubbing & context minimization
│   │   ├── billing_service.py            # Plan entitlements, tier upgrades/downgrades, credit redemptions
│   │   ├── razorpay_service.py           # Razorpay client & webhook HMAC signature verification
│   │   ├── parser_service.py             # Regex & heuristics parser for SMS/statements
│   │   ├── user_data_service.py          # Atomic purge & DPDP account erasure
│   │   ├── portfolio_aggregation_service.py # Real-time net worth & asset allocation rollup
│   │   ├── financial_planner_service.py  # Master financial planning calculator
│   │   ├── engagement_service.py         # XP calculations, levels, streak protection & milestone tracking
│   │   ├── learning_service.py           # Curriculum engine, daily trivia & quiz evaluation
│   │   ├── reversible_operations_service.py # Undo token lifecycle & entity state restoration
│   │   └── account_aggregator/           # Sandbox AA provider implementation
│   │
│   └── workers/                          # Asynchronous Task Processing
│       └── job_service.py                # Redis queue dispatcher, job claiming, backoff & retry
│
└── tests/                                # 42 Pytest Automated Verification Tests
```

---

## 2. API Router Registry & Mounting Graph

In `backend/main.py`, all 22 routers are mounted under the prefix `/api/v1`:

```mermaid
graph LR
    MainApp[FastAPI main.py] --> Prefix[/api/v1]
    Prefix --> AuthRouter[/auth]
    Prefix --> AdminRouter[/admin]
    Prefix --> LedgerRouter[/ledger]
    Prefix --> AccountsRouter[/accounts]
    Prefix --> PortfolioRouter[/portfolio]
    Prefix --> BudgetRouter[/budget]
    Prefix --> GoalsRouter[/goals]
    Prefix --> FIRERouter[/fire]
    Prefix --> ArthurRouter[/ai]
    Prefix --> AARouter[/account-aggregator]
    Prefix --> BillingRouter[/billing]
    Prefix --> PaymentsRouter[/payments]
    Prefix --> ParserRouter[/parser]
    Prefix --> JobsRouter[/jobs]
    Prefix --> EngagementRouter[/engagement]
    Prefix --> LearningRouter[/learning]
    Prefix --> DataRouter[/account]
    Prefix --> NotifRouter[/notifications]
    Prefix --> AnalyticsRouter[/analytics]
    Prefix --> FeedbackRouter[/feedback]
    Prefix --> DashboardRouter[/dashboard]
    Prefix --> OperationsRouter[/operations]
```

---

## 3. Asynchronous Worker Architecture (`worker.py` & `job_service.py`)

Background tasks (e.g. statement parsing, batch reconciliation, heavy Monte Carlo simulations) are processed through a durable Redis queue backed by PostgreSQL persistence.

```mermaid
stateDiagram-v2
    [*] --> Queued: API enqueues job (enqueue_job)
    Queued --> Claimed: Worker pops from Redis queue (RPOPLPUSH)
    Claimed --> Running: Worker updates status & heartbeat
    Running --> Completed: Job executes successfully
    Running --> Retrying: Job fails with transient error (attempts < max_retries)
    Retrying --> Queued: Exponential backoff delay (2^attempts * base)
    Running --> DeadLetter: Job exceeds max_retries or fatal error
    Completed --> [*]
    DeadLetter --> [*]: Alert administrator for manual replay
```

### Invariants:
- **Idempotency Key:** If an `idempotency_key` is provided, duplicate job dispatch requests return the existing job.
- **Heartbeat & Zombie Detection:** Jobs with heartbeat older than 5 minutes are reclaimed.
- **Dead-Letter State:** Fatal poison jobs do not crash the worker; they transition to `dead_letter` for operator inspection.
