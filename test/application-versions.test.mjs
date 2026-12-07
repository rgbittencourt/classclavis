import test from "node:test";
import assert from "node:assert/strict";
import {
  clearApplicationVersionCache,
  resolveApplicationVersion,
  resolveApplicationVersions,
  versionFromBody
} from "../app/application-versions.mjs";

test("extrai versões semânticas de package.json e páginas públicas", () => {
  assert.equal(versionFromBody('{"version":"2.3.4"}', "package-json"), "2.3.4");
  assert.equal(versionFromBody("ClassAtelier **1.40.2**"), "1.40.2");
  assert.equal(versionFromBody("sem versão"), null);
});

test("consulta a fonte oficial e mantém fallback quando ela falha", async () => {
  clearApplicationVersionCache();
  const automatic = await resolveApplicationVersion("classauthor", "1.0.0", {
    fetchFn: async () => new Response('{"version":"2.0.0"}', { status: 200 }),
    cacheTtlMs: 0
  });
  assert.deepEqual(automatic, {
    version: "2.0.0",
    versionSource: "https://classauthor.vercel.app/api/health",
    versionAutomatic: true
  });

  const fallback = await resolveApplicationVersion("classauthor", "1.0.0", {
    fetchFn: async () => new Response("indisponível", { status: 503 }),
    cacheTtlMs: 0
  });
  assert.deepEqual(fallback, { version: "1.0.0", versionSource: "catalog", versionAutomatic: false });
});

test("resolve todos os cards em paralelo", async () => {
  clearApplicationVersionCache();
  const applications = await resolveApplicationVersions([
    { slug: "classauthor", version: "1.0.0" },
    { slug: "classatrium", version: "0.1.0" }
  ], {
    fetchFn: async (url) => new Response(JSON.stringify({ version: url.includes("classauthor") ? "2.0.0" : "0.19.0" }), { status: 200 }),
    cacheTtlMs: 0
  });
  assert.deepEqual(applications.map(({ slug, version, versionAutomatic }) => ({ slug, version, versionAutomatic })), [
    { slug: "classauthor", version: "2.0.0", versionAutomatic: true },
    { slug: "classatrium", version: "0.19.0", versionAutomatic: true }
  ]);
});
