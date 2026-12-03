CREATE TABLE owner_login_challenges (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  email_normalized TEXT NOT NULL,
  secret_hash TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','used','superseded','expired')),
  attempts INTEGER NOT NULL DEFAULT 0,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL,
  used_at TEXT,
  email_delivery_status TEXT NOT NULL DEFAULT 'pending',
  email_sent_at TEXT,
  email_provider_message_id TEXT
);

CREATE INDEX idx_owner_login_challenges_active
  ON owner_login_challenges(owner_user_id,status,expires_at);

CREATE TABLE owner_sessions (
  id TEXT PRIMARY KEY,
  owner_user_id TEXT NOT NULL REFERENCES users(id),
  secret_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('active','revoked','expired')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE INDEX idx_owner_sessions_active
  ON owner_sessions(secret_hash,status,expires_at);

UPDATE applications SET version='0.23.0',updated_at=datetime('now') WHERE slug='classclavis';
