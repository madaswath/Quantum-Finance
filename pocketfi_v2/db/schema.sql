-- PocketFi database schema
-- Canonical greenfield schema (create from zero)
-- Generated from SQLAlchemy models
-- Last synchronized: 2026-09-05
-- Expected Alembic head: 20260905_0001

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TABLE accounts (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	balance NUMERIC(15, 2) NOT NULL, 
	opening_balance NUMERIC(15, 2), 
	balance_as_of DATE, 
	currency VARCHAR NOT NULL, 
	is_active BOOLEAN, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE ai_usage_logs (
	id UUID NOT NULL, 
	user_id VARCHAR, 
	scope VARCHAR NOT NULL, 
	model VARCHAR, 
	prompt_tokens INTEGER NOT NULL, 
	completion_tokens INTEGER NOT NULL, 
	total_tokens INTEGER NOT NULL, 
	estimated_cost_inr NUMERIC(12, 4) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE budget_rules (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	category VARCHAR NOT NULL, 
	reason VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE budgets (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	category VARCHAR NOT NULL, 
	allocated_amount NUMERIC(15, 2) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE custom_categories (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	main_category VARCHAR NOT NULL, 
	subcategory VARCHAR, 
	color VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE deleted_emails (
	email VARCHAR NOT NULL, 
	deleted_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (email)
)

;


CREATE TABLE goals (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	target_amount NUMERIC(15, 2) NOT NULL, 
	current_amount NUMERIC(15, 2) NOT NULL, 
	target_year NUMERIC(4, 0) NOT NULL, 
	inflation_rate NUMERIC(5, 2), 
	monthly_sip NUMERIC(15, 2), 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE liabilities (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	liability_type VARCHAR NOT NULL, 
	outstanding_amount NUMERIC(15, 2) NOT NULL, 
	original_amount NUMERIC(15, 2) NOT NULL, 
	interest_rate NUMERIC(5, 2) NOT NULL, 
	emi_amount NUMERIC(15, 2), 
	start_date DATE, 
	due_date DATE, 
	first_emi_date DATE, 
	lender_bank VARCHAR, 
	loan_account_no VARCHAR, 
	currency VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE net_worth_snapshots (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	snapshot_date DATE NOT NULL, 
	total_assets NUMERIC(15, 2) NOT NULL, 
	total_liabilities NUMERIC(15, 2) NOT NULL, 
	net_worth NUMERIC(15, 2) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE otp_verifications (
	id UUID NOT NULL, 
	email VARCHAR NOT NULL, 
	username VARCHAR NOT NULL, 
	password_hash VARCHAR NOT NULL, 
	otp_code VARCHAR NOT NULL, 
	is_verified BOOLEAN, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE payments (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	plan_id VARCHAR NOT NULL, 
	provider VARCHAR NOT NULL, 
	provider_payment_id VARCHAR, 
	provider_txn_id VARCHAR NOT NULL, 
	amount_inr NUMERIC(12, 2) NOT NULL, 
	credit_inr NUMERIC(12, 2) NOT NULL, 
	currency VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	payment_method VARCHAR, 
	paid_at TIMESTAMP WITH TIME ZONE, 
	raw_reference TEXT, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE profiles (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	email VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	currency VARCHAR NOT NULL, 
	is_admin BOOLEAN, 
	dob VARCHAR, 
	place VARCHAR, 
	occupation VARCHAR, 
	organisation VARCHAR, 
	monthly_take_home FLOAT, 
	planned_retirement_age FLOAT, 
	status VARCHAR NOT NULL, 
	onboarding_completed BOOLEAN, 
	password_hash VARCHAR, 
	plan_tier VARCHAR NOT NULL, 
	founder_member BOOLEAN, 
	onboarding_completed_at TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE support_tickets (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	user_name VARCHAR NOT NULL, 
	user_email VARCHAR NOT NULL, 
	category VARCHAR NOT NULL, 
	subject VARCHAR NOT NULL, 
	message TEXT NOT NULL, 
	admin_response TEXT, 
	status VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE system_logs (
	id UUID NOT NULL, 
	user_id VARCHAR, 
	action VARCHAR NOT NULL, 
	details TEXT, 
	ip_address VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE taxonomy_overrides (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	category_type VARCHAR NOT NULL, 
	main_key VARCHAR NOT NULL, 
	subcategory VARCHAR, 
	operation VARCHAR NOT NULL, 
	value VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE usage_counters (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	metric VARCHAR NOT NULL, 
	period_key VARCHAR NOT NULL, 
	used_count NUMERIC(10, 0) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE user_entitlements (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	premium BOOLEAN NOT NULL, 
	premium_until TIMESTAMP WITH TIME ZONE, 
	plan_code VARCHAR, 
	billing_cycle VARCHAR, 
	lifetime BOOLEAN NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE user_subscriptions (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	plan_tier VARCHAR NOT NULL, 
	billing_cycle VARCHAR, 
	status VARCHAR NOT NULL, 
	provider VARCHAR, 
	razorpay_subscription_id VARCHAR, 
	razorpay_customer_id VARCHAR, 
	provider_subscription_id VARCHAR, 
	cancel_at_period_end BOOLEAN, 
	current_period_start TIMESTAMP WITH TIME ZONE, 
	current_period_end TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE assets (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	name VARCHAR NOT NULL, 
	asset_class VARCHAR NOT NULL, 
	current_value NUMERIC(15, 2) NOT NULL, 
	invested_value NUMERIC(15, 2) NOT NULL, 
	interest_rate NUMERIC(5, 2), 
	start_date DATE, 
	accrued_interest NUMERIC(15, 2), 
	held_in_account_id UUID, 
	units NUMERIC(15, 4), 
	currency VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(held_in_account_id) REFERENCES accounts (id) ON DELETE SET NULL
)

;


CREATE TABLE recurring_entries (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	type VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	amount NUMERIC(15, 2) NOT NULL, 
	category VARCHAR NOT NULL, 
	frequency VARCHAR NOT NULL, 
	next_due_date DATE NOT NULL, 
	account_id UUID, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(account_id) REFERENCES accounts (id) ON DELETE SET NULL
)

;


CREATE TABLE transactions (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	account_id UUID, 
	to_account_id UUID, 
	amount NUMERIC(15, 2) NOT NULL, 
	type VARCHAR NOT NULL, 
	category VARCHAR NOT NULL, 
	subcategory VARCHAR, 
	merchant VARCHAR, 
	description TEXT, 
	transaction_date DATE DEFAULT CURRENT_DATE NOT NULL, 
	parsed_from_sms BOOLEAN, 
	raw_sms TEXT, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(account_id) REFERENCES accounts (id) ON DELETE CASCADE, 
	FOREIGN KEY(to_account_id) REFERENCES accounts (id) ON DELETE CASCADE
)

;


CREATE TABLE notifications (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	message TEXT NOT NULL, 
	type VARCHAR NOT NULL, 
	transaction_id UUID, 
	status VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(transaction_id) REFERENCES transactions (id) ON DELETE CASCADE
)

;

CREATE INDEX ix_accounts_user_id ON accounts (user_id);
CREATE INDEX ix_ai_usage_logs_user_id ON ai_usage_logs (user_id);
CREATE INDEX ix_budget_rules_user_id ON budget_rules (user_id);
CREATE INDEX ix_budgets_user_id ON budgets (user_id);
CREATE INDEX ix_custom_categories_user_id ON custom_categories (user_id);
CREATE INDEX ix_goals_user_id ON goals (user_id);
CREATE INDEX ix_liabilities_user_id ON liabilities (user_id);
CREATE INDEX ix_net_worth_snapshots_user_id ON net_worth_snapshots (user_id);
CREATE INDEX ix_otp_verifications_email ON otp_verifications (email);
CREATE UNIQUE INDEX ix_payments_provider_txn_id ON payments (provider_txn_id);
CREATE UNIQUE INDEX ix_payments_provider_payment_id ON payments (provider_payment_id);
CREATE INDEX ix_payments_user_id ON payments (user_id);
CREATE UNIQUE INDEX ix_profiles_user_id ON profiles (user_id);
CREATE INDEX ix_support_tickets_user_id ON support_tickets (user_id);
CREATE INDEX ix_taxonomy_overrides_user_id ON taxonomy_overrides (user_id);
CREATE INDEX ix_usage_counters_user_id ON usage_counters (user_id);
CREATE UNIQUE INDEX ix_user_entitlements_user_id ON user_entitlements (user_id);
CREATE UNIQUE INDEX ix_user_subscriptions_user_id ON user_subscriptions (user_id);
CREATE INDEX ix_assets_user_id ON assets (user_id);
CREATE INDEX ix_recurring_entries_user_id ON recurring_entries (user_id);
CREATE INDEX ix_transactions_user_id ON transactions (user_id);
CREATE INDEX ix_notifications_user_id ON notifications (user_id);

CREATE TRIGGER update_profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_support_tickets_updated_at
  BEFORE UPDATE ON support_tickets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_subscriptions_updated_at
  BEFORE UPDATE ON user_subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_accounts_updated_at
  BEFORE UPDATE ON accounts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_transactions_updated_at
  BEFORE UPDATE ON transactions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_assets_updated_at
  BEFORE UPDATE ON assets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_liabilities_updated_at
  BEFORE UPDATE ON liabilities
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_goals_updated_at
  BEFORE UPDATE ON goals
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_budgets_updated_at
  BEFORE UPDATE ON budgets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_usage_counters_updated_at
  BEFORE UPDATE ON usage_counters
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_payments_updated_at
  BEFORE UPDATE ON payments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_user_entitlements_updated_at
  BEFORE UPDATE ON user_entitlements
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
