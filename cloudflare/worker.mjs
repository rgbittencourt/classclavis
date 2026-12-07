import { resolveApplicationVersions } from "../app/application-versions.mjs";

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const APPLICATION_CAPABILITIES = Object.freeze({
  classatrium: ["portal.read"],
  classnotlibro: ["app.launch", "notebook.enable"],
  classauthor: ["app.launch"], classatelier: ["app.launch"], classacervo: ["app.launch"],
  classpuente: ["app.launch", "activity.configure"], classsaga: ["app.launch", "notebook.analytics.read"],
  classgradus: ["app.launch", "notebook.evidence.read"], classelenchos: ["app.launch"],
  classtilpass: ["app.launch"], classclavis: ["app.launch"]
});
const RETENTION_POLICIES = Object.freeze([
  { key: "auditEvents", label: "Eventos de auditoria", status: "approved", retention: "18 months", cutoff: (now) => subtractUtcMonths(now, 18), sql: "SELECT COUNT(*) value FROM audit_events WHERE occurred_at < ?" },
  { key: "ownerLoginChallenges", label: "Desafios de login encerrados", status: "approved", retention: "30 days", cutoff: (now) => subtractUtcDays(now, 30), sql: "SELECT COUNT(*) value FROM owner_login_challenges WHERE COALESCE(used_at,expires_at,created_at) < ?" },
  { key: "ownerSessions", label: "Sessões administrativas encerradas", status: "approved", retention: "90 days", cutoff: (now) => subtractUtcDays(now, 90), sql: "SELECT COUNT(*) value FROM owner_sessions WHERE COALESCE(revoked_at,expires_at,created_at) < ?" },
  { key: "invitations", label: "Convites encerrados", status: "approved", retention: "180 days", cutoff: (now) => subtractUtcDays(now, 180), sql: "SELECT COUNT(*) value FROM invitations WHERE COALESCE(accepted_at,expires_at,created_at) < ?" },
  { key: "accessAuthorizations", label: "Autorizações de acesso encerradas", status: "approved", retention: "180 days", cutoff: (now) => subtractUtcDays(now, 180), sql: "SELECT COUNT(*) value FROM access_authorizations WHERE CASE WHEN status='active' THEN expires_at ELSE updated_at END < ?" },
  { key: "activityAuthorizations", label: "Autorizações de atividade encerradas", status: "approved", retention: "180 days", cutoff: (now) => subtractUtcDays(now, 180), sql: "SELECT COUNT(*) value FROM activity_authorizations WHERE COALESCE(revoked_at,expires_at,created_at) < ?" },
  { key: "revokedLicenses", label: "Licenças revogadas", status: "approved", retention: "180 days", cutoff: (now) => subtractUtcDays(now, 180), sql: "SELECT COUNT(*) value FROM licenses WHERE status = 'revoked' AND updated_at < ? AND id <> 'lic_owner_homologation'" },
  { key: "emailDeliveryIdentifiers", label: "Identificadores de entrega de e-mail", status: "approved", retention: "180 days", cutoff: (now) => subtractUtcDays(now, 180), sql: "SELECT ((SELECT COUNT(*) FROM owner_login_challenges WHERE email_provider_message_id IS NOT NULL AND email_sent_at < ?) + (SELECT COUNT(*) FROM access_authorizations WHERE email_provider_message_id IS NOT NULL AND email_sent_at < ?)) value", bindings: 2 }
]);

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (error) {
      return json({ error: "internal_error", message: error.message }, 500);
    }
  }
};

export async function route(request, env) {
  const url = new URL(request.url);
  const cors = corsHeaders(request, env.ALLOWED_ORIGINS || "");
  const ownerAuthorized = await isOwnerAuthorized(request, env);
  if (request.method === "OPTIONS") return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
  if (url.pathname === "/api/v1/health") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    return json({ status: "ok", version: "0.40.0", mode: "cloudflare-homologation", signingKeyMode: "configured", signingKeyId: keys.keyId, emailDeliveryMode: env.RESEND_API_KEY ? "configured" : "pending_configuration", ownerAuthenticationMode: "email_code", resourceAuthorizationMode: "enforce", launchGatewayMode: "cross-application-session", applicationVersionMode: "automatic-five-minute-cache", retentionMode: "manual-stage-1" }, 200, cors);
  }
  if (url.pathname === "/api/v1/jwks" && request.method === "GET") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    return json({ keys: [keys.publicJwk] }, 200, cors);
  }
  if (url.pathname === "/api/v1/sessions/owner/request" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    try { return json(await requestOwnerLogin(env, body), 202, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/sessions/owner" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    try { return json(await verifyOwnerLogin(env, body), 201, cors); }
    catch (error) { return json({ error: error.message }, 401, cors); }
  }
  if (url.pathname === "/api/v1/sessions/owner/revoke" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const now = new Date().toISOString();
    await env.DB.prepare("UPDATE owner_sessions SET status='revoked',revoked_at=?,last_used_at=? WHERE secret_hash=? AND status='active'").bind(now, now, await sha256Hex(bearer(request))).run();
    await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "owner_session_revoked", decision: "allowed", reason: "owner_logout", resourceType: "owner_session", resourceId: null });
    return json({ status: "revoked" }, 200, cors);
  }
  if (url.pathname === "/api/v1/sessions/portal" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    return json(await issuePortalSession(env, "user_owner_rogerio"), 201, cors);
  }
  if (url.pathname === "/api/v1/sessions/user" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    const accessCode = String(body.accessCode || "").trim();
    if (accessCode.length < 20) return json({ error: "invalid_access_code" }, 401, cors);
    const secretHash = await sha256Hex(accessCode);
    const now = new Date().toISOString();
    const authorization = await env.DB.prepare(`SELECT aa.id,aa.user_id userId,u.status userStatus
      FROM access_authorizations aa JOIN users u ON u.id=aa.user_id
      WHERE aa.secret_hash=? AND aa.status='active' AND (aa.is_permanent=1 OR aa.expires_at>?)`).bind(secretHash, now).first();
    if (!authorization || authorization.userStatus !== "active") {
      await audit(env.DB, { actorUserId: null, eventType: "user_session_denied", decision: "denied", reason: "invalid_or_expired_access", resourceType: "access_authorization", resourceId: null });
      return json({ error: "invalid_or_expired_access" }, 401, cors);
    }
    await env.DB.prepare("UPDATE access_authorizations SET last_used_at=?,updated_at=? WHERE id=?").bind(now, now, authorization.id).run();
    return json(await issuePortalSession(env, authorization.userId), 201, cors);
  }
  if (url.pathname === "/api/v1/invitations/accept" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    try { return json(await acceptInvitation(env, body), 200, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/me/apps" && request.method === "GET") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const session = await verifyPortalGrant(bearer(request), keys.publicKey, keys.keyId);
    if (!session) return json({ error: "invalid_portal_session" }, 401, cors);
    const portal = await portalForUser(env.DB, session.userId);
    portal.applications = await resolveApplicationVersions(portal.applications, {
      fetchFn: env.APPLICATION_VERSION_FETCH || globalThis.fetch
    });
    portal.versionsUpdatedAt = new Date().toISOString();
    return json(portal, 200, cors);
  }
  if (url.pathname === "/api/v1/authorizations/check" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const session = await verifyPortalGrant(bearer(request), keys.publicKey, keys.keyId);
    if (!session) return json({ error: "invalid_portal_session" }, 401, cors);
    try { return json(await issueApplicationGrant(env, session.userId, await request.json().catch(() => ({})), keys), 200, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/app-launches" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const session = await verifyPortalGrant(bearer(request), keys.publicKey, keys.keyId);
    if (!session) return json({ error: "invalid_portal_session" }, 401, cors);
    try { return json(await issueApplicationLaunch(env, session.userId, await request.json().catch(() => ({})), keys), 200, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/application-launches" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const source = await verifyApplicationSession(bearer(request), keys.publicKey, keys.keyId);
    if (!source) return json({ error: "invalid_application_session" }, 401, cors);
    const portal = await portalForUser(env.DB, source.userId);
    if (!portal.applications.some((item) => item.slug === source.app)) return json({ error: "source_application_not_licensed" }, 403, cors);
    try { return json(await issueApplicationLaunch(env, source.userId, await request.json().catch(() => ({})), keys), 200, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/sessions/owner/from-application-grant" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const payload = await verifySignedGrant(bearer(request), keys.publicKey, keys.keyId);
    const capabilities = Array.isArray(payload?.scope) ? payload.scope : [];
    if (!payload?.sub || payload.aud !== "classclavis" || payload.kind || !capabilities.includes("app.launch")) return json({ error: "invalid_classclavis_grant" }, 401, cors);
    const owner = await env.DB.prepare("SELECT id,status,is_owner isOwner FROM users WHERE id=?").bind(payload.sub).first();
    if (!owner || owner.status !== "active" || !owner.isOwner) return json({ error: "owner_access_required" }, 403, cors);
    const now = new Date();
    const accessToken = randomSecret();
    const sessionId = crypto.randomUUID();
    const expiresAt = permanentOwnerExpiry();
    await env.DB.prepare("INSERT INTO owner_sessions (id,owner_user_id,secret_hash,status,created_at,expires_at,last_used_at,revoked_at) VALUES (?,?,?,'active',?,?,?,NULL)").bind(sessionId, owner.id, await sha256Hex(accessToken), now.toISOString(), expiresAt, now.toISOString()).run();
    await audit(env.DB, { actorUserId: owner.id, eventType: "owner_session_issued", decision: "allowed", reason: "classatrium_application_grant", resourceType: "owner_session", resourceId: sessionId });
    return json({ accessToken, tokenType: "Bearer", expiresAt, permanent: true, owner: { id: owner.id, name: "Prof. Rogério Bittencourt" } }, 201, cors);
  }
  if (url.pathname === "/api/v1/application-grants/verify" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const payload = await verifySignedGrant(bearer(request), keys.publicKey, keys.keyId);
    const app = String(payload?.aud || "").trim().toLowerCase();
    const capabilities = Array.isArray(payload?.scope) ? payload.scope.filter((item) => (APPLICATION_CAPABILITIES[app] || []).includes(item)) : [];
    if (!payload?.sub || !APPLICATION_CAPABILITIES[app] || !capabilities.length) return json({ valid: false, error: "invalid_application_grant" }, 401, cors);
    const portal = await portalForUser(env.DB, payload.sub);
    if (!portal.applications.some((item) => item.slug === app)) return json({ valid: false, error: "application_not_licensed" }, 403, cors);
    await audit(env.DB, { actorUserId: payload.sub, eventType: "application_grant_verified", decision: "allowed", reason: "active_application_license", resourceType: app, resourceId: payload.jti || null });
    return json({ valid: true, app, capabilities, expiresAt: payload.exp || null }, 200, cors);
  }
  if (url.pathname === "/api/v1/application-sessions" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const payload = await verifySignedGrant(bearer(request), keys.publicKey, keys.keyId);
    const app = String(payload?.aud || "").trim().toLowerCase();
    const capabilities = Array.isArray(payload?.scope) ? payload.scope.filter((item) => (APPLICATION_CAPABILITIES[app] || []).includes(item)) : [];
    if (!payload?.sub || payload.kind || !APPLICATION_CAPABILITIES[app] || !capabilities.length) return json({ error: "invalid_application_grant" }, 401, cors);
    const portal = await portalForUser(env.DB, payload.sub);
    if (!portal.applications.some((item) => item.slug === app)) return json({ error: "application_not_licensed" }, 403, cors);
    const issuedAt = new Date();
    const owner = await env.DB.prepare("SELECT is_owner isOwner FROM users WHERE id=? AND status='active'").bind(payload.sub).first();
    const permanent = Boolean(owner?.isOwner);
    const expiresAt = permanent ? new Date(permanentOwnerExpiry()) : new Date(issuedAt.getTime() + 8 * 60 * 60 * 1000);
    const sessionId = crypto.randomUUID();
    const sessionToken = await signGrant({ sub: payload.sub, aud: app, scope: capabilities, kind: "application_session", jti: sessionId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString() }, keys.privateKey, keys.keyId);
    await audit(env.DB, { actorUserId: payload.sub, eventType: "application_session_issued", decision: "allowed", reason: "active_application_license", resourceType: app, resourceId: sessionId });
    return json({ app, capabilities, sessionToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString(), permanent }, 201, cors);
  }
  if (url.pathname === "/api/v1/application-sessions/verify" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const payload = await verifySignedGrant(bearer(request), keys.publicKey, keys.keyId);
    const app = String(payload?.aud || "").trim().toLowerCase();
    const capabilities = Array.isArray(payload?.scope) ? payload.scope.filter((item) => (APPLICATION_CAPABILITIES[app] || []).includes(item)) : [];
    if (!payload?.sub || payload.kind !== "application_session" || !APPLICATION_CAPABILITIES[app] || !capabilities.length) return json({ valid: false, error: "invalid_application_session" }, 401, cors);
    const portal = await portalForUser(env.DB, payload.sub);
    if (!portal.applications.some((item) => item.slug === app)) return json({ valid: false, error: "application_not_licensed" }, 403, cors);
    await audit(env.DB, { actorUserId: payload.sub, eventType: "application_session_verified", decision: "allowed", reason: "active_application_license", resourceType: app, resourceId: payload.jti || null });
    return json({ valid: true, app, capabilities, expiresAt: payload.exp || null }, 200, cors);
  }
  if (url.pathname === "/api/v1/activity-authorizations" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const session = await verifyApplicationGrant(bearer(request), keys.publicKey, keys.keyId, "classpuente", "activity.configure");
    if (!session) return json({ error: "invalid_classpuente_grant" }, 401, cors);
    try {
      const authorization = await issueActivityAuthorization(env, session.userId, await request.json().catch(() => ({})), keys);
      return json(authorization, authorization.reused ? 200 : 201, cors);
    }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/activity-authorizations/verify" && request.method === "POST") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const body = await request.json().catch(() => ({}));
    try { return json(await verifyActivityAuthorization(env, body, keys), 200, cors); }
    catch (error) {
      await audit(env.DB, { actorUserId: null, eventType: "activity_authorization_denied", decision: "denied", reason: error.message, resourceType: "classnotlibro", resourceId: String(body.resourceId || "") || null });
      return json({ allowed: false, reason: error.message }, 200, cors);
    }
  }
  if (url.pathname.startsWith("/api/v1/") && request.method === "GET") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    if (url.pathname === "/api/v1/me") return json({ id: "user_owner_rogerio", name: "Prof. Rogério Bittencourt", email: "rogerio.bittencourt@ifsc.edu.br", role: "owner", globalAccess: true }, 200, cors);
    if (url.pathname === "/api/v1/dashboard") return json(await ownerDashboard(env.DB), 200, cors);
    if (url.pathname === "/api/v1/retention/report") return json(await retentionReport(env.DB), 200, cors);
    if (url.pathname === "/api/v1/institutions") return json((await env.DB.prepare(`SELECT i.id,i.name,i.slug,i.status,(SELECT COUNT(*) FROM campuses c WHERE c.institution_id=i.id AND c.status<>'archived') campuses,(SELECT COUNT(DISTINCT u.id) FROM users u JOIN institution_domains dx ON dx.institution_id=i.id AND dx.status='active' WHERE u.status='active' AND u.is_owner=0 AND lower(u.primary_email_normalized) LIKE '%@' || lower(dx.domain)) members,(SELECT GROUP_CONCAT(domain,', ') FROM institution_domains d WHERE d.institution_id=i.id AND d.status='active') domains FROM institutions i WHERE i.status<>'archived' ORDER BY i.name`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/campuses") return json((await env.DB.prepare(`SELECT c.id,c.institution_id institutionId,c.slug,c.name,c.status,i.name institutionName,(SELECT COUNT(*) FROM memberships m WHERE m.campus_id=c.id AND m.status='active') members FROM campuses c JOIN institutions i ON i.id=c.institution_id WHERE c.status<>'archived' AND i.status<>'archived' ORDER BY i.name,c.name`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/applications") return json((await env.DB.prepare(`SELECT a.id,a.slug,a.name,a.version,a.description,a.capabilities_json capabilitiesJson,a.icon_url iconUrl,a.manual_url manualUrl,a.status,a.launch_url launchUrl,(SELECT COUNT(*) FROM entitlements e WHERE e.application_id=a.id AND e.status='active') grants FROM applications a ORDER BY a.name`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/users") return json((await env.DB.prepare(`SELECT u.id,u.display_name displayName,u.primary_email_normalized email,u.status,u.is_owner isOwner,m.role,m.institution_id institutionId,i.name institutionName,c.name campusName FROM users u LEFT JOIN memberships m ON m.user_id=u.id AND m.status='active' LEFT JOIN institutions i ON i.id=m.institution_id LEFT JOIN campuses c ON c.id=m.campus_id WHERE u.status<>'revoked' ORDER BY u.is_owner DESC,u.display_name`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/licenses") return json((await env.DB.prepare(`SELECT l.id,l.public_license_id publicLicenseId,l.subject_type subjectType,l.subject_id subjectId,l.status,l.expires_at expiresAt,COUNT(CASE WHEN e.status='active' THEN 1 END) entitlements,GROUP_CONCAT(DISTINCT CASE WHEN e.status='active' THEN a.slug END) applicationSlugs,CASE WHEN l.subject_type='institution' THEN i.name WHEN l.subject_type='campus' THEN c.name WHEN l.subject_type='user' THEN COALESCE(u.display_name,u.primary_email_normalized) ELSE l.subject_id END subjectName FROM licenses l LEFT JOIN entitlements e ON e.license_id=l.id LEFT JOIN applications a ON a.id=e.application_id LEFT JOIN institutions i ON l.subject_type='institution' AND i.id=l.subject_id LEFT JOIN campuses c ON l.subject_type='campus' AND c.id=l.subject_id LEFT JOIN users u ON l.subject_type='user' AND u.id=l.subject_id WHERE l.id<>'lic_owner_homologation' GROUP BY l.id ORDER BY l.created_at DESC`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/access-authorizations") return json((await env.DB.prepare(`SELECT aa.id,aa.user_id userId,u.display_name displayName,u.primary_email_normalized email,aa.delivery_email_normalized deliveryEmail,aa.email_delivery_status emailDeliveryStatus,aa.email_sent_at emailSentAt,aa.status,aa.expires_at expiresAt,aa.is_permanent isPermanent,aa.last_used_at lastUsedAt,GROUP_CONCAT(DISTINCT CASE WHEN e.status='active' THEN a.name END) applications,GROUP_CONCAT(DISTINCT CASE WHEN e.status='active' THEN a.slug END) applicationSlugs FROM access_authorizations aa JOIN users u ON u.id=aa.user_id LEFT JOIN entitlements e ON e.license_id=aa.license_id LEFT JOIN applications a ON a.id=e.application_id GROUP BY aa.id ORDER BY aa.created_at DESC`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/audit-events") return json((await env.DB.prepare(`SELECT id,occurred_at occurredAt,event_type eventType,decision,reason,resource_type resourceType,resource_id resourceId FROM audit_events ORDER BY occurred_at DESC LIMIT 100`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/invitations") return json((await env.DB.prepare(`SELECT inv.id,inv.email_normalized email,inv.intended_role intendedRole,inv.status,inv.expires_at expiresAt,inv.created_at createdAt,i.name institutionName,c.name campusName FROM invitations inv LEFT JOIN institutions i ON i.id=inv.institution_id LEFT JOIN campuses c ON c.id=inv.campus_id ORDER BY inv.created_at DESC`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/identity-providers") return json((await env.DB.prepare("SELECT id,slug,name,protocol,issuer,status FROM identity_providers ORDER BY name").all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/external-identities") return json((await env.DB.prepare(`SELECT ei.id,ei.user_id userId,u.display_name displayName,ei.provider,ip.name providerName,substr(ei.subject_hash,1,12) subjectFingerprint,ei.last_seen_at lastSeenAt,ei.created_at createdAt FROM external_identities ei JOIN users u ON u.id=ei.user_id LEFT JOIN identity_providers ip ON ip.slug=ei.provider ORDER BY ei.created_at DESC`).all()).results || [], 200, cors);
  }
  if (url.pathname === "/api/v1/retention/purge" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const body = await request.json().catch(() => ({}));
    if (body.confirm !== "EXCLUIR_DESAFIOS_E_SESSOES_VENCIDOS") return json({ error: "explicit_confirmation_required" }, 400, cors);
    return json(await purgeExpiredAuthenticationRecords(env.DB), 200, cors);
  }
  if (url.pathname === "/api/v1/institutions" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await createInstitution(env, await request.json().catch(() => ({}))), 201, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/campuses" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await createCampus(env, await request.json().catch(() => ({}))), 201, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  const importCampusMembers = request.method === "POST" && url.pathname.match(/^\/api\/v1\/campuses\/([^/]+)\/members\/import$/);
  if (importCampusMembers) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await importMembers(env, decodeURIComponent(importCampusMembers[1]), await request.json().catch(() => ({}))), 200, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  const managedUpdate = request.method === "POST" && url.pathname.match(/^\/api\/v1\/(institutions|campuses|users|access-authorizations|licenses)\/([^/]+)\/update$/);
  if (managedUpdate) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await updateManagedResource(env, managedUpdate[1], decodeURIComponent(managedUpdate[2]), await request.json().catch(() => ({}))), 200, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  const managedDelete = request.method === "POST" && url.pathname.match(/^\/api\/v1\/(institutions|campuses|users)\/([^/]+)\/delete$/);
  if (managedDelete) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { const type=({institutions:"institution",campuses:"campus",users:"user"})[managedDelete[1]];return json(await deleteManagedResource(env,type,decodeURIComponent(managedDelete[2])),200,cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/licenses" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await createLicense(env, await request.json().catch(() => ({}))), 201, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/invitations" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await createInvitation(env, await request.json().catch(() => ({}))), 201, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/external-identities" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await linkExternalIdentity(env, await request.json().catch(() => ({}))), 201, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  if (url.pathname === "/api/v1/external-identities/resolve" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    try { return json(await resolveExternalIdentity(env, await request.json().catch(() => ({}))), 200, cors); }
    catch (error) { return json({ error: error.message }, 404, cors); }
  }
  if (url.pathname === "/api/v1/access-authorizations" && request.method === "POST") {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const body = await request.json().catch(() => ({}));
    try { return json(await createAccessAuthorization(env, body), 201, cors); }
    catch (error) { return json({ error: error.message }, 400, cors); }
  }
  const revokeAuthorization = request.method === "POST" && url.pathname.match(/^\/api\/v1\/access-authorizations\/([^/]+)\/revoke$/);
  if (revokeAuthorization) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const id = decodeURIComponent(revokeAuthorization[1]);
    const now = new Date().toISOString();
    const authorization = await env.DB.prepare("SELECT license_id licenseId FROM access_authorizations WHERE id=?").bind(id).first();
    await env.DB.prepare("UPDATE access_authorizations SET status='revoked',updated_at=? WHERE id=?").bind(now, id).run();
    if (authorization?.licenseId) {
      await env.DB.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE id=?").bind(now, authorization.licenseId).run();
      await env.DB.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").bind(now, authorization.licenseId).run();
    }
    await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "access_revoked", decision: "allowed", reason: "owner_action", resourceType: "access_authorization", resourceId: id });
    return json({ id, status: "revoked" }, 200, cors);
  }
  const revokeActivityAuthorization = request.method === "POST" && url.pathname.match(/^\/api\/v1\/activity-authorizations\/([^/]+)\/revoke$/);
  if (revokeActivityAuthorization) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const id = decodeURIComponent(revokeActivityAuthorization[1]);
    const authorization = await env.DB.prepare("SELECT id,application_slug app,resource_id resourceId FROM activity_authorizations WHERE id=? AND status='active'").bind(id).first();
    if (!authorization) return json({ error: "active_activity_authorization_not_found" }, 404, cors);
    const now = new Date().toISOString();
    await env.DB.prepare("UPDATE activity_authorizations SET status='revoked',revoked_at=? WHERE id=? AND status='active'").bind(now, id).run();
    await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "activity_authorization_revoked", decision: "allowed", reason: "owner_action", resourceType: authorization.app, resourceId: authorization.resourceId });
    return json({ id, status: "revoked", app: authorization.app, resourceId: authorization.resourceId }, 200, cors);
  }
  const revokeInvitation = request.method === "POST" && url.pathname.match(/^\/api\/v1\/invitations\/([^/]+)\/revoke$/);
  if (revokeInvitation) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const id = decodeURIComponent(revokeInvitation[1]);
    const result = await env.DB.prepare("UPDATE invitations SET status='revoked' WHERE id=? AND status='pending'").bind(id).run();
    if (!result.meta?.changes) return json({ error: "pending_invitation_not_found" }, 404, cors);
    await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "invitation_revoked", decision: "allowed", reason: "owner_action", resourceType: "invitation", resourceId: id });
    return json({ id, status: "revoked" }, 200, cors);
  }
  const revokeLicense = request.method === "POST" && url.pathname.match(/^\/api\/v1\/licenses\/([^/]+)\/revoke$/);
  if (revokeLicense) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const id = decodeURIComponent(revokeLicense[1]);
    const now = new Date().toISOString();
    const result = await env.DB.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE id=? AND status='active'").bind(now, id).run();
    if (!result.meta?.changes) return json({ error: "active_license_not_found" }, 404, cors);
    await env.DB.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").bind(now, id).run();
    await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "license_revoked", decision: "allowed", reason: "owner_action", resourceType: "license", resourceId: id });
    return json({ id, status: "revoked" }, 200, cors);
  }
  const unlinkIdentity = request.method === "POST" && url.pathname.match(/^\/api\/v1\/external-identities\/([^/]+)\/revoke$/);
  if (unlinkIdentity) {
    if (!ownerAuthorized) return json({ error: "unauthorized" }, 401, cors);
    const id=decodeURIComponent(unlinkIdentity[1]);
    const result=await env.DB.prepare("DELETE FROM external_identities WHERE id=?").bind(id).run();
    if(!result.meta?.changes) return json({error:"external_identity_not_found"},404,cors);
    await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:"external_identity_unlinked",decision:"allowed",reason:"owner_action",resourceType:"external_identity",resourceId:id});
    return json({id,status:"revoked"},200,cors);
  }
  return json({ error: "not_found" }, 404, cors);
}

async function createInstitution(env, body) {
  const name = String(body.name || "").trim();
  const slug = slugify(body.slug || name);
  const domains = [...new Set(String(body.domains || "").split(/[,;\s]+/).map((item) => normalizeDomain(item)).filter(Boolean))];
  if (name.length < 3 || !slug) throw new Error("invalid_institution");
  if (!domains.length) throw new Error("institution_domain_required");
  if (await env.DB.prepare("SELECT id FROM institutions WHERE slug=?").bind(slug).first()) throw new Error("institution_already_exists");
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare("INSERT INTO institutions (id,slug,name,status,created_at,updated_at) VALUES (?,?,?,'active',?,?)").bind(id, slug, name, now, now).run();
  for (const domain of domains) await env.DB.prepare("INSERT INTO institution_domains (id,institution_id,domain,status,created_at) VALUES (?,?,?,'active',?)").bind(crypto.randomUUID(),id,domain,now).run();
  await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "institution_created", decision: "allowed", reason: "owner_action", resourceType: "institution", resourceId: id });
  return { id, slug, name, status: "active", domains };
}

async function createCampus(env, body) {
  const institutionId=String(body.institutionId||""); const name=String(body.name||"").trim(); const slug=slugify(body.slug||name);
  if(!institutionId||!(await env.DB.prepare("SELECT id FROM institutions WHERE id=? AND status='active'").bind(institutionId).first())) throw new Error("institution_not_found");
  if(name.length<3||!slug) throw new Error("invalid_campus");
  if(await env.DB.prepare("SELECT id FROM campuses WHERE institution_id=? AND slug=?").bind(institutionId,slug).first()) throw new Error("campus_already_exists");
  const id=crypto.randomUUID(); const now=new Date().toISOString();
  await env.DB.prepare("INSERT INTO campuses (id,institution_id,slug,name,status,created_at,updated_at) VALUES (?,?,?,?,'active',?,?)").bind(id,institutionId,slug,name,now,now).run();
  await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:"campus_created",decision:"allowed",reason:"owner_action",resourceType:"campus",resourceId:id});
  return {id,institutionId,slug,name,status:"active"};
}

async function importMembers(env,campusId,body,institutionId=null){
  const campus=campusId?await env.DB.prepare("SELECT c.id,c.institution_id institutionId FROM campuses c WHERE c.id=? AND c.status='active'").bind(campusId).first():null;
  if(campusId&&!campus) throw new Error("campus_not_found");
  const resolvedInstitutionId=campus?.institutionId||institutionId;
  if(!resolvedInstitutionId||!(await env.DB.prepare("SELECT id FROM institutions WHERE id=? AND status='active'").bind(resolvedInstitutionId).first())) throw new Error("institution_not_found");
  const entries=Array.isArray(body.members)?body.members:[]; if(!entries.length||entries.length>1000) throw new Error("invalid_members_list");
  let created=0,updated=0,rejected=0; const now=new Date().toISOString();
  for(const entry of entries){
    const email=String(entry.email||"").trim().toLowerCase(); const name=String(entry.name||email.split("@")[0]||"").trim(); const role=normalizeRole(entry.role||"professor");
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||name.length<2||!role){rejected++;continue;}
    let user=await env.DB.prepare("SELECT id,status FROM users WHERE primary_email_normalized=?").bind(email).first(); const userId=user?.id||crypto.randomUUID();
    if(!user){await env.DB.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").bind(userId,name,email,now,now).run();created++;}
    else {await env.DB.prepare("UPDATE users SET display_name=?,status='active',updated_at=? WHERE id=?").bind(name,now,userId).run();updated++;}
    if(!(await env.DB.prepare("SELECT id FROM memberships WHERE user_id=? AND institution_id=? AND campus_id IS ? AND role=? AND status='active'").bind(userId,resolvedInstitutionId,campusId,role).first())) await env.DB.prepare("INSERT INTO memberships (id,user_id,institution_id,campus_id,role,status,starts_at,ends_at,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,NULL,?,?)").bind(crypto.randomUUID(),userId,resolvedInstitutionId,campusId,role,now,now,now).run();
  }
  await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:campusId?"campus_members_imported":"institution_members_imported",decision:"allowed",reason:"owner_action",resourceType:campusId?"campus":"institution",resourceId:campusId||resolvedInstitutionId});
  return {institutionId:resolvedInstitutionId,campusId,total:entries.length,created,updated,rejected};
}

async function deleteManagedResource(env,type,id){
  const now=new Date().toISOString();
  if(type==="institution"){
    if(!(await env.DB.prepare("SELECT id FROM institutions WHERE id=? AND status<>'archived'").bind(id).first()))throw new Error("institution_not_found");
    await env.DB.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id IN (SELECT id FROM licenses WHERE (subject_type='institution' AND subject_id=?) OR (subject_type='campus' AND subject_id IN (SELECT id FROM campuses WHERE institution_id=?)))").bind(now,id,id).run();
    await env.DB.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE (subject_type='institution' AND subject_id=?) OR (subject_type='campus' AND subject_id IN (SELECT id FROM campuses WHERE institution_id=?))").bind(now,id,id).run();
    await env.DB.prepare("UPDATE invitations SET status='revoked' WHERE institution_id=? AND status='pending'").bind(id).run();
    await env.DB.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE institution_id=? AND status='active'").bind(now,now,id).run();
    await env.DB.prepare("UPDATE institution_domains SET status='inactive' WHERE institution_id=?").bind(id).run();
    await env.DB.prepare("UPDATE campuses SET status='archived',updated_at=? WHERE institution_id=?").bind(now,id).run();
    await env.DB.prepare("UPDATE institutions SET status='archived',updated_at=? WHERE id=?").bind(now,id).run();
  }else if(type==="campus"){
    if(!(await env.DB.prepare("SELECT id FROM campuses WHERE id=? AND status<>'archived'").bind(id).first()))throw new Error("campus_not_found");
    await env.DB.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id IN (SELECT id FROM licenses WHERE subject_type='campus' AND subject_id=?)").bind(now,id).run();
    await env.DB.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE subject_type='campus' AND subject_id=?").bind(now,id).run();
    await env.DB.prepare("UPDATE invitations SET status='revoked' WHERE campus_id=? AND status='pending'").bind(id).run();
    await env.DB.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE campus_id=? AND status='active'").bind(now,now,id).run();
    await env.DB.prepare("UPDATE campuses SET status='archived',updated_at=? WHERE id=?").bind(now,id).run();
  }else if(type==="user"){
    const user=await env.DB.prepare("SELECT id,is_owner isOwner,primary_email_normalized email FROM users WHERE id=? AND status<>'revoked'").bind(id).first();if(!user)throw new Error("user_not_found");if(user.isOwner)throw new Error("owner_is_protected");
    await env.DB.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id IN (SELECT id FROM licenses WHERE subject_type='user' AND subject_id=? UNION SELECT license_id FROM access_authorizations WHERE user_id=? AND license_id IS NOT NULL)").bind(now,id,id).run();
    await env.DB.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE (subject_type='user' AND subject_id=?) OR id IN (SELECT license_id FROM access_authorizations WHERE user_id=? AND license_id IS NOT NULL)").bind(now,id,id).run();
    await env.DB.prepare("UPDATE access_authorizations SET status='revoked',updated_at=? WHERE user_id=?").bind(now,id).run();
    await env.DB.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE user_id=? AND status='active'").bind(now,now,id).run();
    await env.DB.prepare("UPDATE invitations SET status='revoked' WHERE email_normalized=? AND status='pending'").bind(user.email).run();
    await env.DB.prepare("DELETE FROM external_identities WHERE user_id=?").bind(id).run();
    await env.DB.prepare("UPDATE users SET display_name='Usuário excluído',primary_email_normalized=?,status='revoked',updated_at=? WHERE id=?").bind(`excluido+${id}@invalid.local`,now,id).run();
  }else throw new Error("unsupported_resource");
  await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:`${type}_deleted`,decision:"allowed",reason:"owner_action",resourceType:type,resourceId:id});
  return{id,status:"deleted"};
}

async function updateManagedResource(env,type,id,body){
  const now=new Date().toISOString();
  if(type==="institutions"){
    if(!(await env.DB.prepare("SELECT id FROM institutions WHERE id=?").bind(id).first()))throw new Error("institution_not_found");
    const name=String(body.name||"").trim(),status=normalizeStatus(body.status),domains=[...new Set(String(body.domains||"").split(/[,;\s]+/).map(normalizeDomain).filter(Boolean))];if(name.length<3)throw new Error("invalid_institution");if(!domains.length)throw new Error("institution_domain_required");
    await env.DB.prepare("UPDATE institutions SET name=?,status=?,updated_at=? WHERE id=?").bind(name,status,now,id).run();
    await env.DB.prepare("DELETE FROM institution_domains WHERE institution_id=?").bind(id).run();
    for(const domain of domains)await env.DB.prepare("INSERT INTO institution_domains (id,institution_id,domain,status,created_at) VALUES (?,?,?,'active',?)").bind(crypto.randomUUID(),id,domain,now).run();
    await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:"institution_updated",decision:"allowed",reason:"owner_action",resourceType:"institution",resourceId:id});return{id,name,status,domains};
  }
  if(type==="campuses"){
    if(!(await env.DB.prepare("SELECT id FROM campuses WHERE id=?").bind(id).first()))throw new Error("campus_not_found");
    const name=String(body.name||"").trim(),status=normalizeStatus(body.status);if(name.length<3)throw new Error("invalid_campus");
    await env.DB.prepare("UPDATE campuses SET name=?,status=?,updated_at=? WHERE id=?").bind(name,status,now,id).run();await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:"campus_updated",decision:"allowed",reason:"owner_action",resourceType:"campus",resourceId:id});return{id,name,status};
  }
  if(type==="users"){
    const current=await env.DB.prepare("SELECT id,is_owner isOwner FROM users WHERE id=?").bind(id).first();if(!current)throw new Error("user_not_found");if(current.isOwner)throw new Error("owner_is_protected");
    const displayName=String(body.displayName||"").trim(),email=String(body.email||"").trim().toLowerCase(),status=normalizeStatus(body.status),role=normalizeRole(body.role);if(displayName.length<2||!/^\S+@\S+\.\S+$/.test(email))throw new Error("invalid_user");if(!role)throw new Error("invalid_role");
    if(!(await env.DB.prepare("SELECT id FROM institutions WHERE id=?").bind(body.institutionId).first()))throw new Error("institution_not_found");if(body.campusId&&!(await env.DB.prepare("SELECT id FROM campuses WHERE id=? AND institution_id=?").bind(body.campusId,body.institutionId).first()))throw new Error("campus_not_found");
    await env.DB.prepare("UPDATE users SET display_name=?,primary_email_normalized=?,status=?,updated_at=? WHERE id=?").bind(displayName,email,status,now,id).run();if(status==="active"){await env.DB.prepare("UPDATE memberships SET status='revoked',ends_at=?,updated_at=? WHERE user_id=? AND status='active'").bind(now,now,id).run();await env.DB.prepare("INSERT INTO memberships (id,user_id,institution_id,campus_id,role,status,starts_at,ends_at,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,NULL,?,?)").bind(crypto.randomUUID(),id,body.institutionId,body.campusId||null,role,now,now,now).run();}await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:"user_updated",decision:"allowed",reason:"owner_action",resourceType:"user",resourceId:id});return{id,displayName,email,status,role};
  }
  if(type==="access-authorizations"){
    const item=await env.DB.prepare("SELECT license_id licenseId FROM access_authorizations WHERE id=? AND status='active'").bind(id).first();if(!item)throw new Error("active_access_not_found");const expiresAt=new Date(body.expiresAt||"");if(!Number.isFinite(expiresAt.getTime())||expiresAt<=new Date())throw new Error("invalid_expiration");await replaceRemoteEntitlements(env,item.licenseId,body.appSlugs);await env.DB.prepare("UPDATE access_authorizations SET expires_at=?,updated_at=? WHERE id=?").bind(expiresAt.toISOString(),now,id).run();await env.DB.prepare("UPDATE licenses SET expires_at=?,updated_at=? WHERE id=?").bind(expiresAt.toISOString(),now,item.licenseId).run();await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:"access_updated",decision:"allowed",reason:"owner_action",resourceType:"access_authorization",resourceId:id});return{id,status:"active",expiresAt:expiresAt.toISOString()};
  }
  if(type==="licenses"){
    if(!(await env.DB.prepare("SELECT id FROM licenses WHERE id=? AND status='active'").bind(id).first()))throw new Error("active_license_not_found");const expiresAt=new Date(body.expiresAt||"");if(!Number.isFinite(expiresAt.getTime())||expiresAt<=new Date())throw new Error("invalid_expiration");await replaceRemoteEntitlements(env,id,body.appSlugs);await env.DB.prepare("UPDATE licenses SET expires_at=?,updated_at=? WHERE id=?").bind(expiresAt.toISOString(),now,id).run();await audit(env.DB,{actorUserId:"user_owner_rogerio",eventType:"license_updated",decision:"allowed",reason:"owner_action",resourceType:"license",resourceId:id});return{id,status:"active",expiresAt:expiresAt.toISOString()};
  }
  throw new Error("unsupported_resource");
}

async function replaceRemoteEntitlements(env,licenseId,slugs){const apps=[...new Set(Array.isArray(slugs)?slugs:[])];if(!apps.length)throw new Error("applications_required");const license=await env.DB.prepare("SELECT subject_type subjectType,subject_id subjectId FROM licenses WHERE id=?").bind(licenseId).first();if(!license)throw new Error("license_not_found");const rows=[];for(const slug of apps){const app=await env.DB.prepare("SELECT id FROM applications WHERE slug=? AND status IN ('active','pilot')").bind(slug).first();if(!app)throw new Error("application_not_found");rows.push(app);}const now=new Date().toISOString();await env.DB.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").bind(now,licenseId).run();for(const app of rows)await env.DB.prepare("INSERT INTO entitlements (id,license_id,application_id,scope_type,scope_id,status,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,?)").bind(crypto.randomUUID(),licenseId,app.id,license.subjectType,license.subjectId,now,now).run();}

async function createLicense(env, body) {
  const subjectType = ["user","campus"].includes(body.subjectType) ? body.subjectType : "institution";
  const subjectId = subjectType === "user" ? String(body.userId || "") : subjectType === "campus" ? String(body.campusId || "") : String(body.institutionId || "");
  const subjectTable = subjectType === "user" ? "users" : subjectType === "campus" ? "campuses" : "institutions";
  if (!subjectId || !(await env.DB.prepare(`SELECT id FROM ${subjectTable} WHERE id=? AND status='active'`).bind(subjectId).first())) throw new Error(`${subjectType}_not_found`);
  const appSlugs = [...new Set(Array.isArray(body.appSlugs) ? body.appSlugs.map(String) : [])];
  if (!appSlugs.length) throw new Error("applications_required");
  const expiresAt = new Date(body.expiresAt || "");
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("invalid_expiration");
  const applications = [];
  for (const slug of appSlugs) {
    const app = await env.DB.prepare("SELECT id FROM applications WHERE slug=? AND status IN ('active','pilot')").bind(slug).first();
    if (!app) throw new Error("application_not_found");
    applications.push(app);
  }
  const id = crypto.randomUUID();
  const publicLicenseId = `lic_${id.replaceAll("-", "").slice(0, 16)}`;
  const now = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO licenses (id,public_license_id,subject_type,subject_id,status,not_before,expires_at,grace_until,schema_version,license_version,issued_by_user_id,created_at,updated_at) VALUES (?,?,?,?,'active',?,?,NULL,'1.0','1.0','user_owner_rogerio',?,?)`).bind(id, publicLicenseId, subjectType, subjectId, now, expiresAt.toISOString(), now, now).run();
  for (const app of applications) await env.DB.prepare("INSERT INTO entitlements (id,license_id,application_id,scope_type,scope_id,status,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,?)").bind(crypto.randomUUID(), id, app.id, subjectType, subjectId, now, now).run();
  await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "license_issued", decision: "allowed", reason: "owner_action", resourceType: "license", resourceId: id });
  return { id, publicLicenseId, subjectType, subjectId, status: "active", expiresAt: expiresAt.toISOString() };
}

async function createInvitation(env, body) {
  const email = String(body.email || "").trim().toLowerCase();
  const role=normalizeRole(body.role);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_email");
  if (!role) throw new Error("invalid_role");
  if (!(await env.DB.prepare("SELECT id FROM institutions WHERE id=? AND status='active'").bind(body.institutionId).first())) throw new Error("institution_not_found");
  const campusId=body.campusId?String(body.campusId):null;
  if(campusId&&!(await env.DB.prepare("SELECT id FROM campuses WHERE id=? AND institution_id=? AND status='active'").bind(campusId,body.institutionId).first())) throw new Error("campus_not_found");
  const expiresAt = new Date(body.expiresAt || "");
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("invalid_expiration");
  const inviteCode = randomSecret();
  const tokenHash = await sha256Hex(inviteCode);
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO invitations (id,email_normalized,institution_id,campus_id,intended_role,token_hash,status,expires_at,invited_by_user_id,accepted_by_user_id,created_at,accepted_at) VALUES (?,?,?,?,?,?,'pending',?,'user_owner_rogerio',NULL,?,NULL)`).bind(id, email, body.institutionId,campusId, role, tokenHash, expiresAt.toISOString(), now).run();
  await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "invitation_created", decision: "allowed", reason: "owner_action", resourceType: "invitation", resourceId: id });
  return { id, email, role, status: "pending", expiresAt: expiresAt.toISOString(), inviteCode };
}

async function acceptInvitation(env, body) {
  const code = String(body.code || "").trim();
  const displayName = String(body.displayName || "").trim();
  if (code.length < 20) throw new Error("invalid_invitation_code");
  if (displayName.length < 2 || displayName.length > 120) throw new Error("invalid_display_name");
  const invitation = await env.DB.prepare("SELECT * FROM invitations WHERE token_hash=?").bind(await sha256Hex(code)).first();
  if (!invitation) throw new Error("invalid_invitation_code");
  if (invitation.status !== "pending") throw new Error("invitation_already_used");
  const now = new Date();
  if (new Date(invitation.expires_at) <= now) {
    await env.DB.prepare("UPDATE invitations SET status='expired' WHERE id=?").bind(invitation.id).run();
    throw new Error("invitation_expired");
  }
  let user = await env.DB.prepare("SELECT id,status FROM users WHERE primary_email_normalized=?").bind(invitation.email_normalized).first();
  const userId = user?.id || crypto.randomUUID();
  const timestamp = now.toISOString();
  if (user && user.status !== "active") throw new Error("existing_user_inactive");
  if (!user) await env.DB.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").bind(userId, displayName, invitation.email_normalized, timestamp, timestamp).run();
  else await env.DB.prepare("UPDATE users SET display_name=?,updated_at=? WHERE id=?").bind(displayName, timestamp, userId).run();
  if (!(await env.DB.prepare("SELECT id FROM memberships WHERE user_id=? AND institution_id=? AND role=? AND status='active'").bind(userId, invitation.institution_id, invitation.intended_role).first())) {
    await env.DB.prepare("INSERT INTO memberships (id,user_id,institution_id,campus_id,role,status,starts_at,ends_at,created_at,updated_at) VALUES (?,?,?,?,?,'active',?,NULL,?,?)").bind(crypto.randomUUID(), userId, invitation.institution_id, invitation.campus_id||null, invitation.intended_role, timestamp, timestamp, timestamp).run();
  }
  await env.DB.prepare("UPDATE invitations SET status='accepted',accepted_by_user_id=?,accepted_at=? WHERE id=?").bind(userId, timestamp, invitation.id).run();
  await audit(env.DB, { actorUserId: userId, eventType: "invitation_accepted", decision: "allowed", reason: "valid_single_use_code", resourceType: "invitation", resourceId: invitation.id });
  return { userId, displayName, email: invitation.email_normalized, role: invitation.intended_role, institutionId: invitation.institution_id, status: "active" };
}

async function linkExternalIdentity(env, body) {
  const user = await env.DB.prepare("SELECT id FROM users WHERE id=? AND status='active'").bind(body.userId).first();
  const provider = await env.DB.prepare("SELECT slug,issuer FROM identity_providers WHERE slug=? AND status IN ('pilot','active')").bind(body.providerSlug).first();
  const subject = String(body.subject || "").trim();
  if (!user) throw new Error("user_not_found_or_inactive");
  if (!provider) throw new Error("identity_provider_not_found");
  if (subject.length < 3 || subject.length > 500) throw new Error("invalid_external_subject");
  const subjectHash = await sha256Hex(`${provider.slug}\u0000${provider.issuer}\u0000${subject}`);
  const existing = await env.DB.prepare("SELECT id,user_id userId FROM external_identities WHERE provider=? AND issuer=? AND subject_hash=?").bind(provider.slug, provider.issuer, subjectHash).first();
  if (existing && existing.userId !== body.userId) throw new Error("external_identity_already_linked");
  if (existing) return { ...existing, provider: provider.slug, alreadyLinked: true };
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO external_identities (id,user_id,provider,issuer,subject_hash,last_seen_at,created_at) VALUES (?,?,?,?,?,NULL,?)").bind(id, body.userId, provider.slug, provider.issuer, subjectHash, new Date().toISOString()).run();
  await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "external_identity_linked", decision: "allowed", reason: "owner_action", resourceType: "external_identity", resourceId: id });
  return { id, userId: body.userId, provider: provider.slug, subjectFingerprint: subjectHash.slice(0, 12) };
}

async function resolveExternalIdentity(env, body) {
  const provider = await env.DB.prepare("SELECT slug,issuer FROM identity_providers WHERE slug=? AND status IN ('pilot','active')").bind(body.providerSlug).first();
  const subject = String(body.subject || "").trim();
  if (!provider) throw new Error("identity_provider_not_found");
  if (!subject) throw new Error("invalid_external_subject");
  const subjectHash = await sha256Hex(`${provider.slug}\u0000${provider.issuer}\u0000${subject}`);
  const identity = await env.DB.prepare(`SELECT ei.id,ei.user_id userId,u.display_name displayName,u.status,ei.provider,ei.issuer FROM external_identities ei JOIN users u ON u.id=ei.user_id WHERE ei.provider=? AND ei.issuer=? AND ei.subject_hash=?`).bind(provider.slug, provider.issuer, subjectHash).first();
  if (!identity || identity.status !== "active") throw new Error("external_identity_not_resolved");
  const now = new Date().toISOString();
  await env.DB.prepare("UPDATE external_identities SET last_seen_at=? WHERE id=?").bind(now, identity.id).run();
  await audit(env.DB, { actorUserId: identity.userId, eventType: "external_identity_resolved", decision: "allowed", reason: "trusted_subject_match", resourceType: "external_identity", resourceId: identity.id });
  return { ...identity, lastSeenAt: now };
}

async function createAccessAuthorization(env, body) {
  const displayName = String(body.displayName || "").trim();
  const email = String(body.email || "").trim().toLowerCase();
  const deliveryEmail = String(body.deliveryEmail || email).trim().toLowerCase();
  const appSlugs = [...new Set(Array.isArray(body.appSlugs) ? body.appSlugs.map(String) : [])];
  const expiresAt = new Date(body.expiresAt || "");
  if (displayName.length < 3) throw new Error("invalid_display_name");
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("invalid_identity_email");
  if (!/^\S+@\S+\.\S+$/.test(deliveryEmail)) throw new Error("invalid_delivery_email");
  if (env.EMAIL_DELIVERY_REQUIRED === "true" && !env.RESEND_API_KEY) throw new Error("email_delivery_not_configured");
  if (!Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) throw new Error("invalid_expiration");
  const now = new Date().toISOString();
  const existingUser = await env.DB.prepare("SELECT id,status,is_owner isOwner FROM users WHERE primary_email_normalized=?").bind(email).first();
  if (existingUser && existingUser.status !== "active") throw new Error("existing_user_inactive");
  if (!appSlugs.length && !existingUser) throw new Error("identity_not_found");
  const userId = existingUser?.id || crypto.randomUUID();
  const permanent = Boolean(existingUser?.isOwner);
  const effectiveExpiry = permanent ? new Date("9999-12-31T23:59:59.999Z") : expiresAt;
  const activePermanent = permanent ? ((await env.DB.prepare("SELECT id,license_id licenseId FROM access_authorizations WHERE user_id=? AND status='active' AND is_permanent=1 ORDER BY created_at DESC").bind(userId).all()).results || []) : [];
  if (activePermanent.length && body.replacePermanentOwnerAccess !== true) throw new Error("permanent_owner_access_already_exists");
  const authorizationId = crypto.randomUUID();
  const licenseId = appSlugs.length ? crypto.randomUUID() : null;
  const accessCode = randomSecret();
  const secretHash = await sha256Hex(accessCode);
  const applications = [];
  for (const slug of appSlugs) {
    const application = await env.DB.prepare("SELECT id FROM applications WHERE slug=? AND status IN ('active','pilot')").bind(slug).first();
    if (!application) throw new Error("application_not_found");
    applications.push(application);
  }
  if (!existingUser) await env.DB.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").bind(userId, displayName, email, now, now).run();
  else await env.DB.prepare("UPDATE users SET display_name=?,updated_at=? WHERE id=?").bind(displayName, now, userId).run();
  if (licenseId) {
    await env.DB.prepare(`INSERT INTO licenses (id,public_license_id,subject_type,subject_id,status,not_before,expires_at,grace_until,schema_version,license_version,issued_by_user_id,created_at,updated_at) VALUES (?,?,'user',?,'active',?,?,NULL,'1.0','1.0','user_owner_rogerio',?,?)`).bind(licenseId, `lic_${licenseId}`, userId, now, effectiveExpiry.toISOString(), now, now).run();
    for (const application of applications) {
      await env.DB.prepare("INSERT INTO entitlements (id,license_id,application_id,scope_type,scope_id,status,created_at,updated_at) VALUES (?,?,?,'user',?,'active',?,?)").bind(crypto.randomUUID(), licenseId, application.id, userId, now, now).run();
    }
  }
  await env.DB.prepare("INSERT INTO access_authorizations (id,user_id,secret_hash,status,expires_at,last_used_at,created_by_user_id,created_at,updated_at,license_id,delivery_email_normalized,email_delivery_status,is_permanent) VALUES (?,?,?,'active',?,NULL,'user_owner_rogerio',?,?,?,?,?,?)").bind(authorizationId, userId, secretHash, effectiveExpiry.toISOString(), now, now, licenseId, deliveryEmail, "pending", permanent?1:0).run();
  await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "access_authorized", decision: "allowed", reason: "owner_action", resourceType: "access_authorization", resourceId: authorizationId });
  const delivery = await sendAccessCodeEmail(env, { authorizationId, displayName, deliveryEmail, accessCode, appSlugs, expiresAt: permanent?null:effectiveExpiry.toISOString(), permanent });
  for (const previous of activePermanent) {
    await env.DB.prepare("UPDATE access_authorizations SET status='revoked',updated_at=? WHERE id=?").bind(now, previous.id).run();
    if (previous.licenseId) {
      await env.DB.prepare("UPDATE licenses SET status='revoked',updated_at=? WHERE id=?").bind(now, previous.licenseId).run();
      await env.DB.prepare("UPDATE entitlements SET status='revoked',updated_at=? WHERE license_id=?").bind(now, previous.licenseId).run();
    }
  }
  return { id: authorizationId, userId, displayName, email, deliveryEmail, appSlugs, expiresAt: permanent?null:effectiveExpiry.toISOString(), isPermanent: permanent, emailDeliveryStatus: delivery.status, ...(delivery.status === "preview" ? { accessCode } : {}) };
}

async function requestOwnerLogin(env, body) {
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("invalid_email");
  const owner = await env.DB.prepare("SELECT id,display_name displayName,primary_email_normalized email,status FROM users WHERE is_owner=1 LIMIT 1").first();
  if (!owner || owner.status !== "active" || email !== owner.email) {
    await audit(env.DB, { actorUserId: null, eventType: "owner_login_requested", decision: "denied", reason: "unknown_owner_email", resourceType: "owner_login_challenge", resourceId: null });
    return { accepted: true, challengeId: crypto.randomUUID(), expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(), emailDeliveryStatus: "sent" };
  }
  const now = new Date();
  const recent = await env.DB.prepare("SELECT id,expires_at expiresAt,email_delivery_status emailDeliveryStatus FROM owner_login_challenges WHERE owner_user_id=? AND status='pending' AND expires_at>? ORDER BY created_at DESC LIMIT 1").bind(owner.id, now.toISOString()).first();
  if (recent) return { accepted: true, challengeId: recent.id, expiresAt: recent.expiresAt, emailDeliveryStatus: recent.emailDeliveryStatus, rateLimited: true };
  const challengeId = crypto.randomUUID();
  const code = randomSecret().slice(0, 12);
  const expiresAt = new Date(now.getTime() + 10 * 60 * 1000).toISOString();
  await env.DB.prepare("UPDATE owner_login_challenges SET status='superseded',used_at=? WHERE owner_user_id=? AND status='pending'").bind(now.toISOString(), owner.id).run();
  await env.DB.prepare("INSERT INTO owner_login_challenges (id,owner_user_id,email_normalized,secret_hash,status,attempts,expires_at,created_at,used_at,email_delivery_status,email_sent_at,email_provider_message_id) VALUES (?,?,?,?,'pending',0,?,?,NULL,'pending',NULL,NULL)").bind(challengeId, owner.id, email, await sha256Hex(`${challengeId}:${code}`), expiresAt, now.toISOString()).run();
  const delivery = await sendOwnerLoginEmail(env, { challengeId, displayName: owner.displayName, email, code, expiresAt });
  await audit(env.DB, { actorUserId: owner.id, eventType: "owner_login_requested", decision: "allowed", reason: "verified_owner_email", resourceType: "owner_login_challenge", resourceId: challengeId });
  return { accepted: true, challengeId, expiresAt, emailDeliveryStatus: delivery.status, ...(delivery.status === "preview" ? { previewCode: code } : {}) };
}

async function sendOwnerLoginEmail(env, { challengeId, displayName, email, code, expiresAt }) {
  if (!env.RESEND_API_KEY) {
    await env.DB.prepare("UPDATE owner_login_challenges SET email_delivery_status='preview' WHERE id=?").bind(challengeId).run();
    return { status: "preview" };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      reply_to: env.EMAIL_REPLY_TO || undefined,
      subject: "Código de entrada no ClassClavis",
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#14213d"><h1 style="font-family:Georgia,serif">Entrada no ClassClavis</h1><p>Olá, <strong>${escapeHtml(displayName)}</strong>.</p><p>Use o código abaixo para confirmar sua identidade de proprietário:</p><p style="font:700 22px monospace;letter-spacing:.08em;padding:16px;background:#fff8ed;border:1px solid #d8c9ad">${escapeHtml(code)}</p><p><a href="${escapeHtml(`${env.CLASSCLAVIS_PUBLIC_URL.replace(/\/$/, "")}/?owner_challenge=${encodeURIComponent(challengeId)}`)}" style="display:inline-block;padding:12px 18px;background:#14233f;color:#fff;text-decoration:none;border-radius:8px">Abrir ClassClavis e inserir o código</a></p><p>O código é de uso único e expira em ${escapeHtml(new Date(expiresAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }))}.</p><p>Se você não solicitou esta entrada, ignore a mensagem.</p></div>`
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    await env.DB.prepare("UPDATE owner_login_challenges SET email_delivery_status='failed' WHERE id=?").bind(challengeId).run();
    throw new Error(`email_delivery_failed:${result.message || response.status}`);
  }
  const sentAt = new Date().toISOString();
  await env.DB.prepare("UPDATE owner_login_challenges SET email_delivery_status='sent',email_sent_at=?,email_provider_message_id=? WHERE id=?").bind(sentAt, result.id || null, challengeId).run();
  await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "owner_login_email_sent", decision: "allowed", reason: "transactional_email", resourceType: "owner_login_challenge", resourceId: challengeId });
  return { status: "sent", providerMessageId: result.id || null };
}

async function verifyOwnerLogin(env, body) {
  const challengeId = String(body.challengeId || "");
  const code = String(body.code || "").trim();
  if (!challengeId || code.length < 10) throw new Error("invalid_or_expired_code");
  const now = new Date();
  const challenge = await env.DB.prepare("SELECT id,owner_user_id ownerUserId,secret_hash secretHash,status,attempts,expires_at expiresAt FROM owner_login_challenges WHERE id=?").bind(challengeId).first();
  const valid = challenge && challenge.status === "pending" && challenge.attempts < 5 && Date.parse(challenge.expiresAt) > now.getTime() && constantTimeEqual(await sha256Hex(`${challengeId}:${code}`), challenge.secretHash);
  if (!valid) {
    if (challenge?.status === "pending") await env.DB.prepare("UPDATE owner_login_challenges SET attempts=attempts+1 WHERE id=?").bind(challengeId).run();
    await audit(env.DB, { actorUserId: challenge?.ownerUserId || null, eventType: "owner_login_denied", decision: "denied", reason: "invalid_or_expired_code", resourceType: "owner_login_challenge", resourceId: challengeId || null });
    throw new Error("invalid_or_expired_code");
  }
  const accessToken = randomSecret();
  const sessionId = crypto.randomUUID();
  const expiresAt = permanentOwnerExpiry();
  await env.DB.prepare("UPDATE owner_login_challenges SET status='used',used_at=? WHERE id=?").bind(now.toISOString(), challengeId).run();
  await env.DB.prepare("INSERT INTO owner_sessions (id,owner_user_id,secret_hash,status,created_at,expires_at,last_used_at,revoked_at) VALUES (?,?,?,'active',?,?,?,NULL)").bind(sessionId, challenge.ownerUserId, await sha256Hex(accessToken), now.toISOString(), expiresAt, now.toISOString()).run();
  await audit(env.DB, { actorUserId: challenge.ownerUserId, eventType: "owner_session_issued", decision: "allowed", reason: "single_use_email_code", resourceType: "owner_session", resourceId: sessionId });
  return { accessToken, tokenType: "Bearer", expiresAt, permanent: true, owner: { id: challenge.ownerUserId, name: "Prof. Rogério Bittencourt" } };
}

async function isOwnerAuthorized(request, env) {
  const token = bearer(request);
  if (!token) return false;
  const now = new Date().toISOString();
  const session = await env.DB.prepare("SELECT id FROM owner_sessions WHERE secret_hash=? AND status='active' AND expires_at>?").bind(await sha256Hex(token), now).first();
  if (!session) return false;
  await env.DB.prepare("UPDATE owner_sessions SET last_used_at=? WHERE id=?").bind(now, session.id).run();
  return true;
}

async function sendAccessCodeEmail(env, { authorizationId, displayName, deliveryEmail, accessCode, appSlugs, expiresAt, permanent = false }) {
  if (!env.RESEND_API_KEY) {
    await env.DB.prepare("UPDATE access_authorizations SET email_delivery_status='preview',updated_at=? WHERE id=?").bind(new Date().toISOString(), authorizationId).run();
    return { status: "preview" };
  }
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [deliveryEmail],
      reply_to: env.EMAIL_REPLY_TO || undefined,
      subject: permanent ? "Sua credencial permanente do Ecossistema Class" : "Sua credencial de acesso ao Ecossistema Class",
      html: `<div style="font-family:Arial,sans-serif;max-width:640px;margin:auto;color:#14213d"><h1 style="font-family:Georgia,serif">Credencial pessoal do Ecossistema Class</h1><p>Olá, <strong>${escapeHtml(displayName)}</strong>.</p><p>${appSlugs.length ? `Seu acesso pessoal foi liberado para: ${appSlugs.map(escapeHtml).join(", ")}.` : "Esta credencial identifica você no Ecossistema Class. O ClassAtrium consulta o ClassClavis e apresenta somente as ferramentas autorizadas."}</p><p>Use esta credencial na porta de entrada do ClassAtrium:</p><p style="font:700 20px monospace;padding:16px;background:#fff8ed;border:1px solid #d8c9ad">${escapeHtml(accessCode)}</p><p>${permanent ? "Esta é a credencial permanente do proprietário: não vence e não muda a cada acesso. Guarde-a com segurança. Ela só será substituída por uma ação administrativa excepcional e deliberada no ClassClavis." : `Válida até ${escapeHtml(new Date(expiresAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }))}.`}</p><p><a href="${escapeHtml(env.CLASSATRIUM_URL)}">Abrir ClassAtrium</a></p><p>Os códigos temporários de confirmação administrativa e as sessões técnicas internas não substituem esta credencial.</p><p>Se você não esperava esta mensagem, ignore-a.</p></div>`
    })
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    await env.DB.prepare("UPDATE access_authorizations SET email_delivery_status='failed',updated_at=? WHERE id=?").bind(new Date().toISOString(), authorizationId).run();
    throw new Error(`email_delivery_failed:${result.message || response.status}`);
  }
  const sentAt = new Date().toISOString();
  await env.DB.prepare("UPDATE access_authorizations SET email_delivery_status='sent',email_sent_at=?,email_provider_message_id=?,updated_at=? WHERE id=?").bind(sentAt, result.id || null, sentAt, authorizationId).run();
  await audit(env.DB, { actorUserId: "user_owner_rogerio", eventType: "access_email_sent", decision: "allowed", reason: "transactional_email", resourceType: "access_authorization", resourceId: authorizationId });
  return { status: "sent", providerMessageId: result.id || null };
}

async function issuePortalSession(env, userId) {
  const issuedAt = new Date();
  const owner = await env.DB.prepare("SELECT is_owner isOwner FROM users WHERE id=? AND status='active'").bind(userId).first();
  const permanent = Boolean(owner?.isOwner);
  const expiresAt = permanent ? new Date(permanentOwnerExpiry()) : new Date(issuedAt.getTime() + 10 * 60 * 1000);
  const grantId = crypto.randomUUID();
  const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
  const accessToken = await signGrant({ sub: userId, aud: "classatrium", scope: ["portal:read"], jti: grantId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString(), ...(permanent ? { permanent: true } : {}) }, keys.privateKey, keys.keyId);
  await audit(env.DB, { actorUserId: userId, eventType: "portal_session_issued", decision: "allowed", reason: permanent ? "permanent_owner_session" : "short_lived_grant", resourceType: "portal_session", resourceId: grantId });
  return { accessToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString(), permanent, apiBase: `${env.CLASSCLAVIS_PUBLIC_URL.replace(/\/$/, "")}/api/v1`, launchUrl: env.CLASSATRIUM_URL };
}

function permanentOwnerExpiry() {
  return "9999-12-31T23:59:59.999Z";
}

async function issueApplicationGrant(env, userId, body, keys) {
  const app = String(body.app || "").trim().toLowerCase();
  const capability = String(body.capability || "").trim().toLowerCase();
  if (!/^[a-z][a-z0-9-]{1,63}$/.test(app)) throw new Error("invalid_application");
  if (!/^[a-z][a-z0-9._:-]{2,79}$/.test(capability)) throw new Error("invalid_capability");
  const portal = await portalForUser(env.DB, userId);
  const licensed = portal.applications.some((item) => item.slug === app);
  if (!licensed) {
    await audit(env.DB, { actorUserId: userId, eventType: "resource_access_checked", decision: "denied", reason: "application_not_licensed", resourceType: app, resourceId: body.resourceId || null });
    return { allowed: false, wouldAllow: false, reason: "application_not_licensed", mode: "enforce" };
  }
  if (!(APPLICATION_CAPABILITIES[app] || []).includes(capability)) {
    await audit(env.DB, { actorUserId: userId, eventType: "resource_access_checked", decision: "denied", reason: "capability_not_allowed", resourceType: app, resourceId: body.resourceId || null });
    return { allowed: false, wouldAllow: false, reason: "capability_not_allowed", mode: "enforce" };
  }
  const resourceId = String(body.resourceId || "").trim();
  if (capability.startsWith("notebook.") && !resourceId) throw new Error("resource_id_required");
  const issuedAt = new Date();
  const expiresAt = new Date(issuedAt.getTime() + 5 * 60 * 1000);
  const grantId = crypto.randomUUID();
  const grantToken = await signGrant({ sub: userId, aud: app, scope: [capability], ...(resourceId ? { resource: resourceId } : {}), jti: grantId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString() }, keys.privateKey, keys.keyId);
  await audit(env.DB, { actorUserId: userId, eventType: "resource_access_checked", decision: "allowed", reason: "active_application_license", resourceType: app, resourceId: body.resourceId || grantId });
  return { allowed: true, wouldAllow: true, reason: "active_application_license", mode: "enforce", grantToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString() };
}

async function issueApplicationLaunch(env, userId, body, keys) {
  const app = String(body.app || "").trim().toLowerCase();
  const capability = String(body.capability || "app.launch").trim().toLowerCase();
  const decision = await issueApplicationGrant(env, userId, { app, capability }, keys);
  if (!decision.allowed) return decision;
  const portal = await portalForUser(env.DB, userId);
  const application = portal.applications.find((item) => item.slug === app);
  if (!application?.launchUrl || !/^https:\/\//.test(application.launchUrl)) throw new Error("application_launch_unavailable");
  await audit(env.DB, { actorUserId: userId, eventType: "application_launch_issued", decision: "allowed", reason: "licensed_gateway_launch", resourceType: app, resourceId: decision.grantToken ? "short_lived_grant" : null });
  return { ...decision, app, capability, launchUrl: application.launchUrl, gatewayMode: "application-grant" };
}

async function issueActivityAuthorization(env, userId, body, keys) {
  const app = String(body.app || "").trim().toLowerCase();
  const resourceId = String(body.resourceId || "").trim();
  if (app !== "classnotlibro") throw new Error("unsupported_activity_application");
  if (!/^[A-Za-z0-9._:-]{6,160}$/.test(resourceId)) throw new Error("invalid_resource_id");
  const portal = await portalForUser(env.DB, userId);
  if (!portal.applications.some((item) => item.slug === app)) throw new Error("application_not_licensed");
  const now = new Date();
  const requested = new Date(body.expiresAt || now.getTime() + 30 * 86400000);
  const maximum = new Date(now.getTime() + 90 * 86400000);
  if (Number.isNaN(requested.getTime()) || requested <= now || requested > maximum) throw new Error("invalid_expiration");
  const existing = await env.DB.prepare("SELECT id,user_id userId,application_slug app,resource_id resourceId,capability,created_at createdAt,expires_at expiresAt FROM activity_authorizations WHERE user_id=? AND application_slug=? AND resource_id=? AND capability=? AND status='active' AND expires_at>? ORDER BY created_at DESC LIMIT 1").bind(userId, app, resourceId, "notebook.enable", now.toISOString()).first();
  if (existing) {
    const grantToken = await signGrant({ sub: userId, aud: app, scope: ["notebook.enable"], resource: resourceId, jti: existing.id, iat: existing.createdAt, nbf: existing.createdAt, exp: existing.expiresAt }, keys.privateKey, keys.keyId);
    await audit(env.DB, { actorUserId: userId, eventType: "activity_authorization_reused", decision: "allowed", reason: "active_activity_authorization", resourceType: app, resourceId });
    return { id: existing.id, app, resourceId, capability: "notebook.enable", grantToken, tokenType: "Bearer", expiresAt: existing.expiresAt, reused: true };
  }
  const id = crypto.randomUUID();
  await env.DB.prepare("INSERT INTO activity_authorizations (id,user_id,application_slug,resource_id,capability,status,created_at,expires_at,revoked_at) VALUES (?,?,?,?,?,'active',?,?,NULL)").bind(id, userId, app, resourceId, "notebook.enable", now.toISOString(), requested.toISOString()).run();
  const grantToken = await signGrant({ sub: userId, aud: app, scope: ["notebook.enable"], resource: resourceId, jti: id, iat: now.toISOString(), nbf: now.toISOString(), exp: requested.toISOString() }, keys.privateKey, keys.keyId);
  await audit(env.DB, { actorUserId: userId, eventType: "activity_authorization_issued", decision: "allowed", reason: "active_application_license", resourceType: app, resourceId });
  return { id, app, resourceId, capability: "notebook.enable", grantToken, tokenType: "Bearer", expiresAt: requested.toISOString(), reused: false };
}

async function verifyActivityAuthorization(env, body, keys) {
  const token = String(body.grantToken || "");
  const resourceId = String(body.resourceId || "");
  const payload = await verifySignedGrant(token, keys.publicKey, keys.keyId);
  if (!payload || payload.aud !== "classnotlibro" || payload.resource !== resourceId || !payload.scope?.includes("notebook.enable")) throw new Error("invalid_activity_grant");
  const now = new Date().toISOString();
  const record = await env.DB.prepare("SELECT id,user_id userId,application_slug app,resource_id resourceId,status,expires_at expiresAt FROM activity_authorizations WHERE id=?").bind(payload.jti).first();
  if (!record || record.resourceId !== resourceId) throw new Error("inactive_activity_authorization");
  if (record.status === "revoked") throw new Error("revoked_activity_authorization");
  if (record.status !== "active") throw new Error("inactive_activity_authorization");
  if (record.expiresAt <= now) throw new Error("expired_activity_authorization");
  const portal = await portalForUser(env.DB, record.userId);
  if (!portal.applications.some((item) => item.slug === record.app)) throw new Error("application_not_licensed");
  await audit(env.DB, { actorUserId: record.userId, eventType: "activity_authorization_verified", decision: "allowed", reason: "active_activity_authorization", resourceType: record.app, resourceId });
  return { allowed: true, reason: "active_activity_authorization", app: record.app, resourceId, expiresAt: record.expiresAt };
}

async function ownerDashboard(db) {
  const one = async (sql) => Number((await db.prepare(sql).first())?.value || 0);
  return {
    institutions: await one("SELECT COUNT(*) value FROM institutions WHERE status='active'"),
    campuses: await one("SELECT COUNT(*) value FROM campuses WHERE status='active'"),
    users: await one("SELECT COUNT(*) value FROM users WHERE status='active'"),
    applications: await one("SELECT COUNT(*) value FROM applications WHERE status IN ('active','pilot')"),
    activeLicenses: await one("SELECT COUNT(*) value FROM licenses WHERE status='active' AND expires_at > datetime('now') AND id<>'lic_owner_homologation'"),
    activeAccesses: await one("SELECT COUNT(*) value FROM access_authorizations WHERE status='active' AND (is_permanent=1 OR expires_at > datetime('now'))"),
    pendingInvitations: await one("SELECT COUNT(*) value FROM invitations WHERE status='pending' AND expires_at > datetime('now')"),
    recentEvents: (await db.prepare(`SELECT occurred_at occurredAt,event_type eventType FROM audit_events ORDER BY occurred_at DESC LIMIT 6`).all()).results || []
  };
}

export async function retentionReport(db, now = new Date()) {
  const generatedAt = new Date(now);
  if (Number.isNaN(generatedAt.getTime())) throw new Error("invalid_report_date");
  const categories = [];
  for (const policy of RETENTION_POLICIES) {
    const cutoff = policy.cutoff(generatedAt).toISOString();
    const row = await db.prepare(policy.sql).bind(...Array(policy.bindings || 1).fill(cutoff)).first();
    categories.push({
      key: policy.key,
      label: policy.label,
      policyStatus: policy.status,
      retention: policy.retention,
      cutoff,
      eligibleRecords: Number(row?.value || 0)
    });
  }
  return {
    mode: "dry-run",
    generatedAt: generatedAt.toISOString(),
    deletesPerformed: 0,
    note: "This report only counts records eligible under the approved homologation periods. No data is deleted.",
    categories
  };
}

export async function purgeExpiredAuthenticationRecords(db, now = new Date()) {
  const generatedAt = new Date(now);
  if (Number.isNaN(generatedAt.getTime())) throw new Error("invalid_purge_date");
  const challengeCutoff = subtractUtcDays(generatedAt, 30).toISOString();
  const sessionCutoff = subtractUtcDays(generatedAt, 90).toISOString();
  const challenges = await db.prepare("DELETE FROM owner_login_challenges WHERE COALESCE(used_at,expires_at,created_at) < ?").bind(challengeCutoff).run();
  const sessions = await db.prepare("DELETE FROM owner_sessions WHERE COALESCE(revoked_at,expires_at,created_at) < ?").bind(sessionCutoff).run();
  const deletedChallenges = Number(challenges?.meta?.changes || 0);
  const deletedSessions = Number(sessions?.meta?.changes || 0);
  await audit(db, {
    actorUserId: "user_owner_rogerio",
    eventType: "retention_purge_completed",
    decision: "allowed",
    reason: `manual_stage_1:challenges=${deletedChallenges},sessions=${deletedSessions}`,
    resourceType: "retention",
    resourceId: "authentication_records"
  });
  return {
    mode: "manual-stage-1",
    executedAt: generatedAt.toISOString(),
    backupRequired: true,
    auditPreserved: true,
    deletesPerformed: deletedChallenges + deletedSessions,
    categories: [
      { key: "ownerLoginChallenges", retention: "30 days", cutoff: challengeCutoff, deletedRecords: deletedChallenges },
      { key: "ownerSessions", retention: "90 days", cutoff: sessionCutoff, deletedRecords: deletedSessions }
    ],
    note: "Only expired authentication challenges and closed administrative sessions were deleted. Audit events were preserved."
  };
}

function subtractUtcDays(date, days) {
  return new Date(date.getTime() - days * 86400000);
}

function subtractUtcMonths(date, months) {
  const result = new Date(date);
  result.setUTCMonth(result.getUTCMonth() - months);
  return result;
}

async function portalForUser(db, userId) {
  const user = await db.prepare(`SELECT id, display_name AS displayName, primary_email_normalized AS email, status, is_owner AS isOwner
    FROM users WHERE id = ?`).bind(userId).first();
  if (!user || user.status !== "active") throw new Error("user_not_found_or_inactive");
  const roles = await db.prepare(`SELECT m.role, m.institution_id AS institutionId,
    i.name AS institutionName, c.name AS campusName FROM memberships m
    JOIN institutions i ON i.id = m.institution_id LEFT JOIN campuses c ON c.id = m.campus_id
    WHERE m.user_id = ? AND m.status = 'active' AND i.status='active' AND (m.campus_id IS NULL OR c.status='active') ORDER BY m.created_at`).bind(userId).all();
  const domainInstitution = user.email ? await db.prepare(`SELECT i.id institutionId,i.name institutionName
    FROM institution_domains d JOIN institutions i ON i.id=d.institution_id
    WHERE d.status='active' AND i.status='active' AND lower(?) LIKE '%@' || lower(d.domain)
    ORDER BY length(d.domain) DESC LIMIT 1`).bind(user.email).first() : null;
  const now = new Date().toISOString();
  const applications = user.isOwner ? await db.prepare(`SELECT slug,name,version,status,launch_url launchUrl FROM applications WHERE status IN ('active','pilot') ORDER BY name`).all() : await db.prepare(`SELECT DISTINCT a.slug, a.name, a.version, a.status, a.launch_url AS launchUrl
    FROM applications a JOIN entitlements e ON e.application_id = a.id AND e.status = 'active'
    JOIN licenses l ON l.id = e.license_id AND l.status = 'active'
    WHERE a.status IN ('active','pilot') AND l.not_before <= ? AND l.expires_at > ?
      AND ((l.subject_type = 'user' AND l.subject_id = ?)
      OR (l.subject_type = 'institution' AND l.subject_id IN
        (SELECT m.institution_id FROM memberships m JOIN institutions i ON i.id=m.institution_id WHERE m.user_id = ? AND m.status = 'active' AND i.status='active'
         UNION SELECT d.institution_id FROM institution_domains d JOIN institutions i ON i.id=d.institution_id WHERE d.status='active' AND i.status='active' AND lower(?) LIKE '%@' || lower(d.domain)))
      OR (l.subject_type = 'campus' AND l.subject_id IN
        (SELECT m.campus_id FROM memberships m JOIN campuses c ON c.id=m.campus_id JOIN institutions i ON i.id=m.institution_id WHERE m.user_id = ? AND m.status = 'active' AND m.campus_id IS NOT NULL AND c.status='active' AND i.status='active')))
    ORDER BY a.name`).bind(now, now, userId, userId, user.email || "", userId).all();
  const membership = roles.results?.[0];
  return {
    mode: "licensed-homologation",
    user: {
      id: user.id, displayName: user.displayName,
      role: user.isOwner ? "Proprietário" : (membership?.role || (domainInstitution ? "Membro por domínio" : "Usuário")),
      institutionName: membership?.institutionName || domainInstitution?.institutionName || null,
      campusName: membership?.campusName || null
    },
    applications: applications.results || []
  };
}

async function audit(db, event) {
  await db.prepare(`INSERT INTO audit_events
    (id, occurred_at, actor_user_id, event_type, decision, reason, resource_type, resource_id, metadata_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, '{}')`).bind(
      crypto.randomUUID(), new Date().toISOString(), event.actorUserId, event.eventType,
      event.decision, event.reason, event.resourceType, event.resourceId
    ).run();
}

async function signingKeys(privateKeyBase64) {
  if (!privateKeyBase64) throw new Error("signing_key_not_configured");
  const privateDer = pemDer(decoder.decode(base64Decode(privateKeyBase64)));
  const privateKey = await crypto.subtle.importKey("pkcs8", privateDer, { name: "Ed25519" }, true, ["sign"]);
  const privateJwk = await crypto.subtle.exportKey("jwk", privateKey);
  const publicJwk = { kty: privateJwk.kty, crv: privateJwk.crv, x: privateJwk.x, use: "sig", alg: "EdDSA" };
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(JSON.stringify(publicJwk)));
  const keyId = base64Url(new Uint8Array(digest)).slice(0, 16);
  publicJwk.kid = keyId;
  const publicKey = await crypto.subtle.importKey("jwk", publicJwk, { name: "Ed25519" }, false, ["verify"]);
  return { privateKey, publicKey, publicJwk, keyId };
}

async function signGrant(payload, privateKey, keyId) {
  const header = { alg: "EdDSA", typ: "CLASS-CLAVIS", v: 1, kid: keyId };
  const message = `${base64Url(encoder.encode(JSON.stringify(header)))}.${base64Url(encoder.encode(JSON.stringify(payload)))}`;
  const signature = await crypto.subtle.sign("Ed25519", privateKey, encoder.encode(message));
  return `${message}.${base64Url(new Uint8Array(signature))}`;
}

async function verifyPortalGrant(token, publicKey, keyId) {
  const payload = await verifySignedGrant(token, publicKey, keyId);
  if (!payload || payload.aud !== "classatrium" || !payload.scope?.includes("portal:read") || !payload.sub) return null;
  return { userId: payload.sub, grantId: payload.jti };
}

async function verifyApplicationGrant(token, publicKey, keyId, audience, capability) {
  const payload = await verifySignedGrant(token, publicKey, keyId);
  if (!payload || payload.aud !== audience || !payload.scope?.includes(capability) || !payload.sub) return null;
  return { userId: payload.sub, grantId: payload.jti };
}

async function verifyApplicationSession(token, publicKey, keyId) {
  const payload = await verifySignedGrant(token, publicKey, keyId);
  const app = String(payload?.aud || "").trim().toLowerCase();
  const capabilities = Array.isArray(payload?.scope) ? payload.scope.filter((item) => (APPLICATION_CAPABILITIES[app] || []).includes(item)) : [];
  if (!payload?.sub || payload.kind !== "application_session" || !APPLICATION_CAPABILITIES[app] || !capabilities.length) return null;
  return { userId: payload.sub, app, grantId: payload.jti };
}

async function verifySignedGrant(token, publicKey, keyId) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const header = JSON.parse(decoder.decode(base64UrlDecode(parts[0])));
    const payload = JSON.parse(decoder.decode(base64UrlDecode(parts[1])));
    if (header.alg !== "EdDSA" || header.typ !== "CLASS-CLAVIS" || header.kid !== keyId) return null;
    const valid = await crypto.subtle.verify("Ed25519", publicKey, base64UrlDecode(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`));
    if (!valid || !payload.sub) return null;
    const now = Date.now();
    if ((payload.nbf && now < Date.parse(payload.nbf)) || (payload.exp && now > Date.parse(payload.exp))) return null;
    return payload;
  } catch {
    return null;
  }
}

function bearer(request) {
  return request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || "";
}

function constantTimeEqual(left, right) {
  const a = encoder.encode(left);
  const b = encoder.encode(right);
  let difference = a.length ^ b.length;
  const size = Math.max(a.length, b.length);
  for (let index = 0; index < size; index += 1) difference |= (a[index % (a.length || 1)] || 0) ^ (b[index % (b.length || 1)] || 0);
  return difference === 0 && a.length > 0;
}

function corsHeaders(request, configured) {
  const origin = request.headers.get("Origin");
  if (!origin) return {};
  const allowed = new Set(configured.split(",").map((value) => value.trim()).filter(Boolean));
  if (!allowed.has(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin"
  };
}

function json(value, status = 200, headers = {}) {
  return Response.json(value, { status, headers: { "Cache-Control": "no-store", ...(headers || {}) } });
}

function pemDer(pem) {
  return base64Decode(pem.replace(/-----[^-]+-----/g, "").replace(/\s/g, ""));
}

function base64Decode(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function base64UrlDecode(value) {
  return base64Decode(value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "="));
}

function base64Url(value) {
  let binary = "";
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function randomSecret() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

function slugify(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

function normalizeDomain(value) {
  return String(value || "").trim().toLowerCase().replace(/^@/, "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[character]);
}

function normalizeStatus(value){return value==="suspended"?"suspended":"active";}

function normalizeRole(value){return ({professor:"teacher",teacher:"teacher",estudante:"student",student:"student",gestor_campus:"campus_manager",campus_manager:"campus_manager",gestor_instituicao:"institution_admin",institution_admin:"institution_admin",auditor:"auditor"})[String(value||"").trim().toLowerCase()]||null;}

async function sha256Hex(value) {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
