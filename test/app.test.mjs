import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openDatabase, createRepository } from "../app/db.mjs";
import { createClassClavisServer } from "../app/server.mjs";

test("seed administrativo cria IFSC, campus, proprietário e catálogo", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const dashboard = repo.dashboard();
  assert.equal(dashboard.institutions, 1);
  assert.equal(dashboard.campuses, 1);
  assert.equal(dashboard.users, 1);
  assert.equal(dashboard.applications, 10);
  assert.equal(repo.applications().some((app) => app.slug === "classatrium"), true);
  db.close();
});

test("banco existente reinicia sem perder os registros", () => {
  const folder = mkdtempSync(join(tmpdir(), "classclavis-test-"));
  const file = join(folder, "database.sqlite");
  try {
    const first = openDatabase(file);
    createRepository(first).createInvitation({
      email: "persistencia@ifsc.edu.br", institutionId: "inst_ifsc", role: "auditor",
      expiresAt: new Date(Date.now() + 7 * 86400000).toISOString()
    });
    first.close();
    const second = openDatabase(file);
    assert.equal(createRepository(second).invitations()[0].email, "persistencia@ifsc.edu.br");
    second.close();
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test("convite guarda somente hash e registra auditoria", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  const invitation = repo.createInvitation({
    email: "Professor@IFSC.EDU.BR", institutionId: "inst_ifsc", role: "teacher", expiresAt
  });
  assert.equal(invitation.email, "professor@ifsc.edu.br");
  assert.equal(invitation.inviteCode.length > 20, true);
  const stored = db.prepare("SELECT token_hash AS tokenHash FROM invitations WHERE id = ?").get(invitation.id);
  assert.notEqual(stored.tokenHash, invitation.inviteCode);
  assert.equal(stored.tokenHash.length, 64);
  assert.equal(repo.auditEvents()[0].eventType, "invitation_created");
  db.close();
});

test("convite válido cria pessoa e vínculo e não pode ser reutilizado", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const invitation = repo.createInvitation({
    email: "nova.pessoa@ifsc.edu.br", institutionId: "inst_ifsc", role: "teacher",
    expiresAt: new Date(Date.now() + 7 * 86400000).toISOString()
  });
  const accepted = repo.acceptInvitation({ code: invitation.inviteCode, displayName: "Nova Pessoa" });
  assert.equal(accepted.status, "active");
  assert.equal(accepted.role, "teacher");
  assert.equal(repo.users().some((user) => user.email === "nova.pessoa@ifsc.edu.br" && user.role === "teacher"), true);
  assert.throws(() => repo.acceptInvitation({ code: invitation.inviteCode, displayName: "Outra Pessoa" }), /invitation_already_used/);
  assert.equal(repo.auditEvents()[0].eventType, "invitation_accepted");
  db.close();
});

test("convite expirado é recusado e marcado como expirado", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const token = "codigo-expirado-com-tamanho-suficiente-123";
  const now = new Date().toISOString();
  db.prepare(`INSERT INTO invitations
    (id, email_normalized, institution_id, campus_id, intended_role, token_hash, status,
     expires_at, invited_by_user_id, accepted_by_user_id, created_at, accepted_at)
    VALUES ('expired-test', 'expirado@ifsc.edu.br', 'inst_ifsc', NULL, 'student', ?, 'pending', ?,
      'user_owner_rogerio', NULL, ?, NULL)`)
    .run(createHash("sha256").update(token).digest("hex"), new Date(Date.now() - 1000).toISOString(), now);
  assert.throws(() => repo.acceptInvitation({ code: token, displayName: "Pessoa Expirada" }), /invitation_expired/);
  assert.equal(repo.invitations()[0].status, "expired");
  db.close();
});

test("licença individual fica vinculada apenas ao usuário ativo", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();
  const license = repo.issueUserLicense({ userId: "user_owner_rogerio", appSlugs: ["classatrium"], expiresAt });
  assert.equal(license.subjectType, "user");
  assert.equal(license.subjectId, "user_owner_rogerio");
  assert.equal(repo.licenses()[0].subjectName, "Prof. Rogério Bittencourt");
  db.close();
});

test("API local protege dados e permite emissão pelo proprietário", async () => {
  const { server } = createClassClavisServer({ dbPath: ":memory:", ownerToken: "test-owner-token" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    assert.equal((await fetch(`${base}/api/v1/health`)).status, 200);
    assert.equal((await fetch(`${base}/api/v1/dashboard`)).status, 401);
    const headers = { Authorization: "Bearer test-owner-token" };
    const dashboard = await (await fetch(`${base}/api/v1/dashboard`, { headers })).json();
    assert.equal(dashboard.applications, 10);
    const expires = new Date(Date.now() + 365 * 86400000).toISOString();
    const issued = await fetch(`${base}/api/v1/licenses`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ institutionId: "inst_ifsc", appSlugs: ["classnotlibro"], expiresAt: expires })
    });
    assert.equal(issued.status, 201);
    const licenses = await (await fetch(`${base}/api/v1/licenses`, { headers })).json();
    assert.equal(licenses.length, 1);
    const events = await (await fetch(`${base}/api/v1/audit-events`, { headers })).json();
    assert.equal(events[0].eventType, "license_issued");
    const invitation = await fetch(`${base}/api/v1/invitations`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ email: "colega@ifsc.edu.br", institutionId: "inst_ifsc", role: "teacher", expiresAt: new Date(Date.now() + 7 * 86400000).toISOString() })
    });
    assert.equal(invitation.status, 201);
    const invitations = await (await fetch(`${base}/api/v1/invitations`, { headers })).json();
    assert.equal(invitations.length, 1);
    const createdInvitation = await invitation.json();
    const accepted = await fetch(`${base}/api/v1/invitations/accept`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: createdInvitation.inviteCode, displayName: "Colega IFSC" })
    });
    assert.equal(accepted.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
