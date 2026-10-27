"""Import all ORM models so metadata and Alembic see the full schema."""

from app.models.user import (  # noqa: F401
    AuthLoginLockout,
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
    BackgroundJob,
    Budget,
    BudgetRule,
    CustomCategory,
    DailyReminderBatchRun,
    DailyReminderDelivery,
    EmailOutbox,
    Goal,
    LedgerAuditEvent,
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
    ProcessedWebhookEvent,
    UserEntitlement,
    UserPricingOverride,
)
from app.models.engagement import (  # noqa: F401
    DailyQuest,
    UserEngagementState,
    WeeklyRecap,
    XPLedgerEntry,
)
from app.models.learning import (  # noqa: F401
    LearningLesson,
    LearningQuizQuestion,
    UserLearningProgress,
)
from app.models.account_aggregator import (  # noqa: F401
    AAConsentHandle,
    AADataSession,
    AATransactionProvenance,
)
from app.models.operations import ReversibleOperation  # noqa: F401
from app.models.events import ArthurAIAuditLog, DomainOutboxConsumerReceipt, DomainOutboxEvent  # noqa: F401
from app.models.import_intelligence import (  # noqa: F401
    ImportCategorizationRule,
    ImportFormatTemplate,
    ImportMerchantRule,
    PortfolioImportCommit,
    TransferGroup,
    TransferGroupMember,
)
