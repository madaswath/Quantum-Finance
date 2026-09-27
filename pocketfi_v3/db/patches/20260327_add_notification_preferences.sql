-- Idempotent patch: profile notification preference JSON (channel toggles per category).
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS notification_preferences TEXT;

CREATE TABLE IF NOT EXISTS daily_reminder_batch_runs (
    run_date DATE PRIMARY KEY,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    completed_at TIMESTAMP WITH TIME ZONE,
    emails_sent INTEGER DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS daily_reminder_deliveries (
    id UUID PRIMARY KEY,
    user_id VARCHAR NOT NULL,
    reminder_date DATE NOT NULL,
    channel VARCHAR NOT NULL,
    status VARCHAR NOT NULL DEFAULT 'sent',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
    CONSTRAINT uq_daily_reminder_delivery UNIQUE (user_id, reminder_date, channel)
);

CREATE INDEX IF NOT EXISTS ix_daily_reminder_deliveries_user_id ON daily_reminder_deliveries (user_id);
