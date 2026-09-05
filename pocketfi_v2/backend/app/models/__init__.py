"""Import all ORM models so metadata and Alembic see the full schema."""

from app.models.user import (  # noqa: F401
    DeletedEmail,
    OTPVerification,
    Profile,
    SupportTicket,
    SystemLog,
    UserSubscription,
)
from app.models.finance import (  # noqa: F401
    Account,
    Asset,
    Budget,
    BudgetRule,
    CustomCategory,
    Goal,
    Liability,
    NetWorthSnapshot,
    Notification,
    RecurringEntry,
    TaxonomyOverride,
    Transaction,
    UsageCounter,
)
from app.models.billing import (  # noqa: F401
    AIUsageLog,
    BillingPricingConfig,
    Payment,
    UserEntitlement,
    UserPricingOverride,
)
