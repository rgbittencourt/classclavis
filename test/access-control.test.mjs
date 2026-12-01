import test from "node:test";
import assert from "node:assert/strict";
import { evaluateAccess, roleAllows, Roles } from "../src/access-control.mjs";

const license = {
  schemaVersion: "1.0",
  licenseVersion: "1.0",
  licenseId: "lic_ifsc_001",
  subjectId: "institution:ifsc",
  issuedAt: "2026-12-01T00:00:00Z",
  notBefore: "2026-12-01T00:00:00Z",
  expiresAt: "2027-12-01T00:00:00Z",
  status: "active",
  apps: ["classnotlibro"],
  features: ["annotations"],
  issuer: "classclavis"
};

const entitlement = {
  id: "ent_ifsc_notlibro",
  licenseId: license.licenseId,
  app: "classnotlibro",
  features: ["annotations"],
  scope: { type: "institution", id: "ifsc" },
  status: "active"
};

test("somente o papel proprietário possui capacidade global", () => {
  assert.equal(roleAllows(Roles.OWNER, "license.revoke"), true);
  assert.equal(roleAllows(Roles.INSTITUTION_ADMIN, "license.revoke"), false);
  assert.equal(roleAllows(Roles.TEACHER, "license.revoke"), false);
});

test("proprietário ativo recebe acesso global auditável", () => {
  const result = evaluateAccess({
    actor: { id: "rogerio", status: "active", roles: [Roles.OWNER] },
    capability: "license.revoke",
    app: "classsaga"
  });
  assert.equal(result.allowed, true);
  assert.equal(result.reason, "owner_global_access");
});

test("estudante recebe somente o recurso licenciado na instituição", () => {
  const actor = { id: "student:1", status: "active", roles: [Roles.STUDENT] };
  const result = evaluateAccess({
    actor,
    capability: "annotation.own",
    app: "classnotlibro",
    feature: "annotations",
    context: { institutionId: "ifsc" },
    licenses: [license],
    entitlements: [entitlement],
    now: "2026-12-02T00:00:00Z"
  });
  assert.equal(result.allowed, true);
  assert.equal(result.evidence.entitlementId, entitlement.id);
});

test("licença institucional não vaza para outra instituição", () => {
  const result = evaluateAccess({
    actor: { id: "student:2", status: "active", roles: [Roles.STUDENT] },
    capability: "annotation.own",
    app: "classnotlibro",
    feature: "annotations",
    context: { institutionId: "external" },
    licenses: [license],
    entitlements: [entitlement],
    now: "2026-12-02T00:00:00Z"
  });
  assert.equal(result.allowed, false);
  assert.equal(result.reason, "entitlement_not_found");
});

test("modo observação registra a negativa sem bloquear o usuário", () => {
  const result = evaluateAccess({
    actor: { id: "teacher:1", status: "active", roles: [Roles.TEACHER] },
    capability: "app.launch",
    app: "classatelier",
    mode: "observe"
  });
  assert.equal(result.allowed, true);
  assert.equal(result.wouldAllow, false);
  assert.equal(result.reason, "entitlement_not_found");
});
