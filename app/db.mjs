import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function openDatabase(path = resolve(ROOT, "data", "classclavis.sqlite")) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(readFileSync(resolve(ROOT, "db", "schema.sql"), "utf8"));
  seed(db);
  return db;
}

function seed(db) {
  const now = new Date().toISOString();
  db.prepare(`INSERT OR IGNORE INTO institutions
    (id, slug, name, status, created_at, updated_at) VALUES (?, ?, ?, 'active', ?, ?)`)
    .run("inst_ifsc", "ifsc", "Instituto Federal de Santa Catarina", now, now);
  db.prepare(`INSERT OR IGNORE INTO campuses
    (id, institution_id, slug, name, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'active', ?, ?)`)
    .run("campus_ifsc_fln_continente", "inst_ifsc", "florianopolis-continente", "Câmpus Florianópolis-Continente", now, now);
  db.prepare(`INSERT OR IGNORE INTO users
    (id, display_name, primary_email_normalized, status, is_owner, created_at, updated_at)
    VALUES (?, ?, NULL, 'active', 1, ?, ?)`)
    .run("user_owner_rogerio", "Prof. Rogério Bittencourt", now, now);

  const apps = [
    ["app_classauthor", "classauthor", "ClassAuthor", "active"],
    ["app_classatelier", "classatelier", "ClassAtelier", "active"],
    ["app_classacervo", "classacervo", "ClassAcervo", "active"],
    ["app_classpuente", "classpuente", "ClassPuente", "active"],
    ["app_classnotlibro", "classnotlibro", "ClassNotlibro", "pilot"],
    ["app_classsaga", "classsaga", "ClassSaga", "active"],
    ["app_classgradus", "classgradus", "ClassGradus", "pilot"],
    ["app_classelenchos", "classelenchos", "ClassElenchos", "pilot"],
    ["app_classatrium", "classatrium", "ClassAtrium", "pilot"],
    ["app_classclavis", "classclavis", "ClassClavis", "active"]
  ];
  const insertApp = db.prepare(`INSERT OR IGNORE INTO applications
    (id, slug, name, launch_url, status, created_at, updated_at)
    VALUES (?, ?, ?, NULL, ?, ?, ?)`);
  for (const app of apps) insertApp.run(...app, now, now);

  const features = [
    ["feat_notlibro_annotations", "app_classnotlibro", "annotations", "Anotações pessoais", "standard"],
    ["feat_notlibro_sync", "app_classnotlibro", "sync", "Sincronização", "sensitive"],
    ["feat_saga_reports", "app_classsaga", "reports", "Relatórios pedagógicos", "sensitive"],
    ["feat_puente_publish", "app_classpuente", "moodle_publish", "Publicação no Moodle", "administrative"],
    ["feat_atrium_launch", "app_classatrium", "launcher", "Portal de aplicativos", "standard"]
  ];
  const insertFeature = db.prepare(`INSERT OR IGNORE INTO application_features
    (id, application_id, feature_key, name, sensitivity, created_at)
    VALUES (?, ?, ?, ?, ?, ?)`);
  for (const feature of features) insertFeature.run(...feature, now);
}

export function createRepository(db) {
  return {
    dashboard() {
      return {
        institutions: count(db, "institutions", "status = 'active'"),
        campuses: count(db, "campuses", "status = 'active'"),
        users: count(db, "users", "status = 'active'"),
        applications: count(db, "applications", "status IN ('active','pilot')"),
        activeLicenses: count(db, "licenses", "status = 'active'"),
        pendingInvitations: count(db, "invitations", "status = 'pending'"),
        recentEvents: db.prepare(`SELECT event_type AS eventType, decision, reason, occurred_at AS occurredAt
          FROM audit_events ORDER BY occurred_at DESC LIMIT 8`).all()
      };
    },
    institutions() {
      return db.prepare(`SELECT i.id, i.slug, i.name, i.status,
        (SELECT COUNT(*) FROM campuses c WHERE c.institution_id = i.id AND c.status = 'active') AS campuses,
        (SELECT COUNT(*) FROM memberships m WHERE m.institution_id = i.id AND m.status = 'active') AS members
        FROM institutions i ORDER BY i.name`).all();
    },
    applications() {
      return db.prepare(`SELECT a.id, a.slug, a.name, a.status, a.launch_url AS launchUrl,
        (SELECT COUNT(*) FROM application_features f WHERE f.application_id = a.id) AS features
        FROM applications a ORDER BY a.name`).all();
    },
    licenses() {
      return db.prepare(`SELECT l.id, l.public_license_id AS publicLicenseId, l.subject_type AS subjectType,
        l.subject_id AS subjectId, l.status, l.not_before AS notBefore, l.expires_at AS expiresAt,
        COUNT(e.id) AS entitlements
        FROM licenses l LEFT JOIN entitlements e ON e.license_id = l.id
        GROUP BY l.id ORDER BY l.created_at DESC`).all();
    },
    auditEvents(limit = 50) {
      return db.prepare(`SELECT id, occurred_at AS occurredAt, event_type AS eventType, decision,
        reason, resource_type AS resourceType, resource_id AS resourceId, request_id AS requestId
        FROM audit_events ORDER BY occurred_at DESC LIMIT ?`).all(Math.min(Number(limit) || 50, 200));
    },
    issueInstitutionLicense(input) {
      const institution = db.prepare("SELECT id FROM institutions WHERE id = ? AND status = 'active'").get(input.institutionId);
      if (!institution) throw new Error("institution_not_found");
      const apps = [...new Set(input.appSlugs || [])];
      if (!apps.length) throw new Error("applications_required");
      const rows = apps.map((slug) => db.prepare("SELECT id, slug FROM applications WHERE slug = ?").get(slug));
      if (rows.some((row) => !row)) throw new Error("application_not_found");
      const now = new Date().toISOString();
      const expiresAt = new Date(input.expiresAt);
      if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("invalid_expiration");
      const id = randomUUID();
      const publicId = `lic_${randomUUID().replaceAll("-", "").slice(0, 16)}`;
      db.exec("BEGIN");
      try {
        db.prepare(`INSERT INTO licenses
          (id, public_license_id, subject_type, subject_id, status, not_before, expires_at,
           grace_until, schema_version, license_version, issued_by_user_id, created_at, updated_at)
          VALUES (?, ?, 'institution', ?, 'active', ?, ?, NULL, '1.0', '1.0', ?, ?, ?)`)
          .run(id, publicId, input.institutionId, now, expiresAt.toISOString(), "user_owner_rogerio", now, now);
        for (const app of rows) {
          db.prepare(`INSERT INTO entitlements
            (id, license_id, application_id, scope_type, scope_id, status, created_at, updated_at)
            VALUES (?, ?, ?, 'institution', ?, 'active', ?, ?)`)
            .run(randomUUID(), id, app.id, input.institutionId, now, now);
        }
        audit(db, {
          actorUserId: "user_owner_rogerio", eventType: "license_issued", decision: "allowed",
          reason: "owner_action", resourceType: "license", resourceId: id,
          metadata: { publicLicenseId: publicId, applications: apps }
        });
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return { id, publicLicenseId: publicId, status: "active", expiresAt: expiresAt.toISOString() };
    }
  };
}

function count(db, table, where) {
  return db.prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE ${where}`).get().total;
}

function audit(db, event) {
  db.prepare(`INSERT INTO audit_events
    (id, occurred_at, actor_user_id, actor_subject_hash, institution_id, campus_id,
     application_id, event_type, decision, reason, resource_type, resource_id, request_id, metadata_json)
    VALUES (?, ?, ?, NULL, NULL, NULL, NULL, ?, ?, ?, ?, ?, ?, ?)`)
    .run(randomUUID(), new Date().toISOString(), event.actorUserId || null, event.eventType,
      event.decision || null, event.reason || null, event.resourceType || null,
      event.resourceId || null, event.requestId || null, JSON.stringify(event.metadata || {}));
}
