import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { route } from "../cloudflare/worker.mjs";

function environment() {
  const { privateKey } = generateKeyPairSync("ed25519");
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" });
  return {
    CLASSCLAVIS_OWNER_TOKEN: "owner-test-token",
    CLASSCLAVIS_SIGNING_KEY_B64: Buffer.from(privatePem).toString("base64"),
    CLASSCLAVIS_PUBLIC_URL: "https://classclavis.example",
    CLASSATRIUM_URL: "https://atrium.example/",
    ALLOWED_ORIGINS: "https://atrium.example",
    DB: fakeD1()
  };
}

function fakeD1() {
  return {
    prepare(sql) {
      return {
        async all() {
          if (sql.includes("FROM applications")) return { results: [{ slug: "classatrium", name: "ClassAtrium", status: "pilot", launchUrl: "https://atrium.example/" }] };
          return { results: [] };
        },
        bind(...values) {
          return {
            async run() { return { success: true, values }; },
            async first() {
              if (sql.includes("FROM access_authorizations")) return { id: "access_test", userId: "user_pilot", userStatus: "active" };
              if (sql.includes("FROM users")) return { id: values[0], displayName: "Prof. Rogério Bittencourt", status: "active", isOwner: 1 };
              return null;
            },
            async all() {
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

test("Worker publica saúde e JWKS sem chave privada", async () => {
  const env = environment();
  const health = await (await route(new Request("https://classclavis.example/api/v1/health"), env)).json();
  assert.equal(health.version, "0.22.0");
  assert.equal(health.mode, "cloudflare-homologation");
  const jwks = await (await route(new Request("https://classclavis.example/api/v1/jwks"), env)).json();
  assert.equal(jwks.keys[0].kid, health.signingKeyId);
  assert.equal(jwks.keys[0].d, undefined);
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
  const response = await route(new Request("https://classclavis.example/api/v1/access-authorizations", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer owner-test-token" },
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
  assert.equal(created.emailDeliveryStatus, "preview");
  assert.ok(created.accessCode);
});

test("Worker autentica a sessão administrativa sem expor a chave no endereço", async () => {
  const env = environment();
  const response = await route(new Request("https://classclavis.example/api/v1/sessions/owner", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accessCode: "owner-test-token" })
  }), env);
  assert.equal(response.status, 201);
  const session = await response.json();
  assert.equal(session.owner.id, "user_owner_rogerio");
  assert.equal(session.accessToken, "owner-test-token");
});

test("Worker emite concessão curta e retorna somente catálogo licenciado", async () => {
  const env = environment();
  const sessionResponse = await route(new Request("https://classclavis.example/api/v1/sessions/portal", {
    method: "POST",
    headers: { Authorization: "Bearer owner-test-token", Origin: "https://atrium.example" }
  }), env);
  assert.equal(sessionResponse.status, 201);
  assert.equal(sessionResponse.headers.get("access-control-allow-origin"), "https://atrium.example");
  const session = await sessionResponse.json();
  const portalResponse = await route(new Request("https://classclavis.example/api/v1/me/apps", {
    headers: { Authorization: `Bearer ${session.accessToken}`, Origin: "https://atrium.example" }
  }), env);
  assert.equal(portalResponse.status, 200);
  const portal = await portalResponse.json();
  assert.deepEqual(portal.applications.map((app) => app.slug), ["classatrium"]);
  const denied = await route(new Request("https://classclavis.example/api/v1/me/apps", {
    headers: { Authorization: `Bearer ${session.accessToken}adulterado` }
  }), env);
  assert.equal(denied.status, 401);
});
