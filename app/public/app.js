const state = { token: "", dashboard: null, institutions: [], campuses: [], applications: [], users: [], accessAuthorizations: [], invitations: [], identityProviders: [], identities: [], licenses: [], audit: [], retention: null };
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
  return localStorage.getItem("classclavis_owner_token") || sessionStorage.getItem("classclavis_owner_token") || "";
}

function obtainClassAtriumLaunch() {
  const params = new URLSearchParams(location.hash.slice(1));
  const apiBase = params.get("clavis");
  const grant = params.get("grant");
  if (!apiBase && !grant) return null;
  history.replaceState(null, "", `${location.pathname}${location.search}`);
  if (!apiBase || !grant) return null;
  try {
    const parsed = new URL(apiBase);
    if (parsed.origin !== location.origin || parsed.pathname.replace(/\/$/, "") !== "/api/v1") return null;
  } catch { return null; }
  return { grant };
}

async function exchangeClassAtriumLaunch() {
  const launch = obtainClassAtriumLaunch();
  if (!launch) return false;
  const response = await fetch("/api/v1/sessions/owner/from-application-grant", {
    method: "POST",
    headers: { Authorization: `Bearer ${launch.grant}`, "Content-Type": "application/json" },
    body: "{}"
  });
  const session = await response.json().catch(() => ({}));
  if (!response.ok || !session.accessToken) return false;
  localStorage.setItem("classclavis_owner_token", session.accessToken);
  sessionStorage.removeItem("classclavis_owner_token");
  return true;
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
  if (!obtainToken()) await exchangeClassAtriumLaunch();
  state.token = obtainToken();
  if (!state.token) return showAccessPanel();
  try {
    const [me, dashboard, institutions, campuses, applications, users, accessAuthorizations, invitations, identityProviders, identities, licenses, audit, retention] = await Promise.all([
      api("/me"), api("/dashboard"), api("/institutions"), api("/campuses"), api("/applications"), api("/users"), api("/access-authorizations"), api("/invitations"), api("/identity-providers"), api("/external-identities"), api("/licenses"), api("/audit-events?limit=100"), api("/retention/report")
    ]);
    Object.assign(state, { dashboard, institutions, campuses, applications, users, accessAuthorizations, invitations, identityProviders, identities, licenses, audit, retention });
    $("#owner-name").textContent = me.name;
    $("#owner-email").textContent = me.email || "rogerio.bittencourt@ifsc.edu.br";
    $("#logout").classList.remove("hidden");
    $("#workspace").classList.remove("hidden");
    $("#open-atrium").classList.remove("hidden");
    renderAll();
  } catch (error) {
    localStorage.removeItem("classclavis_owner_token");
    sessionStorage.removeItem("classclavis_owner_token");
    showAccessPanel(error.message === "unauthorized");
  }
}

function renderRetention() {
  const target = $("#retention-summary");
  if (!target || !state.retention) return;
  const selected = state.retention.categories.filter(({ key }) => key === "ownerLoginChallenges" || key === "ownerSessions");
  target.innerHTML = selected.map((item) => `<div class="mini-row"><strong>${item.label}</strong><span>${item.eligibleRecords} registro(s) elegível(is) · corte ${new Date(item.cutoff).toLocaleDateString("pt-BR", { timeZone: "UTC" })}</span></div>`).join("");
}

async function runRetentionPurge() {
  const message = $("#retention-message");
  message.textContent = "";
  const accepted = window.confirm("Confirma o expurgo manual de desafios encerrados há mais de 30 dias e sessões administrativas encerradas há mais de 90 dias? A auditoria será preservada.");
  if (!accepted) return;
  try {
    const result = await api("/retention/purge", { method: "POST", body: JSON.stringify({ confirm: "EXCLUIR_DESAFIOS_E_SESSOES_VENCIDOS" }) });
    message.textContent = `Expurgo concluído: ${result.deletesPerformed} registro(s) removido(s). Auditoria preservada.`;
    state.retention = await api("/retention/report");
    renderRetention();
  } catch {
    message.textContent = "Não foi possível executar o expurgo. Nenhuma nova tentativa automática será feita.";
  }
}

function showAccessPanel(invalid = false) {
  $("#workspace").classList.add("hidden");
  $("#logout").classList.add("hidden");
  $("#access-panel").classList.remove("hidden");
  if (invalid) $("#access-panel .access-card__description").textContent = "A sessão administrativa expirou ou não é válida. Abra novamente o ClassClavis pelo acesso autorizado.";
  const linkedChallenge = new URLSearchParams(location.search).get("owner_challenge");
  if (linkedChallenge && /^[0-9a-f-]{36}$/i.test(linkedChallenge)) {
    sessionStorage.setItem("classclavis_owner_challenge", linkedChallenge);
    history.replaceState(null, "", location.pathname);
  }
  const challengeId = sessionStorage.getItem("classclavis_owner_challenge");
  if (challengeId) {
    $("#owner-access-form").dataset.challengeId = challengeId;
    $("#owner-access-email").disabled = true;
    $("#owner-code-label").classList.remove("hidden");
    $("#owner-access-code").required = true;
    $("#owner-access-submit").textContent = "Confirmar código e entrar →";
    $("#owner-access-message").textContent = "Use o código de uso único enviado ao e-mail do proprietário.";
  }
}

async function ownerAccess(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = $("#owner-access-error");
  error.textContent = "";
  try {
    const challengeId = form.dataset.challengeId;
    if (!challengeId) {
      const response = await fetch("/api/v1/sessions/owner/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: $("#owner-access-email").value }) });
      const challenge = await response.json();
      if (!response.ok || !challenge.challengeId) throw new Error("email_not_recognized");
      form.dataset.challengeId = challenge.challengeId;
      sessionStorage.setItem("classclavis_owner_challenge", challenge.challengeId);
      $("#owner-access-email").disabled = true;
      $("#owner-code-label").classList.remove("hidden");
      $("#owner-access-code").required = true;
      $("#owner-access-submit").textContent = "Confirmar código e entrar →";
      $("#owner-access-message").textContent = challenge.emailDeliveryStatus === "preview" ? "Homologação local: " + challenge.previewCode : "Enviamos um código de uso único para o e-mail do proprietário.";
      $("#owner-access-code").focus();
      return;
    }
    const response = await fetch("/api/v1/sessions/owner", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ challengeId, code: $("#owner-access-code").value }) });
    const session = await response.json();
    if (!response.ok) throw new Error(session.error || "unauthorized");
    sessionStorage.removeItem("classclavis_owner_challenge");
    localStorage.setItem("classclavis_owner_token", session.accessToken);
    sessionStorage.removeItem("classclavis_owner_token");
    location.reload();
  } catch {
    error.textContent = "Não foi possível confirmar a entrada. Verifique o e-mail ou o código e tente novamente.";
  }
}

async function ownerLogout() {
  try { await api("/sessions/owner/revoke", { method: "POST", body: "{}" }); } catch {}
  localStorage.removeItem("classclavis_owner_token");
  sessionStorage.removeItem("classclavis_owner_token");
  sessionStorage.removeItem("classclavis_owner_challenge");
  location.reload();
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
  $("#institutions-body").innerHTML = state.institutions.map((item) => `<tr><td><strong>${item.name}</strong><br><span>${item.slug}</span><br><small>Escopo: instituição inteira</small></td><td>${item.domains || "Nenhum domínio"}</td><td>${item.members}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span></td><td><button class="text-button edit-institution" data-id="${item.id}" type="button">Editar</button><br><button class="text-button delete-institution" data-id="${item.id}" type="button">Excluir</button></td></tr>`).join("");
  $$(".edit-institution").forEach((button)=>button.addEventListener("click",()=>openManage("institution",button.dataset.id)));
  $$(".delete-institution").forEach((button)=>button.addEventListener("click",()=>performDelete("institution",button.dataset.id)));
  $("#campuses-body").innerHTML = state.campuses.map((item) => `<tr><td><strong>${item.name}</strong><br><span>${item.slug}</span></td><td>${item.institutionName}</td><td>${item.members}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span></td><td><button class="text-button edit-campus" data-id="${item.id}" type="button">Editar</button><br><button class="text-button import-campus-members" data-id="${item.id}" type="button">Importar lista</button><br><button class="text-button delete-campus" data-id="${item.id}" type="button">Excluir</button></td></tr>`).join("");
  $$(".import-campus-members").forEach((button)=>button.addEventListener("click",()=>openMemberImport(button.dataset.id)));
  $$(".edit-campus").forEach((button)=>button.addEventListener("click",()=>openManage("campus",button.dataset.id)));
  $$(".delete-campus").forEach((button)=>button.addEventListener("click",()=>performDelete("campus",button.dataset.id)));
  $("#applications-grid").innerHTML = state.applications.map((app) => `<article class="app-card" data-app="${app.slug}" tabindex="0" role="button" aria-label="Conhecer ${app.name}"><div><div class="app-card__brand"><img src="${app.iconUrl || `https://rgbittencourt.github.io/classatrium/assets/apps/${app.slug}-icone.svg`}" alt="Ícone do ${app.name}"><div><h3>${applicationWordmark(app.name)}</h3><span class="app-card__version">v${app.version || "em desenvolvimento"}</span></div></div><p>${app.description || "Ferramenta do Ecossistema Class disponível para autorização."}</p></div><div class="app-card__meta"><span class="status ${app.status}">${statusLabel(app.status)}</span><button class="text-button" type="button" aria-label="Conhecer detalhes do ${app.name}">Conhecer →</button></div></article>`).join("");
  $$(".app-card").forEach((card)=>{const open=()=>openApplicationDetails(card.dataset.app);card.addEventListener("click",open);card.addEventListener("keydown",(event)=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();open();}});});
  $("#users-body").innerHTML = state.users.map((user) => `<tr><td><strong>${user.displayName || "Sem nome"}</strong>${user.isOwner ? " · Proprietário" : ""}</td><td>${user.email || "—"}</td><td>${roleLabel(user.isOwner ? "owner" : user.role)}</td><td>${user.institutionName || (user.isOwner ? "Acesso global" : "Reconhecimento pelo domínio")}${user.campusName ? `<br><span>${user.campusName}</span>` : ""}</td><td><span class="status ${user.status}">${statusLabel(user.status)}</span></td><td>${user.isOwner ? "Protegido" : `<button class="text-button edit-user" data-id="${user.id}" type="button">Editar</button><br><button class="text-button delete-user" data-id="${user.id}" type="button">Excluir</button>`}</td></tr>`).join("");
  $$(".edit-user").forEach((button)=>button.addEventListener("click",()=>openManage("user",button.dataset.id)));
  $$(".delete-user").forEach((button)=>button.addEventListener("click",()=>performDelete("user",button.dataset.id)));
  renderInvitations();
  renderAccessAuthorizations();
  renderIdentities();
  renderLicenses();
  renderAudit();
  renderRetention();
  $("#license-institution").innerHTML = state.institutions.filter((item)=>item.status==="active").map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  refreshLicenseCampuses();
  $("#campus-institution").innerHTML = state.institutions.filter((item)=>item.status==="active").map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  $("#license-user").innerHTML = state.users.filter((item) => item.status === "active").map((item) => `<option value="${item.id}">${item.displayName || item.email}</option>`).join("");
  $("#identity-user").innerHTML = state.users.filter((item) => item.status === "active").map((item) => `<option value="${item.id}">${item.displayName || item.email}</option>`).join("");
  $("#identity-provider").innerHTML = state.identityProviders.map((item) => `<option value="${item.slug}">${item.name} · ${item.protocol.toUpperCase()} (${statusLabel(item.status)})</option>`).join("");
  $("#invitation-institution").innerHTML = state.institutions.filter((item)=>item.status==="active").map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  $("#manage-institution").innerHTML = state.institutions.map((item) => `<option value="${item.id}">${item.name}</option>`).join("");
  refreshInvitationCampuses();
  $("#license-apps").innerHTML = state.applications.map((app) => `<label><input type="checkbox" name="application" value="${app.slug}">${app.name}</label>`).join("");
  $("#access-apps").innerHTML = state.applications.map((app) => `<label><input type="checkbox" name="access-application" value="${app.slug}">${app.name}</label>`).join("");
  $("#grant-edit-apps").innerHTML = state.applications.map((app) => `<label><input type="checkbox" name="grant-edit-application" value="${app.slug}">${app.name}</label>`).join("");
  const expiry = new Date(); expiry.setFullYear(expiry.getFullYear() + 1);
  $("#license-expiration").value = expiry.toISOString().slice(0, 10);
  const invitationExpiry = new Date(); invitationExpiry.setDate(invitationExpiry.getDate() + 7);
  $("#invitation-expiration").value = invitationExpiry.toISOString().slice(0, 10);
  $("#access-expiration").value = expiry.toISOString().slice(0, 10);
}

function renderAccessAuthorizations() {
  $("#accesses-empty").classList.toggle("hidden", state.accessAuthorizations.length > 0);
  $("#accesses-body").innerHTML = state.accessAuthorizations.map((item) => `<tr><td><strong>${item.displayName}</strong><br><span>${item.email || "Sem e-mail"}</span></td><td>${item.applications || "—"}</td><td>${item.isPermanent ? "Sem vencimento" : formatDate(item.expiresAt, false)}</td><td>${formatDate(item.lastUsedAt)}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span></td><td>${item.status === "active" ? `<button class="text-button edit-access" data-id="${item.id}" type="button">Editar</button><br><button class="text-button revoke-access" data-id="${item.id}" type="button">Revogar</button>` : ""}</td></tr>`).join("");
  $$(".revoke-access").forEach((button) => button.addEventListener("click", () => revokeAccess(button.dataset.id)));
  $$(".edit-access").forEach((button) => button.addEventListener("click", () => openGrantEdit("access",button.dataset.id)));
}

function openApplicationDetails(slug){const app=state.applications.find((item)=>item.slug===slug);if(!app)return;$("#application-detail-icon").src=app.iconUrl||`https://rgbittencourt.github.io/classatrium/assets/apps/${app.slug}-icone.svg`;$("#application-detail-icon").alt=`Ícone do ${app.name}`;$("#application-detail-name").innerHTML=applicationWordmark(app.name);$("#application-detail-description").textContent=app.description||"Ferramenta do Ecossistema Class.";$("#application-detail-version").textContent=app.version?`v${app.version}`:"Em desenvolvimento";$("#application-detail-status").textContent=statusLabel(app.status);let capabilities=[];try{capabilities=JSON.parse(app.capabilitiesJson||"[]");}catch{}$("#application-detail-capabilities").innerHTML=(capabilities.length?capabilities:["Consulte o manual para conhecer as funcionalidades disponíveis."]).map((item)=>`<li>${item}</li>`).join("");const manual=$("#application-detail-manual");manual.href=app.manualUrl||app.launchUrl||"#";manual.classList.toggle("hidden",!app.manualUrl&&!app.launchUrl);$("#application-dialog").showModal();}

function renderInvitations() {
  $("#invitations-empty").classList.toggle("hidden", state.invitations.length > 0);
  $("#invitations-body").innerHTML = state.invitations.map((item) => `<tr><td><strong>${item.email}</strong></td><td>${item.institutionName || "—"}${item.campusName?`<br><span>${item.campusName}</span>`:""}</td><td>${roleLabel(item.intendedRole)}</td><td>${formatDate(item.expiresAt, false)}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span></td><td>${item.status === "pending" ? `<button class="text-button copy-invitation" data-id="${item.id}" type="button">Usar como modelo</button><br><button class="text-button revoke-invitation" data-id="${item.id}" type="button">Revogar</button>` : ""}</td></tr>`).join("");
  $$(".revoke-invitation").forEach((button) => button.addEventListener("click", () => revokeInvitation(button.dataset.id)));
  $$(".copy-invitation").forEach((button) => button.addEventListener("click", () => copyInvitation(button.dataset.id)));
}

function renderIdentities() {
  $("#identities-empty").classList.toggle("hidden", state.identities.length > 0);
  $("#identities-body").innerHTML = state.identities.map((item) => `<tr><td><strong>${item.displayName}</strong></td><td>${item.providerName || item.provider}</td><td><code>${item.subjectFingerprint}…</code></td><td>${formatDate(item.lastSeenAt)}</td><td><button class="text-button unlink-identity" data-id="${item.id}" type="button">Desvincular</button></td></tr>`).join("");
  $$(".unlink-identity").forEach((button)=>button.addEventListener("click",()=>unlinkIdentity(button.dataset.id)));
}

function renderLicenses() {
  $("#licenses-empty").classList.toggle("hidden", state.licenses.length > 0);
  $("#licenses-body").innerHTML = state.licenses.map((item) => `<tr><td><strong>${item.publicLicenseId}</strong></td><td>${item.subjectType === "user" ? "Pessoa" : item.subjectType === "campus" ? "Câmpus" : "Instituição"}: ${item.subjectName || item.subjectId}</td><td>${item.entitlements}</td><td>${formatDate(item.expiresAt, false)}</td><td><span class="status ${item.status}">${statusLabel(item.status)}</span></td><td>${item.status === "active" ? `<button class="text-button edit-license" data-id="${item.id}" type="button">Editar</button><br><button class="text-button revoke-license" data-id="${item.id}" type="button">Revogar</button>` : ""}</td></tr>`).join("");
  $$(".revoke-license").forEach((button) => button.addEventListener("click", () => revokeLicense(button.dataset.id)));
  $$(".edit-license").forEach((button) => button.addEventListener("click", () => openGrantEdit("license",button.dataset.id)));
}

async function createInstitution(event) {
  event.preventDefault();
  if (event.submitter?.value === "cancel") return $("#institution-dialog").close();
  $("#institution-error").textContent = "";
  try {
    await api("/institutions", { method: "POST", body: JSON.stringify({ name: $("#institution-name").value, slug: $("#institution-slug").value, domains: $("#institution-domains").value }) });
    [state.dashboard, state.institutions, state.campuses, state.audit] = await Promise.all([api("/dashboard"), api("/institutions"), api("/campuses"), api("/audit-events?limit=100")]);
    $("#institution-dialog").close(); $("#institution-form").reset(); renderAll(); selectView("institutions"); toast("Instituição cadastrada.");
  } catch (error) { $("#institution-error").textContent = `Não foi possível cadastrar: ${error.message}.`; }
}

async function createCampus(event){event.preventDefault();if(event.submitter?.value==="cancel")return $("#campus-dialog").close();$("#campus-error").textContent="";try{await api("/campuses",{method:"POST",body:JSON.stringify({institutionId:$("#campus-institution").value,name:$("#campus-name").value,slug:$("#campus-slug").value})});[state.dashboard,state.institutions,state.campuses,state.audit]=await Promise.all([api("/dashboard"),api("/institutions"),api("/campuses"),api("/audit-events?limit=100")]);$("#campus-dialog").close();$("#campus-form").reset();renderAll();selectView("campuses");toast("Câmpus cadastrado.");}catch(error){$("#campus-error").textContent=`Não foi possível cadastrar: ${error.message}.`;}}

function openMemberImport(campusId){const campus=state.campuses.find((item)=>item.id===campusId);if(!campus)return;$("#import-members-form").dataset.campusId=campusId;$("#import-campus-name").textContent=`${campus.institutionName} · ${campus.name}`;$("#import-members-dialog").showModal();}

function parseCsv(text){const lines=String(text||"").replace(/^\uFEFF/,"").split(/\r?\n/).filter((line)=>line.trim());if(!lines.length)return[];const delimiter=(lines[0].match(/;/g)||[]).length>(lines[0].match(/,/g)||[]).length?";":",";const rows=lines.map((line)=>line.split(delimiter).map((cell)=>cell.trim().replace(/^"|"$/g,"")));const header=rows[0].map((cell)=>cell.toLowerCase());const start=header.includes("email")?1:0;const nameIndex=header.indexOf("nome");const emailIndex=header.indexOf("email");const roleIndex=header.indexOf("papel");return rows.slice(start).map((row)=>({name:row[nameIndex>=0?nameIndex:0]||"",email:row[emailIndex>=0?emailIndex:1]||"",role:row[roleIndex>=0?roleIndex:2]||"professor"}));}

async function importCampusMembers(event){event.preventDefault();if(event.submitter?.value==="cancel")return $("#import-members-dialog").close();$("#import-members-error").textContent="";try{let text=$("#members-csv-text").value;const file=$("#members-csv").files[0];if(file)text=await file.text();const members=parseCsv(text);if(!members.length)throw new Error("lista_vazia");const campusId=event.currentTarget.dataset.campusId;const result=await api(`/campuses/${encodeURIComponent(campusId)}/members/import`,{method:"POST",body:JSON.stringify({members})});[state.dashboard,state.institutions,state.campuses,state.users,state.audit]=await Promise.all([api("/dashboard"),api("/institutions"),api("/campuses"),api("/users"),api("/audit-events?limit=100")]);$("#import-members-dialog").close();$("#import-members-form").reset();renderAll();selectView("campuses");toast(`${result.created} pessoa(s) criada(s), ${result.updated} atualizada(s), ${result.rejected} rejeitada(s).`);}catch(error){$("#import-members-error").textContent=`Não foi possível importar: ${error.message}.`;}}

function refreshManageCampuses(){const institutionId=$("#manage-institution").value;$("#manage-campus").innerHTML='<option value="">Sem câmpus específico</option>'+state.campuses.filter((item)=>item.institutionId===institutionId).map((item)=>`<option value="${item.id}">${item.name}</option>`).join("");}

function openManage(type,id){const isInstitution=type==="institution",isCampus=type==="campus",item=isInstitution?state.institutions.find((entry)=>entry.id===id):isCampus?state.campuses.find((entry)=>entry.id===id):state.users.find((entry)=>entry.id===id);if(!item)return;$("#manage-type").value=type;$("#manage-id").value=id;$("#manage-title").textContent=isInstitution?"Editar instituição":isCampus?"Editar câmpus":"Editar pessoa";$("#manage-name").value=isInstitution||isCampus?item.name:item.displayName||"";$("#manage-email").value=item.email||"";$("#manage-domains").value=item.domains||"";$("#manage-status").value=item.status==="suspended"?"suspended":"active";$("#manage-email-label").classList.toggle("hidden",type!=="user");$("#manage-domains-label").classList.toggle("hidden",type!=="institution");$("#manage-institution-label").classList.toggle("hidden",type!=="user");$("#manage-campus-label").classList.toggle("hidden",type!=="user");$("#manage-role-label").classList.toggle("hidden",type!=="user");if(type==="user"){$("#manage-institution").value=item.institutionId||state.institutions[0]?.id||"";refreshManageCampuses();$("#manage-campus").value=state.campuses.find((campus)=>campus.name===item.campusName)?.id||"";$("#manage-role").value=roleCsvLabel(item.role);}$("#manage-error").textContent="";$("#manage-dialog").showModal();}

async function saveManagedResource(event){event.preventDefault();if(event.submitter?.value==="cancel")return $("#manage-dialog").close();const type=$("#manage-type").value,id=$("#manage-id").value;const plural=type==="institution"?"institutions":type==="campus"?"campuses":"users";const body={name:$("#manage-name").value,displayName:$("#manage-name").value,email:$("#manage-email").value,domains:$("#manage-domains").value,status:$("#manage-status").value,institutionId:$("#manage-institution").value,campusId:$("#manage-campus").value||null,role:$("#manage-role").value};try{await api(`/${plural}/${encodeURIComponent(id)}/update`,{method:"POST",body:JSON.stringify(body)});await reloadAdministrativeData();$("#manage-dialog").close();renderAll();selectView(type==="institution"?"institutions":type==="campus"?"campuses":"users");toast("Alterações salvas e auditadas.");}catch(error){$("#manage-error").textContent=`Não foi possível salvar: ${error.message}.`;}}

async function performDelete(type,id){const plural=type==="institution"?"institutions":type==="campus"?"campuses":"users";const label=type==="institution"?"esta instituição e todas as autorizações vinculadas":type==="campus"?"este câmpus e todas as autorizações vinculadas":"esta pessoa e todos os seus acessos";if(!window.confirm(`Excluir ${label}? Esta operação interrompe os acessos e não pode ser desfeita pela interface.`))return;try{await api(`/${plural}/${encodeURIComponent(id)}/delete`,{method:"POST",body:"{}"});await reloadAdministrativeData();if($("#manage-dialog").open)$("#manage-dialog").close();renderAll();selectView(type==="institution"?"institutions":type==="campus"?"campuses":"users");toast("Registro excluído e acessos vinculados revogados.");}catch(error){const message=error.message==="owner_is_protected"?"O proprietário global não pode ser excluído.":`Não foi possível excluir: ${error.message}.`;if($("#manage-dialog").open)$("#manage-error").textContent=message;else toast(message);}}
async function deleteManagedResource(){return performDelete($("#manage-type").value,$("#manage-id").value);}

function openGrantEdit(type,id){const item=(type==="access"?state.accessAuthorizations:state.licenses).find((entry)=>entry.id===id);if(!item)return;$("#grant-edit-type").value=type;$("#grant-edit-id").value=id;$("#grant-edit-title").textContent=type==="access"?"Alterar acesso ao Atrium":"Alterar licença";const selected=new Set(String(item.applicationSlugs||"").split(",").filter(Boolean));$$('input[name="grant-edit-application"]').forEach((input)=>input.checked=selected.has(input.value));$("#grant-edit-expiration").value=new Date(item.expiresAt).toISOString().slice(0,10);$("#grant-edit-error").textContent="";$("#grant-edit-dialog").showModal();}

async function saveGrantEdit(event){event.preventDefault();if(event.submitter?.value==="cancel")return $("#grant-edit-dialog").close();const type=$("#grant-edit-type").value,id=$("#grant-edit-id").value,appSlugs=$$('input[name="grant-edit-application"]:checked').map((input)=>input.value);if(!appSlugs.length)return $("#grant-edit-error").textContent="Selecione pelo menos uma ferramenta.";try{const resource=type==="access"?"access-authorizations":"licenses";await api(`/${resource}/${encodeURIComponent(id)}/update`,{method:"POST",body:JSON.stringify({appSlugs,expiresAt:new Date(`${$("#grant-edit-expiration").value}T23:59:59`).toISOString()})});await reloadAdministrativeData();$("#grant-edit-dialog").close();renderAll();selectView(type==="access"?"accesses":"licenses");toast("Concessão atualizada e auditada.");}catch(error){$("#grant-edit-error").textContent=`Não foi possível salvar: ${error.message}.`;}}

function copyInvitation(id){const item=state.invitations.find((entry)=>entry.id===id);if(!item)return;$("#invitation-email").value=item.email;$("#invitation-institution").value=state.institutions.find((entry)=>entry.name===item.institutionName)?.id||"";refreshInvitationCampuses();$("#invitation-campus").value=state.campuses.find((entry)=>entry.name===item.campusName)?.id||"";$("#invitation-role").value=roleCsvLabel(item.intendedRole);$("#invitation-dialog").showModal();}

async function unlinkIdentity(id){if(!confirm("Desvincular esta identidade externa? O histórico permanecerá na auditoria."))return;await api(`/external-identities/${encodeURIComponent(id)}/revoke`,{method:"POST",body:"{}"});await reloadAdministrativeData();renderAll();selectView("identities");toast("Identidade desvinculada.");}

async function reloadAdministrativeData(){const [dashboard,institutions,campuses,users,accessAuthorizations,invitations,identities,licenses,audit]=await Promise.all([api("/dashboard"),api("/institutions"),api("/campuses"),api("/users"),api("/access-authorizations"),api("/invitations"),api("/external-identities"),api("/licenses"),api("/audit-events?limit=100")]);Object.assign(state,{dashboard,institutions,campuses,users,accessAuthorizations,invitations,identities,licenses,audit});}

function refreshInvitationCampuses(){const institutionId=$("#invitation-institution").value;$("#invitation-campus").innerHTML='<option value="">Sem câmpus específico</option>'+state.campuses.filter((item)=>item.institutionId===institutionId).map((item)=>`<option value="${item.id}">${item.name}</option>`).join("");}

function refreshLicenseCampuses(){const institutionId=$("#license-institution").value;const campuses=state.campuses.filter((item)=>item.institutionId===institutionId&&item.status==="active");$("#license-campus").innerHTML=campuses.length?campuses.map((item)=>`<option value="${item.id}">${item.name}</option>`).join(""):'<option value="">Nenhum câmpus ativo nesta instituição</option>';$("#issue-license").disabled=$("#license-subject-type").value==="campus"&&!campuses.length;}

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
  $("#access-error").textContent = "";
  try {
    const replacePermanentOwnerAccess = $("#replace-permanent-owner-access").checked;
    if (replacePermanentOwnerAccess && !confirm("Esta substituição revogará todos os códigos permanentes anteriores do proprietário. Gerar o último código definitivo agora?")) return;
    const created = await api("/access-authorizations", { method: "POST", body: JSON.stringify({
      displayName: $("#access-display-name").value,
      email: $("#access-email").value,
      deliveryEmail: $("#access-delivery-email").value,
      appSlugs,
      expiresAt: new Date(`${$("#access-expiration").value}T23:59:59`).toISOString(),
      replacePermanentOwnerAccess
    }) });
    state.accessAuthorizations = await api("/access-authorizations");
    $("#access-dialog").close();
    $("#access-form").reset();
    $("#access-code").textContent = created.accessCode || `Código enviado para ${created.deliveryEmail}.${created.isPermanent ? " Acesso permanente do proprietário, sem vencimento." : ""}`;
    renderAll(); selectView("accesses");
    $("#access-code-dialog").showModal();
  } catch (error) { $("#access-error").textContent = error.message === "permanent_owner_access_already_exists" ? "Já existe um código permanente ativo para o proprietário. Ele continua válido e não foi alterado. Marque a substituição excepcional somente se o código tiver sido perdido." : `Não foi possível liberar o acesso: ${error.message}.`; }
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

function statusLabel(value) { return ({ active: "Ativo", pilot: "Piloto", pending: "Pendente", allowed: "Permitido", revoked: "Revogado", suspended: "Suspenso", accepted: "Aceito", expired: "Expirado" })[value] || value || "—"; }
function roleLabel(value) { return ({ owner: "Proprietário", institution_admin: "Administrador institucional", campus_manager: "Gestor de câmpus", teacher: "Professor", student: "Estudante", auditor: "Auditor" })[value] || value || "—"; }
function roleCsvLabel(value){return({institution_admin:"gestor_instituicao",campus_manager:"gestor_campus",teacher:"professor",student:"estudante",auditor:"auditor"})[value]||"professor";}
function eventLabel(value) { return ({ institution_created: "Instituição cadastrada", institution_updated:"Instituição alterada",institution_deleted:"Instituição excluída",institution_members_imported:"Lista institucional importada",campus_created: "Câmpus cadastrado",campus_updated:"Câmpus alterado",campus_deleted:"Câmpus excluído", campus_members_imported: "Lista do câmpus importada",user_updated:"Pessoa alterada",user_deleted:"Pessoa excluída", access_authorized: "Acesso ao Atrium liberado",access_updated:"Acesso ao Atrium alterado", access_revoked: "Acesso ao Atrium revogado", user_session_denied: "Código de acesso recusado", owner_login_requested:"Entrada administrativa solicitada",owner_login_email_sent:"Código administrativo enviado",owner_login_denied:"Entrada administrativa recusada",owner_session_issued:"Sessão administrativa emitida",owner_session_revoked:"Sessão administrativa encerrada", retention_purge_completed:"Expurgo de retenção concluído", license_issued: "Licença emitida",license_updated:"Licença alterada", license_revoked: "Licença revogada", invitation_created: "Convite criado", invitation_revoked: "Convite revogado", invitation_accepted: "Convite aceito", external_identity_linked: "Identidade vinculada",external_identity_unlinked:"Identidade desvinculada", external_identity_resolved: "Identidade reconhecida", portal_session_issued: "Sessão do ClassAtrium emitida" })[value] || value?.replaceAll("_", " ") || "—"; }
function reasonLabel(value) { return ({ owner_action: "Ação do proprietário", short_lived_grant: "Concessão temporária", invalid_or_expired_access: "Código inválido, vencido ou revogado", valid_single_use_code: "Convite válido de uso único",verified_owner_email:"E-mail do proprietário confirmado",transactional_email:"E-mail transacional",invalid_or_expired_code:"Código inválido, usado ou vencido",single_use_email_code:"Código de e-mail de uso único",owner_logout:"Encerramento pelo proprietário",unknown_owner_email:"E-mail não reconhecido" })[value] || value || "—"; }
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
$("#manage-form").addEventListener("submit", saveManagedResource);
$("#delete-managed").addEventListener("click", deleteManagedResource);
$("#manage-institution").addEventListener("change", refreshManageCampuses);
$("#grant-edit-form").addEventListener("submit", saveGrantEdit);
$("#access-form").addEventListener("submit", createAccessAuthorization);
$("#copy-access-code").addEventListener("click", async () => { await navigator.clipboard.writeText($("#access-code").textContent); toast("Código copiado."); });
$("#invitation-form").addEventListener("submit", createInvitation);
$("#license-subject-type").addEventListener("change", toggleLicenseSubject);
$("#license-institution").addEventListener("change", refreshLicenseCampuses);
$("#invitation-institution").addEventListener("change", refreshInvitationCampuses);
$("#accept-invitation-form").addEventListener("submit", acceptInvitation);
$("#identity-form").addEventListener("submit", linkIdentity);
$("#open-atrium").addEventListener("click", openClassAtrium);
$("#run-retention-purge").addEventListener("click", runRetentionPurge);
$("#owner-access-form").addEventListener("submit", ownerAccess);
$("#logout").addEventListener("click", ownerLogout);
initialize();
