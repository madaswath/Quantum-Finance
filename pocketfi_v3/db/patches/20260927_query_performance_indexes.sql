-- Ledger, notifications, and worker/outbox claim paths.
CREATE INDEX IF NOT EXISTS ix_transactions_user_id_transaction_date
  ON transactions (user_id, transaction_date);

CREATE INDEX IF NOT EXISTS ix_notifications_user_status_type
  ON notifications (user_id, status, type);

CREATE INDEX IF NOT EXISTS ix_domain_outbox_status_available_at
  ON domain_outbox_events (status, available_at);

CREATE INDEX IF NOT EXISTS ix_background_jobs_status_created_at
  ON background_jobs (status, created_at);
