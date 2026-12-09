export const SPACE_TYPES = Object.freeze({
  casa: { name: "Casa", areas: ["Cocina", "Baño", "Sala", "Patio"] },
  oficina: { name: "Oficina", areas: ["Recepción", "Sala de reuniones", "Área de trabajo", "Almacén"] },
  taller: { name: "Taller", areas: ["Banco de trabajo", "Herramientas", "Materiales", "Zona de limpieza"] },
  farmacia: { name: "Farmacia", areas: ["Mostrador", "Almacén", "Estantes", "Zona de limpieza"] }
});
export const spaceType = value => Object.hasOwn(SPACE_TYPES, value) ? value : "casa";
export const spaceName = house => SPACE_TYPES[spaceType(house?.tipo)].name;
export const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
export function typeOptions(selected = "casa") {
  return Object.entries(SPACE_TYPES).map(([id, type]) => `<option value="${id}" ${id === spaceType(selected) ? "selected" : ""}>${type.name}</option>`).join("");
}
export function areaOptions(areas, selected = "") {
  const choices = areas.filter(a => a.activa || a.id === selected);
  const missing = selected && !areas.some(a => a.id === selected);
  return '<option value="">Sin área</option>' + choices.map(a => `<option value="${escape(a.id)}" ${selected === a.id ? "selected" : ""}>${escape(a.nombre)}${a.activa ? "" : " (archivada)"}</option>`).join("")
    + (missing ? `<option value="${escape(selected)}" selected>Área anterior</option>` : "");
}
export function areaName(areas, id) { return id ? areas.find(a => a.id === id)?.nombre || "Área anterior" : "Sin área"; }

function modal(title, fields, save, toast) {
  const el = document.createElement("div"); el.className = "modal-backdrop";
  el.innerHTML = `<section class="modal space-modal" role="dialog" aria-modal="true" aria-label="${escape(title)}"><h2>${escape(title)}</h2><form>${fields}<p class="space-form-error" role="alert"></p><div class="modal-actions"><button type="button" class="btn secondary" data-cancel>Cancelar</button><button class="btn primary" type="submit">Guardar</button></div></form></section>`;
  const prior = document.activeElement; const close = () => { el.remove(); prior?.focus(); };
  el.querySelector("[data-cancel]").onclick = close;
  el.onkeydown = e => { if (e.key === "Escape") close(); if (e.key === "Tab") { const controls = [...el.querySelectorAll("input,select,textarea,button")].filter(n => !n.disabled); if(e.shiftKey && document.activeElement === controls[0]) {e.preventDefault();controls.at(-1).focus();} else if(!e.shiftKey && document.activeElement === controls.at(-1)){e.preventDefault();controls[0].focus();} } };
  el.querySelector("form").onsubmit = async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector('[type="submit"]'); button.disabled = true;
    try { if (!navigator.onLine) throw new Error("Conéctate a Internet para guardar este cambio."); await save(new FormData(e.currentTarget)); toast("Cambios guardados.", "success"); close(); }
    catch(error) { el.querySelector(".space-form-error").textContent = error.code?.includes("permission-denied") ? "No se pudo guardar. Comprueba que las reglas actualizadas estén publicadas y que tengas acceso de administrador." : error.message || "No se pudo guardar."; button.disabled = false; }
  };
  document.body.append(el); el.querySelector("input,select,textarea")?.focus();
}

export function renderSpaceAreas(root, ctx) {
  const { house, areas, owner, sdk, db, toast } = ctx;
  const section = document.createElement("section"); section.className = "card space-area-panel";
  section.innerHTML = `<div class="space-heading"><div><span class="badge">${spaceName(house)}</span><h2>Áreas del espacio</h2><p class="muted">Organiza las tareas según el lugar donde se realizan.</p></div>${owner ? '<div class="space-actions"><button class="btn secondary" data-type>Personalizar espacio</button><button class="btn primary" data-add>+ Agregar área</button></div>' : ""}</div>${areas.length ? areas.map(a => `<div class="space-area-row"><div><strong>${escape(a.nombre)}</strong><span class="muted">${a.activa ? "Activa" : "Archivada"}</span></div>${owner ? `<div class="space-actions"><button class="btn secondary" data-edit="${escape(a.id)}">Editar</button><button class="btn ghost" data-toggle="${escape(a.id)}">${a.activa ? "Archivar" : "Reactivar"}</button></div>` : ""}</div>`).join("") : '<p class="empty">Aún no hay áreas. Las tareas actuales siguen disponibles sin área.</p>'}${owner ? '<button class="btn secondary" data-suggestions>Agregar áreas sugeridas</button><p class="muted">Archivar un área conserva sus tareas e historial.</p>' : ""}`;
  root.append(section);
  if (!owner) return;
  const areaRef = id => sdk.doc(db, "houses", house.id, "areas", id);
  const edit = area => modal(area ? "Editar área" : "Nueva área", `<div class="field"><label>Nombre del área<input name="nombre" required minlength="2" maxlength="60" value="${escape(area?.nombre || "")}" placeholder="Ej. Recepción"></label></div>`, async form => {
    const nombre = String(form.get("nombre")).trim(); if (nombre.length < 2) throw new Error("Escribe al menos 2 caracteres.");
    if(areas.some(a => a.id !== area?.id && a.nombre.toLocaleLowerCase() === nombre.toLocaleLowerCase())) throw new Error("Ya existe un área con ese nombre.");
    if (area) await sdk.updateDoc(areaRef(area.id), { nombre, actualizadaEn: sdk.serverTimestamp() });
    else await sdk.setDoc(sdk.doc(sdk.collection(db, "houses", house.id, "areas")), { nombre, activa: true, actualizadaEn: sdk.serverTimestamp() });
  }, toast);
  section.querySelector("[data-add]").onclick = () => edit();
  section.querySelectorAll("[data-edit]").forEach(b => b.onclick = () => edit(areas.find(a => a.id === b.dataset.edit)));
  section.querySelectorAll("[data-toggle]").forEach(b => b.onclick = async () => { b.disabled = true; try { if(!navigator.onLine) throw new Error("Conéctate para actualizar el área."); const area = areas.find(a => a.id === b.dataset.toggle); await sdk.updateDoc(areaRef(area.id), { activa: !area.activa, actualizadaEn: sdk.serverTimestamp() }); } catch(e) { toast(e.code ? "No se pudo actualizar el área. Revisa las reglas publicadas." : e.message, "error"); b.disabled = false; } });
  section.querySelector("[data-type]").onclick = () => modal("Personalizar espacio", `<div class="field"><label>Nombre<input name="nombre" required minlength="2" maxlength="70" value="${escape(house.nombre)}"></label></div><div class="field"><label>Tipo de espacio<select name="tipo">${typeOptions(house.tipo)}</select></label></div><p class="muted">Tus integrantes y tareas permanecen en el mismo espacio.</p>`, async form => {
    const nombre = String(form.get("nombre")).trim(); if(nombre.length < 2) throw new Error("Escribe un nombre de al menos 2 caracteres.");
    await sdk.updateDoc(sdk.doc(db, "houses", house.id), { nombre, tipo: form.get("tipo") });
  }, toast);
  section.querySelector("[data-suggestions]").onclick = async e => {
    const b = e.currentTarget; b.disabled = true;
    try { if(!navigator.onLine) throw new Error("Conéctate para agregar áreas.");
      await sdk.runTransaction(db, async tx => {
        const templates = SPACE_TYPES[spaceType(house.tipo)].areas.map((nombre, index) => ({ nombre, ref: areaRef(`suggested_${spaceType(house.tipo)}_${index}`) }));
        const snaps = await Promise.all(templates.map(t => tx.get(t.ref)));
        templates.forEach((t,index) => { if(!snaps[index].exists() && !areas.some(a => a.nombre.toLocaleLowerCase() === t.nombre.toLocaleLowerCase())) tx.set(t.ref, { nombre: t.nombre, activa: true, actualizadaEn: sdk.serverTimestamp() }); });
      }); toast("Áreas sugeridas agregadas.", "success");
    } catch(error) { toast(error.code ? "No se pudieron guardar las áreas. Revisa las reglas publicadas." : error.message,"error"); }
    finally { if(b.isConnected)b.disabled = false; }
  };
}

let stopCatalog = () => {};
export function stopSpaceCatalog() { stopCatalog(); stopCatalog = () => {}; }
export function renderSpaceCatalog(root, ctx) {
  stopSpaceCatalog(); const { house, owner, sdk, db, toast } = ctx;
  root.innerHTML = `<div class="page-heading"><div><h1>Recompensas</h1><p>Catálogo de ${escape(house.nombre)}</p></div>${owner ? '<button class="btn primary" data-new-reward>+ Nueva recompensa</button>' : ""}</div><div class="space-stage-note" role="status">Personaliza los premios de tu equipo. Los integrantes solicitan un canje; la administración lo aprueba o rechaza desde Recompensas.</div><section class="space-reward-grid"><p class="muted">Cargando recompensas…</p></section>`;
  let items = [], alive = true;
  const edit = reward => modal(reward ? "Editar recompensa" : "Nueva recompensa", `<div class="field"><label>Nombre<input name="nombre" required minlength="2" maxlength="100" value="${escape(reward?.nombre || "")}" placeholder="Ej. Elegir una actividad del equipo"></label></div><div class="field"><label>Descripción y condiciones<textarea name="descripcion" required maxlength="500">${escape(reward?.descripcion || "")}</textarea></label></div><div class="field"><label>Costo en puntos<input name="costo" type="number" min="1" max="1000000" step="1" required value="${reward?.costo || 150}"></label></div><label class="child-toggle"><input name="requiereTurno" type="checkbox" ${reward?.requiereTurno!==false?"checked":""}> Un turno al día, en el calendario</label><label><input name="activa" type="checkbox" ${reward?.activa !== false ? "checked" : ""}> Mostrar a integrantes</label>`, async form => {
    const nombre = String(form.get("nombre")).trim(), descripcion = String(form.get("descripcion")).trim(), costo = Number(form.get("costo"));
    if(nombre.length < 2 || !descripcion || !Number.isSafeInteger(costo) || costo < 1 || costo > 1000000) throw new Error("Revisa el nombre, la descripción y el costo.");
    const ref = reward ? sdk.doc(db,"houses",house.id,"rewardCatalog",reward.id) : sdk.doc(sdk.collection(db,"houses",house.id,"rewardCatalog"));
    await sdk.setDoc(ref,{ nombre, descripcion, costo, activa: form.has("activa"), requiereTurno:form.has("requiereTurno"), actualizadaEn: sdk.serverTimestamp() });
  }, toast);
  root.querySelector("[data-new-reward]")?.addEventListener("click",()=>edit());
  const unsubscribe = sdk.onSnapshot(sdk.collection(db,"houses",house.id,"rewardCatalog"), snap => {
    if(!alive)return; items = snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.costo-b.costo);
    root.querySelector(".space-reward-grid").innerHTML = items.filter(r=>owner||r.activa).map(r=>`<article class="card space-reward-card"><span class="badge">${r.costo} puntos</span><h2>${escape(r.nombre)}</h2><p>${escape(r.descripcion)}</p>${owner ? `<p class="muted">${r.activa ? "Visible para integrantes" : "Oculta"}</p><button class="btn secondary" data-edit-reward="${escape(r.id)}">Editar</button>` : '<small class="muted">Canjea este premio desde Recompensas.</small>'}</article>`).join("") || `<p class="card empty">${owner ? "Agrega las recompensas que tendrán sentido para tu espacio." : "El administrador todavía no ha publicado recompensas."}</p>`;
    root.querySelectorAll("[data-edit-reward]").forEach(b=>b.onclick=()=>edit(items.find(r=>r.id===b.dataset.editReward)));
  }, ()=> { if(alive)root.querySelector(".space-reward-grid").textContent="No se pudo cargar el catálogo. Comprueba que las reglas actualizadas estén publicadas en Firebase."; });
  stopCatalog=()=>{alive=false;unsubscribe();};
}
