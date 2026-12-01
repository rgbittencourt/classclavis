import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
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
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
