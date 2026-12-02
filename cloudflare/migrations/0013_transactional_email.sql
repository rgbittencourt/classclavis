ALTER TABLE access_authorizations ADD COLUMN delivery_email_normalized TEXT;
ALTER TABLE access_authorizations ADD COLUMN email_delivery_status TEXT NOT NULL DEFAULT 'not_requested';
ALTER TABLE access_authorizations ADD COLUMN email_sent_at TEXT;
ALTER TABLE access_authorizations ADD COLUMN email_provider_message_id TEXT;

CREATE INDEX access_authorizations_delivery_email_idx
ON access_authorizations(delivery_email_normalized, status);

UPDATE applications SET version='0.21.0',updated_at=datetime('now') WHERE slug='classclavis';
