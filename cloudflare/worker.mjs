const encoder = new TextEncoder();
const decoder = new TextDecoder();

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
  if (request.method === "OPTIONS") return new Response(null, { status: cors ? 204 : 403, headers: cors || {} });
  if (url.pathname === "/api/v1/health") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    return json({ status: "ok", version: "0.13.2", mode: "cloudflare-homologation", signingKeyMode: "configured", signingKeyId: keys.keyId }, 200, cors);
  }
  if (url.pathname === "/api/v1/jwks" && request.method === "GET") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    return json({ keys: [keys.publicJwk] }, 200, cors);
  }
  if (url.pathname === "/api/v1/sessions/owner" && request.method === "POST") {
    const body = await request.json().catch(() => ({}));
    if (!constantTimeEqual(String(body.accessCode || ""), env.CLASSCLAVIS_OWNER_TOKEN || "")) return json({ error: "unauthorized" }, 401, cors);
    return json({ accessToken: env.CLASSCLAVIS_OWNER_TOKEN, owner: { id: "user_owner_rogerio", name: "Prof. Rogério Bittencourt" } }, 201, cors);
  }
  if (url.pathname === "/api/v1/sessions/portal" && request.method === "POST") {
    if (!constantTimeEqual(bearer(request), env.CLASSCLAVIS_OWNER_TOKEN || "")) return json({ error: "unauthorized" }, 401, cors);
    const issuedAt = new Date();
    const expiresAt = new Date(issuedAt.getTime() + 10 * 60 * 1000);
    const grantId = crypto.randomUUID();
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const accessToken = await signGrant({
      sub: "user_owner_rogerio", aud: "classatrium", scope: ["portal:read"], jti: grantId,
      iat: issuedAt.toISOString(), nbf: issuedAt.toISOString(), exp: expiresAt.toISOString()
    }, keys.privateKey, keys.keyId);
    await audit(env.DB, {
      actorUserId: "user_owner_rogerio", eventType: "portal_session_issued", decision: "allowed",
      reason: "short_lived_grant", resourceType: "portal_session", resourceId: grantId
    });
    return json({
      accessToken, tokenType: "Bearer", expiresAt: expiresAt.toISOString(),
      apiBase: `${env.CLASSCLAVIS_PUBLIC_URL.replace(/\/$/, "")}/api/v1`,
      launchUrl: env.CLASSATRIUM_URL
    }, 201, cors);
  }
  if (url.pathname === "/api/v1/me/apps" && request.method === "GET") {
    const keys = await signingKeys(env.CLASSCLAVIS_SIGNING_KEY_B64);
    const session = await verifyPortalGrant(bearer(request), keys.publicKey, keys.keyId);
    if (!session) return json({ error: "invalid_portal_session" }, 401, cors);
    return json(await portalForUser(env.DB, session.userId), 200, cors);
  }
  if (url.pathname.startsWith("/api/v1/") && request.method === "GET") {
    if (!constantTimeEqual(bearer(request), env.CLASSCLAVIS_OWNER_TOKEN || "")) return json({ error: "unauthorized" }, 401, cors);
    if (url.pathname === "/api/v1/me") return json({ id: "user_owner_rogerio", name: "Prof. Rogério Bittencourt", role: "owner" }, 200, cors);
    if (url.pathname === "/api/v1/dashboard") return json(await ownerDashboard(env.DB), 200, cors);
    if (url.pathname === "/api/v1/institutions") return json((await env.DB.prepare(`SELECT i.id,i.name,i.slug,i.status,(SELECT COUNT(*) FROM campuses c WHERE c.institution_id=i.id) campuses,(SELECT COUNT(*) FROM memberships m WHERE m.institution_id=i.id AND m.status='active') members FROM institutions i ORDER BY i.name`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/applications") return json((await env.DB.prepare(`SELECT a.id,a.slug,a.name,a.status,a.launch_url launchUrl,(SELECT COUNT(*) FROM entitlements e WHERE e.application_id=a.id AND e.status='active') features FROM applications a ORDER BY a.name`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/users") return json((await env.DB.prepare(`SELECT u.id,u.display_name displayName,u.primary_email_normalized email,u.status,u.is_owner isOwner,m.role,i.name institutionName FROM users u LEFT JOIN memberships m ON m.user_id=u.id AND m.status='active' LEFT JOIN institutions i ON i.id=m.institution_id ORDER BY u.display_name`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/licenses") return json((await env.DB.prepare(`SELECT l.id,l.public_license_id publicLicenseId,l.subject_type subjectType,l.subject_id subjectId,l.status,l.expires_at expiresAt,COUNT(e.id) entitlements FROM licenses l LEFT JOIN entitlements e ON e.license_id=l.id GROUP BY l.id ORDER BY l.created_at DESC`).all()).results || [], 200, cors);
    if (url.pathname === "/api/v1/audit-events") return json((await env.DB.prepare(`SELECT id,occurred_at occurredAt,event_type eventType,decision,reason,resource_type resourceType,resource_id resourceId FROM audit_events ORDER BY occurred_at DESC LIMIT 100`).all()).results || [], 200, cors);
    if (["/api/v1/invitations", "/api/v1/identity-providers", "/api/v1/external-identities"].includes(url.pathname)) return json([], 200, cors);
  }
  return json({ error: "not_found" }, 404, cors);
}

async function ownerDashboard(db) {
  const one = async (sql) => Number((await db.prepare(sql).first())?.value || 0);
  return {
    institutions: await one("SELECT COUNT(*) value FROM institutions WHERE status='active'"),
    campuses: await one("SELECT COUNT(*) value FROM campuses WHERE status='active'"),
    users: await one("SELECT COUNT(*) value FROM users WHERE status='active'"),
    applications: await one("SELECT COUNT(*) value FROM applications WHERE status IN ('active','pilot')"),
    activeLicenses: await one("SELECT COUNT(*) value FROM licenses WHERE status='active' AND expires_at > datetime('now')"),
    pendingInvitations: 0,
    recentEvents: (await db.prepare(`SELECT occurred_at occurredAt,event_type eventType FROM audit_events ORDER BY occurred_at DESC LIMIT 6`).all()).results || []
  };
}

async function portalForUser(db, userId) {
  const user = await db.prepare(`SELECT id, display_name AS displayName, status, is_owner AS isOwner
    FROM users WHERE id = ?`).bind(userId).first();
  if (!user || user.status !== "active") throw new Error("user_not_found_or_inactive");
  const roles = await db.prepare(`SELECT m.role, m.institution_id AS institutionId,
    i.name AS institutionName, c.name AS campusName FROM memberships m
    JOIN institutions i ON i.id = m.institution_id LEFT JOIN campuses c ON c.id = m.campus_id
    WHERE m.user_id = ? AND m.status = 'active' ORDER BY m.created_at`).bind(userId).all();
  const now = new Date().toISOString();
  const applications = await db.prepare(`SELECT DISTINCT a.slug, a.name, a.status, a.launch_url AS launchUrl
    FROM applications a JOIN entitlements e ON e.application_id = a.id AND e.status = 'active'
    JOIN licenses l ON l.id = e.license_id AND l.status = 'active'
    WHERE a.status IN ('active','pilot') AND l.not_before <= ? AND l.expires_at > ?
      AND ((l.subject_type = 'user' AND l.subject_id = ?)
      OR (l.subject_type = 'institution' AND l.subject_id IN
        (SELECT institution_id FROM memberships WHERE user_id = ? AND status = 'active')))
    ORDER BY a.name`).bind(now, now, userId, userId).all();
  const membership = roles.results?.[0];
  return {
    mode: "licensed-homologation",
    user: {
      id: user.id, displayName: user.displayName,
      role: user.isOwner ? "Proprietário" : (membership?.role || "Usuário"),
      institutionName: membership?.institutionName || null,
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
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const header = JSON.parse(decoder.decode(base64UrlDecode(parts[0])));
    const payload = JSON.parse(decoder.decode(base64UrlDecode(parts[1])));
    if (header.alg !== "EdDSA" || header.typ !== "CLASS-CLAVIS" || header.kid !== keyId) return null;
    const valid = await crypto.subtle.verify("Ed25519", publicKey, base64UrlDecode(parts[2]), encoder.encode(`${parts[0]}.${parts[1]}`));
    if (!valid || payload.aud !== "classatrium" || !payload.scope?.includes("portal:read") || !payload.sub) return null;
    const now = Date.now();
    if ((payload.nbf && now < Date.parse(payload.nbf)) || (payload.exp && now > Date.parse(payload.exp))) return null;
    return { userId: payload.sub, grantId: payload.jti };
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
