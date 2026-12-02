CREATE TABLE invitations (
  id TEXT PRIMARY KEY,
  email_normalized TEXT NOT NULL,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  campus_id TEXT REFERENCES campuses(id),
  intended_role TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  invited_by_user_id TEXT NOT NULL REFERENCES users(id),
  accepted_by_user_id TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  accepted_at TEXT
);

CREATE TABLE identity_providers (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  protocol TEXT NOT NULL,
  issuer TEXT NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE external_identities (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL REFERENCES identity_providers(slug),
  issuer TEXT NOT NULL,
  subject_hash TEXT NOT NULL,
  last_seen_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE(provider, issuer, subject_hash)
);

CREATE INDEX invitations_status_idx ON invitations(status, expires_at);
CREATE INDEX external_identities_user_idx ON external_identities(user_id);

INSERT INTO identity_providers VALUES
  ('idp_generic_oidc','generic-oidc','Provedor OIDC genérico','oidc','configurável','pilot',datetime('now'),datetime('now'));

INSERT INTO identity_providers VALUES
  ('idp_moodle_lti','moodle-lti','Moodle via LTI','lti','configurável','pilot',datetime('now'),datetime('now'));
