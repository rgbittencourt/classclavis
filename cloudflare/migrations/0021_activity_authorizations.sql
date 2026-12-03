CREATE TABLE activity_authorizations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  application_slug TEXT NOT NULL,
  resource_id TEXT NOT NULL,
  capability TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','revoked','expired')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE INDEX idx_activity_authorizations_active ON activity_authorizations(application_slug,resource_id,status,expires_at);
UPDATE applications SET version='0.26.0',updated_at=datetime('now') WHERE slug='classclavis';
