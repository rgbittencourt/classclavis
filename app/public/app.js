const state = { token: "", dashboard: null, institutions: [], campuses: [], applications: [], users: [], accessAuthorizations: [], invitations: [], identityProviders: [], identities: [], licenses: [], audit: [] };
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function applicationWordmark(name = "") {
  const suffix = name.startsWith("Class") ? name.slice(5) : name;
  return `<span class="catalog-wordmark"><strong>Class</strong><em>${suffix}</em></span>`;
}

function obtainInviteCode() {
  const hash = new URLSearchParams(location.hash.slice(1));
  const supplied = hash.get("invite");
  if (supplied) {
    sessionStorage.setItem("classclavis_invite_code", supplied);
    history.replaceState(null, "", `${location.pathname}${location.search}`);
  }
  return supplied || sessionStorage.getItem("classclavis_invite_code") || "";
}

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
  const invitationCode = obtainInviteCode();
  if (invitationCode) {
    $("#logout").classList.add("hidden");
    $("#accept-panel").classList.remove("hidden");
    $("#accept-invitation-form").dataset.code = invitationCode;
    return;
  }
  state.token = obtainToken();
  if (!state.token) return showAccessPanel();
  try {
    const [me, dashboard, institutions, campuses, applications, users, accessAuthorizations, invitations, identityProviders, identities, licenses, audit] = await Promise.all([
      api("/me"), api("/dashboard"), api("/institutions"), api("/campuses"), api("/applications"), api("/users"), api("/access-authorizations"), api("/invitations"), api("/identity-providers"), api("/external-identities"), api("/licenses"), api("/audit-events?limit=100")
    ]);
    Object.assign(state, { dashboard, institutions, campuses, applications, users, accessAuthorizations, invitations, identityProviders, identities, licenses, audit });
    $("#owner-name").textContent = me.name;
    $("#owner-email").textContent = me.email || "rogerio.bittencourt@ifsc.edu.br";
    $("#workspace").classList.remove("hidden");
    $("#open-atrium").classList.remove("hidden");
    renderAll();
  } catch (error) {
    sessionStorage.removeItem("classclavis_owner_token");
    showAccessPanel(error.message === "unauthorized");
  }
}

function showAccessPanel(invalid = false) {
  $("#workspace").classList.add("hidden");
  $("#access-panel").classList.remove("hidden");
  if (invalid) $("#access-panel .access-card__description").textContent = "A sessão administrativa expirou ou não é válida. Abra novamente o ClassClavis pelo acesso autorizado.";
}

async function ownerAccess(event) {
  event.preventDefault();
  const error = $("#owner-access-error");
  error.textContent = "";
  try {
    const response = await fetch("/api/v1/sessions/owner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accessCode: $("#owner-access-code").value }) });
    if (!response.ok) throw new Error("unauthorized");
    const session = await response.json();
    sessionStorage.setItem("classclavis_owner_token", session.accessToken);
    location.reload();
  } catch {
    error.textContent = "Chave não reconhecida. Verifique o acesso do proprietário e tente novamente.";
  }
}

function renderAll() {
  const metricLabels = [
    ["institutions", "instituições"], ["users", "pessoas ativas"], ["applications", "ferramentas"],
    ["activeAccesses", "acessos ao Atrium"], ["activeLicenses", "licenças ativas"], ["pendingInvitations", "convites pendentes"]
  ];
  $("#metrics").innerHTML = metricLabels.map(([key, label]) => `<article class="metric"><strong>${state.dashboard[key]}</strong><span>${label}</span></article>`).join("");
  $("#app-summary").innerHTML = state.applications.slice(0, 5).map((app) => `<div class="mini-row"><strong>${app.name}</strong><span>${statusLabel(app.status)}</span></div>`).join("");
  const recent = state.dashboard.recentEvents || [];
  $("#event-summary").classList.toggle("empty-state", !recent.length);
  $("#event-summary").innerHTML = recent.length ? recent.map((event) => `<div class="mini-row"><strong>${eventLabel(event.eventType)}</strong><span>${formatDate(event.occurredAt)}</span></div>`).join("") : "Nenhuma ação administrativa registrada.";
  $("#institutions-body").innerHTML = state.institutions.map((item) => { const campuses = state.campuses.filter((campus) => campus.institutionId === item.id); return `<tr><td><strong>${item.name}</strong><br><span>${item.slug}</span></td><td>${item.domains || "Nenhum domínio"}</td><td>${campuses.length ? campuses.map((campus) => `<button class="text-button show-campus" data-campus="${campus.id}" type="button">${campus.name}</button>`).join("<br>") : "Nenhum câmpus"}</td><td>${item.members}</td><td><span class="status">${statusLabel(item.status)}</span></td></tr>`; }).join("");
  $$(".show-campus").forEach((button) => button.addEventListener("click", () => selectView("campuses")));
  $("#campuses-body").innerHTML = state.campuses.map((item) => `<tr><td><strong>${item.name}</strong><br><span>${item.slug}</span></td><td>${item.institutionName}</td><td>${item.members}</td><td><span class="status">${statusLabel(item.status)}</span></td><td><button class="text-button import-campus-members" data-id="${item.id}" type="button">Importar CSV</button></td></tr>`).join("");
  $$(".import-campus-members").forEach((button)=>button.addEventListener("click",()=>openMemberImport(button.dataset.id)));
  $("#applications-grid").innerHTML = state.applications.map((app) => `<article class="app-card" data-app="${app.slug}" tabindex="0" role="button" aria-label="Conhecer ${app.name}"><div><div class="app-card__brand"><img src="${app.iconUrl || `https://rgbittencourt.github.io/classatrium/assets/apps/${app.slug}-icone.svg`}" alt="Ícone do ${app.name}"><div><h3>${applicationWordmark(app.name)}</h3><span class="app-card__version">v${app.version || "em desenvolvimento"}</span></div></div><p>${app.description || "Ferramenta do Ecossistema Class disponível para autorização."}</p></div><div class="app-card__meta"><span class="status ${app.status}">${statusLabel(app.status)}</span><button class="text-button" type="button" aria-label="Conhecer detalhes do ${app.name}">Conhecer →</button></div></article>`).join("");
  $$(".app-card").forEach((card)=>{const open=()=>openApplicationDetails(card.dataset.app);card.addEventListener("click",open);card.addEventListener("keydown",(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});});
  $("#users-body").innerHTML = state.users.map((user) => `<tr><td><strong>${user.displayName || "Sem nome"}</strong>${user.isOwner ? " · Proprietário" : ""}</td><td>${user.email || "—"}</td><td>${roleLabel(user.isOwner ? "owner" : user.role)}</td><td>${user.institutionName || "Acesso global"}</td><td><span class="status">${statusLabel(user.status)}</span></td></tr>`).join("");
  renderInvitations();
  renderAccessAuthorizations();
  renderIdentities();
  renderLicenses();
  renderAudit();
  $("#license-institution").innerHTML = state.institutions.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  refreshLicenseCampuses();
  $("#campus-institution").innerHTML = state.institutions.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  $("#license-user").innerHTML = state.users.filter((item) => item.status === "active").map((item) => `<option value="${item.id}">${item.displayName || item.email}</option>`).join("");
  $("#identity-user").innerHTML = state.users.filter((item) => item.status === "active").map((item) => `<option value="${item.id}">${item.displayName || item.email}</option>`).join("");
  $("#identity-provider").innerHTML = state.identityProviders.map((item) => `<option value="${item.slug}">${item.name} · ${item.protocol.toUpperCase()} (${statusLabel(item.status)})</option>`).join("");
  $("#invitation-institution").innerHTML = state.institutions.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  refreshInvitationCampuses();
  $("#license-apps").innerHTML = state.applications.map((app) => `<label><input type="checkbox" name="application" value="${app.slug}">${app.name}</label>`).join("");
  $("#access-apps").innerHTML = state.applications.map((app) => `<label><input type="checkbox" name="access-application" value="${app.slug}">${app.name}</label>`).join("");
  const expiry = new Date(); expiry.setFullYear(expiry.getFullYear() + 1);
  $("#license-expiration").value = expiry.toISOString().slice(0, 10);
  const invitationExpiry = new Date(); invitationExpiry.setDate(invitationExpiry.getDate() + 7);
  $("#invitation-expiration").value = invitationExpiry.toISOString().slice(0, 10);
  $("#access-expiration").value = expiry.toISOString().slice(0, 10);
}

function renderAccessAuthorizations() {
  $("#accesses-empty").classList.toggle("hidden", state.accessAuthorizations.length > 0);
  $("#accesses-body").innerHTML = state.accessAuthorizations.map((item) => `<tr><td><strong>${item.displayName}</strong><br><span>${item.email || "Sem e-mail"}</span></td><td>${item.applications || "—"}</td><td>${formatDate(item.expiresAt, false)}</td><td>${formatDate(item.lastUsedAt)}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span></td><td>${item.status === "active" ? `<button class="text-button revoke-access" data-id="${item.id}" type="button">Revogar</button>` : ""}</td></tr>`).join("");
  $$(".revoke-access").forEach((button) => button.addEventListener("click", () => revokeAccess(button.dataset.id)));
}

function openApplicationDetails(slug){const app=state.applications.find((item)=>item.slug===slug);if(!app)return;$("#application-detail-icon").src=app.iconUrl||`https://rgbittencourt.github.io/classatrium/assets/apps/${app.slug}-icone.svg`;$("#application-detail-icon").alt=`Ícone do ${app.name}`;$("#application-detail-name").innerHTML=applicationWordmark(app.name);$("#application-detail-description").textContent=app.description||"Ferramenta do Ecossistema Class.";$("#application-detail-version").textContent=app.version?`v${app.version}`:"Em desenvolvimento";$("#application-detail-status").textContent=statusLabel(app.status);let capabilities=[];try{capabilities=JSON.parse(app.capabilitiesJson||"[]");}catch{}$("#application-detail-capabilities").innerHTML=(capabilities.length?capabilities:["Consulte o manual para conhecer as funcionalidades disponíveis."]).map((item)=>`<li>${item}</li>`).join("");const manual=$("#application-detail-manual");manual.href=app.manualUrl||app.launchUrl||"#";manual.classList.toggle("hidden",!app.manualUrl&&!app.launchUrl);$("#application-dialog").showModal();}

function renderInvitations() {
  $("#invitations-empty").classList.toggle("hidden", state.invitations.length > 0);
  $("#invitations-body").innerHTML = state.invitations.map((item) => `<tr><td><strong>${item.email}</strong></td><td>${item.institutionName || "—"}</td><td>${roleLabel(item.intendedRole)}</td><td>${formatDate(item.expiresAt, false)}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span>${item.status === "pending" ? `<br><button class="text-button revoke-invitation" data-id="${item.id}" type="button">Revogar</button>` : ""}</td></tr>`).join("");
  $$(".revoke-invitation").forEach((button) => button.addEventListener("click", () => revokeInvitation(button.dataset.id)));
}

function renderIdentities() {
  $("#identities-empty").classList.toggle("hidden", state.identities.length > 0);
  $("#identities-body").innerHTML = state.identities.map((item) => `<tr><td><strong>${item.displayName}</strong></td><td>${item.providerName || item.provider}</td><td><code>${item.subjectFingerprint}…</code></td><td>${formatDate(item.lastSeenAt)}</td></tr>`).join("");
}

function renderLicenses() {
  $("#licenses-empty").classList.toggle("hidden", state.licenses.length > 0);
  $("#licenses-body").innerHTML = state.licenses.map((item) => `<tr><td><strong>${item.publicLicenseId}</strong></td><td>${item.subjectType === "user" ? "Pessoa" : item.subjectType === "campus" ? "Câmpus" : "Instituição"}: ${item.subjectName || item.subjectId}</td><td>${item.entitlements}</td><td>${formatDate(item.expiresAt, false)}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span>${item.status === "active" ? `<br><button class="text-button revoke-license" data-id="${item.id}" type="button">Revogar</button>` : ""}</td></tr>`).join("");
  $$(".revoke-license").forEach((button) => button.addEventListener("click", () => revokeLicense(button.dataset.id)));
}

async function createInstitution(event) {
  event.preventDefault();
  if (event.submitter?.value === "cancel") return $("#institution-dialog").close();
  $("#institution-error").textContent = "";
  try {
    await api("/institutions", { method: "POST", body: JSON.stringify({ name: $("#institution-name").value, slug: $("#institution-slug").value, domains: $("#institution-domains").value, campusName: $("#institution-campus").value }) });
    [state.dashboard, state.institutions, state.campuses, state.audit] = await Promise.all([api("/dashboard"), api("/institutions"), api("/campuses"), api("/audit-events?limit=100")]);
    $("#institution-dialog").close(); $("#institution-form").reset(); renderAll(); selectView("institutions"); toast("Instituição cadastrada.");
  } catch (error) { $("#institution-error").textContent = `Não foi possível cadastrar: ${error.message}.`; }
}

async function createCampus(event){event.preventDefault();if(event.submitter?.value==="cancel")return $("#campus-dialog").close();$("#campus-error").textContent="";try{await api("/campuses",{method:"POST",body:JSON.stringify({institutionId:$("#campus-institution").value,name:$("#campus-name").value,slug:$("#campus-slug").value})});[state.dashboard,state.institutions,state.campuses,state.audit]=await Promise.all([api("/dashboard"),api("/institutions"),api("/campuses"),api("/audit-events?limit=100")]);$("#campus-dialog").close();$("#campus-form").reset();renderAll();selectView("campuses");toast("Câmpus cadastrado.");}catch(error){$("#campus-error").textContent=`Não foi possível cadastrar: ${error.message}.`;}}

function openMemberImport(id){const campus=state.campuses.find((item)=>item.id===id);$("#import-members-form").dataset.campusId=id;$("#import-campus-name").textContent=`${campus?.institutionName||""} · ${campus?.name||"Câmpus"}`;$("#import-members-dialog").showModal();}

function parseCsv(text){const lines=String(text||"").replace(/^\uFEFF/,"").split(/\r?\n/).filter((line)=>line.trim());if(!lines.length)return[];const delimiter=(lines[0].match(/;/g)||[]).length>(lines[0].match(/,/g)||[]).length?";":",";const rows=lines.map((line)=>line.split(delimiter).map((cell)=>cell.trim().replace(/^"|"$/g,"")));const header=rows[0].map((cell)=>cell.toLowerCase());const start=header.includes("email")?1:0;const nameIndex=header.indexOf("nome");const emailIndex=header.indexOf("email");const roleIndex=header.indexOf("papel");return rows.slice(start).map((row)=>({name:row[nameIndex>=0?nameIndex:0]||"",email:row[emailIndex>=0?emailIndex:1]||"",role:row[roleIndex>=0?roleIndex:2]||"teacher"}));}

async function importCampusMembers(event){event.preventDefault();if(event.submitter?.value==="cancel")return $("#import-members-dialog").close();$("#import-members-error").textContent="";try{let text=$("#members-csv-text").value;const file=$("#members-csv").files[0];if(file)text=await file.text();const members=parseCsv(text);if(!members.length)throw new Error("lista_vazia");const result=await api(`/campuses/${encodeURIComponent(event.currentTarget.dataset.campusId)}/members/import`,{method:"POST",body:JSON.stringify({members})});[state.dashboard,state.institutions,state.campuses,state.users,state.audit]=await Promise.all([api("/dashboard"),api("/institutions"),api("/campuses"),api("/users"),api("/audit-events?limit=100")]);$("#import-members-dialog").close();$("#import-members-form").reset();renderAll();selectView("campuses");toast(`${result.created} pessoa(s) criada(s), ${result.updated} atualizada(s), ${result.rejected} rejeitada(s).`);}catch(error){$("#import-members-error").textContent=`Não foi possível importar: ${error.message}.`;}}

function refreshInvitationCampuses(){const institutionId=$("#invitation-institution").value;$("#invitation-campus").innerHTML='<option value="">Sem câmpus específico</option>'+state.campuses.filter((item)=>item.institutionId===institutionId).map((item)=>`<option value="${item.id}">${item.name}</option>`).join("");}

function refreshLicenseCampuses(){const institutionId=$("#license-institution").value;const campuses=state.campuses.filter((item)=>item.institutionId===institutionId);$("#license-campus").innerHTML=campuses.length?campuses.map((item)=>`<option value="${item.id}">${item.name}</option>`).join(""):'<option value="">Nenhum câmpus cadastrado nesta instituição</option>';$("#issue-license").disabled=$("#license-subject-type").value==="campus"&&!campuses.length;}

async function revokeInvitation(id) {
  if (!confirm("Revogar este convite pendente?")) return;
  await api(`/invitations/${encodeURIComponent(id)}/revoke`, { method: "POST", body: "{}" });
  [state.invitations, state.audit] = await Promise.all([api("/invitations"), api("/audit-events?limit=100")]); renderInvitations(); renderAudit(); toast("Convite revogado.");
}

async function revokeLicense(id) {
  if (!confirm("Revogar esta licença? Os acessos concedidos por ela deixarão de funcionar.")) return;
  await api(`/licenses/${encodeURIComponent(id)}/revoke`, { method: "POST", body: "{}" });
  [state.dashboard, state.licenses, state.audit] = await Promise.all([api("/dashboard"), api("/licenses"), api("/audit-events?limit=100")]); renderAll(); selectView("licenses"); toast("Licença revogada.");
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
    const subjectType = $("#license-subject-type").value;
    await api("/licenses", { method: "POST", body: JSON.stringify({ subjectType, institutionId: $("#license-institution").value, campusId: $("#license-campus").value, userId: $("#license-user").value, appSlugs, expiresAt: new Date(`${$("#license-expiration").value}T23:59:59`).toISOString() }) });
    [state.dashboard, state.licenses, state.audit] = await Promise.all([api("/dashboard"), api("/licenses"), api("/audit-events?limit=100")]);
    $("#license-dialog").close();
    renderAll(); selectView("licenses"); toast("Licença emitida e registrada na auditoria.");
  } catch (error) { $("#license-error").textContent = `Não foi possível emitir: ${error.message}.`; }
}

async function createAccessAuthorization(event) {
  event.preventDefault();
  if (event.submitter?.value === "cancel") return $("#access-dialog").close();
  const appSlugs = $$('input[name="access-application"]:checked').map((input) => input.value);
  if (!appSlugs.length) return $("#access-error").textContent = "Selecione pelo menos uma ferramenta.";
  $("#access-error").textContent = "";
  try {
    const created = await api("/access-authorizations", { method: "POST", body: JSON.stringify({
      displayName: $("#access-display-name").value,
      email: $("#access-email").value || null,
      appSlugs,
      expiresAt: new Date(`${$("#access-expiration").value}T23:59:59`).toISOString()
    }) });
    state.accessAuthorizations = await api("/access-authorizations");
    $("#access-dialog").close();
    $("#access-form").reset();
    $("#access-code").textContent = created.accessCode;
    renderAll(); selectView("accesses");
    $("#access-code-dialog").showModal();
  } catch (error) { $("#access-error").textContent = `Não foi possível liberar o acesso: ${error.message}.`; }
}

async function revokeAccess(id) {
  if (!confirm("Revogar este código pessoal? A pessoa perderá o acesso pelo ClassAtrium.")) return;
  try {
    await api(`/access-authorizations/${encodeURIComponent(id)}/revoke`, { method: "POST", body: "{}" });
    state.accessAuthorizations = await api("/access-authorizations");
    renderAccessAuthorizations();
    toast("Acesso revogado.");
  } catch { toast("Não foi possível revogar o acesso."); }
}

async function createInvitation(event) {
  event.preventDefault();
  if (event.submitter?.value === "cancel") return $("#invitation-dialog").close();
  $("#invitation-error").textContent = "";
  try {
    const created = await api("/invitations", { method: "POST", body: JSON.stringify({
      email: $("#invitation-email").value,
      institutionId: $("#invitation-institution").value,
      campusId: $("#invitation-campus").value || null,
      role: $("#invitation-role").value,
      expiresAt: new Date(`${$("#invitation-expiration").value}T23:59:59`).toISOString()
    }) });
    [state.dashboard, state.invitations, state.audit] = await Promise.all([api("/dashboard"), api("/invitations"), api("/audit-events?limit=100")]);
    $("#invitation-dialog").close();
    $("#invitation-form").reset();
    $("#invite-code").textContent = `${location.origin}/#invite=${created.inviteCode}`;
    renderAll(); selectView("invitations");
    $("#invite-code-dialog").showModal();
  } catch (error) { $("#invitation-error").textContent = `Não foi possível criar: ${error.message}.`; }
}

async function acceptInvitation(event) {
  event.preventDefault();
  $("#accept-error").textContent = "";
  try {
    const accepted = await api("/invitations/accept", {
      method: "POST",
      body: JSON.stringify({ code: event.currentTarget.dataset.code, displayName: $("#accept-display-name").value })
    });
    sessionStorage.removeItem("classclavis_invite_code");
    $("#accept-form-area").classList.add("hidden");
    $("#accept-success").classList.remove("hidden");
    $("#accept-success-copy").textContent = `${accepted.displayName}, seu vínculo como ${roleLabel(accepted.role)} foi criado com sucesso.`;
  } catch (error) {
    const messages = {
      invalid_invitation_code: "Este código não é válido.",
      invitation_already_used: "Este convite já foi utilizado ou cancelado.",
      invitation_expired: "Este convite expirou. Solicite um novo convite.",
      existing_user_inactive: "Este usuário está inativo e precisa de revisão administrativa."
    };
    $("#accept-error").textContent = messages[error.message] || "Não foi possível aceitar o convite.";
  }
}

async function linkIdentity(event) {
  event.preventDefault();
  if (event.submitter?.value === "cancel") return $("#identity-dialog").close();
  $("#identity-error").textContent = "";
  try {
    await api("/external-identities", { method: "POST", body: JSON.stringify({
      userId: $("#identity-user").value,
      providerSlug: $("#identity-provider").value,
      subject: $("#identity-subject").value
    }) });
    [state.identities, state.audit] = await Promise.all([api("/external-identities"), api("/audit-events?limit=100")]);
    $("#identity-dialog").close();
    $("#identity-subject").value = "";
    renderIdentities(); renderAudit();
    selectView("identities"); toast("Identidade vinculada sem armazenar o identificador original.");
  } catch (error) {
    const messages = {
      external_identity_already_linked: "Esta identidade já pertence a outra pessoa.",
      invalid_external_subject: "O identificador informado não é válido.",
      user_not_found_or_inactive: "A pessoa selecionada não está ativa."
    };
    $("#identity-error").textContent = messages[error.message] || "Não foi possível vincular a identidade.";
  }
}

async function openClassAtrium() {
  const popup = window.open("", "_blank");
  try {
    const session = await api("/sessions/portal", { method: "POST", body: "{}" });
    const fragment = new URLSearchParams({ clavis: session.apiBase, grant: session.accessToken });
    const destination = `${session.launchUrl.replace(/#.*$/, "")}#${fragment}`;
    if (popup) popup.location = destination;
    else window.open(destination, "_blank", "noopener");
    [state.dashboard, state.audit] = await Promise.all([api("/dashboard"), api("/audit-events?limit=100")]);
    renderAudit();
  } catch (error) {
    if (popup) popup.close();
    toast("Não foi possível criar a sessão segura do ClassAtrium.");
  }
}

function toggleLicenseSubject() {
  const type = $("#license-subject-type").value;
  $("#license-user-label").classList.toggle("hidden", type !== "user");
  $("#license-institution-label").classList.toggle("hidden", type === "user");
  $("#license-campus-label").classList.toggle("hidden", type !== "campus");
  $("#license-scope-help").textContent = type === "institution" ? "Libera as ferramentas para todos os membros ativos da instituição." : type === "campus" ? "Libera somente para os membros vinculados ao câmpus escolhido." : "Libera somente para a pessoa escolhida.";
  refreshLicenseCampuses();
}

function statusLabel(value) { return ({ active: "Ativo", pilot: "Piloto", pending: "Pendente", allowed: "Permitido", revoked: "Revogado" })[value] || value || "—"; }
function roleLabel(value) { return ({ owner: "Proprietário", institution_admin: "Administrador institucional", campus_manager: "Gestor de câmpus", teacher: "Professor", student: "Estudante", auditor: "Auditor" })[value] || value || "—"; }
function eventLabel(value) { return ({ institution_created: "Instituição cadastrada", campus_created: "Câmpus cadastrado", campus_members_imported: "Lista do câmpus importada", access_authorized: "Acesso ao Atrium liberado", access_revoked: "Acesso ao Atrium revogado", user_session_denied: "Código de acesso recusado", license_issued: "Licença emitida", license_revoked: "Licença revogada", invitation_created: "Convite criado", invitation_revoked: "Convite revogado", invitation_accepted: "Convite aceito", external_identity_linked: "Identidade vinculada", external_identity_resolved: "Identidade reconhecida", portal_session_issued: "Sessão do ClassAtrium emitida" })[value] || value?.replaceAll("_", " ") || "—"; }
function reasonLabel(value) { return ({ owner_action: "Ação do proprietário", short_lived_grant: "Concessão temporária", invalid_or_expired_access: "Código inválido, vencido ou revogado", valid_single_use_code: "Convite válido de uso único" })[value] || value || "—"; }
function formatDate(value, time = true) { if (!value) return "—"; return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", ...(time ? { timeStyle: "short" } : {}) }).format(new Date(value)); }
function toast(message) { const node = $("#toast"); node.textContent = message; node.classList.add("show"); setTimeout(() => node.classList.remove("show"), 3200); }

$$('.tab').forEach((tab) => tab.addEventListener("click", () => selectView(tab.dataset.view)));
$$('[data-go]').forEach((button) => button.addEventListener("click", () => selectView(button.dataset.go)));
$("#open-license-dialog").addEventListener("click", () => $("#license-dialog").showModal());
$("#open-institution-dialog").addEventListener("click", () => $("#institution-dialog").showModal());
$("#open-campus-dialog").addEventListener("click", () => $("#campus-dialog").showModal());
$("#open-access-dialog").addEventListener("click", () => $("#access-dialog").showModal());
$("#open-invitation-dialog").addEventListener("click", () => $("#invitation-dialog").showModal());
$("#open-identity-dialog").addEventListener("click", () => $("#identity-dialog").showModal());
$("#license-form").addEventListener("submit", issueLicense);
$("#institution-form").addEventListener("submit", createInstitution);
$("#campus-form").addEventListener("submit", createCampus);
$("#import-members-form").addEventListener("submit", importCampusMembers);
$("#access-form").addEventListener("submit", createAccessAuthorization);
$("#copy-access-code").addEventListener("click", async () => { await navigator.clipboard.writeText($("#access-code").textContent); toast("Código copiado."); });
$("#invitation-form").addEventListener("submit", createInvitation);
$("#license-subject-type").addEventListener("change", toggleLicenseSubject);
$("#license-institution").addEventListener("change", refreshLicenseCampuses);
$("#invitation-institution").addEventListener("change", refreshInvitationCampuses);
$("#accept-invitation-form").addEventListener("submit", acceptInvitation);
$("#identity-form").addEventListener("submit", linkIdentity);
$("#open-atrium").addEventListener("click", openClassAtrium);
$("#owner-access-form").addEventListener("submit", ownerAccess);
$("#logout").addEventListener("click", () => { sessionStorage.removeItem("classclavis_owner_token"); location.reload(); });
initialize();
