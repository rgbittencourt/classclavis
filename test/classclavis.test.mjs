import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { validateLicense } from "../src/license-contract.mjs";
import { authorize } from "../src/policy.mjs";
import { signGrant, verifyGrant } from "../src/token.mjs";
import { createSigningMaterial } from "../src/signing-keys.mjs";

const base = {
  schemaVersion: "1.0",
  licenseVersion: "1.0",
  licenseId: "lic_test_001",
  subjectId: "institution:example",
  issuedAt: "2026-12-01T00:00:00Z",
  notBefore: "2026-12-01T00:00:00Z",
  expiresAt: "2027-12-01T00:00:00Z",
  status: "active",
  apps: ["classnotlibro"],
  features: ["annotations"],
  issuer: "classclavis"
};

test("valida e autoriza uma licença ativa", () => {
  assert.equal(validateLicense(base).valid, true);
  assert.equal(authorize({ license: base, app: "classnotlibro", feature: "annotations", now: "2026-12-02T00:00:00Z" }).allowed, true);
});

test("nega aplicativo não autorizado e licença expirada", () => {
  assert.equal(authorize({ license: base, app: "classsaga", now: "2026-12-02T00:00:00Z" }).reason, "app_not_allowed");
  assert.equal(authorize({ license: base, app: "classnotlibro", now: "2028-01-01T00:00:00Z" }).reason, "expired");
});

test("assina, verifica e detecta adulteração", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const privatePem = privateKey.export({ type: "pkcs8", format: "pem" });
  const publicPem = publicKey.export({ type: "spki", format: "pem" });
  const token = signGrant({ sub: "user:1", exp: "2027-01-01T00:00:00Z" }, privatePem, { keyId: "key-test" });
  const verified = verifyGrant(token, publicPem, { now: "2026-12-02T00:00:00Z" });
  assert.equal(verified.valid, true);
  assert.equal(verified.header.kid, "key-test");
  const parts = token.split(".");
  const first = parts[2][0] === "A" ? "B" : "A";
  const tampered = `${parts[0]}.${parts[1]}.${first}${parts[2].slice(1)}`;
  assert.equal(verifyGrant(tampered, publicPem, { now: "2026-12-02T00:00:00Z" }).valid, false);
});

test("material persistente mantém identificador e publica somente a chave pública", () => {
  const generated = createSigningMaterial();
  assert.equal(generated.mode, "ephemeral");
  const restored = createSigningMaterial(generated.privateKeyPem);
  assert.equal(restored.mode, "configured");
  assert.equal(restored.keyId, generated.keyId);
  assert.equal(restored.publicJwk.kid, generated.keyId);
  assert.equal(restored.publicJwk.d, undefined);
  assert.equal(restored.publicJwk.kty, "OKP");
});
