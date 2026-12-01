PRAGMA foreign_keys = ON;

CREATE TABLE institutions (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE campuses (id TEXT PRIMARY KEY, institution_id TEXT NOT NULL REFERENCES institutions(id), slug TEXT NOT NULL, name TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE users (id TEXT PRIMARY KEY, display_name TEXT, primary_email_normalized TEXT, status TEXT NOT NULL, is_owner INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE memberships (id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), institution_id TEXT NOT NULL REFERENCES institutions(id), campus_id TEXT REFERENCES campuses(id), role TEXT NOT NULL, status TEXT NOT NULL, starts_at TEXT, ends_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE applications (id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, name TEXT NOT NULL, launch_url TEXT, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE licenses (id TEXT PRIMARY KEY, public_license_id TEXT NOT NULL UNIQUE, subject_type TEXT NOT NULL, subject_id TEXT NOT NULL, status TEXT NOT NULL, not_before TEXT NOT NULL, expires_at TEXT NOT NULL, grace_until TEXT, schema_version TEXT NOT NULL, license_version TEXT NOT NULL, issued_by_user_id TEXT NOT NULL REFERENCES users(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE entitlements (id TEXT PRIMARY KEY, license_id TEXT NOT NULL REFERENCES licenses(id), application_id TEXT NOT NULL REFERENCES applications(id), scope_type TEXT NOT NULL, scope_id TEXT, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE audit_events (id TEXT PRIMARY KEY, occurred_at TEXT NOT NULL, actor_user_id TEXT REFERENCES users(id), actor_subject_hash TEXT, institution_id TEXT, campus_id TEXT, application_id TEXT, event_type TEXT NOT NULL, decision TEXT, reason TEXT, resource_type TEXT, resource_id TEXT, request_id TEXT, metadata_json TEXT NOT NULL DEFAULT '{}');

CREATE INDEX audit_occurred_at_idx ON audit_events(occurred_at);
CREATE INDEX audit_actor_idx ON audit_events(actor_user_id, occurred_at);

INSERT INTO institutions VALUES ('inst_ifsc','ifsc','Instituto Federal de Santa Catarina','active',datetime('now'),datetime('now'));
INSERT INTO campuses VALUES ('campus_ifsc_fln_continente','inst_ifsc','florianopolis-continente','Câmpus Florianópolis-Continente','active',datetime('now'),datetime('now'));
INSERT INTO users VALUES ('user_owner_rogerio','Prof. Rogério Bittencourt',NULL,'active',1,datetime('now'),datetime('now'));

INSERT INTO applications VALUES ('app_classauthor','classauthor','ClassAuthor','https://rgbittencourt.github.io/classauthor/','active',datetime('now'),datetime('now'));
INSERT INTO applications VALUES ('app_classatelier','classatelier','ClassAtelier','https://rgbittencourt.github.io/classatelier/','active',datetime('now'),datetime('now'));
INSERT INTO applications VALUES ('app_classacervo','classacervo','ClassAcervo','https://rgbittencourt.github.io/classacervo/','active',datetime('now'),datetime('now'));
INSERT INTO applications VALUES ('app_classpuente','classpuente','ClassPuente','https://rgbittencourt.github.io/classpuente/','active',datetime('now'),datetime('now'));
INSERT INTO applications VALUES ('app_classnotlibro','classnotlibro','ClassNotlibro','https://caderno-aula-lti-homologacao.vercel.app/','pilot',datetime('now'),datetime('now'));
INSERT INTO applications VALUES ('app_classsaga','classsaga','ClassSaga','https://rgbittencourt.github.io/classsaga/','active',datetime('now'),datetime('now'));
INSERT INTO applications VALUES ('app_classatrium','classatrium','ClassAtrium','https://rgbittencourt.github.io/classatrium/','pilot',datetime('now'),datetime('now'));
INSERT INTO applications VALUES ('app_classclavis','classclavis','ClassClavis',NULL,'active',datetime('now'),datetime('now'));
