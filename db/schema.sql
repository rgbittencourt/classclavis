PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS institutions (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS campuses (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (institution_id, slug)
);

CREATE TABLE IF NOT EXISTS institution_domains (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  domain TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','inactive')),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  display_name TEXT,
  primary_email_normalized TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited','active','suspended','revoked')),
  is_owner INTEGER NOT NULL DEFAULT 0 CHECK (is_owner IN (0,1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique
  ON users(primary_email_normalized)
  WHERE primary_email_normalized IS NOT NULL;

CREATE TABLE IF NOT EXISTS identity_providers (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  protocol TEXT NOT NULL CHECK (protocol IN ('lti13','oidc','saml','local')),
  issuer TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pilot' CHECK (status IN ('pilot','active','suspended','retired')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS external_identities (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  provider TEXT NOT NULL,
  issuer TEXT NOT NULL,
  subject_hash TEXT NOT NULL,
  last_seen_at TEXT,
  created_at TEXT NOT NULL,
  UNIQUE (provider, issuer, subject_hash)
);

CREATE TABLE IF NOT EXISTS memberships (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  campus_id TEXT REFERENCES campuses(id),
  role TEXT NOT NULL CHECK (role IN ('institution_admin','campus_manager','teacher','student','auditor')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','revoked')),
  starts_at TEXT,
  ends_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  institution_id TEXT NOT NULL REFERENCES institutions(id),
  campus_id TEXT REFERENCES campuses(id),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (institution_id, slug)
);

CREATE TABLE IF NOT EXISTS group_members (
  group_id TEXT NOT NULL REFERENCES groups(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('manager','member')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (group_id, user_id)
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  launch_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','pilot','suspended','retired')),
  version TEXT,
  description TEXT,
  capabilities_json TEXT NOT NULL DEFAULT '[]',
  icon_url TEXT,
  manual_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS application_features (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES applications(id),
  feature_key TEXT NOT NULL,
  name TEXT NOT NULL,
  sensitivity TEXT NOT NULL DEFAULT 'standard' CHECK (sensitivity IN ('public','standard','sensitive','administrative')),
  created_at TEXT NOT NULL,
  UNIQUE (application_id, feature_key)
);

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT PRIMARY KEY,
  public_license_id TEXT NOT NULL UNIQUE,
  subject_type TEXT NOT NULL CHECK (subject_type IN ('institution','campus','group','user')),
  subject_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('active','suspended','revoked','expired')),
  not_before TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  grace_until TEXT,
  schema_version TEXT NOT NULL DEFAULT '1.0',
  license_version TEXT NOT NULL DEFAULT '1.0',
  issued_by_user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS entitlements (
  id TEXT PRIMARY KEY,
  license_id TEXT NOT NULL REFERENCES licenses(id),
  application_id TEXT NOT NULL REFERENCES applications(id),
  scope_type TEXT NOT NULL CHECK (scope_type IN ('global','institution','campus','group','user','course')),
  scope_id TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','suspended','revoked')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS entitlement_features (
  entitlement_id TEXT NOT NULL REFERENCES entitlements(id),
  feature_id TEXT NOT NULL REFERENCES application_features(id),
  PRIMARY KEY (entitlement_id, feature_id)
);

CREATE TABLE IF NOT EXISTS invitations (
  id TEXT PRIMARY KEY,
  email_normalized TEXT NOT NULL,
  institution_id TEXT REFERENCES institutions(id),
  campus_id TEXT REFERENCES campuses(id),
  intended_role TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','expired','revoked')),
  expires_at TEXT NOT NULL,
  invited_by_user_id TEXT NOT NULL REFERENCES users(id),
  accepted_by_user_id TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  accepted_at TEXT
);

CREATE TABLE IF NOT EXISTS access_authorizations (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  secret_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','revoked','expired')),
  expires_at TEXT NOT NULL,
  last_used_at TEXT,
  created_by_user_id TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  license_id TEXT REFERENCES licenses(id),
  is_permanent INTEGER NOT NULL DEFAULT 0 CHECK (is_permanent IN (0,1))
);

CREATE INDEX IF NOT EXISTS access_authorizations_user_idx ON access_authorizations(user_id, status);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  occurred_at TEXT NOT NULL,
  actor_user_id TEXT REFERENCES users(id),
  actor_subject_hash TEXT,
  institution_id TEXT REFERENCES institutions(id),
  campus_id TEXT REFERENCES campuses(id),
  application_id TEXT REFERENCES applications(id),
  event_type TEXT NOT NULL,
  decision TEXT CHECK (decision IN ('allowed','denied','observed')),
  reason TEXT,
  resource_type TEXT,
  resource_id TEXT,
  request_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS audit_occurred_at_idx ON audit_events(occurred_at);
CREATE INDEX IF NOT EXISTS audit_actor_idx ON audit_events(actor_user_id, occurred_at);
CREATE INDEX IF NOT EXISTS audit_application_idx ON audit_events(application_id, occurred_at);

-- Não existem campos para textos de post-its, comentários ou escrita manuscrita.
-- O ClassClavis registra autorização e auditoria, não o conteúdo privado do ClassNotlibro.
