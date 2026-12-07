const SEMVER = /\b(?:v)?(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\b/;
const versionCache = new Map();

const githubPackage = (repository) => ({
  url: `https://raw.githubusercontent.com/rgbittencourt/${repository}/main/package.json`,
  format: "package-json"
});

const githubReadme = (repository) => ({
  url: `https://raw.githubusercontent.com/rgbittencourt/${repository}/main/README.md`,
  format: "text"
});

export const APPLICATION_VERSION_SOURCES = Object.freeze({
  classauthor: [{ url: "https://classauthor.vercel.app/api/health", format: "json-version" }, githubPackage("classauthor")],
  classatelier: [{ url: "https://rgbittencourt.github.io/classatelier/", format: "text" }, githubPackage("classatelier"), githubReadme("classatelier")],
  classacervo: [{ url: "https://rgbittencourt.github.io/classacervo/", format: "text" }, githubPackage("classacervo"), githubReadme("classacervo")],
  classatrium: [{ url: "https://rgbittencourt.github.io/classatrium/", format: "text" }, githubPackage("classatrium"), githubReadme("classatrium")],
  classpuente: [{ url: "https://rgbittencourt.github.io/classpuente/public/", format: "text" }, githubPackage("classpuente"), githubReadme("classpuente")],
  classnotlibro: [
    githubPackage("classnotlibro"),
    githubReadme("classnotlibro"),
    { url: "https://caderno-aula-lti-homologacao.vercel.app/", format: "text" }
  ],
  classsaga: [{ url: "https://rgbittencourt.github.io/classsaga/", format: "text" }, githubPackage("classsaga"), githubReadme("classsaga")],
  classtilpass: [{ url: "https://classtilpass-homologacao.onrender.com/saude", format: "json-version" }, githubReadme("classtilpass")],
  classclavis: [{ url: "https://classclavis-homologacao.rogerio-bittencourt-1a9.workers.dev/api/v1/health", format: "json-version" }, githubPackage("classclavis"), githubReadme("classclavis")],
  classgradus: [{ url: "https://rgbittencourt.github.io/classgradus/", format: "text" }, githubPackage("classgradus"), githubReadme("classgradus")],
  classelenchos: [{ url: "https://rgbittencourt.github.io/classelenchos/", format: "text" }, githubPackage("classelenchos"), githubReadme("classelenchos")]
});

export function versionFromBody(body, format = "text") {
  if (format === "package-json" || format === "json-version") {
    try {
      const version = String(JSON.parse(body)?.version || "").trim();
      return /^(?:\d+\.){2}\d+(?:-[0-9A-Za-z.-]+)?$/.test(version) ? version : null;
    } catch {
      return null;
    }
  }
  return String(body || "").match(SEMVER)?.[1] || null;
}

async function fetchWithTimeout(url, fetchFn, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchFn(url, {
      headers: { Accept: "application/json, text/plain, text/html;q=0.8" },
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function resolveApplicationVersion(slug, fallbackVersion, {
  fetchFn = globalThis.fetch,
  timeoutMs = 2500,
  cacheTtlMs = 5 * 60 * 1000,
  now = Date.now()
} = {}) {
  const cached = versionCache.get(slug);
  if (cached && cached.expiresAt > now) return cached.value;
  const sources = APPLICATION_VERSION_SOURCES[slug] || [];
  for (const source of sources) {
    try {
      const response = await fetchWithTimeout(source.url, fetchFn, timeoutMs);
      if (!response.ok) continue;
      const version = versionFromBody(await response.text(), source.format);
      if (version) {
        const value = { version, versionSource: source.url, versionAutomatic: true };
        versionCache.set(slug, { value, expiresAt: now + cacheTtlMs });
        return value;
      }
    } catch {
      // Mantém o catálogo utilizável quando uma fonte estiver indisponível.
    }
  }
  return { version: fallbackVersion, versionSource: "catalog", versionAutomatic: false };
}

export function clearApplicationVersionCache() {
  versionCache.clear();
}

export async function resolveApplicationVersions(applications, options = {}) {
  return Promise.all(applications.map(async (application) => ({
    ...application,
    ...await resolveApplicationVersion(application.slug, application.version, options)
  })));
}
