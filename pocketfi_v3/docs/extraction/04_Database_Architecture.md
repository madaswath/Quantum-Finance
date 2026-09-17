# PocketFi v3 — Database Architecture Specification (04)

## 1. Database Schema Overview & Statistics

- **Engine:** PostgreSQL 16 (with SQLite compatibility in unit tests via `Base.metadata`)
- **Total Tables:** **38 Relational Tables** (+ `alembic_version` system table = **39 Tables**)
- **Primary Key Standard:** `UUID` (`uuid.uuid4()`) across all entity records
- **Multi-Tenant Isolation:** `user_id` indexed on all tenant-specific tables with foreign key cascades
- **Migration Framework:** Alembic (7 Migrations: `20260905_0001` through `20260909_0007`)
- **Idempotency & Safety:** All migration scripts verify column/table presence before DDL application to ensure zero deployment failure.

---

## 2. Table Catalogue & Entity Relationship Grouping

```mermaid
erDiagram
    PROFILES ||--o{ ACCOUNTS : owns
    PROFILES ||--o{ TRANSACTIONS : executes
    PROFILES ||--o{ ASSETS : holds
    PROFILES ||--o{ LIABILITIES : owes
    PROFILES ||--o{ GOALS : plans
    PROFILES ||--o{ BUDGETS : allocates
    PROFILES ||--o{ NOTIFICATIONS : receives
    PROFILES ||--o{ USER_ENTITLEMENTS : possesses
    PROFILES ||--o{ PAYMENTS : pays
    PROFILES ||--o{ LEDGER_AUDIT_EVENTS : audited_by
    PROFILES ||--o{ BACKGROUND_JOBS : triggers
    PROFILES ||--o{ USER_ENGAGEMENT_STATES : tracks
    PROFILES ||--o{ USER_LEARNING_PROGRESS : completes
    PROFILES ||--o{ AA_CONSENT_HANDLES : grants
    PROFILES ||--o{ REVERSIBLE_OPERATIONS : initiates

    ACCOUNTS ||--o{ TRANSACTIONS : contains
    ACCOUNTS ||--o{ ASSETS : linked_asset
    TRANSACTIONS ||--o{ AA_TRANSACTION_PROVENANCES : provenanced_by
    AA_CONSENT_HANDLES ||--o{ AA_DATA_SESSIONS : generates
```

---

## 3. Comprehensive Table Dictionary (38 Relational Tables)

### Category 1: User Identity & Administration (6 Tables)
1. **`profiles`**: Master user identity, auth credentials hash, status (`active`/`suspended`), `onboarding_state`, monthly take-home, planned retirement age, plan tier.
2. **`deleted_emails`**: Tombstone table recording deleted account emails to prevent zombie SSO logins (DPDP 2025).
3. **`otp_verifications`**: OTP codes, attempts counter, expiration timestamps for passwordless auth.
4. **`support_tickets`**: Customer support requests, categories, messages, and resolution statuses.
5. **`system_logs`**: Superadmin audit logs capturing administrative actions, resets, and deletions.
6. **`user_subscriptions`**: Legacy subscription tracker (synchronized with billing engine).

### Category 2: Core Financial Ledger & Portfolio (14 Tables)
7. **`accounts`**: Bank, card, cash, wallet accounts with running balances, opening balance baselines, `sync_source` (`manual`/`aa`), `aa_consent_id`, `last_synced_at`, and `needs_reauth`.
8. **`transactions`**: Double-entry ledger entries with amount, category, subcategory, merchant, date, SMS flags.
9. **`assets`**: Real-time asset holdings (equity, mutual funds, real estate, cash equivalents).
10. **`liabilities`**: Loans, credit card balances, mortgages, and EMI schedules.
11. **`goals`**: Financial targets (FIRE, home purchase, education) with target amounts, dates, and monthly SIP requirements.
12. **`budgets`**: 50/30/20 budget envelope targets for Needs, Wants, and Savings.
13. **`recurring_entries`**: Recurring subscriptions and fixed monthly expense templates.
14. **`custom_categories`**: User-defined custom category overrides.
15. **`taxonomy_overrides`**: Categorization rules mapped to merchant keywords.
16. **`budget_rules`**: Automated categorization and allocation rules.
17. **`notifications`**: User alert notifications (budget exceedance, goal milestones, money date reminders).
18. **`net_worth_snapshots`**: Time-series historical net worth records.
19. **`usage_counters`**: Free/Premium usage quotas tracker.
20. **`ledger_audit_events`**: Append-only audit trail capturing transaction creates, updates, and deletes.

### Category 3: Asynchronous Operations, Billing & Reversibility (8 Tables)
21. **`background_jobs`**: Job queue table with status (`queued`, `processing`, `completed`, `failed`, `dead_letter`), payload, retry counters, error logs.
22. **`payments`**: Razorpay transaction records, order IDs, payment IDs, amounts, currencies, statuses.
23. **`user_entitlements`**: Active plan tiers (`free`, `premium`, `pro`), start/end dates.
24. **`ai_usage_logs`**: Token usage logs and request counters per user.
25. **`billing_pricing_config`**: Platform pricing tiers, discounts, and regional INR amounts.
26. **`user_pricing_overrides`**: Custom discounted rates configured by superadmins.
27. **`processed_webhook_events`**: Idempotency event registry preventing duplicate Razorpay webhook execution.
28. **`reversible_operations`**: Undo & rollback engine registry storing operation snapshots, expiration windows, idempotency keys, and revert payloads.

### Category 4: Gamification & Engagement (4 Tables)
29. **`user_engagement_states`**: XP totals, levels (Novice to Luminary), streak counters, freeze shields, `credit_points`, `total_credits_earned`, `credits_cycles_completed`, and `milestone_1000_xp_claimed`.
30. **`xp_ledger_entries`**: Detailed XP ledger tracking every point earned with action codes.
31. **`daily_quests`**: Daily quest state (e.g., log transaction, review budget, answer trivia) and completion timestamps.
32. **`weekly_recaps`**: Sunday "Money Date" weekly financial summaries and review states.

### Category 5: Financial Learning Academy (3 Tables)
33. **`learning_lessons`**: Curriculum lessons covering budgeting, investing, tax planning, FIRE.
34. **`learning_quiz_questions`**: Interactive quiz questions, options, correct answers, and explanations.
35. **`user_learning_progress`**: User quiz completion records, scores, and mastery badges.

### Category 6: Account Aggregator Sandbox (3 Tables)
36. **`aa_consent_handles`**: AA consent artifacts, VPA identifiers, granted date ranges, status (`PENDING`, `ACTIVE`, `REVOKED`).
37. **`aa_data_sessions`**: FI data fetch session identifiers and data ingestion timestamps.
38. **`aa_transaction_provenances`**: Provenance metadata linking raw AA bank feed transactions to ledger items.

---

## 4. Alembic Migration Lineage (0001–0007)

```text
20260905_0001 (Initial Canonical Schema)
       ↓
20260905_0002 (Billing & Pricing Config Tables)
       ↓
20260909_0003 (Durable Background Jobs & Ledger Audit Trail)
       ↓
20260909_0004 (Gamification, Daily Quests & Learning Academy)
       ↓
20260909_0005 (Account Aggregator Sandbox Models)
       ↓
20260909_0006 (UX Data Contracts & Reversible Operations Engine)
       ↓
20260909_0007 (Engagement Credit Points & 1000 XP Milestone Claims)
```odels)
```
