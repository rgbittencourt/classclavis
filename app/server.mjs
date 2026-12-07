import { createServer as createHttpServer } from "node:http";
import { randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { dirname, extname, normalize, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openDatabase, createRepository } from "./db.mjs";
import { signGrant, verifyGrant } from "../src/token.mjs";
import { createSigningMaterial, signingKeyFromEnvironment } from "../src/signing-keys.mjs";
import { resolveApplicationVersions } from "./application-versions.mjs";

const APP_DIR = dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = resolve(APP_DIR, "public");
const APPLICATION_CAPABILITIES = Object.freeze({ classatrium:["portal.read"],classnotlibro:["app.launch","notebook.enable"],classauthor:["app.launch"],classatelier:["app.launch"],classacervo:["app.launch"],classpuente:["app.launch","activity.configure"],classsaga:["app.launch","notebook.analytics.read"],classgradus:["app.launch","notebook.evidence.read"],classelenchos:["app.launch"],classtilpass:["app.launch"],classclavis:["app.launch"] });

export function createClassClavisServer({
  dbPath,
  ownerToken,
  allowedOrigins = defaultAllowedOrigins(),
  classAtriumUrl = process.env.CLASSATRIUM_URL || "http://127.0.0.1:4180/",
  signingPrivateKeyPem = signingKeyFromEnvironment()
} = {}) {
  const db = openDatabase(dbPath);
  const repository = createRepository(db);
  const token = ownerToken || randomBytes(24).toString("base64url");
  const signing = createSigningMaterial(signingPrivateKeyPem);
  const server = createHttpServer(async (request, response) => {
    try {
      const url = new URL(request.url, "http://localhost");
      if (url.pathname.startsWith("/api/v1/")) {
        await handleApi(request, response, url, repository, token, allowedOrigins, {
          ...signing, classAtriumUrl
        });
      } else {
        serveStatic(response, url.pathname);
      }
    } catch (error) {
      sendJson(response, 500, { error: "internal_error", message: error.message });
    }
  });
  server.on("close", () => db.close());
  return { server, token, repository, signing: { mode: signing.mode, keyId: signing.keyId } };
}

async function handleApi(request, response, url, repository, token, allowedOrigins, portalConfig) {
  const cors = corsHeaders(request, allowedOrigins);
  if (request.method === "OPTIONS") return sendEmpty(response, cors ? 204 : 403, cors || {});
  if (url.pathname === "/api/v1/health") return sendJson(response, 200, {
    status: "ok", version: "0.40.1", mode: "local-homologation", launchGatewayMode: "cross-application-session",
    signingKeyMode: portalConfig.mode, signingKeyId: portalConfig.keyId
  }, cors);
  if (request.method === "GET" && url.pathname === "/api/v1/jwks") {
    return sendJson(response, 200, { keys: [portalConfig.publicJwk] }, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/v1/invitations/accept") {
    try { return sendJson(response, 200, repository.acceptInvitation(await readJson(request))); }
    catch (error) { return sendJson(response, 400, { error: error.message }); }
  }
  if (request.method === "POST" && url.pathname === "/api/v1/sessions/user") {
    try {
      const authorization=repository.resolveAccessCode((await readJson(request)).accessCode);
      const issuedAt=new Date(); const permanent=authorization.userId==="user_owner_rogerio"; const expiresAt=permanent?new Date("9999-12-31T23:59:59.999Z"):new Date(issuedAt.getTime()+10*60*1000); const grantId=randomUUID();
      const accessToken=signGrant({sub:authorization.userId,aud:"classatrium",scope:["portal:read"],jti:grantId,iat:issuedAt.toISOString(),nbf:issuedAt.toISOString(),exp:expiresAt.toISOString(),...(permanent?{permanent:true}:{})},portalConfig.privateKeyPem,{keyId:portalConfig.keyId});
      repository.recordPortalSession({userId:authorization.userId,grantId,expiresAt:expiresAt.toISOString()});
      return sendJson(response,201,{accessToken,tokenType:"Bearer",expiresAt:expiresAt.toISOString(),permanent,apiBase:publicApiBase(request),launchUrl:portalConfig.classAtriumUrl},cors);
    } catch(error) { return sendJson(response,401,{error:error.message},cors); }
  }
  if (request.method === "POST" && url.pathname === "/api/v1/sessions/portal") {
    if (!authorized(request, token)) return sendJson(response, 401, { error: "unauthorized" }, cors);
    const issuedAt = new Date();
    const expiresAt = new Date("9999-12-31T23:59:59.999Z");
    const grantId = randomUUID();
    const accessToken = signGrant({
      sub: "user_owner_rogerio", aud: "classatrium", scope: ["portal:read"],
      jti: grantId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString(), permanent: true
    }, portalConfig.privateKeyPem, { keyId: portalConfig.keyId });
    repository.recordPortalSession({ userId: "user_owner_rogerio", grantId, expiresAt: expiresAt.toISOString() });
    return sendJson(response, 201, {
      accessToken,
      tokenType: "Bearer",
      expiresAt: expiresAt.toISOString(),
      permanent: true,
      apiBase: publicApiBase(request),
      launchUrl: portalConfig.classAtriumUrl
    }, cors);
  }
  if (request.method === "GET" && url.pathname === "/api/v1/me/apps") {
    const session = portalSession(request, portalConfig.publicKeyPem, portalConfig.keyId);
    if (!session) return sendJson(response, 401, { error: "invalid_portal_session" }, cors);
    const portal = repository.portalForUser(session.userId);
    portal.applications = await resolveApplicationVersions(portal.applications);
    portal.versionsUpdatedAt = new Date().toISOString();
    return sendJson(response, 200, portal, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/v1/authorizations/check") {
    const session = portalSession(request, portalConfig.publicKeyPem, portalConfig.keyId);
    if (!session) return sendJson(response, 401, { error: "invalid_portal_session" }, cors);
    const body = await readJson(request);
    const app = String(body.app || "").trim().toLowerCase();
    const capability = String(body.capability || "").trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(app) || !/^[a-z][a-z0-9._:-]{2,79}$/.test(capability)) return sendJson(response, 400, { error: "invalid_authorization_request" }, cors);
    const licensed = repository.portalForUser(session.userId).applications.some((item) => item.slug === app);
    if (!licensed) return sendJson(response, 200, { allowed: false, wouldAllow: false, reason: "application_not_licensed", mode: "enforce" }, cors);
    if (!(APPLICATION_CAPABILITIES[app] || []).includes(capability)) return sendJson(response, 200, { allowed: false, wouldAllow: false, reason: "capability_not_allowed", mode: "enforce" }, cors);
    const resourceId=String(body.resourceId||'').trim();if(capability.startsWith('notebook.')&&!resourceId)return sendJson(response,400,{error:'resource_id_required'},cors);
    const issuedAt = new Date(); const expiresAt = new Date(issuedAt.getTime() + 5 * 60 * 1000); const grantId = randomUUID();
    const grantToken = signGrant({ sub: session.userId, aud: app, scope: [capability], ...(resourceId?{resource:resourceId}:{}), jti: grantId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString() }, portalConfig.privateKeyPem, { keyId: portalConfig.keyId });
    return sendJson(response, 200, { allowed: true, wouldAllow: true, reason: "active_application_license", mode: "enforce", grantToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString() }, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/v1/app-launches") {
    const session = portalSession(request, portalConfig.publicKeyPem, portalConfig.keyId);
    if (!session) return sendJson(response, 401, { error: "invalid_portal_session" }, cors);
    const body = await readJson(request);
    const app = String(body.app || "").trim().toLowerCase();
    const capability = String(body.capability || "app.launch").trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(app) || !(APPLICATION_CAPABILITIES[app] || []).includes(capability)) return sendJson(response, 400, { error: "invalid_launch_request" }, cors);
    const application = repository.portalForUser(session.userId).applications.find((item) => item.slug === app);
    if (!application) return sendJson(response, 200, { allowed: false, wouldAllow: false, reason: "application_not_licensed", mode: "enforce" }, cors);
    if (!application.launchUrl || !/^https:\/\//.test(application.launchUrl)) return sendJson(response, 400, { error: "application_launch_unavailable" }, cors);
    const issuedAt = new Date(); const expiresAt = new Date(issuedAt.getTime() + 5 * 60 * 1000); const grantId = randomUUID();
    const grantToken = signGrant({ sub: session.userId, aud: app, scope: [capability], jti: grantId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString() }, portalConfig.privateKeyPem, { keyId: portalConfig.keyId });
    return sendJson(response, 200, { allowed: true, wouldAllow: true, reason: "active_application_license", mode: "enforce", app, capability, launchUrl: application.launchUrl, gatewayMode: "application-grant", grantToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString() }, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/v1/application-launches") {
    const result = verifyGrant(request.headers.authorization?.replace(/^Bearer\s+/i, "") || "", portalConfig.publicKeyPem);
    const source = result.valid ? result.payload : null;
    const sourceApp = String(source?.aud || "").trim().toLowerCase();
    const sourceCapabilities = Array.isArray(source?.scope) ? source.scope.filter((item) => (APPLICATION_CAPABILITIES[sourceApp] || []).includes(item)) : [];
    if (!source?.sub || source.kind !== "application_session" || !APPLICATION_CAPABILITIES[sourceApp] || !sourceCapabilities.length) return sendJson(response, 401, { error: "invalid_application_session" }, cors);
    if (!repository.portalForUser(source.sub).applications.some((item) => item.slug === sourceApp)) return sendJson(response, 403, { error: "source_application_not_licensed" }, cors);
    const body = await readJson(request);
    const app = String(body.app || "").trim().toLowerCase();
    const capability = String(body.capability || "app.launch").trim().toLowerCase();
    if (!/^[a-z][a-z0-9-]{1,63}$/.test(app) || !(APPLICATION_CAPABILITIES[app] || []).includes(capability)) return sendJson(response, 400, { error: "invalid_launch_request" }, cors);
    const application = repository.portalForUser(source.sub).applications.find((item) => item.slug === app);
    if (!application) return sendJson(response, 200, { allowed: false, wouldAllow: false, reason: "application_not_licensed", mode: "enforce" }, cors);
    if (!application.launchUrl || !/^https:\/\//.test(application.launchUrl)) return sendJson(response, 400, { error: "application_launch_unavailable" }, cors);
    const issuedAt = new Date(); const expiresAt = new Date(issuedAt.getTime() + 5 * 60 * 1000); const grantId = randomUUID();
    const grantToken = signGrant({ sub: source.sub, aud: app, scope: [capability], jti: grantId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString() }, portalConfig.privateKeyPem, { keyId: portalConfig.keyId });
    return sendJson(response, 200, { allowed: true, wouldAllow: true, reason: "active_application_license", mode: "enforce", app, capability, launchUrl: application.launchUrl, gatewayMode: "application-grant", grantToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString() }, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/v1/application-grants/verify") {
    const result = verifyGrant(request.headers.authorization?.replace(/^Bearer\s+/i, "") || "", portalConfig.publicKeyPem);
    const payload = result.valid ? result.payload : null;
    const app = String(payload?.aud || "").trim().toLowerCase();
    const capabilities = Array.isArray(payload?.scope) ? payload.scope.filter((item) => (APPLICATION_CAPABILITIES[app] || []).includes(item)) : [];
    if (!payload?.sub || !APPLICATION_CAPABILITIES[app] || !capabilities.length) return sendJson(response, 401, { valid: false, error: "invalid_application_grant" }, cors);
    const licensed = repository.portalForUser(payload.sub).applications.some((item) => item.slug === app);
    if (!licensed) return sendJson(response, 403, { valid: false, error: "application_not_licensed" }, cors);
    return sendJson(response, 200, { valid: true, app, capabilities, expiresAt: payload.exp || null }, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/v1/application-sessions") {
    const result = verifyGrant(request.headers.authorization?.replace(/^Bearer\s+/i, "") || "", portalConfig.publicKeyPem);
    const payload = result.valid ? result.payload : null;
    const app = String(payload?.aud || "").trim().toLowerCase();
    const capabilities = Array.isArray(payload?.scope) ? payload.scope.filter((item) => (APPLICATION_CAPABILITIES[app] || []).includes(item)) : [];
    if (!payload?.sub || payload.kind || !APPLICATION_CAPABILITIES[app] || !capabilities.length) return sendJson(response, 401, { error: "invalid_application_grant" }, cors);
    const licensed = repository.portalForUser(payload.sub).applications.some((item) => item.slug === app);
    if (!licensed) return sendJson(response, 403, { error: "application_not_licensed" }, cors);
    const issuedAt = new Date(); const permanent = payload.sub === "user_owner_rogerio"; const expiresAt = permanent ? new Date("9999-12-31T23:59:59.999Z") : new Date(issuedAt.getTime() + 8 * 60 * 60 * 1000); const sessionId = randomUUID();
    const sessionToken = signGrant({ sub: payload.sub, aud: app, scope: capabilities, kind: "application_session", jti: sessionId, iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString() }, portalConfig.privateKeyPem, { keyId: portalConfig.keyId });
    return sendJson(response, 201, { app, capabilities, sessionToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString(), permanent }, cors);
  }
  if (request.method === "POST" && url.pathname === "/api/v1/application-sessions/verify") {
    const result = verifyGrant(request.headers.authorization?.replace(/^Bearer\s+/i, "") || "", portalConfig.publicKeyPem);
    const payload = result.valid ? result.payload : null;
    const app = String(payload?.aud || "").trim().toLowerCase();
    const capabilities = Array.isArray(payload?.scope) ? payload.scope.filter((item) => (APPLICATION_CAPABILITIES[app] || []).includes(item)) : [];
    if (!payload?.sub || payload.kind !== "application_session" || !APPLICATION_CAPABILITIES[app] || !capabilities.length) return sendJson(response, 401, { valid: false, error: "invalid_application_session" }, cors);
    const licensed = repository.portalForUser(payload.sub).applications.some((item) => item.slug === app);
    if (!licensed) return sendJson(response, 403, { valid: false, error: "application_not_licensed" }, cors);
    return sendJson(response, 200, { valid: true, app, capabilities, expiresAt: payload.exp || null }, cors);
  }
  if (!authorized(request, token)) return sendJson(response, 401, { error: "unauthorized" }, cors);
  if (request.method === "GET" && url.pathname === "/api/v1/me") {
    return sendJson(response, 200, { id: "user_owner_rogerio", name: "Prof. Rogério Bittencourt", email: "rogerio.bittencourt@ifsc.edu.br", role: "owner", roles: ["owner"], globalAccess: true }, cors);
  }
  if (request.method === "GET" && url.pathname === "/api/v1/dashboard") return sendJson(response, 200, repository.dashboard());
  if (request.method === "GET" && url.pathname === "/api/v1/institutions") return sendJson(response, 200, repository.institutions());
  if (request.method === "GET" && url.pathname === "/api/v1/campuses") return sendJson(response, 200, repository.campuses());
  if (request.method === "GET" && url.pathname === "/api/v1/access-authorizations") return sendJson(response, 200, repository.accessAuthorizations());
  if (request.method === "GET" && url.pathname === "/api/v1/users") return sendJson(response, 200, repository.users());
  if (request.method === "GET" && url.pathname === "/api/v1/identity-providers") return sendJson(response, 200, repository.identityProviders());
  if (request.method === "GET" && url.pathname === "/api/v1/external-identities") return sendJson(response, 200, repository.externalIdentities());
  if (request.method === "GET" && url.pathname === "/api/v1/applications") return sendJson(response, 200, repository.applications());
  if (request.method === "GET" && url.pathname === "/api/v1/licenses") return sendJson(response, 200, repository.licenses());
  if (request.method === "GET" && url.pathname === "/api/v1/invitations") return sendJson(response, 200, repository.invitations());
  if (request.method === "GET" && url.pathname === "/api/v1/audit-events") return sendJson(response, 200, repository.auditEvents(url.searchParams.get("limit")));
  if (request.method === "POST" && url.pathname === "/api/v1/licenses") {
    const body = await readJson(request);
    try {
      const issued = body.subjectType === "user" ? repository.issueUserLicense(body)
        : body.subjectType === "campus" ? repository.issueCampusLicense(body)
        : repository.issueInstitutionLicense(body);
      return sendJson(response, 201, issued);
    } catch (error) {
      return sendJson(response, 400, { error: error.message });
    }
  }
  if (request.method === "POST" && url.pathname === "/api/v1/institutions") {
    try { return sendJson(response,201,repository.createInstitution(await readJson(request))); }
    catch(error) { return sendJson(response,400,{error:error.message}); }
  }
  if (request.method === "POST" && url.pathname === "/api/v1/campuses") {
    try { return sendJson(response,201,repository.createCampus(await readJson(request))); }
    catch(error) { return sendJson(response,400,{error:error.message}); }
  }
  const importMembersMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/campuses\/([^/]+)\/members\/import$/);
  if(importMembersMatch){try{return sendJson(response,200,repository.importCampusMembers(decodeURIComponent(importMembersMatch[1]),await readJson(request)));}catch(error){return sendJson(response,400,{error:error.message});}}
  const updateInstitutionMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/institutions\/([^/]+)\/update$/);
  if(updateInstitutionMatch){try{return sendJson(response,200,repository.updateInstitution(decodeURIComponent(updateInstitutionMatch[1]),await readJson(request)));}catch(error){return sendJson(response,400,{error:error.message});}}
  const updateCampusMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/campuses\/([^/]+)\/update$/);
  if(updateCampusMatch){try{return sendJson(response,200,repository.updateCampus(decodeURIComponent(updateCampusMatch[1]),await readJson(request)));}catch(error){return sendJson(response,400,{error:error.message});}}
  const updateUserMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/users\/([^/]+)\/update$/);
  if(updateUserMatch){try{return sendJson(response,200,repository.updateUser(decodeURIComponent(updateUserMatch[1]),await readJson(request)));}catch(error){return sendJson(response,400,{error:error.message});}}
  const deleteManagedMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/(institutions|campuses|users)\/([^/]+)\/delete$/);
  if(deleteManagedMatch){try{const type=({institutions:'institution',campuses:'campus',users:'user'})[deleteManagedMatch[1]];return sendJson(response,200,repository.deleteManagedResource(type,decodeURIComponent(deleteManagedMatch[2])));}catch(error){return sendJson(response,400,{error:error.message});}}
  if (request.method === "POST" && url.pathname === "/api/v1/access-authorizations") {
    try { return sendJson(response,201,repository.createAccessAuthorization(await readJson(request))); }
    catch(error) { return sendJson(response,400,{error:error.message}); }
  }
  if (request.method === "POST" && url.pathname === "/api/v1/invitations") {
    try { return sendJson(response, 201, repository.createInvitation(await readJson(request))); }
    catch (error) { return sendJson(response, 400, { error: error.message }); }
  }
  if (request.method === "POST" && url.pathname === "/api/v1/external-identities") {
    try { return sendJson(response, 201, repository.linkExternalIdentity(await readJson(request))); }
    catch (error) { return sendJson(response, 400, { error: error.message }); }
  }
  if (request.method === "POST" && url.pathname === "/api/v1/external-identities/resolve") {
    try { return sendJson(response, 200, repository.resolveExternalIdentity(await readJson(request))); }
    catch (error) { return sendJson(response, 404, { error: error.message }); }
  }
  const revokeMatch = request.method === "POST" && url.pathname.match(/^\/api\/v1\/invitations\/([^/]+)\/revoke$/);
  if (revokeMatch) {
    try { return sendJson(response, 200, repository.revokeInvitation(decodeURIComponent(revokeMatch[1]))); }
    catch (error) { return sendJson(response, 400, { error: error.message }); }
  }
  const revokeAccessMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/access-authorizations\/([^/]+)\/revoke$/);
  if(revokeAccessMatch){try{return sendJson(response,200,repository.revokeAccessAuthorization(decodeURIComponent(revokeAccessMatch[1])));}catch(error){return sendJson(response,400,{error:error.message});}}
  const updateAccessMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/access-authorizations\/([^/]+)\/update$/);
  if(updateAccessMatch){try{return sendJson(response,200,repository.updateAccessAuthorization(decodeURIComponent(updateAccessMatch[1]),await readJson(request)));}catch(error){return sendJson(response,400,{error:error.message});}}
  const revokeLicenseMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/licenses\/([^/]+)\/revoke$/);
  if(revokeLicenseMatch){try{return sendJson(response,200,repository.revokeLicense(decodeURIComponent(revokeLicenseMatch[1])));}catch(error){return sendJson(response,400,{error:error.message});}}
  const updateLicenseMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/licenses\/([^/]+)\/update$/);
  if(updateLicenseMatch){try{return sendJson(response,200,repository.updateLicense(decodeURIComponent(updateLicenseMatch[1]),await readJson(request)));}catch(error){return sendJson(response,400,{error:error.message});}}
  const unlinkIdentityMatch=request.method==="POST"&&url.pathname.match(/^\/api\/v1\/external-identities\/([^/]+)\/revoke$/);
  if(unlinkIdentityMatch){try{return sendJson(response,200,repository.unlinkExternalIdentity(decodeURIComponent(unlinkIdentityMatch[1])));}catch(error){return sendJson(response,400,{error:error.message});}}
  sendJson(response, 404, { error: "not_found" });
}

function authorized(request, expected) {
  const value = request.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function portalSession(request, publicKeyPem, keyId) {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
  const result = verifyGrant(token, publicKeyPem);
  if (!result.valid) return null;
  if (result.header.kid !== keyId) return null;
  const payload = result.payload;
  if (payload.aud !== "classatrium" || !payload.scope?.includes("portal:read") || !payload.sub) return null;
  return { userId: payload.sub, grantId: payload.jti };
}

function publicApiBase(request) {
  const configured = process.env.CLASSCLAVIS_PUBLIC_URL;
  if (configured) return `${configured.replace(/\/$/, "")}/api/v1`;
  return `http://${request.headers.host}/api/v1`;
}

function serveStatic(response, pathname) {
  const requested = pathname === "/" ? "index.html" : pathname.slice(1);
  const safe = normalize(requested).replace(/^(\.\.[/\\])+/, "");
  const file = resolve(PUBLIC_DIR, safe);
  if (!file.startsWith(`${PUBLIC_DIR}${sep}`) || !statSafe(file)) return sendText(response, 404, "Não encontrado.");
  response.writeHead(200, {
    "Content-Type": mime(extname(file)),
    "Cache-Control": extname(file) === ".html" ? "no-store" : "public, max-age=3600",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'"
  });
  response.end(readFileSync(file));
}

function statSafe(file) {
  try { return statSync(file).isFile(); } catch { return false; }
}

function mime(ext) {
  return ({ ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".webmanifest": "application/manifest+json" })[ext] || "application/octet-stream";
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 64 * 1024) throw new Error("payload_too_large");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
}

function sendJson(response, status, value, extraHeaders = {}) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders });
  response.end(JSON.stringify(value));
}

function sendEmpty(response, status, extraHeaders = {}) {
  response.writeHead(status, { "Cache-Control": "no-store", ...extraHeaders });
  response.end();
}

function defaultAllowedOrigins() {
  const configured = process.env.CLASSCLAVIS_ALLOWED_ORIGINS;
  return new Set((configured || "http://127.0.0.1:4180,http://localhost:4180").split(",").map((value) => value.trim()).filter(Boolean));
}

function corsHeaders(request, allowedOrigins) {
  const origin = request.headers.origin;
  if (!origin) return {};
  if (!allowedOrigins.has(origin)) return null;
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Vary": "Origin"
  };
}

function sendText(response, status, value) {
  response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(value);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 4174);
  const host = process.env.HOST || "127.0.0.1";
  const { server, token } = createClassClavisServer({ ownerToken: process.env.CLASSCLAVIS_OWNER_TOKEN });
  server.listen(port, host, () => {
    console.log(`ClassClavis v0.40.1 em http://${host}:${port}/#token=${token}`);
    console.log("Homologação local: nenhuma ferramenta de produção foi alterada.");
  });
}
