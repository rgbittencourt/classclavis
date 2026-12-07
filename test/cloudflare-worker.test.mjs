import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { purgeExpiredAuthenticationRecords, retentionReport, route } from "../cloudflare/worker.mjs";

function environment() {
  const { privateKey } = generateKeyPairSync("ed25519");
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" });
  return {
    CLASSCLAVIS_OWNER_TOKEN: "owner-test-token",
    CLASSCLAVIS_SIGNING_KEY_B64: Buffer.from(privatePem).toString("base64"),
    CLASSCLAVIS_PUBLIC_URL: "https://classclavis.example",
    CLASSATRIUM_URL: "https://atrium.example/",
    ALLOWED_ORIGINS: "https://atrium.example,https://classauthor.vercel.app",
    APPLICATION_VERSION_FETCH: async (url) => new Response(JSON.stringify({
      version: url.includes("classatrium") ? "0.19.0" : "0.39.0"
    }), { status: 200, headers: { "Content-Type": "application/json" } }),
    DB: fakeD1()
  };
}

function fakeD1() {
  const challenges = new Map();
  const sessions = new Map();
  const activityAuthorizations = new Map();
  const accessAuthorizations = new Map();
  return {
    expireActivityAuthorization(id) {
      const item = activityAuthorizations.get(id);
      if (item) item.expiresAt = new Date(Date.now() - 60_000).toISOString();
    },
    prepare(sql) {
      return {
        async first() {
          if (sql.includes("FROM users WHERE is_owner=1")) return { id: "user_owner_rogerio", displayName: "Prof. Rogério Bittencourt", email: "rogerio.bittencourt@ifsc.edu.br", status: "active" };
          return null;
        },
        async all() {
          if (sql.includes("FROM applications")) return { results: [{ slug: "classatrium", name: "ClassAtrium", version: "0.18.3", status: "pilot", launchUrl: "https://atrium.example/" }, { slug: "classclavis", name: "ClassClavis", version: "0.38.5", status: "active", launchUrl: "https://classclavis.example/" }, { slug: "classnotlibro", name: "ClassNotlibro", version: "0.12.2", status: "pilot", launchUrl: "https://notlibro.example/" }, { slug: "classpuente", name: "ClassPuente", version: "0.12.1", status: "pilot", launchUrl: "https://puente.example/" }] };
          return { results: [] };
        },
        bind(...values) {
          return {
            async run() {
              if (sql.includes("INSERT INTO owner_login_challenges")) challenges.set(values[0], { id: values[0], ownerUserId: values[1], secretHash: values[3], status: "pending", attempts: 0, expiresAt: values[4] });
              if (sql.includes("UPDATE owner_login_challenges SET status='used'")) { const item = challenges.get(values[1]); if (item) item.status = "used"; }
              if (sql.includes("UPDATE owner_login_challenges SET attempts")) { const item = challenges.get(values[0]); if (item) item.attempts += 1; }
              if (sql.includes("INSERT INTO owner_sessions")) sessions.set(values[2], { id: values[0], status: "active", expiresAt: values[4] });
              if (sql.includes("INSERT INTO activity_authorizations")) activityAuthorizations.set(values[0], { id: values[0], userId: values[1], app: values[2], resourceId: values[3], capability: values[4], status: "active", createdAt: values[5], expiresAt: values[6] });
              if (sql.includes("INSERT INTO access_authorizations")) accessAuthorizations.set(values[0], { id: values[0], userId: values[1], licenseId: values[6], status: "active", isPermanent: Boolean(values[9]) });
              if (sql.includes("UPDATE activity_authorizations SET status='revoked'")) { const item = activityAuthorizations.get(values[1]); if (item) item.status = "revoked"; }
              if (sql.includes("UPDATE access_authorizations SET status='revoked'")) { const item = accessAuthorizations.get(values[1]); if (item) item.status = "revoked"; }
              return { success: true, values };
            },
            async first() {
              if (sql.includes("FROM applications WHERE slug=?")) return values[0] === "classclavis" ? { id: "app_classclavis", launchUrl: "https://classclavis.example/" } : null;
              if (sql.includes("FROM owner_login_challenges")) return challenges.get(values[0]) || null;
              if (sql.includes("FROM owner_sessions")) { const item = sessions.get(values[0]); return item && item.status === "active" && item.expiresAt > values[1] ? item : null; }
              if (sql.includes("FROM activity_authorizations") && sql.includes("user_id=?")) return [...activityAuthorizations.values()].find((item) => item.userId === values[0] && item.app === values[1] && item.resourceId === values[2] && item.capability === values[3] && item.status === "active" && item.expiresAt > values[4]) || null;
              if (sql.includes("FROM activity_authorizations") && sql.includes("status='active'") && !sql.includes("expires_at>?")) { const item = activityAuthorizations.get(values[0]); return item && item.status === "active" ? item : null; }
              if (sql.includes("FROM activity_authorizations") && sql.endsWith("WHERE id=?")) return activityAuthorizations.get(values[0]) || null;
              if (sql.includes("FROM activity_authorizations")) { const item = activityAuthorizations.get(values[0]); return item && item.status === "active" && item.expiresAt > values[1] ? item : null; }
              if (sql.includes("FROM access_authorizations")) return { id: "access_test", userId: "user_pilot", userStatus: "active" };
              if (sql.includes("SELECT id,status,is_owner isOwner FROM users WHERE primary_email_normalized=?")) return { id: values[0] === "rogerio.bittencourt@ifsc.edu.br" ? "user_owner_rogerio" : "user_pilot", status: "active", isOwner: values[0] === "rogerio.bittencourt@ifsc.edu.br" ? 1 : 0 };
              if (sql.includes("FROM users")) return { id: values[0], displayName: "Prof. Rogério Bittencourt", status: "active", isOwner: 1 };
              return null;
            },
            async all() {
              if (sql.includes("FROM access_authorizations WHERE user_id=?") && sql.includes("is_permanent=1")) return { results: [...accessAuthorizations.values()].filter((item) => item.userId === values[0] && item.status === "active" && item.isPermanent) };
              if (sql.includes("SELECT DISTINCT a.slug")) return { results: [{ slug: "classatrium", name: "ClassAtrium", status: "pilot", launchUrl: "https://atrium.example/" }] };
              if (sql.includes("FROM memberships")) return { results: [] };
              return { results: [] };
            }
          };
        }
      };
    }
  };
}

async function authenticateOwner(env) {
  const requestResponse = await route(new Request("https://classclavis.example/api/v1/sessions/owner/request", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "rogerio.bittencourt@ifsc.edu.br" })
  }), env);
  const challenge = await requestResponse.json();
  const verifyResponse = await route(new Request("https://classclavis.example/api/v1/sessions/owner", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId: challenge.challengeId, code: challenge.previewCode })
  }), env);
  return verifyResponse.json();
}

test("Worker publica saúde e JWKS sem chave privada", async () => {
  const env = environment();
  const health = await (await route(new Request("https://classclavis.example/api/v1/health"), env)).json();
  assert.equal(health.version, "0.39.0");
  assert.equal(health.launchGatewayMode, "cross-application-session");
  assert.equal(health.retentionMode, "manual-stage-1");
  assert.equal(health.resourceAuthorizationMode, "enforce");
  assert.equal(health.ownerAuthenticationMode, "email_code");
  assert.equal(health.mode, "cloudflare-homologation");
  const jwks = await (await route(new Request("https://classclavis.example/api/v1/jwks"), env)).json();
  assert.equal(jwks.keys[0].kid, health.signingKeyId);
  assert.equal(jwks.keys[0].d, undefined);
});

test("Worker autoriza CORS do ClassAuthor oficial e recusa origem desconhecida", async () => {
  const env = environment();
  const accepted = await route(new Request("https://classclavis.example/api/v1/application-sessions", {
    method: "OPTIONS",
    headers: { Origin: "https://classauthor.vercel.app", "Access-Control-Request-Method": "POST" }
  }), env);
  assert.equal(accepted.status, 204);
  assert.equal(accepted.headers.get("Access-Control-Allow-Origin"), "https://classauthor.vercel.app");

  const rejected = await route(new Request("https://classclavis.example/api/v1/application-sessions", {
    method: "OPTIONS",
    headers: { Origin: "https://example.org", "Access-Control-Request-Method": "POST" }
  }), env);
  assert.equal(rejected.status, 403);
});

test("relatório de retenção é somente simulação, agregado e não altera dados", async () => {
  const observed = [];
  const counts = [11, 2, 3, 5, 7, 13, 17, 19];
  const db = {
    prepare(sql) {
      assert.match(sql, /^SELECT .*COUNT\(\*\)/);
      return {
        bind(...cutoffs) {
          observed.push({ sql, cutoff: cutoffs[0], cutoffs });
          return { async first() { return { value: counts[observed.length - 1] }; } };
        }
      };
    }
  };
  const report = await retentionReport(db, new Date("2026-12-03T12:00:00.000Z"));
  assert.equal(report.mode, "dry-run");
  assert.equal(report.deletesPerformed, 0);
  assert.deepEqual(report.categories.map((item) => item.eligibleRecords), counts);
  assert.equal(report.categories[0].policyStatus, "approved");
  assert.ok(report.categories.every((item) => item.policyStatus === "approved"));
  assert.equal(report.categories[0].cutoff, "2025-06-03T12:00:00.000Z");
  assert.equal(report.categories[1].cutoff, "2026-11-03T12:00:00.000Z");
  assert.equal(observed.at(-1).cutoffs.length, 2);
  assert.ok(observed.every(({ sql }) => !/\b(?:DELETE|UPDATE|INSERT)\b/i.test(sql)));
  assert.doesNotMatch(JSON.stringify(report), /secret|hash|token|@/i);
});

test("rota do relatório de retenção exige sessão do proprietário", async () => {
  const response = await route(new Request("https://classclavis.example/api/v1/retention/report"), environment());
  assert.equal(response.status, 401);
});

test("primeiro expurgo real é restrito, auditado e usa os prazos aprovados", async () => {
  const statements = [];
  const db = {
    prepare(sql) {
      return {
        bind(...values) {
          statements.push({ sql, values });
          return { async run() {
            if (sql.startsWith("DELETE FROM owner_login_challenges")) return { meta: { changes: 2 } };
            if (sql.startsWith("DELETE FROM owner_sessions")) return { meta: { changes: 3 } };
            return { meta: { changes: 1 } };
          } };
        }
      };
    }
  };
  const result = await purgeExpiredAuthenticationRecords(db, new Date("2026-12-03T12:00:00.000Z"));
  assert.equal(result.mode, "manual-stage-1");
  assert.equal(result.deletesPerformed, 5);
  assert.equal(result.auditPreserved, true);
  assert.equal(result.categories[0].cutoff, "2026-11-03T12:00:00.000Z");
  assert.equal(result.categories[1].cutoff, "2026-09-04T12:00:00.000Z");
  assert.match(statements[0].sql, /^DELETE FROM owner_login_challenges/);
  assert.match(statements[1].sql, /^DELETE FROM owner_sessions/);
  assert.match(statements[2].sql, /^INSERT INTO audit_events/);
  assert.ok(statements.every(({ sql }) => !/DELETE FROM audit_events/i.test(sql)));
});

test("rota de expurgo exige sessão e confirmação literal", async () => {
  const env = environment();
  const unauthorized = await route(new Request("https://classclavis.example/api/v1/retention/purge", { method: "POST" }), env);
  assert.equal(unauthorized.status, 401);
  const owner = await authenticateOwner(env);
  const missingConfirmation = await route(new Request("https://classclavis.example/api/v1/retention/purge", {
    method: "POST", headers: { Authorization: `Bearer ${owner.accessToken}`, "Content-Type": "application/json" }, body: "{}"
  }), env);
  assert.equal(missingConfirmation.status, 400);
  assert.equal((await missingConfirmation.json()).error, "explicit_confirmation_required");
});

test("usuário autorizado troca código pessoal por sessão curta do Atrium", async () => {
  const env = environment();
  const response = await route(new Request("https://classclavis.example/api/v1/sessions/user", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://atrium.example" },
    body: JSON.stringify({ accessCode: "codigo-pessoal-de-homologacao-123456" })
  }), env);
  assert.equal(response.status, 201);
  const session = await response.json();
  assert.equal(session.tokenType, "Bearer");
  const portal = await route(new Request("https://classclavis.example/api/v1/me/apps", {
    headers: { Authorization: `Bearer ${session.accessToken}`, Origin: "https://atrium.example" }
  }), env);
  assert.equal(portal.status, 200);
});

test("identidade existente recebe código sem licença pessoal", async () => {
  const env = environment();
  const ownerSession = await authenticateOwner(env);
  const response = await route(new Request("https://classclavis.example/api/v1/access-authorizations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerSession.accessToken}` },
    body: JSON.stringify({
      displayName: "Membro Institucional Sintético",
      email: "membro@instituicao.example",
      deliveryEmail: "owner@example.com",
      appSlugs: [],
      expiresAt: new Date(Date.now() + 86_400_000).toISOString()
    })
  }), env);
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.deepEqual(created.appSlugs, []);
  assert.equal(created.isPermanent, false);
  assert.equal(created.emailDeliveryStatus, "preview");
  assert.ok(created.accessCode);
});

test("proprietário recebe código pessoal permanente", async () => {
  const env = environment();
  const ownerSession = await authenticateOwner(env);
  const response = await route(new Request("https://classclavis.example/api/v1/access-authorizations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerSession.accessToken}` },
    body: JSON.stringify({
      displayName: "Prof. Rogério Bittencourt",
      email: "rogerio.bittencourt@ifsc.edu.br",
      deliveryEmail: "rogerio.bittencourt@ifsc.edu.br",
      appSlugs: [],
      expiresAt: new Date(Date.now() + 86_400_000).toISOString()
    })
  }), env);
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(created.isPermanent, true);
  assert.equal(created.expiresAt, null);
  assert.ok(created.accessCode);

  const duplicate = await route(new Request("https://classclavis.example/api/v1/access-authorizations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerSession.accessToken}` },
    body: JSON.stringify({ displayName: "Prof. Rogério Bittencourt", email: "rogerio.bittencourt@ifsc.edu.br", deliveryEmail: "rogerio.bittencourt@ifsc.edu.br", appSlugs: [], expiresAt: new Date(Date.now() + 86_400_000).toISOString() })
  }), env);
  assert.equal(duplicate.status, 400);
  assert.equal((await duplicate.json()).error, "permanent_owner_access_already_exists");

  const replacement = await route(new Request("https://classclavis.example/api/v1/access-authorizations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerSession.accessToken}` },
    body: JSON.stringify({ displayName: "Prof. Rogério Bittencourt", email: "rogerio.bittencourt@ifsc.edu.br", deliveryEmail: "rogerio.bittencourt@ifsc.edu.br", appSlugs: [], expiresAt: new Date(Date.now() + 86_400_000).toISOString(), replacePermanentOwnerAccess: true })
  }), env);
  assert.equal(replacement.status, 201);
  assert.equal((await replacement.json()).isPermanent, true);
});

test("Worker autentica a sessão administrativa sem expor a chave no endereço", async () => {
  const env = environment();
  const requestResponse = await route(new Request("https://classclavis.example/api/v1/sessions/owner/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "rogerio.bittencourt@ifsc.edu.br" })
  }), env);
  assert.equal(requestResponse.status, 202);
  const challenge = await requestResponse.json();
  assert.equal(challenge.emailDeliveryStatus, "preview");
  assert.ok(challenge.previewCode);
  const response = await route(new Request("https://classclavis.example/api/v1/sessions/owner", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId: challenge.challengeId, code: challenge.previewCode })
  }), env);
  assert.equal(response.status, 201);
  const session = await response.json();
  assert.equal(session.owner.id, "user_owner_rogerio");
  assert.notEqual(session.accessToken, env.CLASSCLAVIS_OWNER_TOKEN);
  const reused = await route(new Request("https://classclavis.example/api/v1/sessions/owner", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ challengeId: challenge.challengeId, code: challenge.previewCode })
  }), env);
  assert.equal(reused.status, 401);
  const me = await route(new Request("https://classclavis.example/api/v1/me", { headers: { Authorization: `Bearer ${session.accessToken}` } }), env);
  assert.equal(me.status, 200);
  const logout = await route(new Request("https://classclavis.example/api/v1/sessions/owner/revoke", { method: "POST", headers: { Authorization: `Bearer ${session.accessToken}` } }), env);
  assert.equal(logout.status, 200);
});

test("Worker emite concessão curta e retorna somente catálogo licenciado", async () => {
  const env = environment();
  const ownerSession = await authenticateOwner(env);
  const sessionResponse = await route(new Request("https://classclavis.example/api/v1/sessions/portal", {
    method: "POST",
    headers: { Authorization: `Bearer ${ownerSession.accessToken}`, Origin: "https://atrium.example" }
  }), env);
  assert.equal(sessionResponse.status, 201);
  assert.equal(sessionResponse.headers.get("access-control-allow-origin"), "https://atrium.example");
  const session = await sessionResponse.json();
  assert.equal(session.permanent, true);
  assert.equal(session.expiresAt, "9999-12-31T23:59:59.999Z");
  const portalResponse = await route(new Request("https://classclavis.example/api/v1/me/apps", {
    headers: { Authorization: `Bearer ${session.accessToken}`, Origin: "https://atrium.example" }
  }), env);
  assert.equal(portalResponse.status, 200);
  const portal = await portalResponse.json();
  assert.deepEqual(portal.applications.map((app) => app.slug), ["classatrium", "classclavis", "classnotlibro", "classpuente"]);
  const allowed = await route(new Request("https://classclavis.example/api/v1/authorizations/check", {
    method: "POST", headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json", Origin: "https://atrium.example" },
    body: JSON.stringify({ app: "classatrium", capability: "portal.read", resourceId: "catalog" })
  }), env);
  assert.equal(allowed.status, 200);
  const decision = await allowed.json();
  assert.equal(decision.allowed, true);
  assert.equal(decision.grantToken.split(".").length, 3);
  const launchResponse = await route(new Request("https://classclavis.example/api/v1/app-launches", {
    method: "POST", headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json", Origin: "https://atrium.example" },
    body: JSON.stringify({ app: "classnotlibro", capability: "app.launch" })
  }), env);
  assert.equal(launchResponse.status, 200);
  const launch = await launchResponse.json();
  assert.equal(launch.allowed, true);
  assert.equal(launch.launchUrl, "https://notlibro.example/");
  assert.equal(launch.gatewayMode, "application-grant");
  const launchPayload = JSON.parse(Buffer.from(launch.grantToken.split(".")[1], "base64url"));
  assert.equal(launchPayload.aud, "classnotlibro");
  assert.deepEqual(launchPayload.scope, ["app.launch"]);
  const puenteLaunch = await route(new Request("https://classclavis.example/api/v1/app-launches", {
    method: "POST", headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json", Origin: "https://atrium.example" },
    body: JSON.stringify({ app: "classpuente", capability: "activity.configure" })
  }), env);
  const puente = await puenteLaunch.json();
  const verified = await route(new Request("https://classclavis.example/api/v1/application-grants/verify", {
    method: "POST", headers: { Authorization: `Bearer ${puente.grantToken}`, Origin: "https://atrium.example" }
  }), env);
  assert.equal(verified.status, 200);
  assert.deepEqual(await verified.json(), { valid: true, app: "classpuente", capabilities: ["activity.configure"], expiresAt: JSON.parse(Buffer.from(puente.grantToken.split(".")[1], "base64url")).exp });
  const applicationSessionResponse = await route(new Request("https://classclavis.example/api/v1/application-sessions", {
    method: "POST", headers: { Authorization: `Bearer ${puente.grantToken}`, Origin: "https://atrium.example" }
  }), env);
  assert.equal(applicationSessionResponse.status, 201);
  const applicationSession = await applicationSessionResponse.json();
  assert.equal(applicationSession.app, "classpuente");
  assert.deepEqual(applicationSession.capabilities, ["activity.configure"]);
  assert.equal(applicationSession.permanent, true);
  assert.equal(applicationSession.expiresAt, "9999-12-31T23:59:59.999Z");
  const sessionPayload = JSON.parse(Buffer.from(applicationSession.sessionToken.split(".")[1], "base64url"));
  assert.equal(sessionPayload.kind, "application_session");
  const sessionVerified = await route(new Request("https://classclavis.example/api/v1/application-sessions/verify", {
    method: "POST", headers: { Authorization: `Bearer ${applicationSession.sessionToken}`, Origin: "https://atrium.example" }
  }), env);
  assert.equal(sessionVerified.status, 200);
  assert.deepEqual(await sessionVerified.json(), { valid: true, app: "classpuente", capabilities: ["activity.configure"], expiresAt: sessionPayload.exp });
  const crossLaunchResponse = await route(new Request("https://classclavis.example/api/v1/application-launches", {
    method: "POST", headers: { Authorization: `Bearer ${applicationSession.sessionToken}`, "Content-Type": "application/json", Origin: "https://puente.example" },
    body: JSON.stringify({ app: "classnotlibro", capability: "app.launch" })
  }), env);
  assert.equal(crossLaunchResponse.status, 200);
  const crossLaunch = await crossLaunchResponse.json();
  assert.equal(crossLaunch.allowed, true);
  assert.equal(crossLaunch.app, "classnotlibro");
  assert.equal(crossLaunch.launchUrl, "https://notlibro.example/");
  assert.equal(JSON.parse(Buffer.from(crossLaunch.grantToken.split(".")[1], "base64url")).aud, "classnotlibro");
  const deniedApp = await route(new Request("https://classclavis.example/api/v1/authorizations/check", {
    method: "POST", headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classsaga", capability: "report.read" })
  }), env);
  assert.deepEqual(await deniedApp.json(), { allowed: false, wouldAllow: false, reason: "application_not_licensed", mode: "enforce" });
  const deniedCapability = await route(new Request("https://classclavis.example/api/v1/authorizations/check", {
    method: "POST", headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classatrium", capability: "report.read" })
  }), env);
  assert.deepEqual(await deniedCapability.json(), { allowed: false, wouldAllow: false, reason: "capability_not_allowed", mode: "enforce" });
  const deniedLaunch = await route(new Request("https://classclavis.example/api/v1/app-launches", {
    method: "POST", headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classsaga", capability: "app.launch" })
  }), env);
  assert.deepEqual(await deniedLaunch.json(), { allowed: false, wouldAllow: false, reason: "application_not_licensed", mode: "enforce" });
  const invalidCrossLaunch = await route(new Request("https://classclavis.example/api/v1/application-launches", {
    method: "POST", headers: { Authorization: `Bearer ${session.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classnotlibro", capability: "app.launch" })
  }), env);
  assert.equal(invalidCrossLaunch.status, 401);
  const denied = await route(new Request("https://classclavis.example/api/v1/me/apps", {
    headers: { Authorization: `Bearer ${session.accessToken}adulterado` }
  }), env);
  assert.equal(denied.status, 401);
});

test("proprietário abre o ClassClavis pelo Atrium sem segundo código", async () => {
  const env = environment();
  const ownerSession = await authenticateOwner(env);
  const portalSession = await (await route(new Request("https://classclavis.example/api/v1/sessions/portal", {
    method: "POST", headers: { Authorization: `Bearer ${ownerSession.accessToken}` }
  }), env)).json();
  const launch = await (await route(new Request("https://classclavis.example/api/v1/app-launches", {
    method: "POST",
    headers: { Authorization: `Bearer ${portalSession.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classclavis", capability: "app.launch" })
  }), env)).json();
  const exchanged = await route(new Request("https://classclavis.example/api/v1/sessions/owner/from-application-grant", {
    method: "POST", headers: { Authorization: `Bearer ${launch.grantToken}`, "Content-Type": "application/json" }, body: "{}"
  }), env);
  assert.equal(exchanged.status, 201);
  const session = await exchanged.json();
  assert.ok(session.accessToken);
  assert.equal(session.permanent, true);
  assert.equal(session.expiresAt, "9999-12-31T23:59:59.999Z");
  const me = await route(new Request("https://classclavis.example/api/v1/me", { headers: { Authorization: `Bearer ${session.accessToken}` } }), env);
  assert.equal(me.status, 200);
});

test("Worker emite e revalida concessão persistente para atividade ClassNotlibro", async () => {
  const env = environment();
  const ownerSession = await authenticateOwner(env);
  const portalSession = await (await route(new Request("https://classclavis.example/api/v1/sessions/portal", { method: "POST", headers: { Authorization: `Bearer ${ownerSession.accessToken}` } }), env)).json();
  const puenteDecision = await (await route(new Request("https://classclavis.example/api/v1/authorizations/check", {
    method: "POST", headers: { Authorization: `Bearer ${portalSession.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classpuente", capability: "activity.configure" })
  }), env)).json();
  assert.equal(puenteDecision.allowed, true);
  const issuedResponse = await route(new Request("https://classclavis.example/api/v1/activity-authorizations", {
    method: "POST", headers: { Authorization: `Bearer ${puenteDecision.grantToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classnotlibro", resourceId: "activity:test:001" })
  }), env);
  assert.equal(issuedResponse.status, 201);
  const issued = await issuedResponse.json();
  assert.equal(issued.capability, "notebook.enable");
  assert.equal(issued.reused, false);
  const reusedResponse = await route(new Request("https://classclavis.example/api/v1/activity-authorizations", {
    method: "POST", headers: { Authorization: `Bearer ${puenteDecision.grantToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classnotlibro", resourceId: "activity:test:001" })
  }), env);
  assert.equal(reusedResponse.status, 200);
  const reused = await reusedResponse.json();
  assert.equal(reused.reused, true);
  assert.equal(reused.id, issued.id);
  assert.equal(reused.grantToken, issued.grantToken);
  const invalidParts = issued.grantToken.split(".");
  invalidParts[2] = `${invalidParts[2][0] === "A" ? "B" : "A"}${invalidParts[2].slice(1)}`;
  const invalid = await (await route(new Request("https://classclavis.example/api/v1/activity-authorizations/verify", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grantToken: invalidParts.join("."), resourceId: "activity:test:001" })
  }), env)).json();
  assert.deepEqual(invalid, { allowed: false, reason: "invalid_activity_grant" });
  const verified = await (await route(new Request("https://classclavis.example/api/v1/activity-authorizations/verify", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grantToken: issued.grantToken, resourceId: "activity:test:001" })
  }), env)).json();
  assert.equal(verified.allowed, true);
  const wrongActivity = await (await route(new Request("https://classclavis.example/api/v1/activity-authorizations/verify", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grantToken: issued.grantToken, resourceId: "activity:test:002" })
  }), env)).json();
  assert.equal(wrongActivity.allowed, false);
  env.DB.expireActivityAuthorization(issued.id);
  const expired = await (await route(new Request("https://classclavis.example/api/v1/activity-authorizations/verify", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grantToken: issued.grantToken, resourceId: "activity:test:001" })
  }), env)).json();
  assert.deepEqual(expired, { allowed: false, reason: "expired_activity_authorization" });

  const secondIssued = await (await route(new Request("https://classclavis.example/api/v1/activity-authorizations", {
    method: "POST", headers: { Authorization: `Bearer ${puenteDecision.grantToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classnotlibro", resourceId: "activity:test:revoked" })
  }), env)).json();
  const revokeResponse = await route(new Request(`https://classclavis.example/api/v1/activity-authorizations/${secondIssued.id}/revoke`, {
    method: "POST", headers: { Authorization: `Bearer ${ownerSession.accessToken}` }
  }), env);
  assert.equal(revokeResponse.status, 200);
  assert.equal((await revokeResponse.json()).status, "revoked");
  const revoked = await (await route(new Request("https://classclavis.example/api/v1/activity-authorizations/verify", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ grantToken: secondIssued.grantToken, resourceId: "activity:test:revoked" })
  }), env)).json();
  assert.deepEqual(revoked, { allowed: false, reason: "revoked_activity_authorization" });
  const broadPortalDenied = await route(new Request("https://classclavis.example/api/v1/activity-authorizations", {
    method: "POST", headers: { Authorization: `Bearer ${portalSession.accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ app: "classnotlibro", resourceId: "activity:test:002" })
  }), env);
  assert.equal(broadPortalDenied.status, 401);
});
