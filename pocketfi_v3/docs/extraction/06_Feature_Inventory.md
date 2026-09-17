# PocketFi v3 — Feature-to-Architecture Traceability Matrix (06)

## 1. Traceability Methodology

Every capability in PocketFi v3 is mapped across the entire engineering pipeline:
**Feature $\to$ Frontend View $\to$ API Route $\to$ Domain Service $\to$ DB Tables $\to$ Async Worker $\to$ Entitlement Tier**

---

## 2. Master Traceability Matrix

| Feature Domain | UI Route / Component | Backend API Route | Domain Service | DB Tables | Worker | Tier |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Authentication & SSO** | `PublicSite.tsx`, `AuthModal.tsx` | `POST /api/v1/auth/login`<br/>`POST /api/v1/auth/sso-login` | `security.py`, `clerkSso.ts` | `profiles`, `deleted_emails` | None | Free |
| **Double-Entry Ledger** | `Transactions.tsx` | `GET/POST /api/v1/ledger/transactions` | `ledger_audit_service.py` | `transactions`, `accounts`, `ledger_audit_events` | Optional | Free |
| **Accounts & AA Sync** | `Accounts.tsx`, `AccountAggregatorModal.tsx` | `GET/POST /api/v1/accounts`<br/>`POST /api/v1/accounts/{id}/sync` | `accounts.py`, `account_aggregator_service.py` | `accounts`, `aa_consent_handles`, `aa_data_sessions` | Yes | Free (Manual) / Pro (Auto AA) |
| **Portfolio & Net Worth** | `Investments.tsx`, `Dashboard.tsx` | `GET /api/v1/portfolio/summary`<br/>`POST /api/v1/portfolio/assets` | `portfolio_aggregation_service.py` | `assets`, `liabilities`, `net_worth_snapshots` | None | Free |
| **50/30/20 Budgeting** | `Budget.tsx` | `GET /api/v1/budget/current`<br/>`POST /api/v1/budget/allocate` | `budget.py` | `budgets`, `transactions`, `custom_categories` | None | Free |
| **Goal Planner & SIP** | `Goals.tsx` | `GET/POST /api/v1/goals` | `financial_planner_service.py` | `goals`, `transactions` | None | Free |
| **Monte Carlo FIRE** | `FIRE.tsx` | `POST /api/v1/fire/simulate` | `monte_carlo_fire_service.py` | `goals`, `assets`, `profiles` | Heavy Run | Premium / Pro |
| **Arthur AI Copilot** | `Arthur.tsx`, `AIChatModal.tsx` | `POST /api/v1/ai/chat`<br/>`POST /api/v1/ai/proposals/apply` | `arthur_context_service.py`, `llm_service.py` | `ai_usage_logs`, `profiles` | Async | Free (10/mo) / Pro (Unlimited) |
| **Statement / CSV Parsing** | `StatementParserModal.tsx` | `POST /api/v1/parser/statement`<br/>`POST /api/v1/parser/sms` | `parser_service.py` | `transactions`, `accounts` | Yes | Free (Manual CSV) / Pro |
| **Account Aggregator Sandbox** | `AccountAggregatorModal.tsx` | `POST /api/v1/account-aggregator/*` | `account_aggregator/service.py` | `aa_consent_handles`, `aa_data_sessions`, `aa_transaction_provenances` | Yes | Pro |
| **Reversible Operations** | `Transactions.tsx`, `Toast.tsx` | `POST /api/v1/operations/undo` | `reversible_operations_service.py` | `reversible_operations` | None | Free |
| **Gamification & Quests** | `TopBar.tsx`, `Dashboard.tsx` | `GET /api/v1/engagement/state`<br/>`POST /api/v1/engagement/quests/{id}/claim` | `engagement_service.py` | `user_engagement_states`, `daily_quests`, `xp_ledger_entries` | None | Free |
| **Engagement Credit Points** | `TopBar.tsx`, `Pricing.tsx` | `POST /api/v1/engagement/milestones/claim-1000-xp`<br/>`POST /api/v1/engagement/credits/redeem` | `engagement_service.py`, `billing_service.py` | `user_engagement_states`, `user_entitlements` | None | Free |
| **Learning Bites & Trivia** | `LearningCenterModal.tsx`, `Dashboard.tsx` | `GET /api/v1/learning/trivia/daily`<br/>`POST /api/v1/learning/trivia/submit` | `learning_service.py` | `learning_lessons`, `learning_quiz_questions`, `user_learning_progress` | None | Free |
| **Sunday Money Date Recap** | `WeeklyRecapModal.tsx` | `GET /api/v1/dashboard/summary` | `engagement_service.py` | `weekly_recaps`, `user_engagement_states` | None | Free |
| **DPDP 2025 Data Export** | `Settings.tsx` | `GET /api/v1/account/export` | `user_data_service.py` | All User DB Tables | None | Free |
| **DPDP Right to Erasure** | `Settings.tsx` (Friction confirmation) | `DELETE /api/v1/auth/delete-account` | `user_data_service.py` | All User DB Tables + `deleted_emails` | None | Free |
| **Razorpay Subscription** | `PaywallModal.tsx`, `Pricing.tsx` | `POST /api/v1/payments/create-order`<br/>`POST /api/v1/payments/verify-payment` | `razorpay_service.py`, `billing_service.py` | `payments`, `user_entitlements`, `processed_webhook_events` | Webhook | Free / Premium / Pro |
| **SuperAdmin Console** | `Admin.tsx` | `GET /api/v1/admin/*` | `admin_billing_service.py`, `admin_insights_service.py` | `profiles`, `payments`, `system_logs` | None | SuperAdmin |
