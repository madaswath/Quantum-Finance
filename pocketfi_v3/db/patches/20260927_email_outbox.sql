-- Durable SMTP outbox (processed by background worker).
CREATE TABLE IF NOT EXISTS email_outbox (
    id UUID PRIMARY KEY,
    to_email VARCHAR NOT NULL,
    subject VARCHAR NOT NULL,
    body_text TEXT NOT NULL,
    body_html TEXT,
    idempotency_key VARCHAR UNIQUE,
    status VARCHAR NOT NULL DEFAULT 'queued',
    attempts INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    leased_until TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX IF NOT EXISTS ix_email_outbox_status_created ON email_outbox (status, created_at);
