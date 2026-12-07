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
  assert.equal(dashboard.applications, 11);
  assert.equal(dashboard.activeLicenses, 0);
  assert.equal(repo.applications().some((app) => app.slug === "classatrium"), true);
  assert.equal(repo.applications().find((app) => app.slug === "classatrium").status, "active");
  assert.equal(repo.applications().find((app) => app.slug === "classnotlibro").status, "active");
  assert.equal(repo.applications().find((app) => app.slug === "classauthor").launchUrl, "https://classauthor.vercel.app/");
  assert.equal(repo.applications().find((app) => app.slug === "classpuente").launchUrl, "https://rgbittencourt.github.io/classpuente/public/");
  assert.equal(repo.licenses().some((license) => license.id === "lic_owner_homologation"), false);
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
  const invitation = repo.createInvitation({ email: "individual@ifsc.edu.br", institutionId: "inst_ifsc", role: "teacher", expiresAt: new Date(Date.now() + 7 * 86400000).toISOString() });
  const person = repo.acceptInvitation({ code: invitation.inviteCode, displayName: "Pessoa Individual" });
  const expiresAt = new Date(Date.now() + 365 * 86400000).toISOString();
  const license = repo.issueUserLicense({ userId: person.userId, appSlugs: ["classatrium"], expiresAt });
  assert.equal(license.subjectType, "user");
  assert.equal(license.subjectId, person.userId);
  assert.equal(repo.licenses()[0].subjectName, "Pessoa Individual");
  assert.deepEqual(repo.portalForUser(person.userId).applications.map((app) => app.slug), ["classatrium"]);
  db.close();
});

test("licença institucional projeta ferramentas somente para membro ativo", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const invitation = repo.createInvitation({
    email: "docente@ifsc.edu.br", institutionId: "inst_ifsc", role: "teacher",
    expiresAt: new Date(Date.now() + 7 * 86400000).toISOString()
  });
  const member = repo.acceptInvitation({ code: invitation.inviteCode, displayName: "Docente IFSC" });
  repo.issueInstitutionLicense({
    institutionId: "inst_ifsc", appSlugs: ["classatelier", "classacervo"],
    expiresAt: new Date(Date.now() + 365 * 86400000).toISOString()
  });
  const portal = repo.portalForUser(member.userId);
  assert.deepEqual(portal.applications.map((app) => app.slug), ["classacervo", "classatelier"]);
  assert.equal(portal.user.institutionName, "Instituto Federal de Santa Catarina");
  assert.equal(repo.portalForUser("user_owner_rogerio").applications.length, 11);
  db.close();
});

test("catálogo administrativo traz identidade e informações para decisão", () => {
  const db = openDatabase(":memory:");
  const app = createRepository(db).applications().find((item) => item.slug === "classnotlibro");
  assert.equal(app.name, "ClassNotlibro");
  assert.match(app.version, /^\d+\.\d+\.\d+$/);
  assert.match(app.description, /anota/i);
  assert.match(app.iconUrl, /classnotlibro-icone\.svg$/);
  db.close();
});

test("licença de câmpus alcança apenas membros importados naquela unidade", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const campus = repo.createCampus({ institutionId: "inst_ifsc", name: "Câmpus Teste", slug: "teste" });
  const imported = repo.importCampusMembers(campus.id, { members: [
    { name: "Docente do Câmpus", email: "docente.campus@ifsc.edu.br", role: "teacher" },
    { name: "Registro Inválido", email: "email-invalido", role: "teacher" }
  ] });
  assert.deepEqual({ created: imported.created, rejected: imported.rejected }, { created: 1, rejected: 1 });
  const person = repo.users().find((item) => item.email === "docente.campus@ifsc.edu.br");
  repo.issueCampusLicense({ campusId: campus.id, appSlugs: ["classsaga"], expiresAt: new Date(Date.now() + 365 * 86400000).toISOString() });
  assert.deepEqual(repo.portalForUser(person.id).applications.map((app) => app.slug), ["classsaga"]);
  assert.deepEqual(repo.portalForUser("user_owner_rogerio").applications.length, 11);
  db.close();
});

test("licença institucional reconhece pessoas pelo domínio sem importar lista", () => {
  const db=openDatabase(":memory:");const repo=createRepository(db);const now=new Date().toISOString();
  db.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").run("user_dominio","Pessoa pelo domínio","pessoa@ifsc.edu.br",now,now);
  db.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").run("user_segundo_dominio","Pessoa pelo segundo domínio","aluno@aluno.ifsc.edu.br",now,now);
  repo.updateInstitution("inst_ifsc",{name:"Instituto Federal de Santa Catarina",domains:"ifsc.edu.br, aluno.ifsc.edu.br",status:"active"});
  repo.issueInstitutionLicense({institutionId:"inst_ifsc",appSlugs:["classatrium"],expiresAt:new Date(Date.now()+86400000).toISOString()});
  const portal=repo.portalForUser("user_dominio");
  assert.deepEqual(portal.applications.map((app)=>app.slug),["classatrium"]);
  assert.deepEqual(repo.portalForUser("user_segundo_dominio").applications.map((app)=>app.slug),["classatrium"]);
  assert.equal(portal.user.institutionName,"Instituto Federal de Santa Catarina");
  assert.equal(portal.user.role,"Membro por domínio");
  assert.match(repo.institutions()[0].domains,/aluno\.ifsc\.edu\.br/);
  assert.throws(()=>repo.createInstitution({name:"Sem domínio"}),/institution_domain_required/);
  db.close();
});

test("suspensão administrativa corta herança sem apagar histórico", () => {
  const db=openDatabase(":memory:");const repo=createRepository(db);const now=new Date().toISOString();
  db.prepare("INSERT INTO users (id,display_name,primary_email_normalized,status,is_owner,created_at,updated_at) VALUES (?,?,?,'active',0,?,?)").run("user_suspensa","Pessoa Suspensa","suspensa@ifsc.edu.br",now,now);
  repo.issueInstitutionLicense({institutionId:"inst_ifsc",appSlugs:["classatrium"],expiresAt:new Date(Date.now()+86400000).toISOString()});
  assert.equal(repo.portalForUser("user_suspensa").applications.length,1);
  repo.updateInstitution("inst_ifsc",{name:"Instituto Federal de Santa Catarina",domains:"ifsc.edu.br",status:"suspended"});
  assert.equal(repo.portalForUser("user_suspensa").applications.length,0);
  assert.throws(()=>repo.updateUser("user_owner_rogerio",{displayName:"Outro",email:"outro@ifsc.edu.br",status:"suspended",role:"professor",institutionId:"inst_ifsc"}),/owner_is_protected/);
  db.close();
});

test("licença ativa pode trocar ferramentas e validade com auditoria", () => {
  const db=openDatabase(":memory:");const repo=createRepository(db);
  const issued=repo.issueInstitutionLicense({institutionId:"inst_ifsc",appSlugs:["classatrium"],expiresAt:new Date(Date.now()+86400000).toISOString()});
  repo.updateLicense(issued.id,{appSlugs:["classsaga","classnotlibro"],expiresAt:new Date(Date.now()+172800000).toISOString()});
  const updated=repo.licenses().find((item)=>item.id===issued.id);
  assert.equal(updated.entitlements,2);assert.match(updated.applicationSlugs,/classsaga/);
  assert.equal(repo.auditEvents().some((event)=>event.eventType==="license_updated"),true);
  db.close();
});

test("identidade Moodle guarda somente hash e resolve a pessoa ativa", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const subject = "lti-subject-secreto-14617";
  const linked = repo.linkExternalIdentity({
    userId: "user_owner_rogerio", providerSlug: "moodle_ifsc", subject
  });
  assert.equal(linked.subjectFingerprint.length, 12);
  const stored = db.prepare("SELECT subject_hash AS subjectHash FROM external_identities WHERE id = ?").get(linked.id);
  assert.equal(stored.subjectHash.length, 64);
  assert.equal(stored.subjectHash.includes(subject), false);
  const resolved = repo.resolveExternalIdentity({ providerSlug: "moodle_ifsc", subject });
  assert.equal(resolved.userId, "user_owner_rogerio");
  assert.equal(resolved.displayName, "Prof. Rogério Bittencourt");
  assert.equal(repo.externalIdentities()[0].lastSeenAt !== null, true);
  assert.throws(() => repo.resolveExternalIdentity({ providerSlug: "moodle_ifsc", subject: "outro-subject" }), /external_identity_not_resolved/);
  db.close();
});

test("exclusão administrativa revoga acessos, oculta registros e protege o proprietário", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const institution = repo.createInstitution({ name: "Instituição Temporária", domains: "temporaria.edu.br" });
  const access=repo.createAccessAuthorization({displayName:"Pessoa Temporária",email:"pessoa@temporaria.edu.br",appSlugs:["classatrium"],expiresAt:new Date(Date.now()+86400000).toISOString()});
  const person = repo.users().find((item) => item.email === "pessoa@temporaria.edu.br");
  assert.throws(() => repo.deleteManagedResource("user", "user_owner_rogerio"), /owner_is_protected/);
  assert.equal(repo.deleteManagedResource("user", person.id).status, "deleted");
  assert.equal(repo.users().some((item) => item.id === person.id), false);
  assert.equal(repo.deleteManagedResource("institution", institution.id).status, "deleted");
  assert.equal(repo.institutions().some((item) => item.id === institution.id), false);
  assert.equal(typeof access.accessCode,"string");
  assert.equal(repo.auditEvents().some((event) => event.eventType === "institution_deleted"), true);
  db.close();
});

test("código pessoal do proprietário é permanente e continua revogável", () => {
  const db = openDatabase(":memory:");
  const repo = createRepository(db);
  const access = repo.createAccessAuthorization({
    displayName: "Prof. Rogério Bittencourt",
    email: "rogerio.bittencourt@ifsc.edu.br",
    appSlugs: ["classatrium"],
    expiresAt: new Date(Date.now() + 86_400_000).toISOString()
  });
  assert.equal(access.isPermanent, true);
  assert.equal(access.expiresAt, null);
  assert.equal(repo.accessAuthorizations()[0].isPermanent, 1);
  assert.equal(repo.resolveAccessCode(access.accessCode).userId, "user_owner_rogerio");
  assert.throws(() => repo.createAccessAuthorization({
    displayName: "Prof. Rogério Bittencourt",
    email: "rogerio.bittencourt@ifsc.edu.br",
    appSlugs: ["classatrium"],
    expiresAt: new Date(Date.now() + 86_400_000).toISOString()
  }), /permanent_owner_access_already_exists/);
  const replacement = repo.createAccessAuthorization({
    displayName: "Prof. Rogério Bittencourt",
    email: "rogerio.bittencourt@ifsc.edu.br",
    appSlugs: ["classatrium"],
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    replacePermanentOwnerAccess: true
  });
  assert.equal(repo.resolveAccessCode(replacement.accessCode).userId, "user_owner_rogerio");
  assert.throws(() => repo.resolveAccessCode(access.accessCode), /invalid_or_expired_access/);
  assert.equal(repo.revokeAccessAuthorization(replacement.id).status, "revoked");
  db.close();
});

test("API local protege dados e permite emissão pelo proprietário", async () => {
  const { server } = createClassClavisServer({ dbPath: ":memory:", ownerToken: "test-owner-token" });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const preflight = await fetch(`${base}/api/v1/me/apps`, {
      method: "OPTIONS",
      headers: { Origin: "http://127.0.0.1:4180", "Access-Control-Request-Method": "GET" }
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), "http://127.0.0.1:4180");
    const deniedPreflight = await fetch(`${base}/api/v1/me/apps`, {
      method: "OPTIONS",
      headers: { Origin: "https://site-nao-autorizado.example", "Access-Control-Request-Method": "GET" }
    });
    assert.equal(deniedPreflight.status, 403);
    const health = await (await fetch(`${base}/api/v1/health`)).json();
    assert.equal(health.version, "0.40.1");
    assert.equal(health.launchGatewayMode, "cross-application-session");
    assert.equal(health.signingKeyMode, "ephemeral");
    const jwks = await (await fetch(`${base}/api/v1/jwks`)).json();
    assert.equal(jwks.keys.length, 1);
    assert.equal(jwks.keys[0].kid, health.signingKeyId);
    assert.equal(jwks.keys[0].d, undefined);
    assert.equal((await fetch(`${base}/api/v1/dashboard`)).status, 401);
    const headers = { Authorization: "Bearer test-owner-token" };
    const dashboard = await (await fetch(`${base}/api/v1/dashboard`, { headers })).json();
    assert.equal(dashboard.applications, 11);
    const expires = new Date(Date.now() + 365 * 86400000).toISOString();
    const issued = await fetch(`${base}/api/v1/licenses`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ subjectType: "user", userId: "user_owner_rogerio", appSlugs: ["classnotlibro"], expiresAt: expires })
    });
    assert.equal(issued.status, 201);
    const licenses = await (await fetch(`${base}/api/v1/licenses`, { headers })).json();
    assert.equal(licenses.length, 1);
    const portalSessionResponse = await fetch(`${base}/api/v1/sessions/portal`, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}"
    });
    assert.equal(portalSessionResponse.status, 201);
    const portalSession = await portalSessionResponse.json();
    assert.equal(portalSession.tokenType, "Bearer");
    assert.equal(portalSession.accessToken.split(".").length, 3);
    assert.equal((await fetch(`${base}/api/v1/me/apps`, { headers })).status, 401);
    const portalHeaders = { Authorization: `Bearer ${portalSession.accessToken}` };
    const portal = await (await fetch(`${base}/api/v1/me/apps`, { headers: portalHeaders })).json();
    assert.equal(portal.applications.length, 11);
    assert.equal(portal.applications.some((app) => app.slug === "classnotlibro"), true);
    const applicationDecision = await (await fetch(`${base}/api/v1/authorizations/check`, {
      method: "POST", headers: { ...portalHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ app: "classnotlibro", capability: "notebook.enable", resourceId: "activity_test" })
    })).json();
    assert.equal(applicationDecision.allowed, true);
    assert.equal(applicationDecision.grantToken.split(".").length, 3);
    const applicationPayload = JSON.parse(Buffer.from(applicationDecision.grantToken.split(".")[1], "base64url"));
    assert.equal(applicationPayload.resource, "activity_test");
    const launch = await (await fetch(`${base}/api/v1/app-launches`, {
      method: "POST", headers: { ...portalHeaders, "Content-Type": "application/json" },
      body: JSON.stringify({ app: "classnotlibro", capability: "app.launch" })
    })).json();
    assert.equal(launch.allowed, true);
    assert.equal(launch.launchUrl, "https://caderno-aula-lti-homologacao.vercel.app/");
    assert.equal(launch.gatewayMode, "application-grant");
    const launchPayload = JSON.parse(Buffer.from(launch.grantToken.split(".")[1], "base64url"));
    assert.equal(launchPayload.aud, "classnotlibro");
    assert.deepEqual(launchPayload.scope, ["app.launch"]);
    const verified = await (await fetch(`${base}/api/v1/application-grants/verify`, {
      method: "POST", headers: { Authorization: `Bearer ${launch.grantToken}` }
    })).json();
    assert.equal(verified.valid, true);
    assert.equal(verified.app, "classnotlibro");
    assert.deepEqual(verified.capabilities, ["app.launch"]);
    const applicationSession = await (await fetch(`${base}/api/v1/application-sessions`, {
      method: "POST", headers: { Authorization: `Bearer ${launch.grantToken}` }
    })).json();
    assert.equal(applicationSession.app, "classnotlibro");
    const sessionPayload = JSON.parse(Buffer.from(applicationSession.sessionToken.split(".")[1], "base64url"));
    assert.equal(sessionPayload.kind, "application_session");
    const sessionVerified = await (await fetch(`${base}/api/v1/application-sessions/verify`, {
      method: "POST", headers: { Authorization: `Bearer ${applicationSession.sessionToken}` }
    })).json();
    assert.equal(sessionVerified.valid, true);
    assert.equal(sessionVerified.app, "classnotlibro");
    const crossLaunch = await (await fetch(`${base}/api/v1/application-launches`, {
      method: "POST", headers: { Authorization: `Bearer ${applicationSession.sessionToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({ app: "classatelier", capability: "app.launch" })
    })).json();
    assert.equal(crossLaunch.allowed, true);
    assert.equal(crossLaunch.app, "classatelier");
    assert.equal(JSON.parse(Buffer.from(crossLaunch.grantToken.split(".")[1], "base64url")).aud, "classatelier");
    const events = await (await fetch(`${base}/api/v1/audit-events`, { headers })).json();
    assert.equal(events[0].eventType, "portal_session_issued");
    assert.equal(events.some((event) => event.eventType === "license_issued"), true);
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
    const linkedIdentity = await fetch(`${base}/api/v1/external-identities`, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ userId: "user_owner_rogerio", providerSlug: "moodle_ifsc", subject: "api-lti-subject" })
    });
    assert.equal(linkedIdentity.status, 201);
    const identities = await (await fetch(`${base}/api/v1/external-identities`, { headers })).json();
    assert.equal(identities.length, 1);
    assert.equal(Object.hasOwn(identities[0], "subjectHash"), false);
    const institution = await fetch(`${base}/api/v1/institutions`, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Instituto Piloto", domains: "piloto.example.edu.br" })
    });
    assert.equal(institution.status, 201);
    const access = await fetch(`${base}/api/v1/access-authorizations`, {
      method: "POST", headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({ displayName: "Pessoa Piloto", email: "piloto@example.edu.br", appSlugs: ["classatelier"], expiresAt: expires })
    });
    assert.equal(access.status, 201);
    const accessData = await access.json();
    const userSession = await fetch(`${base}/api/v1/sessions/user`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode: accessData.accessCode }) });
    assert.equal(userSession.status, 201);
    const accessList = await (await fetch(`${base}/api/v1/access-authorizations`, { headers })).json();
    assert.equal(accessList[0].applications, "ClassAtelier");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
