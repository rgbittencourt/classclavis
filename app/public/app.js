const state = { token: "", dashboard: null, institutions: [], applications: [], licenses: [], audit: [] };
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function obtainToken() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const supplied = hash.get("token");
  if (supplied) {
    sessionStorage.setItem("classclavis_owner_token", supplied);
    history.replaceState(null, "", `${location.pathname}${location.search}`);
  }
  return supplied || sessionStorage.getItem("classclavis_owner_token") || "";
}

async function api(path, options = {}) {
  const response = await fetch(`/api/v1${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${state.token}`, "Content-Type": "application/json", ...(options.headers || {}) }
  });
  if (response.status === 401) throw new Error("unauthorized");
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "request_failed");
  return data;
}

async function initialize() {
  state.token = obtainToken();
  if (!state.token) return showAccessPanel();
  try {
    const [me, dashboard, institutions, applications, licenses, audit] = await Promise.all([
      api("/me"), api("/dashboard"), api("/institutions"), api("/applications"), api("/licenses"), api("/audit-events?limit=100")
    ]);
    Object.assign(state, { dashboard, institutions, applications, licenses, audit });
    $("#owner-name").textContent = me.name;
    $("#workspace").classList.remove("hidden");
    renderAll();
  } catch (error) {
    sessionStorage.removeItem("classclavis_owner_token");
    showAccessPanel(error.message === "unauthorized");
  }
}

function showAccessPanel(invalid = false) {
  $("#workspace").classList.add("hidden");
  $("#access-panel").classList.remove("hidden");
  if (invalid) $("#access-panel .access-card p:last-child").textContent = "O token desta sessão expirou ou não é válido. Reinicie o servidor local e use o novo endereço gerado.";
}

function renderAll() {
  const metricLabels = [
    ["institutions", "instituição ativa"], ["campuses", "câmpus ativo"], ["users", "usuário cadastrado"],
    ["applications", "ferramentas"], ["activeLicenses", "licenças ativas"], ["pendingInvitations", "convites pendentes"]
  ];
  $("#metrics").innerHTML = metricLabels.map(([key, label]) => `<article class="metric"><strong>${state.dashboard[key]}</strong><span>${label}</span></article>`).join("");
  $("#app-summary").innerHTML = state.applications.slice(0, 5).map((app) => `<div class="mini-row"><strong>${app.name}</strong><span>${statusLabel(app.status)}</span></div>`).join("");
  const recent = state.dashboard.recentEvents || [];
  $("#event-summary").classList.toggle("empty-state", !recent.length);
  $("#event-summary").innerHTML = recent.length ? recent.map((event) => `<div class="mini-row"><strong>${eventLabel(event.eventType)}</strong><span>${formatDate(event.occurredAt)}</span></div>`).join("") : "Nenhuma ação administrativa registrada.";
  $("#institutions-body").innerHTML = state.institutions.map((item) => `<tr><td><strong>${item.name}</strong></td><td>${item.slug}</td><td>${item.campuses}</td><td>${item.members}</td><td><span class="status">${statusLabel(item.status)}</span></td></tr>`).join("");
  $("#applications-grid").innerHTML = state.applications.map((app) => `<article class="app-card"><div><p class="eyebrow">ECOSSISTEMA CLASS</p><h3>${app.name}</h3><p>${app.features} recurso(s) de acesso catalogado(s).</p></div><div class="app-card__meta"><span class="status ${app.status}">${statusLabel(app.status)}</span><span>${app.slug}</span></div></article>`).join("");
  renderLicenses();
  renderAudit();
  $("#license-institution").innerHTML = state.institutions.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  $("#license-apps").innerHTML = state.applications.map((app) => `<label><input type="checkbox" name="application" value="${app.slug}">${app.name}</label>`).join("");
  const expiry = new Date(); expiry.setFullYear(expiry.getFullYear() + 1);
  $("#license-expiration").value = expiry.toISOString().slice(0, 10);
}

function renderLicenses() {
  $("#licenses-empty").classList.toggle("hidden", state.licenses.length > 0);
  $("#licenses-body").innerHTML = state.licenses.map((item) => `<tr><td><strong>${item.publicLicenseId}</strong></td><td>Instituição</td><td>${item.entitlements}</td><td>${formatDate(item.expiresAt, false)}</td><td><span class="status">${statusLabel(item.status)}</span></td></tr>`).join("");
}

function renderAudit() {
  $("#audit-empty").classList.toggle("hidden", state.audit.length > 0);
  $("#audit-body").innerHTML = state.audit.map((item) => `<tr><td>${formatDate(item.occurredAt)}</td><td><strong>${eventLabel(item.eventType)}</strong></td><td>${statusLabel(item.decision)}</td><td>${reasonLabel(item.reason)}</td><td>${item.resourceType || "—"}</td></tr>`).join("");
}

function selectView(name) {
  $$(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.view === name));
  $$(".view").forEach((view) => view.classList.toggle("active", view.id === `view-${name}`));
  scrollTo({ top: 0, behavior: "smooth" });
}

async function issueLicense(event) {
  event.preventDefault();
  if (event.submitter?.value === "cancel") return $("#license-dialog").close();
  const appSlugs = $$('input[name="application"]:checked').map((input) => input.value);
  if (!appSlugs.length) return $("#license-error").textContent = "Selecione pelo menos uma ferramenta.";
  $("#license-error").textContent = "";
  try {
    await api("/licenses", { method: "POST", body: JSON.stringify({ institutionId: $("#license-institution").value, appSlugs, expiresAt: new Date(`${$("#license-expiration").value}T23:59:59`).toISOString() }) });
    [state.dashboard, state.licenses, state.audit] = await Promise.all([api("/dashboard"), api("/licenses"), api("/audit-events?limit=100")]);
    $("#license-dialog").close();
    renderAll(); selectView("licenses"); toast("Licença emitida e registrada na auditoria.");
  } catch (error) { $("#license-error").textContent = `Não foi possível emitir: ${error.message}.`; }
}

function statusLabel(value) { return ({ active: "Ativo", pilot: "Piloto", pending: "Pendente", allowed: "Permitido" })[value] || value || "—"; }
function eventLabel(value) { return ({ license_issued: "Licença emitida" })[value] || value?.replaceAll("_", " ") || "—"; }
function reasonLabel(value) { return ({ owner_action: "Ação do proprietário" })[value] || value || "—"; }
function formatDate(value, time = true) { if (!value) return "—"; return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", ...(time ? { timeStyle: "short" } : {}) }).format(new Date(value)); }
function toast(message) { const node = $("#toast"); node.textContent = message; node.classList.add("show"); setTimeout(() => node.classList.remove("show"), 3200); }

$$('.tab').forEach((tab) => tab.addEventListener("click", () => selectView(tab.dataset.view)));
$$('[data-go]').forEach((button) => button.addEventListener("click", () => selectView(button.dataset.go)));
$("#open-license-dialog").addEventListener("click", () => $("#license-dialog").showModal());
$("#license-form").addEventListener("submit", issueLicense);
$("#logout").addEventListener("click", () => { sessionStorage.removeItem("classclavis_owner_token"); location.reload(); });
initialize();
