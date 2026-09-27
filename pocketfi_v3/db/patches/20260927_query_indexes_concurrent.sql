-- Production rollout: run manually (outside Alembic transaction) with CONCURRENTLY.
-- Capture EXPLAIN ANALYZE before/after on hot queries. Alembic 20260927_0022 uses blocking CREATE INDEX for fresh installs.

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_transactions_user_id_transaction_date
  ON transactions (user_id, transaction_date DESC);

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_notifications_user_status_type
  ON notifications (user_id, status, notification_type);

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_domain_outbox_status_available_at
  ON domain_outbox_events (status, available_at);

CREATE INDEX CONCURRENTLY IF NOT EXISTS ix_background_jobs_status_created_at
  ON background_jobs (status, created_at);
