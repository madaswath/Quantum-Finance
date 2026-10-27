"""DPDP erasure: every table that stores user_id is deleted or explicitly retained."""

from __future__ import annotations

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.models.user import AuthLoginLockout, DeletedEmail, OTPVerification

# Delete order respects foreign keys. Child rows without user_id
# (transfer_group_members, domain_outbox_consumer_receipts) cascade from these parents.
ERASURE_DELETE_ORDER: tuple[str, ...] = (
    "aa_transaction_provenances",
    "aa_data_sessions",
    "aa_consent_handles",
    "notifications",
    "transfer_groups",
    "transactions",
    "recurring_entries",
    "budget_rules",
    "custom_categories",
    "taxonomy_overrides",
    "budgets",
    "assets",
    "liabilities",
    "goals",
    "import_format_templates",
    "import_categorization_rules",
    "import_merchant_rules",
    "portfolio_import_commits",
    "accounts",
    "ledger_audit_events",
    "net_worth_snapshots",
    "usage_counters",
    "background_jobs",
    "daily_reminder_deliveries",
    "reversible_operations",
    "domain_outbox_events",
    "arthur_ai_audit_logs",
    "ai_usage_logs",
    "user_entitlements",
    "user_pricing_overrides",
    "user_subscriptions",
    "user_engagement_states",
    "xp_ledger_entries",
    "daily_quests",
    "weekly_recaps",
    "user_learning_progress",
    "support_tickets",
    "system_logs",
    "profiles",
)

REGISTERED_ERASURE_TABLES: frozenset[str] = frozenset(ERASURE_DELETE_ORDER)

# Retained for GST and payment reconciliation. Rows stay; they are not a profile.
EXEMPTED_USER_TABLES: frozenset[str] = frozenset({"payments"})


def erase_user_data(db: Session, user_id: str, email: str | None) -> dict[str, int]:
    """Delete one user's rows. Does not commit. Payment rows are kept."""
    counts: dict[str, int] = {}
    for table_name in ERASURE_DELETE_ORDER:
        result = db.execute(
            text(f"DELETE FROM {table_name} WHERE user_id = :user_id"),
            {"user_id": user_id},
        )
        counts[table_name] = int(result.rowcount or 0)

    if email:
        clean = email.lower().strip()
        db.query(OTPVerification).filter(OTPVerification.email == clean).delete(synchronize_session=False)
        db.query(AuthLoginLockout).filter(AuthLoginLockout.email == clean).delete(synchronize_session=False)
        db.execute(text("DELETE FROM email_outbox WHERE to_email = :email"), {"email": clean})
        from app.services.privacy_service import email_hash

        hashed = email_hash(clean)
        if not db.query(DeletedEmail).filter(DeletedEmail.email == hashed).first():
            db.add(DeletedEmail(email=hashed))
    return counts
