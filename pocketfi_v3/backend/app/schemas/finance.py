from pydantic import BaseModel, ConfigDict, Field
from typing import Optional, List, Any
from datetime import date, datetime
from uuid import UUID

# --- Account Schemas ---
class AccountBase(BaseModel):
    name: str
    type: str = "bank"  # bank, credit_card, cash, wallet, broker, other
    balance: float = 0.0
    opening_balance: Optional[float] = 0.0
    balance_as_of: Optional[date] = None
    currency: str = "INR"
    account_number: Optional[str] = None
    institution: Optional[str] = None

class AccountCreate(AccountBase):
    pass

class AccountResponse(AccountBase):
    id: UUID
    user_id: str
    created_at: datetime
    last_synced_at: Optional[datetime] = None
    needs_reauth: bool = False
    sync_source: Optional[str] = "manual"

    model_config = ConfigDict(from_attributes=True)

# --- Transaction Schemas ---
class TransactionBase(BaseModel):
    account_id: Optional[UUID] = None
    to_account_id: Optional[UUID] = None
    amount: float
    type: str  # income, expense, transfer
    category: str = "General"
    subcategory: Optional[str] = None
    merchant: Optional[str] = None
    description: Optional[str] = None
    transaction_date: Optional[date] = None

class TransactionCreate(TransactionBase):
    parsed_from_sms: bool = False
    raw_sms: Optional[str] = None

class TransactionResponse(TransactionBase):
    id: UUID
    user_id: str
    account_name: Optional[str] = None
    to_account_name: Optional[str] = None
    parsed_from_sms: bool
    created_at: datetime
    operation_id: Optional[UUID] = None

    model_config = ConfigDict(from_attributes=True)

class DailySummaryResponse(BaseModel):
    total_income: float
    total_expense: float
    net_change: float

class PaginatedTransactionsResponse(BaseModel):
    total: int
    page: int
    limit: int
    items: List[TransactionResponse]
    daily_summary: DailySummaryResponse

# --- SMS Parser Schemas ---
class SMSParseRequest(BaseModel):
    sms_text: str = Field(..., max_length=4000)

class SMSParseResponse(BaseModel):
    success: bool
    amount: Optional[float] = None
    merchant: Optional[str] = None
    type: Optional[str] = None
    transaction_date: Optional[str] = None
    account_last4: Optional[str] = None
    category: Optional[str] = "General"
    subcategory: Optional[str] = None
    confidence: float = 0.0
    raw_text: str

# --- Asset & Liability Schemas ---
class AssetBase(BaseModel):
    name: str
    asset_class: str
    current_value: float = 0.0
    invested_value: float = 0.0
    interest_rate: Optional[float] = 0.0
    start_date: Optional[date] = None
    accrued_interest: Optional[float] = 0.0
    held_in_account_id: Optional[UUID] = None
    isin: Optional[str] = None
    scheme_code: Optional[str] = None
    symbol: Optional[str] = None
    units: Optional[float] = None
    maturity_date: Optional[date] = None
    tenure_months: Optional[int] = None
    installment_amount: Optional[float] = None
    installment_day: Optional[int] = None
    payout_type: Optional[str] = None
    folio: Optional[str] = None
    weight_grams: Optional[float] = None
    purity: Optional[str] = None
    tier: Optional[str] = None
    annual_contribution: Optional[float] = None
    maturity_year: Optional[int] = None
    lock_in_end: Optional[date] = None
    city: Optional[str] = None
    counterparty: Optional[str] = None
    employee_share: Optional[float] = None
    employer_share: Optional[float] = None
    currency: str = "INR"
    value_recorded_on: Optional[date] = None

class AssetCreate(AssetBase):
    pass

class AssetResponse(AssetBase):
    id: UUID
    user_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class LiabilityBase(BaseModel):
    name: str
    liability_type: str
    outstanding_amount: float = 0.0
    original_amount: float = 0.0
    interest_rate: float = 0.0
    emi_amount: Optional[float] = 0.0
    tenure_months: Optional[int] = None
    start_date: Optional[date] = None
    due_date: Optional[date] = None
    first_emi_date: Optional[date] = None
    lender_bank: Optional[str] = None
    loan_account_no: Optional[str] = None
    credit_limit: Optional[float] = None
    billing_day: Optional[int] = None
    payment_due_day: Optional[int] = None
    statement_amount: Optional[float] = None
    currency: str = "INR"

class LiabilityCreate(LiabilityBase):
    pass

class LiabilityResponse(LiabilityBase):
    id: UUID
    user_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

# --- Goal Schemas ---
class GoalBase(BaseModel):
    title: str
    target_amount: float
    current_amount: float = 0.0
    target_year: int
    inflation_rate: float = 6.0
    monthly_sip: float = 0.0

class GoalCreate(GoalBase):
    pass

class GoalResponse(GoalBase):
    id: UUID
    user_id: str
    created_at: datetime
    adjusted_target_amount: Optional[float] = 0.0
    progress_percentage: Optional[float] = 0.0

    model_config = ConfigDict(from_attributes=True)

# --- FIRE Simulator Schemas ---
class MonteCarloLoanInput(BaseModel):
    outstanding: float = Field(0, ge=0)
    annual_interest_rate: float = Field(0, ge=0, le=40)
    monthly_emi: float = Field(0, ge=0)
    kind: str = "term"
    months_remaining: int = 0


class FIRESimulationRequest(BaseModel):
    current_age: int = 30
    target_retirement_age: int = 50
    current_annual_expense: float = 600000.0
    current_portfolio_value: float = 2500000.0
    monthly_investment: float = 50000.0
    expected_return_rate: float = 12.0
    inflation_rate: float = 6.0
    swr_rate: float = 4.0
    monthly_income: float = 0.0
    monthly_living_ex_emi: float = 0.0
    income_growth_rate: float = 8.0
    loans: list[MonteCarloLoanInput] = Field(default_factory=list)

class FIRESimulationResponse(BaseModel):
    fire_number: float
    projected_corpus_at_retirement: float
    is_fire_achievable: bool
    coast_fire_number: float
    lean_fire_number: float
    fat_fire_number: float
    years_to_fire: float
    monthly_investment_needed: float
    corpus_projection_chart: List[Any]

# --- Monte Carlo FIRE Schemas ---
class MonteCarloFireAssumptions(BaseModel):
    expected_return_rate: float = Field(10.0, ge=0, le=30)
    volatility: float = Field(15.0, ge=0, le=50)
    inflation_rate: float = Field(6.0, ge=0, le=20)
    swr_rate: float = Field(4.0, ge=2, le=8)
    simulation_count: int = Field(5000, ge=100, le=10000)
    simulation_horizon_years: Optional[int] = Field(None, ge=1, le=80)
    preset: Optional[str] = None


class MonteCarloFireRequest(BaseModel):
    current_age: int = Field(30, ge=18, le=100)
    target_retirement_age: int = Field(50, ge=19, le=100)
    current_annual_expense: float = Field(..., ge=0)
    current_portfolio_value: float = Field(..., ge=0)
    monthly_investment: float = Field(..., ge=0)
    monthly_income: float = Field(0, ge=0)
    monthly_living_ex_emi: float = Field(0, ge=0)
    income_growth_rate: float = Field(8.0, ge=0, le=20)
    loans: list[MonteCarloLoanInput] = Field(default_factory=list)
    assumptions: Optional[MonteCarloFireAssumptions] = None
    expected_return_rate: float = Field(10.0, ge=0, le=30)
    volatility: float = Field(15.0, ge=0, le=50)
    inflation_rate: float = Field(6.0, ge=0, le=20)
    swr_rate: float = Field(4.0, ge=2, le=8)
    simulation_count: int = Field(5000, ge=100, le=10000)
    simulation_horizon_years: Optional[int] = Field(None, ge=1, le=80)
    random_seed: Optional[int] = None
    preset: Optional[str] = None


class PercentileStats(BaseModel):
    p10: Optional[float] = None
    p25: Optional[float] = None
    p50: Optional[float] = None
    p75: Optional[float] = None
    p90: Optional[float] = None


class YearlyDistributionPoint(BaseModel):
    year: int
    age: int
    p10: float
    p25: float
    p50: float
    p75: float
    p90: float


class MonteCarloFireResponse(BaseModel):
    success_probability: float
    fire_year: PercentileStats
    portfolio_at_fire: PercentileStats
    retirement_survival_probability: float
    fire_number: float
    simulations: int
    runtime_ms: float
    assumptions: MonteCarloFireAssumptions
    yearly_distribution: List[YearlyDistributionPoint]
    arthur_take: str
    disclaimer: str

# --- Arthur AI Schemas ---
class ArthurAIChatRequest(BaseModel):
    prompt: Optional[str] = None
    user_message: Optional[str] = None

class ArthurAIChatResponse(BaseModel):
    reply: Optional[str] = None
    response: Optional[str] = None
    timestamp: datetime = Field(default_factory=datetime.now)

# --- Budget Schemas ---
class BudgetBase(BaseModel):
    category: str
    allocated_amount: float = 0.0

class BudgetCreate(BudgetBase):
    pass

class BudgetResponse(BudgetBase):
    id: UUID
    user_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class RecurringEntryBase(BaseModel):
    type: str  # income, expense
    title: str
    amount: float
    category: str = "General"
    frequency: str = "monthly"
    next_due_date: date
    account_id: Optional[UUID] = None

class RecurringEntryResponse(RecurringEntryBase):
    id: UUID
    user_id: str
    account_name: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class CustomCategoryBase(BaseModel):
    type: str  # income, expense
    main_category: str
    subcategory: Optional[str] = None
    color: Optional[str] = "#22d3ee"

class CustomCategoryResponse(CustomCategoryBase):
    id: UUID
    user_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class TaxonomyOverrideBase(BaseModel):
    category_type: str  # expense, income
    main_key: str
    subcategory: Optional[str] = None
    operation: str  # hide, rename, add
    value: Optional[str] = None

class TaxonomyOverrideResponse(TaxonomyOverrideBase):
    id: UUID
    user_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class BudgetRuleBase(BaseModel):
    type: str  # exempt_income, exempt_expense
    category: str
    reason: Optional[str] = None

class BudgetRuleResponse(BudgetRuleBase):
    id: UUID
    user_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class BudgetSuggestionItem(BaseModel):
    category: str
    recommended_amount: float = 0.0
    rule_bucket: str = "Needs (50%)"
    avg_monthly_spent: Optional[float] = 0.0
    suggested_budget: Optional[float] = 0.0

class BudgetSuggestionResponse(BaseModel):
    monthly_income: float = 0.0
    needs_50: float = 0.0
    wants_30: float = 0.0
    savings_20: float = 0.0
    category_suggestions: List[BudgetSuggestionItem] = []
    total_suggested_monthly_budget: float = 0.0
    categories: List[BudgetSuggestionItem] = []

# --- Notification Schemas ---
class NotificationBase(BaseModel):
    title: str
    message: str
    type: str = "duplicate_review"
    transaction_id: Optional[UUID] = None
    status: str = "pending"

class NotificationResponse(NotificationBase):
    id: UUID
    user_id: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
