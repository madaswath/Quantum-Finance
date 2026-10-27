-- PocketFi database schema
-- Canonical greenfield schema (create from zero)
-- Generated from SQLAlchemy models
-- Last synchronized: 2026-09-29
-- Expected Alembic head: 20260927_0023

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TABLE aa_consent_handles (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(128) NOT NULL, 
	consent_handle VARCHAR(128) NOT NULL, 
	consent_id VARCHAR(128), 
	status VARCHAR(32) NOT NULL, 
	fip_ids VARCHAR(256) NOT NULL, 
	fi_types VARCHAR(256) NOT NULL, 
	fetch_frequency VARCHAR(32) NOT NULL, 
	data_filter_from TIMESTAMP WITH TIME ZONE, 
	data_filter_to TIMESTAMP WITH TIME ZONE, 
	consent_expiry TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
)

;


CREATE TABLE aa_data_sessions (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(128) NOT NULL, 
	consent_id VARCHAR(128) NOT NULL, 
	session_id VARCHAR(128) NOT NULL, 
	status VARCHAR(32) NOT NULL, 
	records_count INTEGER NOT NULL, 
	error_message TEXT, 
	fetched_at TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
)

;


CREATE TABLE aa_transaction_provenances (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(128) NOT NULL, 
	transaction_id VARCHAR(128) NOT NULL, 
	aa_session_id VARCHAR(128) NOT NULL, 
	fip_id VARCHAR(64) NOT NULL, 
	account_masked_number VARCHAR(32) NOT NULL, 
	fi_type VARCHAR(32) NOT NULL, 
	source_reference_id VARCHAR(128) NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE NOT NULL, 
	PRIMARY KEY (id)
)

;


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
	sync_source VARCHAR NOT NULL, 
	aa_consent_id VARCHAR, 
	last_synced_at TIMESTAMP WITH TIME ZONE, 
	needs_reauth BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_accounts_id_user UNIQUE (id, user_id)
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


CREATE TABLE arthur_ai_audit_logs (
	id UUID NOT NULL, 
	user_id VARCHAR, 
	provider VARCHAR NOT NULL, 
	model VARCHAR, 
	purpose VARCHAR NOT NULL, 
	context_categories TEXT, 
	prompt_tokens INTEGER NOT NULL, 
	completion_tokens INTEGER NOT NULL, 
	latency_ms INTEGER, 
	result_status VARCHAR NOT NULL, 
	fallback_used BOOLEAN NOT NULL, 
	proposal_generated BOOLEAN NOT NULL, 
	response_type VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE auth_login_lockouts (
	email VARCHAR NOT NULL, 
	failed_attempts INTEGER DEFAULT '0' NOT NULL, 
	locked_until TIMESTAMP WITH TIME ZONE, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (email)
)

;


CREATE TABLE background_jobs (
	id UUID NOT NULL, 
	user_id VARCHAR, 
	job_type VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	idempotency_key VARCHAR, 
	payload TEXT, 
	result TEXT, 
	error TEXT, 
	attempts NUMERIC(3, 0) NOT NULL, 
	max_attempts NUMERIC(3, 0) NOT NULL, 
	progress NUMERIC(5, 2) NOT NULL, 
	scheduled_at TIMESTAMP WITH TIME ZONE, 
	started_at TIMESTAMP WITH TIME ZONE, 
	last_heartbeat TIMESTAMP WITH TIME ZONE, 
	completed_at TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE billing_pricing_config (
	id UUID NOT NULL, 
	wealth_monthly_inr NUMERIC(12, 2), 
	wealth_annual_inr NUMERIC(12, 2), 
	founder_annual_inr NUMERIC(12, 2), 
	founder_lifetime_inr NUMERIC(12, 2), 
	razorpay_plan_monthly_id VARCHAR, 
	razorpay_plan_annual_id VARCHAR, 
	updated_by VARCHAR, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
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


CREATE TABLE daily_quests (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	quest_date DATE NOT NULL, 
	quest_type VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	description VARCHAR NOT NULL, 
	xp_reward INTEGER NOT NULL, 
	action_route VARCHAR NOT NULL, 
	completed BOOLEAN NOT NULL, 
	completed_at TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE daily_reminder_batch_runs (
	run_date DATE NOT NULL, 
	started_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	completed_at TIMESTAMP WITH TIME ZONE, 
	emails_sent NUMERIC(10, 0) NOT NULL, 
	PRIMARY KEY (run_date)
)

;


CREATE TABLE daily_reminder_deliveries (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	reminder_date DATE NOT NULL, 
	channel VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_daily_reminder_delivery UNIQUE (user_id, reminder_date, channel)
)

;


CREATE TABLE deleted_emails (
	email VARCHAR NOT NULL, 
	deleted_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (email)
)

;


CREATE TABLE domain_outbox_events (
	id UUID NOT NULL, 
	user_id VARCHAR, 
	event_type VARCHAR NOT NULL, 
	payload TEXT NOT NULL, 
	status VARCHAR NOT NULL, 
	attempts INTEGER NOT NULL, 
	available_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	processed_at TIMESTAMP WITH TIME ZONE, 
	last_error TEXT, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE email_outbox (
	id UUID NOT NULL, 
	to_email VARCHAR NOT NULL, 
	subject VARCHAR NOT NULL, 
	body_text TEXT NOT NULL, 
	body_html TEXT, 
	idempotency_key VARCHAR, 
	status VARCHAR NOT NULL, 
	attempts NUMERIC(5, 0) NOT NULL, 
	last_error TEXT, 
	leased_until TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL, 
	sent_at TIMESTAMP WITH TIME ZONE, 
	PRIMARY KEY (id), 
	UNIQUE (idempotency_key)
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


CREATE TABLE import_categorization_rules (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	pattern VARCHAR NOT NULL, 
	match_type VARCHAR NOT NULL, 
	match_field VARCHAR NOT NULL, 
	category_type VARCHAR NOT NULL, 
	category_key VARCHAR NOT NULL, 
	subcategory VARCHAR NOT NULL, 
	transaction_nature VARCHAR, 
	source VARCHAR NOT NULL, 
	priority INTEGER NOT NULL, 
	enabled BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_import_categorization_rules_user_pattern_pair UNIQUE (user_id, pattern, category_key, subcategory)
)

;


CREATE TABLE import_format_templates (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	display_name VARCHAR, 
	header_signature VARCHAR NOT NULL, 
	header_labels_json TEXT NOT NULL, 
	institution VARCHAR, 
	document_type VARCHAR NOT NULL, 
	column_mapping_json TEXT NOT NULL, 
	parser_version VARCHAR NOT NULL, 
	date_format_hint VARCHAR, 
	amount_representation VARCHAR, 
	enabled BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_import_format_templates_user_signature UNIQUE (user_id, header_signature)
)

;


CREATE TABLE import_merchant_rules (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	pattern VARCHAR NOT NULL, 
	match_type VARCHAR NOT NULL, 
	match_field VARCHAR NOT NULL, 
	category VARCHAR NOT NULL, 
	subcategory VARCHAR, 
	merchant_label VARCHAR, 
	priority INTEGER NOT NULL, 
	enabled BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_import_merchant_rules_user_pattern_cat UNIQUE (user_id, pattern, category)
)

;


CREATE TABLE learning_lessons (
	id UUID NOT NULL, 
	slug VARCHAR NOT NULL, 
	title VARCHAR NOT NULL, 
	category VARCHAR NOT NULL, 
	difficulty VARCHAR NOT NULL, 
	summary VARCHAR NOT NULL, 
	content_md TEXT NOT NULL, 
	disclaimer TEXT NOT NULL, 
	xp_reward INTEGER NOT NULL, 
	order_index INTEGER NOT NULL, 
	is_published BOOLEAN NOT NULL, 
	linked_tool_slug VARCHAR, 
	signup_intent VARCHAR, 
	conversion_cta VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE learning_quiz_questions (
	id UUID NOT NULL, 
	lesson_slug VARCHAR NOT NULL, 
	question_text VARCHAR NOT NULL, 
	options_json TEXT NOT NULL, 
	correct_option_index INTEGER NOT NULL, 
	explanation TEXT NOT NULL, 
	source_reference VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE ledger_audit_events (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	entity_type VARCHAR NOT NULL, 
	entity_id UUID, 
	action VARCHAR NOT NULL, 
	actor VARCHAR NOT NULL, 
	source VARCHAR NOT NULL, 
	payload TEXT, 
	ip_address VARCHAR, 
	user_agent VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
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
	tenure_months INTEGER, 
	start_date DATE, 
	due_date DATE, 
	first_emi_date DATE, 
	lender_bank VARCHAR, 
	loan_account_no VARCHAR, 
	credit_limit NUMERIC(15, 2), 
	billing_day INTEGER, 
	payment_due_day INTEGER, 
	statement_amount NUMERIC(15, 2), 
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
	otp_used_at TIMESTAMP WITH TIME ZONE, 
	verify_fail_count INTEGER DEFAULT '0' NOT NULL, 
	last_sent_at TIMESTAMP WITH TIME ZONE, 
	otp_purpose VARCHAR DEFAULT 'signup' NOT NULL, 
	privacy_policy_accepted BOOLEAN DEFAULT false NOT NULL, 
	data_sharing_accepted BOOLEAN DEFAULT false NOT NULL, 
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
	razorpay_order_id VARCHAR, 
	razorpay_payment_id VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE processed_webhook_events (
	event_id VARCHAR NOT NULL, 
	provider VARCHAR NOT NULL, 
	event_type VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	payload TEXT, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (event_id)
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
	onboarding_state TEXT, 
	notification_preferences TEXT, 
	privacy_preferences TEXT, 
	token_version INTEGER DEFAULT '1' NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE reversible_operations (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	operation_type VARCHAR NOT NULL, 
	status VARCHAR NOT NULL, 
	entity_type VARCHAR NOT NULL, 
	entity_id UUID, 
	revert_payload TEXT, 
	expires_at TIMESTAMP WITH TIME ZONE, 
	applied_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	reverted_at TIMESTAMP WITH TIME ZONE, 
	idempotency_key VARCHAR, 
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


CREATE TABLE transfer_groups (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	amount NUMERIC(15, 2) NOT NULL, 
	match_quality VARCHAR NOT NULL, 
	reference VARCHAR, 
	status VARCHAR NOT NULL, 
	idempotency_key VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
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


CREATE TABLE user_engagement_states (
	user_id VARCHAR NOT NULL, 
	total_xp INTEGER NOT NULL, 
	level INTEGER NOT NULL, 
	level_title VARCHAR NOT NULL, 
	current_streak INTEGER NOT NULL, 
	longest_streak INTEGER NOT NULL, 
	last_activity_date DATE, 
	streak_paused BOOLEAN NOT NULL, 
	streak_saves_available INTEGER NOT NULL, 
	credit_points INTEGER NOT NULL, 
	total_credits_earned INTEGER NOT NULL, 
	credits_cycles_completed INTEGER NOT NULL, 
	milestone_1000_xp_claimed BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (user_id)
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


CREATE TABLE user_learning_progress (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	lesson_slug VARCHAR NOT NULL, 
	completed BOOLEAN NOT NULL, 
	quiz_score INTEGER NOT NULL, 
	xp_earned INTEGER NOT NULL, 
	completed_at TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE user_pricing_overrides (
	user_id VARCHAR NOT NULL, 
	wealth_monthly_inr NUMERIC(12, 2), 
	wealth_annual_inr NUMERIC(12, 2), 
	founder_annual_inr NUMERIC(12, 2), 
	founder_lifetime_inr NUMERIC(12, 2), 
	note TEXT, 
	updated_by VARCHAR, 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (user_id)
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


CREATE TABLE weekly_recaps (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	week_start_date DATE NOT NULL, 
	week_end_date DATE NOT NULL, 
	summary_json TEXT NOT NULL, 
	is_reviewed BOOLEAN NOT NULL, 
	reviewed_at TIMESTAMP WITH TIME ZONE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id)
)

;


CREATE TABLE xp_ledger_entries (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	activity_type VARCHAR NOT NULL, 
	xp_amount INTEGER NOT NULL, 
	idempotency_key VARCHAR, 
	metadata_json TEXT, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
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
	isin VARCHAR, 
	scheme_code VARCHAR, 
	symbol VARCHAR, 
	units NUMERIC(15, 4), 
	maturity_date DATE, 
	tenure_months INTEGER, 
	installment_amount NUMERIC(15, 2), 
	installment_day INTEGER, 
	payout_type VARCHAR, 
	folio VARCHAR, 
	weight_grams NUMERIC(12, 3), 
	purity VARCHAR, 
	tier VARCHAR, 
	annual_contribution NUMERIC(15, 2), 
	maturity_year INTEGER, 
	lock_in_end DATE, 
	city VARCHAR, 
	counterparty VARCHAR, 
	employee_share NUMERIC(15, 2), 
	employer_share NUMERIC(15, 2), 
	currency VARCHAR NOT NULL, 
	value_recorded_on DATE, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(held_in_account_id) REFERENCES accounts (id) ON DELETE SET NULL
)

;


CREATE TABLE domain_outbox_consumer_receipts (
	id UUID NOT NULL, 
	event_id UUID NOT NULL, 
	consumer VARCHAR NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_outbox_consumer_receipt UNIQUE (event_id, consumer), 
	FOREIGN KEY(event_id) REFERENCES domain_outbox_events (id) ON DELETE CASCADE
)

;


CREATE TABLE portfolio_import_commits (
	id UUID NOT NULL, 
	user_id VARCHAR NOT NULL, 
	idempotency_key VARCHAR NOT NULL, 
	account_id UUID, 
	import_fingerprint VARCHAR, 
	status VARCHAR NOT NULL, 
	result_json TEXT NOT NULL, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_portfolio_import_commits_user_idem UNIQUE (user_id, idempotency_key), 
	FOREIGN KEY(account_id) REFERENCES accounts (id) ON DELETE SET NULL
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
	transaction_nature VARCHAR, 
	transfer_group_id UUID, 
	category VARCHAR NOT NULL, 
	subcategory VARCHAR, 
	merchant VARCHAR, 
	description TEXT, 
	transaction_date DATE DEFAULT CURRENT_DATE NOT NULL, 
	source VARCHAR NOT NULL, 
	external_id VARCHAR, 
	status VARCHAR NOT NULL, 
	dedupe_hash VARCHAR, 
	idempotency_key VARCHAR, 
	parsed_from_sms BOOLEAN, 
	raw_sms TEXT, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	FOREIGN KEY(account_id) REFERENCES accounts (id) ON DELETE CASCADE, 
	FOREIGN KEY(to_account_id) REFERENCES accounts (id) ON DELETE CASCADE, 
	FOREIGN KEY(account_id, user_id) REFERENCES accounts (id, user_id) ON DELETE CASCADE, 
	FOREIGN KEY(to_account_id, user_id) REFERENCES accounts (id, user_id) ON DELETE CASCADE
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


CREATE TABLE transfer_group_members (
	id UUID NOT NULL, 
	transfer_group_id UUID NOT NULL, 
	transaction_id UUID, 
	account_id UUID NOT NULL, 
	leg_role VARCHAR NOT NULL, 
	posting_date DATE, 
	preview_row_key VARCHAR, 
	created_at TIMESTAMP WITH TIME ZONE DEFAULT now(), 
	PRIMARY KEY (id), 
	CONSTRAINT uq_transfer_group_leg_role UNIQUE (transfer_group_id, leg_role), 
	CONSTRAINT uq_transfer_group_member_transaction UNIQUE (transaction_id), 
	FOREIGN KEY(transfer_group_id) REFERENCES transfer_groups (id) ON DELETE CASCADE, 
	FOREIGN KEY(transaction_id) REFERENCES transactions (id) ON DELETE CASCADE, 
	FOREIGN KEY(account_id) REFERENCES accounts (id) ON DELETE CASCADE
)

;

CREATE INDEX ix_aa_consent_handles_user_id ON aa_consent_handles (user_id);
CREATE INDEX ix_aa_consent_handles_status ON aa_consent_handles (status);
CREATE UNIQUE INDEX ix_aa_consent_handles_consent_handle ON aa_consent_handles (consent_handle);
CREATE INDEX ix_aa_consent_handles_consent_id ON aa_consent_handles (consent_id);
CREATE INDEX ix_aa_data_sessions_consent_id ON aa_data_sessions (consent_id);
CREATE UNIQUE INDEX ix_aa_data_sessions_session_id ON aa_data_sessions (session_id);
CREATE INDEX ix_aa_data_sessions_status ON aa_data_sessions (status);
CREATE INDEX ix_aa_data_sessions_user_id ON aa_data_sessions (user_id);
CREATE INDEX ix_aa_transaction_provenances_user_id ON aa_transaction_provenances (user_id);
CREATE INDEX ix_aa_transaction_provenances_transaction_id ON aa_transaction_provenances (transaction_id);
CREATE UNIQUE INDEX ix_aa_transaction_provenances_source_reference_id ON aa_transaction_provenances (source_reference_id);
CREATE INDEX ix_aa_transaction_provenances_aa_session_id ON aa_transaction_provenances (aa_session_id);
CREATE INDEX ix_accounts_user_id ON accounts (user_id);
CREATE INDEX ix_ai_usage_logs_user_id ON ai_usage_logs (user_id);
CREATE INDEX ix_arthur_ai_audit_logs_user_id ON arthur_ai_audit_logs (user_id);
CREATE UNIQUE INDEX ix_background_jobs_idempotency_key ON background_jobs (idempotency_key);
CREATE INDEX ix_background_jobs_status_created_at ON background_jobs (status, created_at);
CREATE INDEX ix_background_jobs_user_id ON background_jobs (user_id);
CREATE INDEX ix_budget_rules_user_id ON budget_rules (user_id);
CREATE INDEX ix_budgets_user_id ON budgets (user_id);
CREATE INDEX ix_custom_categories_user_id ON custom_categories (user_id);
CREATE INDEX ix_daily_quests_user_id ON daily_quests (user_id);
CREATE INDEX ix_daily_reminder_deliveries_user_id ON daily_reminder_deliveries (user_id);
CREATE INDEX ix_domain_outbox_events_event_type ON domain_outbox_events (event_type);
CREATE INDEX ix_domain_outbox_events_status ON domain_outbox_events (status);
CREATE INDEX ix_domain_outbox_events_user_id ON domain_outbox_events (user_id);
CREATE INDEX ix_domain_outbox_status_available_at ON domain_outbox_events (status, available_at);
CREATE INDEX ix_email_outbox_status_created ON email_outbox (status, created_at);
CREATE INDEX ix_goals_user_id ON goals (user_id);
CREATE INDEX ix_import_categorization_rules_user_id ON import_categorization_rules (user_id);
CREATE INDEX ix_import_format_templates_header_signature ON import_format_templates (header_signature);
CREATE INDEX ix_import_format_templates_user_id ON import_format_templates (user_id);
CREATE INDEX ix_import_merchant_rules_user_id ON import_merchant_rules (user_id);
CREATE UNIQUE INDEX ix_learning_lessons_slug ON learning_lessons (slug);
CREATE INDEX ix_learning_quiz_questions_lesson_slug ON learning_quiz_questions (lesson_slug);
CREATE INDEX ix_ledger_audit_events_user_id ON ledger_audit_events (user_id);
CREATE INDEX ix_liabilities_user_id ON liabilities (user_id);
CREATE INDEX ix_net_worth_snapshots_user_id ON net_worth_snapshots (user_id);
CREATE INDEX ix_otp_verifications_email ON otp_verifications (email);
CREATE UNIQUE INDEX ix_payments_provider_payment_id ON payments (provider_payment_id);
CREATE UNIQUE INDEX ix_payments_provider_txn_id ON payments (provider_txn_id);
CREATE UNIQUE INDEX uq_payments_razorpay_order_id ON payments (razorpay_order_id);
CREATE UNIQUE INDEX uq_payments_razorpay_payment_id ON payments (razorpay_payment_id);
CREATE INDEX ix_payments_user_id ON payments (user_id);
CREATE INDEX ix_processed_webhook_events_event_id ON processed_webhook_events (event_id);
CREATE UNIQUE INDEX ix_profiles_user_id ON profiles (user_id);
CREATE INDEX ix_reversible_operations_user_id ON reversible_operations (user_id);
CREATE UNIQUE INDEX ix_reversible_operations_idempotency_key ON reversible_operations (idempotency_key);
CREATE INDEX ix_support_tickets_user_id ON support_tickets (user_id);
CREATE INDEX ix_taxonomy_overrides_user_id ON taxonomy_overrides (user_id);
CREATE INDEX ix_transfer_groups_user_id ON transfer_groups (user_id);
CREATE UNIQUE INDEX ix_transfer_groups_idempotency_key ON transfer_groups (idempotency_key);
CREATE INDEX ix_usage_counters_user_id ON usage_counters (user_id);
CREATE INDEX ix_user_engagement_states_user_id ON user_engagement_states (user_id);
CREATE UNIQUE INDEX ix_user_entitlements_user_id ON user_entitlements (user_id);
CREATE INDEX ix_user_learning_progress_user_id ON user_learning_progress (user_id);
CREATE INDEX ix_user_learning_progress_lesson_slug ON user_learning_progress (lesson_slug);
CREATE INDEX ix_user_pricing_overrides_user_id ON user_pricing_overrides (user_id);
CREATE UNIQUE INDEX ix_user_subscriptions_user_id ON user_subscriptions (user_id);
CREATE INDEX ix_weekly_recaps_user_id ON weekly_recaps (user_id);
CREATE INDEX ix_xp_ledger_entries_user_id ON xp_ledger_entries (user_id);
CREATE UNIQUE INDEX ix_xp_ledger_entries_idempotency_key ON xp_ledger_entries (idempotency_key);
CREATE INDEX ix_assets_symbol ON assets (symbol);
CREATE INDEX ix_assets_scheme_code ON assets (scheme_code);
CREATE INDEX ix_assets_user_id ON assets (user_id);
CREATE INDEX ix_assets_isin ON assets (isin);
CREATE INDEX ix_domain_outbox_consumer_receipts_event_id ON domain_outbox_consumer_receipts (event_id);
CREATE INDEX ix_portfolio_import_commits_user_id ON portfolio_import_commits (user_id);
CREATE INDEX ix_recurring_entries_user_id ON recurring_entries (user_id);
CREATE INDEX ix_transactions_idempotency_key ON transactions (idempotency_key);
CREATE UNIQUE INDEX uq_transactions_user_idempotency_key ON transactions (user_id, idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX ix_transactions_user_id ON transactions (user_id);
CREATE INDEX ix_transactions_user_id_transaction_date ON transactions (user_id, transaction_date);
CREATE INDEX ix_transactions_transaction_nature ON transactions (transaction_nature);
CREATE INDEX ix_transactions_transfer_group_id ON transactions (transfer_group_id);
CREATE INDEX ix_transactions_dedupe_hash ON transactions (dedupe_hash);
CREATE INDEX ix_notifications_user_id ON notifications (user_id);
CREATE INDEX ix_notifications_user_status_type ON notifications (user_id, status, type);
CREATE INDEX ix_transfer_group_members_transfer_group_id ON transfer_group_members (transfer_group_id);
CREATE INDEX ix_transfer_group_members_transaction_id ON transfer_group_members (transaction_id);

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
