import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomBytes, randomUUID } from "node:crypto";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function openDatabase(path = resolve(ROOT, "data", "classclavis.sqlite")) {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.transaction = (operation) => (...args) => {
    db.exec("BEGIN");
    try { const result = operation(...args); db.exec("COMMIT"); return result; }
    catch (error) { db.exec("ROLLBACK"); throw error; }
  };
  db.exec(readFileSync(resolve(ROOT, "db", "schema.sql"), "utf8"));
  if (!db.prepare("PRAGMA table_info(access_authorizations)").all().some((column) => column.name === "is_permanent")) {
    db.exec("ALTER TABLE access_authorizations ADD COLUMN is_permanent INTEGER NOT NULL DEFAULT 0");
  }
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
  db.prepare("INSERT OR IGNORE INTO institution_domains (id,institution_id,domain,status,created_at) VALUES (?,?,?,'active',?)")
    .run("domain_ifsc","inst_ifsc","ifsc.edu.br",now);
  db.prepare(`INSERT OR IGNORE INTO users
    (id, display_name, primary_email_normalized, status, is_owner, created_at, updated_at)
    VALUES (?, ?, NULL, 'active', 1, ?, ?)`)
    .run("user_owner_rogerio", "Prof. Rogério Bittencourt", now, now);
  db.prepare("UPDATE users SET display_name=?,primary_email_normalized=?,status='active',is_owner=1,updated_at=? WHERE id=?")
    .run("Prof. Rogério Bittencourt", "rogerio.bittencourt@ifsc.edu.br", now, "user_owner_rogerio");
  db.prepare(`INSERT OR IGNORE INTO identity_providers
    (id, slug, name, protocol, issuer, status, created_at, updated_at)
    VALUES (?, ?, ?, 'lti13', ?, 'pilot', ?, ?)`)
    .run("idp_moodle_ifsc", "moodle_ifsc", "Moodle IFSC", "https://moodle.ifsc.edu.br", now, now);

  const apps = [
    ["app_classauthor", "classauthor", "ClassAuthor", "https://classauthor.vercel.app/", "active"],
    ["app_classatelier", "classatelier", "ClassAtelier", "https://rgbittencourt.github.io/classatelier/", "active"],
    ["app_classacervo", "classacervo", "ClassAcervo", "https://rgbittencourt.github.io/classacervo/", "active"],
    ["app_classpuente", "classpuente", "ClassPuente", "https://rgbittencourt.github.io/classpuente/public/", "active"],
    ["app_classnotlibro", "classnotlibro", "ClassNotlibro", "https://caderno-aula-lti-homologacao.vercel.app/", "active"],
    ["app_classsaga", "classsaga", "ClassSaga", "https://rgbittencourt.github.io/classsaga/", "active"],
    ["app_classgradus", "classgradus", "ClassGradus", null, "pilot"],
    ["app_classelenchos", "classelenchos", "ClassElenchos", null, "pilot"],
    ["app_classatrium", "classatrium", "ClassAtrium", "https://rgbittencourt.github.io/classatrium/", "active"],
    ["app_classclavis", "classclavis", "ClassClavis", "https://classclavis-homologacao.rogerio-bittencourt-1a9.workers.dev/", "active"],
    ["app_classtilpass", "classtilpass", "ClassTilpass", "https://classtilpass-homologacao.onrender.com/", "pilot"]
  ];
  const insertApp = db.prepare(`INSERT OR IGNORE INTO applications
    (id, slug, name, launch_url, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`);
  const updateLaunchUrl = db.prepare("UPDATE applications SET launch_url = ?, updated_at = ? WHERE id = ?");
  for (const app of apps) {
    insertApp.run(...app, now, now);
    updateLaunchUrl.run(app[3], now, app[0]);
  }
  const catalog = {
    classauthor:["2.0.0","Planejamento e autoria pedagógica assistida."],classatelier:["1.40.2","Edição visual, composição e acabamento de aulas interativas, com acesso licenciado pelo ClassClavis."],classacervo:["1.9.1","Organização, publicação e preservação de cursos e materiais."],classpuente:["0.12.1","Integração assistida entre o Ecossistema Class e ambientes Moodle."],classnotlibro:["0.12.2","Anotações pessoais, destaques, post-its e escrita sobre a aula."],classsaga:["0.6.3","Relatórios pedagógicos e trajetórias de aprendizagem."],classtilpass:["0.15.3","Adaptação assistida e revisada de materiais pedagógicos."],classatrium:["0.20.0","Portal de entrada para ferramentas autorizadas."],classclavis:["0.40.1","Administração de pessoas, escopos, licenças e auditoria de acesso."]
  };
  for(const [slug,[version,description]] of Object.entries(catalog)) db.prepare("UPDATE applications SET version=?,description=?,icon_url=?,updated_at=? WHERE slug=?").run(version,description,`https://rgbittencourt.github.io/classatrium/assets/apps/${slug}-icone.svg`,now,slug);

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
        activeLicenses: count(db, "licenses", "status = 'active' AND id <> 'lic_owner_homologation'"),
        activeAccesses: count(db, "access_authorizations", "status = 'active' AND (is_permanent=1 OR expires_at > datetime('now'))"),
        pendingInvitations: count(db, "invitations", "status = 'pending'"),
        recentEvents: db.prepare(`SELECT event_type AS eventType, decision, reason, occurred_at AS occurredAt
          FROM audit_events ORDER BY occurred_at DESC LIMIT 8`).all()
      };
    },
    institutions() {
      return db.prepare(`SELECT i.id, i.slug, i.name, i.status,
        (SELECT COUNT(*) FROM campuses c WHERE c.institution_id = i.id AND c.status = 'active') AS campuses,
        (SELECT COUNT(DISTINCT u.id) FROM users u JOIN institution_domains dx ON dx.institution_id=i.id AND dx.status='active'
          WHERE u.status='active' AND u.is_owner=0 AND lower(u.primary_email_normalized) LIKE '%@' || lower(dx.domain)) AS members,
        (SELECT GROUP_CONCAT(domain, ', ') FROM institution_domains d WHERE d.institution_id=i.id AND d.status='active') AS domains
        FROM institutions i WHERE i.status <> 'archived' ORDER BY i.name`).all();
    },
    campuses(){return db.prepare(`SELECT c.id,c.institution_id AS institutionId,c.slug,c.name,c.status,i.name AS institutionName,(SELECT COUNT(*) FROM memberships m WHERE m.campus_id=c.id AND m.status='active') AS members FROM campuses c JOIN institutions i ON i.id=c.institution_id WHERE c.status <> 'archived' AND i.status <> 'archived' ORDER BY i.name,c.name`).all();},
    createInstitution(input) {
      const name = String(input.name || "").trim();
      const slug = slugify(input.slug || name);
      const domains=[...new Set(String(input.domains||"").split(/[,;\s]+/).map(normalizeDomain).filter(Boolean))];
      if (name.length < 3 || !slug) throw new Error("invalid_institution");
      if(!domains.length)throw new Error("institution_domain_required");
      if (db.prepare("SELECT id FROM institutions WHERE slug=?").get(slug)) throw new Error("institution_already_exists");
      const id = randomUUID(); const now = new Date().toISOString();
      db.prepare("INSERT INTO institutions (id,slug,name,status,created_at,updated_at) VALUES (?,?,?,'active',?,?)").run(id,slug,name,now,now);
      for(const domain of domains) db.prepare("INSERT INTO institution_domains (id,institution_id,domain,status,created_at) VALUES (?,?,?,'active',?)").run(randomUUID(),id,domain,now);
      audit(db,{actorUserId:"user_owner_rogerio",eventType:"institution_created",decision:"allowed",reason:"owner_action",resourceType:"institution",resourceId:id});
      return {id,slug,name,status:"active",domains};
    },
    createCampus(input){const institution=db.prepare("SELECT id FROM institutions WHERE id=? AND status='active'").get(input.institutionId);const name=String(input.name||"").trim();const slug=slugify(input.slug||name);if(!institution)throw new Error("institution_not_found");if(name.length<3||!slug)throw new Error("invalid_campus");const id=randomUUID(),now=new Date().toISOString();db.prepare("INSERT INTO campuses (id,institution_id,slug,name,status,created_at,updated_at) VALUES (?,?,?,?,'active',?,?)").run(id,input.institutionId,slug,name,now,now);audit(db,{actorUserId:"user_owner_rogerio",eventType:"campus_created",decision:"allowed",reason:"owner_action",resourceType:"campus",resourceId:id});return{id,institutionId:input.institutionId,slug,name,status:"active"};},
    importCampusMembers(campusId,input){const campus=db.prepare("SELECT id,institution_id AS institutionId FROM campuses WHERE id=? AND status='active'").get(campusId);if(!campus)throw new Error("campus_not_found");return importMembers(db,{...input,institutionId:campus.institutionId,campusId,resourceType:"campus",resourceId:campusId,eventType:"campus_members_imported"});},
    updateInstitution(id,input){const current=db.prepare("SELECT id FROM institutions WHERE id=?").get(id);if(!current)throw new Error("institution_not_found");const name=String(input.name||"").trim(),status=normalizeStatus(input.status),domains=[...new Set(String(input.domains||"").split(/[,;\s]+/).map(normalizeDomain).filter(Boolean))];if(name.length<3)throw new Error("invalid_institution");if(!domains.length)throw new Error("institution_domain_required");const now=new Date().toISOString();db.prepare("UPDATE institutions SET name=?,status=?,updated_at=? WHERE id=?").run(name,status,now,id);db.prepare("DELETE FROM institution_domains WHERE institution_id=?").run(id);for(const domain of domains)db.prepare("INSERT INTO institution_domains (id,institution_id,domain,status,created_at) VALUES (?,?,?,'active',?)").run(randomUUID(),id,domain,now);audit(db,{actorUserId:"user_owner_rogerio",eventType:"institution_updated",decision:"allowed",reason:"owner_action",resourceType:"institution",resourceId:id,metadata:{status,domains}});return{id,name,status,domains};},
    updateCampus(id,input){const current=db.prepare("SELECT id FROM campuses WHERE id=?").get(id);if(!current)throw new Error("campus_not_found");const name=String(input.name||"").trim(),status=normalizeStatus(input.status);if(name.length<3)throw new Error("invalid_campus");db.prepare("UPDATE campuses SET name=?,status=?,updated_at=? WHERE id=?").run(name,status,new Date().toISOString(),id);audit(db,{actorUserId:"user_owner_rogerio",eventType:"campus_updated",decision:"allowed",reason:"owner_action",resourceType:"campus",resourceId:id,metadata:{status}});return{id,name,status};},
    updateUser(id,input){const current=db.prepare("SELECT id,is_owner AS isOwner FROM users WHERE id=?").get(id);if(!current)throw new Error("user_not_found");if(current.isOwner)throw new Error("owner_is_protected");const name=String(input.displayName||"").trim(),email=String(input.email||"").trim().toLowerCase(),status=normalizeStatus(input.status);if(name.length<2||!/^\S+@\S+\.\S+$/.test(email))throw new Error("invalid_user");const role=normalizeRole(input.role);if(!role)throw new Error("invalid_role");const institution=db.prepare("SELECT id FROM institutions WHERE id=?").get(input.institutionId);if(!institution)throw new Error("institution_not_found");if(input.campusId&&!db.prepare("SELECT id FROM campuses WHERE id=? AND institution_id=?").get(input.campusId,input.institutionId))throw new Error("campus_not_found");const now=new Date().toISOString();db.prepare("UPDATE users SET display_name=?,primary_email_normalized=?,status=?,updated_at=? WHERE id=?").run(name,email,status,now,id);if(status==='active'){db.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE user_id=? AND status='active'").run(now,now,id);db.prepare("INSERT INTO memberships (id,user_id,institution_id,campus_id,role,status,starts_at,ends_at,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,NULL,?,?)").run(randomUUID(),id,input.institutionId,input.campusId||null,role,now,now,now);}audit(db,{actorUserId:"user_owner_rogerio",eventType:"user_updated",decision:"allowed",reason:"owner_action",resourceType:"user",resourceId:id,metadata:{status,role}});return{id,displayName:name,email,status,role};},
    deleteManagedResource(type,id){const now=new Date().toISOString();if(type==='institution'){if(!db.prepare("SELECT id FROM institutions WHERE id=? AND status<>'archived'").get(id))throw new Error('institution_not_found');const run=db.transaction(()=>{db.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id IN (SELECT id FROM licenses WHERE (subject_type='institution' AND subject_id=?) OR (subject_type='campus' AND subject_id IN (SELECT id FROM campuses WHERE institution_id=?)))").run(now,id,id);db.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE (subject_type='institution' AND subject_id=?) OR (subject_type='campus' AND subject_id IN (SELECT id FROM campuses WHERE institution_id=?))").run(now,id,id);db.prepare("UPDATE invitations SET status='revoked' WHERE institution_id=? AND status='pending'").run(id);db.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE institution_id=? AND status='active'").run(now,now,id);db.prepare("UPDATE institution_domains SET status='inactive' WHERE institution_id=?").run(id);db.prepare("UPDATE campuses SET status='archived',updated_at=? WHERE institution_id=?").run(now,id);db.prepare("UPDATE institutions SET status='archived',updated_at=? WHERE id=?").run(now,id);});run();audit(db,{actorUserId:'user_owner_rogerio',eventType:'institution_deleted',decision:'allowed',reason:'owner_action',resourceType:'institution',resourceId:id});return{id,status:'deleted'};}if(type==='campus'){if(!db.prepare("SELECT id FROM campuses WHERE id=? AND status<>'archived'").get(id))throw new Error('campus_not_found');const run=db.transaction(()=>{db.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id IN (SELECT id FROM licenses WHERE subject_type='campus' AND subject_id=?)").run(now,id);db.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE subject_type='campus' AND subject_id=?").run(now,id);db.prepare("UPDATE invitations SET status='revoked' WHERE campus_id=? AND status='pending'").run(id);db.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE campus_id=? AND status='active'").run(now,now,id);db.prepare("UPDATE campuses SET status='archived',updated_at=? WHERE id=?").run(now,id);});run();audit(db,{actorUserId:'user_owner_rogerio',eventType:'campus_deleted',decision:'allowed',reason:'owner_action',resourceType:'campus',resourceId:id});return{id,status:'deleted'};}if(type==='user'){const user=db.prepare("SELECT id,is_owner AS isOwner,primary_email_normalized AS email FROM users WHERE id=? AND status<>'revoked'").get(id);if(!user)throw new Error('user_not_found');if(user.isOwner)throw new Error('owner_is_protected');const run=db.transaction(()=>{db.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id IN (SELECT id FROM licenses WHERE subject_type='user' AND subject_id=? UNION SELECT license_id FROM access_authorizations WHERE user_id=? AND license_id IS NOT NULL)").run(now,id,id);db.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE (subject_type='user' AND subject_id=?) OR id IN (SELECT license_id FROM access_authorizations WHERE user_id=? AND license_id IS NOT NULL)").run(now,id,id);db.prepare("UPDATE access_authorizations SET status='revoked',updated_at=? WHERE user_id=?").run(now,id);db.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE user_id=? AND status='active'").run(now,now,id);db.prepare("UPDATE invitations SET status='revoked' WHERE email_normalized=? AND status='pending'").run(user.email);db.prepare("DELETE FROM external_identities WHERE user_id=?").run(id);db.prepare("UPDATE users SET display_name='Usuário excluído',primary_email_normalized=?,status='revoked',updated_at=? WHERE id=?").run(`excluido+${id}@invalid.local`,now,id);});run();audit(db,{actorUserId:'user_owner_rogerio',eventType:'user_deleted',decision:'allowed',reason:'owner_action',resourceType:'user',resourceId:id});return{id,status:'deleted'};}throw new Error('unsupported_resource');},
    users() {
      return db.prepare(`SELECT u.id, u.display_name AS displayName,
        u.primary_email_normalized AS email, u.status, u.is_owner AS isOwner,
        m.role, m.institution_id AS institutionId, i.name AS institutionName,
        c.name AS campusName
        FROM users u
        LEFT JOIN memberships m ON m.user_id = u.id AND m.status = 'active'
        LEFT JOIN institutions i ON i.id = m.institution_id
        LEFT JOIN campuses c ON c.id = m.campus_id
        WHERE u.status <> 'revoked'
        ORDER BY u.is_owner DESC, u.display_name, u.primary_email_normalized`).all();
    },
    identityProviders() {
      return db.prepare(`SELECT id, slug, name, protocol, issuer, status
        FROM identity_providers ORDER BY name`).all();
    },
    externalIdentities() {
      return db.prepare(`SELECT ei.id, ei.user_id AS userId, u.display_name AS displayName,
        ei.provider, ip.name AS providerName, ei.issuer,
        substr(ei.subject_hash, 1, 12) AS subjectFingerprint,
        ei.last_seen_at AS lastSeenAt, ei.created_at AS createdAt
        FROM external_identities ei
        JOIN users u ON u.id = ei.user_id
        LEFT JOIN identity_providers ip ON ip.slug = ei.provider
        ORDER BY ei.created_at DESC`).all();
    },
    linkExternalIdentity(input) {
      const user = db.prepare("SELECT id FROM users WHERE id = ? AND status = 'active'").get(input.userId);
      if (!user) throw new Error("user_not_found_or_inactive");
      const provider = db.prepare(`SELECT slug, issuer FROM identity_providers
        WHERE slug = ? AND status IN ('pilot','active')`).get(input.providerSlug);
      if (!provider) throw new Error("identity_provider_not_found");
      const subject = String(input.subject || "").trim();
      if (subject.length < 3 || subject.length > 500) throw new Error("invalid_external_subject");
      const subjectHash = hashExternalSubject(provider.slug, provider.issuer, subject);
      const existing = db.prepare(`SELECT id, user_id AS userId FROM external_identities
        WHERE provider = ? AND issuer = ? AND subject_hash = ?`)
        .get(provider.slug, provider.issuer, subjectHash);
      if (existing) {
        if (existing.userId !== input.userId) throw new Error("external_identity_already_linked");
        return { id: existing.id, userId: existing.userId, provider: provider.slug, alreadyLinked: true };
      }
      const id = randomUUID();
      const now = new Date().toISOString();
      db.prepare(`INSERT INTO external_identities
        (id, user_id, provider, issuer, subject_hash, last_seen_at, created_at)
        VALUES (?, ?, ?, ?, ?, NULL, ?)`)
        .run(id, input.userId, provider.slug, provider.issuer, subjectHash, now);
      audit(db, {
        actorUserId: "user_owner_rogerio", eventType: "external_identity_linked", decision: "allowed",
        reason: "owner_action", resourceType: "external_identity", resourceId: id,
        metadata: { userId: input.userId, provider: provider.slug }
      });
      return { id, userId: input.userId, provider: provider.slug, subjectFingerprint: subjectHash.slice(0, 12) };
    },
    unlinkExternalIdentity(id){const item=db.prepare("SELECT id FROM external_identities WHERE id=?").get(id);if(!item)throw new Error("external_identity_not_found");db.prepare("DELETE FROM external_identities WHERE id=?").run(id);audit(db,{actorUserId:"user_owner_rogerio",eventType:"external_identity_unlinked",decision:"allowed",reason:"owner_action",resourceType:"external_identity",resourceId:id});return{id,status:"revoked"};},
    resolveExternalIdentity(input) {
      const provider = db.prepare(`SELECT slug, issuer FROM identity_providers
        WHERE slug = ? AND status IN ('pilot','active')`).get(input.providerSlug);
      if (!provider) throw new Error("identity_provider_not_found");
      const subject = String(input.subject || "").trim();
      if (!subject) throw new Error("invalid_external_subject");
      const subjectHash = hashExternalSubject(provider.slug, provider.issuer, subject);
      const identity = db.prepare(`SELECT ei.id, ei.user_id AS userId, u.display_name AS displayName,
        u.status, ei.provider, ei.issuer FROM external_identities ei
        JOIN users u ON u.id = ei.user_id
        WHERE ei.provider = ? AND ei.issuer = ? AND ei.subject_hash = ?`)
        .get(provider.slug, provider.issuer, subjectHash);
      if (!identity || identity.status !== "active") throw new Error("external_identity_not_resolved");
      const now = new Date().toISOString();
      db.prepare("UPDATE external_identities SET last_seen_at = ? WHERE id = ?").run(now, identity.id);
      audit(db, {
        actorUserId: identity.userId, eventType: "external_identity_resolved", decision: "allowed",
        reason: "trusted_subject_match", resourceType: "external_identity", resourceId: identity.id,
        metadata: { provider: provider.slug }
      });
      return { ...identity, lastSeenAt: now };
    },
    invitations() {
      return db.prepare(`SELECT inv.id, inv.email_normalized AS email,
        inv.intended_role AS intendedRole, inv.status, inv.expires_at AS expiresAt,
        inv.created_at AS createdAt, i.name AS institutionName, c.name AS campusName
        FROM invitations inv
        LEFT JOIN institutions i ON i.id = inv.institution_id
        LEFT JOIN campuses c ON c.id = inv.campus_id
        ORDER BY inv.created_at DESC`).all();
    },
    applications() {
      return db.prepare(`SELECT a.id,a.slug,a.name,a.version,a.description,a.capabilities_json AS capabilitiesJson,a.icon_url AS iconUrl,a.manual_url AS manualUrl,a.status,a.launch_url AS launchUrl,
        (SELECT COUNT(*) FROM entitlements e WHERE e.application_id=a.id AND e.status='active') AS grants
        FROM applications a ORDER BY a.name`).all();
    },
    portalForUser(userId) {
      const user = db.prepare(`SELECT id, display_name AS displayName, primary_email_normalized AS email, status, is_owner AS isOwner
        FROM users WHERE id = ?`).get(userId);
      if (!user || user.status !== "active") throw new Error("user_not_found_or_inactive");
      const roles = db.prepare(`SELECT m.role, m.institution_id AS institutionId,
        i.name AS institutionName, c.name AS campusName
        FROM memberships m
        JOIN institutions i ON i.id = m.institution_id
        LEFT JOIN campuses c ON c.id = m.campus_id
        WHERE m.user_id = ? AND m.status = 'active' AND i.status='active' AND (m.campus_id IS NULL OR c.status='active')
        ORDER BY m.created_at`).all(userId);
      const domainInstitution = user.email ? db.prepare(`SELECT i.id AS institutionId,i.name AS institutionName
        FROM institution_domains d JOIN institutions i ON i.id=d.institution_id
        WHERE d.status='active' AND i.status='active' AND lower(?) LIKE '%@' || lower(d.domain)
        ORDER BY length(d.domain) DESC LIMIT 1`).get(user.email) : null;
      const now = new Date().toISOString();
      const applications = user.isOwner ? db.prepare(`SELECT slug,name,version,status,launch_url AS launchUrl FROM applications WHERE status IN ('active','pilot') ORDER BY name`).all() : db.prepare(`SELECT DISTINCT a.slug, a.name, a.version, a.status,
        a.launch_url AS launchUrl
        FROM applications a
        JOIN entitlements e ON e.application_id = a.id AND e.status = 'active'
        JOIN licenses l ON l.id = e.license_id AND l.status = 'active'
        WHERE a.status IN ('active','pilot')
          AND l.not_before <= ? AND l.expires_at > ?
          AND (
            (l.subject_type = 'user' AND l.subject_id = ?)
            OR (l.subject_type = 'institution' AND l.subject_id IN (
              SELECT m.institution_id FROM memberships m JOIN institutions i ON i.id=m.institution_id
              WHERE m.user_id = ? AND m.status = 'active' AND i.status='active'
              UNION
              SELECT d.institution_id FROM institution_domains d JOIN institutions i ON i.id=d.institution_id
              WHERE d.status='active' AND i.status='active' AND lower(?) LIKE '%@' || lower(d.domain)
            ))
            OR (l.subject_type = 'campus' AND l.subject_id IN (
              SELECT m.campus_id FROM memberships m JOIN campuses c ON c.id=m.campus_id JOIN institutions i ON i.id=m.institution_id
              WHERE m.user_id = ? AND m.status = 'active' AND m.campus_id IS NOT NULL AND c.status='active' AND i.status='active'
            ))
          )
        ORDER BY a.name`).all(now, now, userId, userId, user.email || "", userId);
      return {
        mode: "licensed-homologation",
        user: {
          id: user.id,
          displayName: user.displayName,
          role: user.isOwner ? "Proprietário" : (roles[0]?.role || (domainInstitution ? "Membro por domínio" : "Usuário")),
          institutionName: roles[0]?.institutionName || domainInstitution?.institutionName || null,
          campusName: roles[0]?.campusName || null
        },
        applications
      };
    },
    licenses() {
      return db.prepare(`SELECT l.id, l.public_license_id AS publicLicenseId, l.subject_type AS subjectType,
        l.subject_id AS subjectId, l.status, l.not_before AS notBefore, l.expires_at AS expiresAt,
        COUNT(CASE WHEN e.status='active' THEN 1 END) AS entitlements, GROUP_CONCAT(DISTINCT CASE WHEN e.status='active' THEN a.slug END) AS applicationSlugs,
        CASE WHEN l.subject_type = 'institution' THEN i.name
             WHEN l.subject_type = 'campus' THEN c.name
             WHEN l.subject_type = 'user' THEN COALESCE(u.display_name, u.primary_email_normalized)
             ELSE l.subject_id END AS subjectName
        FROM licenses l LEFT JOIN entitlements e ON e.license_id = l.id LEFT JOIN applications a ON a.id=e.application_id
        LEFT JOIN institutions i ON l.subject_type = 'institution' AND i.id = l.subject_id
        LEFT JOIN campuses c ON l.subject_type = 'campus' AND c.id = l.subject_id
        LEFT JOIN users u ON l.subject_type = 'user' AND u.id = l.subject_id
        WHERE l.id <> 'lic_owner_homologation'
        GROUP BY l.id ORDER BY l.created_at DESC`).all();
    },
    accessAuthorizations() {
      return db.prepare(`SELECT aa.id,aa.user_id AS userId,u.display_name AS displayName,
        u.primary_email_normalized AS email,aa.status,aa.expires_at AS expiresAt,aa.is_permanent AS isPermanent,
        aa.last_used_at AS lastUsedAt,GROUP_CONCAT(DISTINCT CASE WHEN e.status='active' THEN a.name END) AS applications,GROUP_CONCAT(DISTINCT CASE WHEN e.status='active' THEN a.slug END) AS applicationSlugs
        FROM access_authorizations aa JOIN users u ON u.id=aa.user_id
        LEFT JOIN entitlements e ON e.license_id=aa.license_id AND e.status='active'
        LEFT JOIN applications a ON a.id=e.application_id
        GROUP BY aa.id ORDER BY aa.created_at DESC`).all();
    },
    createAccessAuthorization(input) {
      const displayName = String(input.displayName || "").trim();
      const email = String(input.email || "").trim().toLowerCase() || null;
      const expiresAt = new Date(input.expiresAt || "");
      if (displayName.length < 3) throw new Error("invalid_display_name");
      if (!Array.isArray(input.appSlugs) || !input.appSlugs.length) throw new Error("applications_required");
      if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("invalid_expiration");
      let user = email ? db.prepare("SELECT id,status,is_owner AS isOwner FROM users WHERE primary_email_normalized=?").get(email) : null;
      if (user && user.status !== "active") throw new Error("existing_user_inactive");
      const userId = user?.id || randomUUID();
      const now = new Date().toISOString();
      if (!user) db.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").run(userId, displayName, email, now, now);
      else db.prepare("UPDATE users SET display_name=?,updated_at=? WHERE id=?").run(displayName, now, userId);
      const permanent = Boolean(user?.isOwner);
      const effectiveExpiry = permanent ? new Date("9999-12-31T23:59:59.999Z") : expiresAt;
      const activePermanent = permanent ? db.prepare("SELECT id FROM access_authorizations WHERE user_id=? AND status='active' AND is_permanent=1 ORDER BY created_at DESC").all(userId) : [];
      if (activePermanent.length && input.replacePermanentOwnerAccess !== true) throw new Error("permanent_owner_access_already_exists");
      const license = issueLicense(db, { subjectType: "user", subjectId: userId, scopeType: "user", scopeId: userId, appSlugs: input.appSlugs, expiresAt: effectiveExpiry.toISOString() });
      const accessCode = randomBytes(32).toString("base64url");
      const id = randomUUID();
      db.prepare(`INSERT INTO access_authorizations (id,user_id,secret_hash,status,expires_at,last_used_at,created_by_user_id,created_at,updated_at,license_id,is_permanent)
        VALUES (?,?,?,'active',?,NULL,'user_owner_rogerio',?,?,?,?)`).run(id,userId,createHash("sha256").update(accessCode).digest("hex"),effectiveExpiry.toISOString(),now,now,license.id,permanent?1:0);
      for (const previous of activePermanent) {
        const linked = db.prepare("SELECT license_id AS licenseId FROM access_authorizations WHERE id=?").get(previous.id);
        db.prepare("UPDATE access_authorizations SET status='revoked',updated_at=? WHERE id=?").run(now,previous.id);
        if (linked?.licenseId) {
          db.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE id=?").run(now,linked.licenseId);
          db.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").run(now,linked.licenseId);
        }
      }
      audit(db,{ actorUserId:"user_owner_rogerio",eventType:"access_authorized",decision:"allowed",reason:"owner_action",resourceType:"access_authorization",resourceId:id });
      return { id,userId,displayName,email,appSlugs:input.appSlugs,expiresAt:permanent?null:effectiveExpiry.toISOString(),isPermanent:permanent,accessCode };
    },
    resolveAccessCode(code) {
      const hash = createHash("sha256").update(String(code || "").trim()).digest("hex");
      const item = db.prepare(`SELECT aa.id,aa.user_id AS userId,u.status AS userStatus FROM access_authorizations aa JOIN users u ON u.id=aa.user_id WHERE aa.secret_hash=? AND aa.status='active' AND (aa.is_permanent=1 OR aa.expires_at>?)`).get(hash,new Date().toISOString());
      if (!item || item.userStatus !== "active") throw new Error("invalid_or_expired_access");
      const now = new Date().toISOString();
      db.prepare("UPDATE access_authorizations SET last_used_at=?,updated_at=? WHERE id=?").run(now,now,item.id);
      return item;
    },
    revokeAccessAuthorization(id) {
      const item = db.prepare("SELECT license_id AS licenseId FROM access_authorizations WHERE id=?").get(id);
      if (!item) throw new Error("access_authorization_not_found");
      const now = new Date().toISOString();
      db.prepare("UPDATE access_authorizations SET status='revoked',updated_at=? WHERE id=?").run(now,id);
      if (item.licenseId) {
        db.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE id=?").run(now,item.licenseId);
        db.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").run(now,item.licenseId);
      }
      audit(db,{ actorUserId:"user_owner_rogerio",eventType:"access_revoked",decision:"allowed",reason:"owner_action",resourceType:"access_authorization",resourceId:id });
      return { id,status:"revoked" };
    },
    updateAccessAuthorization(id,input){const item=db.prepare("SELECT license_id AS licenseId FROM access_authorizations WHERE id=? AND status='active'").get(id);if(!item)throw new Error("active_access_not_found");const expiresAt=new Date(input.expiresAt||"");if(Number.isNaN(expiresAt.getTime())||expiresAt<=new Date())throw new Error("invalid_expiration");replaceEntitlements(db,item.licenseId,input.appSlugs);const now=new Date().toISOString();db.prepare("UPDATE access_authorizations SET expires_at=?,updated_at=? WHERE id=?").run(expiresAt.toISOString(),now,id);db.prepare("UPDATE licenses SET expires_at=?,updated_at=? WHERE id=?").run(expiresAt.toISOString(),now,item.licenseId);audit(db,{actorUserId:"user_owner_rogerio",eventType:"access_updated",decision:"allowed",reason:"owner_action",resourceType:"access_authorization",resourceId:id});return{id,status:"active",expiresAt:expiresAt.toISOString()};},
    auditEvents(limit = 50) {
      return db.prepare(`SELECT id, occurred_at AS occurredAt, event_type AS eventType, decision,
        reason, resource_type AS resourceType, resource_id AS resourceId, request_id AS requestId
        FROM audit_events ORDER BY occurred_at DESC LIMIT ?`).all(Math.min(Number(limit) || 50, 200));
    },
    recordPortalSession({ userId, grantId, expiresAt }) {
      audit(db, {
        actorUserId: userId,
        eventType: "portal_session_issued",
        decision: "allowed",
        reason: "short_lived_grant",
        resourceType: "portal_session",
        resourceId: grantId,
        metadata: { audience: "classatrium", expiresAt }
      });
    },
    issueInstitutionLicense(input) {
      const institution = db.prepare("SELECT id FROM institutions WHERE id = ? AND status = 'active'").get(input.institutionId);
      if (!institution) throw new Error("institution_not_found");
      return issueLicense(db, {
        subjectType: "institution", subjectId: input.institutionId,
        scopeType: "institution", scopeId: input.institutionId,
        appSlugs: input.appSlugs, expiresAt: input.expiresAt
      });
    },
    issueUserLicense(input) {
      const user = db.prepare("SELECT id FROM users WHERE id = ? AND status = 'active'").get(input.userId);
      if (!user) throw new Error("user_not_found_or_inactive");
      return issueLicense(db, {
        subjectType: "user", subjectId: input.userId,
        scopeType: "user", scopeId: input.userId,
        appSlugs: input.appSlugs, expiresAt: input.expiresAt
      });
    },
    issueCampusLicense(input){const campus=db.prepare("SELECT id FROM campuses WHERE id=? AND status='active'").get(input.campusId);if(!campus)throw new Error("campus_not_found");return issueLicense(db,{subjectType:"campus",subjectId:input.campusId,scopeType:"campus",scopeId:input.campusId,appSlugs:input.appSlugs,expiresAt:input.expiresAt});},
    revokeLicense(id) {
      const now=new Date().toISOString();
      const result=db.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE id=? AND status='active'").run(now,id);
      if(!result.changes) throw new Error("active_license_not_found");
      db.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").run(now,id);
      audit(db,{actorUserId:"user_owner_rogerio",eventType:"license_revoked",decision:"allowed",reason:"owner_action",resourceType:"license",resourceId:id});
      return {id,status:"revoked"};
    },
    updateLicense(id,input){const item=db.prepare("SELECT id FROM licenses WHERE id=? AND status='active'").get(id);if(!item)throw new Error("active_license_not_found");const expiresAt=new Date(input.expiresAt||"");if(Number.isNaN(expiresAt.getTime())||expiresAt<=new Date())throw new Error("invalid_expiration");replaceEntitlements(db,id,input.appSlugs);const now=new Date().toISOString();db.prepare("UPDATE licenses SET expires_at=?,updated_at=? WHERE id=?").run(expiresAt.toISOString(),now,id);audit(db,{actorUserId:"user_owner_rogerio",eventType:"license_updated",decision:"allowed",reason:"owner_action",resourceType:"license",resourceId:id});return{id,status:"active",expiresAt:expiresAt.toISOString()};},
    createInvitation(input) {
      const email = String(input.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_email");
      const role=normalizeRole(input.role);
      if (!role) throw new Error("invalid_role");
      const institution = db.prepare("SELECT id FROM institutions WHERE id = ? AND status = 'active'").get(input.institutionId);
      if (!institution) throw new Error("institution_not_found");
      if (input.campusId) {
        const campus = db.prepare("SELECT id FROM campuses WHERE id = ? AND institution_id = ? AND status = 'active'").get(input.campusId, input.institutionId);
        if (!campus) throw new Error("campus_not_found");
      }
      const expiresAt = new Date(input.expiresAt);
      if (Number.isNaN(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("invalid_expiration");
      const rawToken = randomBytes(24).toString("base64url");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const id = randomUUID();
      const now = new Date().toISOString();
      db.prepare(`INSERT INTO invitations
        (id, email_normalized, institution_id, campus_id, intended_role, token_hash,
         status, expires_at, invited_by_user_id, accepted_by_user_id, created_at, accepted_at)
        VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, 'user_owner_rogerio', NULL, ?, NULL)`)
        .run(id, email, input.institutionId, input.campusId || null, role, tokenHash, expiresAt.toISOString(), now);
      audit(db, {
        actorUserId: "user_owner_rogerio", eventType: "invitation_created", decision: "allowed",
        reason: "owner_action", resourceType: "invitation", resourceId: id,
        metadata: { role, institutionId: input.institutionId }
      });
      return { id, email, role, status: "pending", expiresAt: expiresAt.toISOString(), inviteCode: rawToken };
    },
    revokeInvitation(id) {
      const result = db.prepare("UPDATE invitations SET status = 'revoked' WHERE id = ? AND status = 'pending'").run(id);
      if (!result.changes) throw new Error("pending_invitation_not_found");
      audit(db, {
        actorUserId: "user_owner_rogerio", eventType: "invitation_revoked", decision: "allowed",
        reason: "owner_action", resourceType: "invitation", resourceId: id
      });
      return { id, status: "revoked" };
    },
    acceptInvitation(input) {
      const rawToken = String(input.code || "").trim();
      const displayName = String(input.displayName || "").trim();
      if (rawToken.length < 20) throw new Error("invalid_invitation_code");
      if (displayName.length < 2 || displayName.length > 120) throw new Error("invalid_display_name");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const invitation = db.prepare(`SELECT * FROM invitations WHERE token_hash = ?`).get(tokenHash);
      if (!invitation) throw new Error("invalid_invitation_code");
      if (invitation.status !== "pending") throw new Error("invitation_already_used");
      const now = new Date();
      if (new Date(invitation.expires_at) <= now) {
        db.prepare("UPDATE invitations SET status = 'expired' WHERE id = ?").run(invitation.id);
        audit(db, {
          eventType: "invitation_accept_denied", decision: "denied", reason: "invitation_expired",
          resourceType: "invitation", resourceId: invitation.id,
          institutionId: invitation.institution_id, campusId: invitation.campus_id
        });
        throw new Error("invitation_expired");
      }

      db.exec("BEGIN");
      try {
        let user = db.prepare("SELECT id, status FROM users WHERE primary_email_normalized = ?").get(invitation.email_normalized);
        if (user && !["active", "invited"].includes(user.status)) throw new Error("existing_user_inactive");
        const userId = user?.id || randomUUID();
        const timestamp = now.toISOString();
        if (!user) {
          db.prepare(`INSERT INTO users
            (id, display_name, primary_email_normalized, status, is_owner, created_at, updated_at)
            VALUES (?, ?, ?, 'active', 0, ?, ?)`)
            .run(userId, displayName, invitation.email_normalized, timestamp, timestamp);
        } else {
          db.prepare("UPDATE users SET display_name = ?, status = 'active', updated_at = ? WHERE id = ?")
            .run(displayName, timestamp, userId);
        }
        const membership = db.prepare(`SELECT id FROM memberships
          WHERE user_id = ? AND institution_id = ? AND role = ? AND status = 'active'`)
          .get(userId, invitation.institution_id, invitation.intended_role);
        if (!membership) {
          db.prepare(`INSERT INTO memberships
            (id, user_id, institution_id, campus_id, role, status, starts_at, ends_at, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'active', ?, NULL, ?, ?)`)
            .run(randomUUID(), userId, invitation.institution_id, invitation.campus_id, invitation.intended_role, timestamp, timestamp, timestamp);
        }
        db.prepare(`UPDATE invitations SET status = 'accepted', accepted_by_user_id = ?, accepted_at = ?
          WHERE id = ? AND status = 'pending'`).run(userId, timestamp, invitation.id);
        audit(db, {
          actorUserId: userId, eventType: "invitation_accepted", decision: "allowed",
          reason: "valid_single_use_code", resourceType: "invitation", resourceId: invitation.id,
          institutionId: invitation.institution_id, campusId: invitation.campus_id,
          metadata: { role: invitation.intended_role }
        });
        db.exec("COMMIT");
        return {
          userId, displayName, email: invitation.email_normalized,
          role: invitation.intended_role, institutionId: invitation.institution_id, status: "active"
        };
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    }
  };
}

function issueLicense(db, input) {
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
          VALUES (?, ?, ?, ?, 'active', ?, ?, NULL, '1.0', '1.0', ?, ?, ?)`)
          .run(id, publicId, input.subjectType, input.subjectId, now, expiresAt.toISOString(), "user_owner_rogerio", now, now);
        for (const app of rows) {
          db.prepare(`INSERT INTO entitlements
            (id, license_id, application_id, scope_type, scope_id, status, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`)
            .run(randomUUID(), id, app.id, input.scopeType, input.scopeId, now, now);
        }
        audit(db, {
          actorUserId: "user_owner_rogerio", eventType: "license_issued", decision: "allowed",
          reason: "owner_action", resourceType: "license", resourceId: id,
          metadata: { publicLicenseId: publicId, applications: apps, subjectType: input.subjectType }
        });
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
      return { id, publicLicenseId: publicId, subjectType: input.subjectType, subjectId: input.subjectId, status: "active", expiresAt: expiresAt.toISOString() };
}

function importMembers(db,input){const members=Array.isArray(input.members)?input.members:[];if(!members.length||members.length>5000)throw new Error("invalid_members_list");let created=0,updated=0,rejected=0;const now=new Date().toISOString();for(const entry of members){const email=String(entry.email||"").trim().toLowerCase(),name=String(entry.name||email.split("@")[0]||"").trim(),role=normalizeRole(entry.role||"professor");if(!/^\S+@\S+\.\S+$/.test(email)||name.length<2||!role){rejected++;continue;}let user=db.prepare("SELECT id FROM users WHERE primary_email_normalized=?").get(email);const userId=user?.id||randomUUID();if(!user){db.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").run(userId,name,email,now,now);created++;}else{db.prepare("UPDATE users SET display_name=?,status='active',updated_at=? WHERE id=? AND is_owner=0").run(name,now,userId);updated++;}if(!db.prepare("SELECT id FROM memberships WHERE user_id=? AND institution_id=? AND campus_id IS ? AND role=? AND status='active'").get(userId,input.institutionId,input.campusId||null,role))db.prepare("INSERT INTO memberships (id,user_id,institution_id,campus_id,role,status,starts_at,ends_at,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,NULL,?,?)").run(randomUUID(),userId,input.institutionId,input.campusId||null,role,now,now,now);}audit(db,{actorUserId:"user_owner_rogerio",eventType:input.eventType,decision:"allowed",reason:"owner_action",resourceType:input.resourceType,resourceId:input.resourceId,metadata:{total:members.length,created,updated,rejected}});return{institutionId:input.institutionId,campusId:input.campusId||null,total:members.length,created,updated,rejected};}

function replaceEntitlements(db,licenseId,appSlugs){const apps=[...new Set(appSlugs||[])];if(!apps.length)throw new Error("applications_required");const rows=apps.map((slug)=>db.prepare("SELECT id FROM applications WHERE slug=? AND status IN ('active','pilot')").get(slug));if(rows.some((row)=>!row))throw new Error("application_not_found");const license=db.prepare("SELECT subject_type AS subjectType,subject_id AS subjectId FROM licenses WHERE id=?").get(licenseId);if(!license)throw new Error("license_not_found");const now=new Date().toISOString();db.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").run(now,licenseId);for(const app of rows)db.prepare("INSERT INTO entitlements (id,license_id,application_id,scope_type,scope_id,status,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,?)").run(randomUUID(),licenseId,app.id,license.subjectType,license.subjectId,now,now);}

function count(db, table, where) {
  return db.prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE ${where}`).get().total;
}

function hashExternalSubject(provider, issuer, subject) {
  return createHash("sha256").update(`${provider}\u0000${issuer}\u0000${subject}`).digest("hex");
}

function slugify(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

function normalizeDomain(value){return String(value||"").trim().toLowerCase().replace(/^@/,"").replace(/^https?:\/\//,"").replace(/\/.*$/,"");}

function normalizeStatus(value){return value==="suspended"?"suspended":"active";}

function normalizeRole(value){return ({professor:"teacher",teacher:"teacher",estudante:"student",student:"student",gestor_campus:"campus_manager",campus_manager:"campus_manager",gestor_instituicao:"institution_admin",institution_admin:"institution_admin",auditor:"auditor"})[String(value||"").trim().toLowerCase()]||null;}

function audit(db, event) {
  db.prepare(`INSERT INTO audit_events
    (id, occurred_at, actor_user_id, actor_subject_hash, institution_id, campus_id,
     application_id, event_type, decision, reason, resource_type, resource_id, request_id, metadata_json)
    VALUES (?, ?, ?, NULL, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?)`)
    .run(randomUUID(), new Date().toISOString(), event.actorUserId || null,
      event.institutionId || null, event.campusId || null, event.eventType,
      event.decision || null, event.reason || null, event.resourceType || null,
      event.resourceId || null, event.requestId || null, JSON.stringify(event.metadata || {}));
}
