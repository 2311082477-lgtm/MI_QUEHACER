const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const types = { custom: "Premio personalizado (entrega confirmada)", "first-choice": "Elegir tarea adicional", swap: "Intercambiar tareas", skip: "Saltar tarea sencilla", family: "Actividad del equipo o familia", "half-rest": "Medio día de descanso", "full-rest": "Día completo de descanso" };
const levels = [[0,"Recién llegado"],[100,"Aprendiz del hogar"],[250,"Colaborador"],[500,"Encargado del hogar"],[1000,"Organizador"],[2000,"Experto en quehaceres"]];
const dateText = value => value?.toDate ? value.toDate().toLocaleString("es-MX") : "Procesando…";
const available = task => !task.completada && ["pendiente","rechazada"].includes(task.estado || "pendiente") && !task.evidenciaActualId && !task.selectionRoundId;
export const isRewardsView = view => ["Mis méritos", "Recompensas", "Administración de recompensas"].includes(view);
let cleanup = () => {};
const seenLevels = new Map();
export function stopRewards() { cleanup(); cleanup = () => {}; }

export function mountRewards(root, ctx, view) {
  stopRewards();
  const { sdk, db, houseId, uid, owner, call, toast } = ctx;
  const base = `houses/${houseId}`, unsubs = [], dialogs = new Set();
  let closed = false, rewards = [], requests = [], offers = [], merit = null, events = [], active = false;
  cleanup = () => { closed = true; unsubs.forEach(fn => fn()); dialogs.forEach(el => el.remove()); };
  if (view === "Administración de recompensas" && !owner) { root.textContent = "Solo el propietario puede administrar recompensas."; return; }
  root.innerHTML = `<div class="page-heading"><div><h1>${escape(view)}</h1><p>${view === "Administración de recompensas" ? "Configura los premios de tu espacio y revisa las solicitudes de canje." : view === "Mis méritos" ? "Tu esfuerzo suma. Consulta tus puntos y tu progreso." : "Elige un premio y solicita canjear tus puntos."}</p></div></div><p class="reward-error" role="status" hidden></p><section class="card reward-activation"></section><section class="reward-summary"></section><div class="reward-actions"></div><section class="reward-catalog reward-grid"></section><section class="reward-offers"></section><section class="reward-history"></section>`;
  const errorBox = root.querySelector(".reward-error");
  function fail(error) {
    if (closed) return;
    const code = error?.code || "";
    errorBox.hidden = false;
    errorBox.textContent = /permission-denied|not-found|unimplemented/.test(code)
      ? "No se pudo conectar con las recompensas. El propietario debe comprobar que las funciones y las reglas de Firebase estén publicadas."
      : error?.message || "No se pudo cargar la información. Revisa la conexión.";
  }
  async function action(button, name, data, message) {
    if (!navigator.onLine) { toast("Necesitas conexión para confirmar esta operación.", "error"); return false; }
    button.disabled = true;
    try { await call(name, { houseId, ...data }); if (!closed) toast(message, "success"); return true; }
    catch (error) { fail(error); toast(error.message || "No se pudo completar la operación.", "error"); return false; }
    finally { if (button.isConnected) button.disabled = false; }
  }
  function listen(ref, fn, single = false) {
    unsubs.push(sdk.onSnapshot(ref, snap => { if (!closed) fn(single ? (snap.exists() ? snap.data() : null) : snap.docs.map(d => ({ ...d.data(), id: d.id }))); }, fail));
  }
  function activation() {
    if(ctx.serverReady===false){root.querySelector(".reward-activation").innerHTML='<strong>Servidor pendiente de activar</strong><p class="muted">Las pantallas están listas. Para habilitar puntos y canjes falta activar Blaze y publicar las funciones de Firebase.</p>';return;}
    root.querySelector(".reward-activation").innerHTML = active
      ? '<strong>Los méritos están activos</strong><p class="muted">Las nuevas tareas validadas suman puntos. Las solicitudes no descuentan puntos hasta su aprobación.</p>'
      : `<strong>Méritos y recompensas pendientes de activar</strong><p class="muted">${owner ? "Activa el sistema para empezar a reconocer nuevas tareas y cargar los seis premios iniciales. No se otorgan puntos retroactivos." : "El propietario debe activar los méritos y preparar los premios del espacio."}</p>${owner ? '<button class="btn primary" data-activate>Activar méritos y recompensas</button>' : ""}`;
    root.querySelector("[data-activate]")?.addEventListener("click", e => action(e.currentTarget, "initializeRewards", {}, "Méritos y recompensas activados."));
  }
  function summary() {
    const xp = merit?.xp || 0, index = levels.findLastIndex(l => xp >= l[0]), level = levels[index], next = levels[index + 1];
    const progress = next ? Math.floor((xp - level[0]) / (next[0] - level[0]) * 100) : 100;
    root.querySelector(".reward-summary").innerHTML = `<div class="reward-grid reward-metrics"><article class="card"><span class="muted">Puntos disponibles</span><strong class="stat-number">${merit?.balance || 0}</strong><small>Para canjear recompensas</small></article><article class="card"><span class="muted">Nivel ${index + 1}</span><strong>${escape(level[1])}</strong><span>${xp} XP acumulada</span><progress max="100" value="${progress}" aria-label="Progreso del nivel">${progress}%</progress><small>${next ? `${next[0] - xp} XP para el siguiente nivel` : "¡Alcanzaste el nivel máximo!"}</small></article><article class="card"><span class="muted">Tareas realizadas</span><strong class="stat-number">${merit?.completedTasks || 0}</strong><small>Validadas desde la activación</small></article></div>`;
    if (view === "Mis méritos") root.querySelector(".reward-actions").innerHTML = `<button class="btn secondary" data-my-tasks>Ver ${owner ? "tareas" : "mis tareas"}</button><button class="btn primary" data-store>Ver recompensas</button>`;
    root.querySelector("[data-my-tasks]")?.addEventListener("click", () => ctx.navigate(owner ? "Tareas" : "Mis tareas"));
    root.querySelector("[data-store]")?.addEventListener("click", () => ctx.navigate("Recompensas"));
  }
  function dialog(title, html) {
    const modal = document.createElement("div"); modal.className = "modal-backdrop";
    modal.innerHTML = `<section class="modal reward-modal" role="dialog" aria-modal="true" aria-label="${escape(title)}"><h2>${escape(title)}</h2>${html}<button type="button" class="btn ghost" data-close>Cerrar</button></section>`;
    const previous = document.activeElement;
    const close = () => { modal.remove(); dialogs.delete(modal); previous?.focus(); };
    modal.querySelector("[data-close]").onclick = close;
    modal.onclick = e => { if (e.target === modal) close(); };
    modal.onkeydown = e => {
      if (e.key === "Escape") close();
      if (e.key === "Tab") { const nodes = [...modal.querySelectorAll("input,select,textarea,button")].filter(n => !n.disabled && n.type !== "hidden");
        if (e.shiftKey && document.activeElement === nodes[0]) { e.preventDefault(); nodes.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === nodes.at(-1)) { e.preventDefault(); nodes[0].focus(); } }
    };
    document.body.append(modal); dialogs.add(modal); modal.querySelector("input,select,textarea,button")?.focus();
    return { modal, close };
  }
  const options = (list, value, text) => list.map(item => `<option value="${escape(value(item))}">${escape(text(item))}</option>`).join("");
  function editReward(reward = {}) {
    const { modal, close } = dialog(reward.id ? "Editar recompensa" : "Nueva recompensa", `<form><div class="field"><label>Nombre<input name="name" required minlength="2" maxlength="100" value="${escape(reward.name)}"></label></div><div class="field"><label>Descripción<textarea name="description" required maxlength="500">${escape(reward.description)}</textarea></label></div><div class="field"><label>Costo en puntos<input name="cost" type="number" min="1" max="1000000" step="1" required value="${reward.cost || 150}"></label></div><div class="field"><label>Beneficio<select name="type">${Object.entries(types).map(([key, label]) => `<option value="${key}" ${reward.type === key ? "selected" : ""}>${label}</option>`).join("")}</select></label></div><label><input name="active" type="checkbox" ${reward.active !== false ? "checked" : ""}> Disponible para canjear</label><div class="modal-actions"><button class="btn primary" type="submit">Guardar recompensa</button></div></form>`);
    modal.querySelector("form").onsubmit = async e => { e.preventDefault(); const form = new FormData(e.currentTarget);
      if (await action(e.currentTarget.querySelector("button"), "saveReward", { ...(reward.id ? { rewardId: reward.id } : {}), reward: { name: form.get("name"), description: form.get("description"), cost: Number(form.get("cost")), type: form.get("type"), active: form.has("active") } }, "Recompensa guardada.")) close(); };
  }
  function requestReward(reward) {
    const ownTasks = ctx.tasks().filter(t => t.asignadoA === uid && available(t) && (reward.type !== "skip" || t.prioridad === "Baja"));
    const offered = offers.filter(o => o.assignedTo !== uid);
    let fields = "";
    if (["family","half-rest","full-rest"].includes(reward.type)) fields += '<div class="field"><label>Fecha del beneficio<input name="date" type="date" required></label></div>';
    if (reward.type === "family") fields += '<div class="field"><label>Actividad del equipo o familia<textarea name="activity" required minlength="2" maxlength="300" placeholder="¿Qué te gustaría hacer?"></textarea></label></div>';
    if (["skip","swap","half-rest"].includes(reward.type)) fields += `<fieldset><legend>${reward.type === "half-rest" ? "Tareas del medio día que deseas descansar" : "Tu tarea pendiente"}</legend>${ownTasks.map(t => `<label class="reward-check"><input name="taskIds" type="${reward.type === "half-rest" ? "checkbox" : "radio"}" value="${escape(t.id)}"> ${escape(t.nombre)} · ${escape(t.fecha)} · ${escape(t.prioridad)}</label>`).join("") || '<p class="muted">No tienes tareas elegibles.</p>'}</fieldset>`;
    if (["first-choice","swap"].includes(reward.type)) fields += `<div class="field"><label>Tarea ofrecida por el propietario<select name="offeredTaskId" required><option value="">Selecciona una tarea</option>${options(offered, t => t.id, t => `${t.name} · ${t.priority} · ${t.date}`)}</select></label><small>Para un intercambio debe tener la misma prioridad y semana que tu tarea.</small></div>`;
    const { modal, close } = dialog(reward.name, `<p>${escape(reward.description)}</p><p><strong>${reward.cost} puntos</strong> · Se descuentan solo al aprobar.</p><form>${fields}<div class="modal-actions"><button class="btn primary" type="submit">Solicitar canje</button></div></form>`);
    const requestId = crypto.randomUUID();
    modal.querySelector("form").onsubmit = async e => { e.preventDefault(); const form = new FormData(e.currentTarget), details = Object.fromEntries(form); details.taskIds = form.getAll("taskIds");
      if (await action(e.currentTarget.querySelector("button"), "requestReward", { rewardId: reward.id, requestId, details }, "Solicitud enviada al propietario.")) close(); };
  }
  function catalog() {
    if (view === "Mis méritos") return;
    const admin = view === "Administración de recompensas";
    if (owner && !admin) { root.querySelector(".reward-actions").innerHTML = '<button class="btn primary" data-admin-rewards>Administrar recompensas y canjes</button>'; root.querySelector("[data-admin-rewards]").onclick=()=>ctx.navigate("Administración de recompensas"); }
    if (admin) {
      root.querySelector(".reward-actions").innerHTML = '<button class="btn primary" data-new>+ Nueva recompensa</button><button class="btn secondary" data-defaults>Cargar premios iniciales faltantes</button>';
      root.querySelector("[data-new]").onclick = () => editReward();
      root.querySelector("[data-defaults]").onclick = e => action(e.currentTarget, "initializeRewards", {}, "Catálogo actualizado sin sobrescribir tus premios.");
    }
    root.querySelector(".reward-catalog").innerHTML = rewards.filter(r => admin || r.active).map(r => `<article class="card reward-card"><span class="badge">${r.cost} puntos</span><h2>${escape(r.name)}</h2><p class="muted">${escape(r.description)}</p>${admin ? `<span>${r.active ? "Disponible" : "Desactivada"}</span><button class="btn secondary" data-edit-reward="${escape(r.id)}">Editar recompensa</button>` : owner ? '<small>Los integrantes solicitan estos premios. Puedes configurarlos en Administración de recompensas.</small>' : `<button class="btn primary" data-request="${escape(r.id)}" ${!active || (merit?.balance || 0) < r.cost ? "disabled" : ""}>${(merit?.balance || 0) < r.cost ? `Te faltan ${r.cost - (merit?.balance || 0)} puntos` : "Solicitar canje"}</button>`}</article>`).join("") || '<div class="card empty">Todavía no hay recompensas disponibles. El propietario puede crear el catálogo.</div>';
    root.querySelectorAll("[data-edit-reward]").forEach(b => b.onclick = () => editReward(rewards.find(r => r.id === b.dataset.editReward)));
    root.querySelectorAll("[data-request]").forEach(b => b.onclick = () => requestReward(rewards.find(r => r.id === b.dataset.request)));
  }
  function offerPanel() {
    if (view !== "Administración de recompensas") return;
    root.querySelector(".reward-offers").innerHTML = `<section class="card"><h2>Tareas para elegir o intercambiar</h2><p class="muted">Ofrece tareas pendientes para que los integrantes puedan elegirlas al solicitar un premio. La asignación cambia únicamente al aprobar el canje.</p><button class="btn secondary" data-offer-add>Ofrecer una tarea</button>${offers.map(o => `<div class="reward-row"><span>${escape(o.name)} · ${escape(o.priority)} · ${escape(o.date)}</span><button class="btn ghost" data-remove-offer="${escape(o.id)}">Retirar oferta</button></div>`).join("")}</section>`;
    root.querySelector("[data-offer-add]").onclick = () => { const { modal, close } = dialog("Ofrecer tarea", `<form><div class="field"><label>Tarea pendiente<select name="taskId" required><option value="">Selecciona</option>${options(ctx.tasks().filter(available), t => t.id, t => `${t.nombre} · ${t.fecha} · ${t.prioridad}`)}</select></label></div><button class="btn primary">Ofrecer tarea</button></form>`);
      modal.querySelector("form").onsubmit = async e => { e.preventDefault(); if (await action(e.currentTarget.querySelector("button"), "setRewardOffer", { taskId: new FormData(e.currentTarget).get("taskId"), active: true }, "Tarea ofrecida.")) close(); }; };
    root.querySelectorAll("[data-remove-offer]").forEach(b => b.onclick = () => action(b, "setRewardOffer", { taskId: b.dataset.removeOffer, active: false }, "Oferta retirada."));
  }
  function review(item) {
    const tasks = ctx.tasks(), details = item.details;
    const toCover = item.reward.type === "full-rest" ? tasks.filter(t => t.asignadoA === item.uid && t.fecha === details.date && !t.completada && t.estado !== "cancelada") : item.reward.type === "swap" ? [] : tasks.filter(t => details.taskIds?.includes(t.id));
    const members = ctx.members().filter(m => m.id !== item.uid && m.rol !== "propietario");
    const { modal, close } = dialog("Revisar solicitud", `<p><strong>${escape(item.memberName)}</strong> solicita ${escape(item.reward.name)} por ${item.reward.cost} puntos.</p><p>${escape(details.date || "")} ${escape(details.activity || "")}</p>${details.offeredTaskId ? `<p>Tarea elegida: ${escape(tasks.find(t => t.id === details.offeredTaskId)?.nombre || "Ya no disponible")}</p>` : ""}<form>${toCover.length ? '<p>Define quién cubrirá cada tarea:</p>' : ""}${toCover.map(t => `<div class="field"><label>${escape(t.nombre)}<select data-cover="${escape(t.id)}"><option value="">Elige un integrante</option>${options(members, m => m.id, m => m.nombre)}</select></label></div>`).join("")}<div class="field"><label>Comentario / confirmación de entrega del premio personalizado<textarea name="reason" maxlength="500"></textarea></label></div><div class="modal-actions"><button class="btn primary" type="submit">Aprobar y aplicar</button><button class="btn danger" type="button" data-reject>Rechazar sin descontar</button></div></form>`);
    if (item.reward.type === "full-rest") modal.querySelector("form").insertAdjacentHTML("afterbegin", `<div class="field"><label>Respaldo para tareas recurrentes del día<select name="restCoverUid"><option value="">Selecciona un integrante</option>${options(members, m => m.id, m => m.nombre)}</select></label></div>`);
    const decide = async (button, decision) => { const coverage = {}; modal.querySelectorAll("[data-cover]").forEach(s => coverage[s.dataset.cover] = s.value); if (await action(button, "reviewReward", { requestId: item.id, decision, coverage, restCoverUid: (modal.querySelector("[name=restCoverUid]")?.value || null), reason: modal.querySelector("textarea").value }, decision === "approve" ? "Solicitud procesada. Consulta su estado actualizado." : "Solicitud procesada.")) close(); };
    modal.querySelector("form").onsubmit = e => { e.preventDefault(); decide(e.currentTarget.querySelector("button"), "approve"); };
    modal.querySelector("[data-reject]").onclick = e => decide(e.currentTarget, "reject");
  }
  function history() {
    if (view === "Mis méritos") {
      root.querySelector(".reward-history").innerHTML = `<section class="card"><h2>Últimos movimientos</h2>${events.map(e => `<div class="reward-row"><div><strong>${escape(e.taskName || e.rewardName || "Movimiento")}</strong><small>${escape(dateText(e.effectiveAt))}</small></div><strong>${e.balanceDelta > 0 ? "+" : ""}${e.balanceDelta} puntos</strong></div>`).join("") || '<p class="muted">Tus primeras tareas validadas aparecerán aquí.</p>'}</section>`;
      return;
    }
    const admin = view === "Administración de recompensas";
    root.querySelector(".reward-history").innerHTML = `<section class="card"><h2>${admin ? "Solicitudes e historial" : "Mis canjes"}</h2>${requests.filter(r => admin || r.uid === uid).sort((a,b) => (a.status === "pending" ? -1 : 0) - (b.status === "pending" ? -1 : 0) || (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)).map(r => `<article class="reward-row"><div><strong>${escape(r.reward.name)}</strong><p>${admin ? `${escape(r.memberName)} · ` : ""}${r.reward.cost} puntos · <span class="badge">${({ pending:"Pendiente", approved:"Aprobada", rejected:"Rechazada" })[r.status] || escape(r.status)}</span></p><small>${escape(r.details.date || "")} ${escape(r.details.activity || "")} ${escape(r.reason || "")}</small></div>${admin && r.status === "pending" ? `<button class="btn secondary" data-review-reward="${escape(r.id)}">Revisar</button>` : ""}</article>`).join("") || '<p class="muted">Todavía no hay solicitudes.</p>'}</section>`;
    root.querySelectorAll("[data-review-reward]").forEach(b => b.onclick = () => review(requests.find(r => r.id === b.dataset.reviewReward)));
  }
  activation(); summary(); catalog(); offerPanel(); history();
  listen(sdk.doc(db, `${base}/meritSettings/main`), value => { active = !!value; activation(); catalog(); }, true);
  listen(sdk.doc(db, `${base}/merits/${uid}`), value => {
    const key = `${houseId}/${uid}`, level = levels.findLastIndex(item => (value?.xp || 0) >= item[0]);
    if (seenLevels.has(key) && level > seenLevels.get(key)) toast(`¡Subiste de nivel! Ahora eres ${levels[level][1]}.`, "success");
    seenLevels.set(key, level); merit = value; summary(); catalog();
  }, true);
  if (view === "Mis méritos") {
    listen(sdk.query(sdk.collection(db, `${base}/meritEvents`), sdk.where("uid", "==", uid), sdk.orderBy("createdAt", "desc"), sdk.limit(50)), value => { events = value; history(); });
  } else {
    listen(sdk.collection(db, `${base}/rewards`), value => { rewards = value.sort((a,b) => a.cost - b.cost); catalog(); });
    listen(sdk.collection(db, `${base}/rewardOffers`), value => { offers = value; offerPanel(); });
    const collection = sdk.collection(db, `${base}/redemptions`);
    listen(owner ? collection : sdk.query(collection, sdk.where("uid", "==", uid)), value => { requests = value; history(); });
  }
}
