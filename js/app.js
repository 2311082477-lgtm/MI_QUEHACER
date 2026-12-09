import {createWebPush,mountWebPush} from './web-push.js?v=45';
import {webPushReady,webPushPublicKey} from './web-push-config.js?v=45';
import {mountWeekly,paymentAlerts} from './team-week.js?v=43';
import {mountTaskPool} from './task-pool.js?v=43';
import {openCameraCapture} from './camera.js?v=43';
import {mountServices} from './space-services-ui.js?v=43';
import {mountNeeds,openNeed} from './shared-needs.js?v=43';
import {materializePlan,planOn} from './activity-plans.js?v=43';
import {openQuickActivity,mountPlansList,projectedTaskHtml} from './activity-plans-ui.js?v=43';
import {timeText as featureTimeText} from './feature-ui.js?v=43';
import {createDeviceNotices,mountDeviceNotices} from './device-notices.js?v=43';
import {changeEligible,OPEN_CHANGES} from './task-changes.js?v=43';
import {openTaskChange,openChangesInbox} from './task-changes-ui.js?v=43';
import {ADULT_MENU,CHILD_MENU,resolveRoute,routeHash,routeIcon,tabsHtml,connectTabs} from './navigation.js?v=43';
import {mountTaskCalendar} from './task-calendar.js?v=43';
import {mountRescues} from './rescues-ui.js?v=43';
import {currentMode,childMode,applyAgeTheme,celebrate} from './age-modes.js?v=43';
import {mountBirthProfile,mountFamilyAdmin,mountChildHome,mountChildTasks} from './family-ui.js?v=43';
import {mountSchedules,mountChildSchedule,availabilityStatus,scheduleWarning,clockMinutes} from './schedules.js?v=43';
import {AV,AVATAR_BASE,avatarSvg} from './avatar.js?v=43';
import {spaceToday,spaceNow,workload,taskMinutes,syncTeamScore} from './daily.js?v=43';
import {mountHome,mountRanking,mountAvailability,mountTeamSettings,mountClosing,mountCalendar} from './team-ui.js?v=43';
import { mountPlan, OBJECT_NAMES, objectForTask } from "./plan.js?v=43";
import { compressPhoto, photoDataUrl, saveTaskPhoto, saveProfilePhoto, isInlinePhoto, withDeadline } from "./photos.js?v=43";
import { vapidKey, firebaseConfig, firebaseConfigurado } from "./firebase-config.js?v=43";
import { mountStarStore, stopStarStore } from "./stars.js?v=43";
import { innovationServerReady, supervisedProfilesReady } from "./deployment-status.js?v=43";
import { mountRewards, isRewardsView, stopRewards } from "./rewards.js?v=43";
import { mountParticipation, isParticipationView, stopParticipation } from "./participation.js?v=43";
import { SPACE_TYPES, spaceType, spaceName, typeOptions, areaOptions, areaName, renderSpaceAreas, renderSpaceCatalog, stopSpaceCatalog } from "./spaces.js?v=43";

const app = document.querySelector("#app");
const toastRoot = document.querySelector("#toasts");
const slides = [
  ["Organiza tu hogar", "Ten todas tus tareas en un solo lugar."],
  ["Reparte responsabilidades", "Distribuye las tareas entre todos."],
  ["Construye buenos hábitos", "Completen las tareas y mantengan su progreso."]
];
let taskOffers=[],taskApplications=[];
let activityPlans=[],services=[],servicePayments=[],needs=[],featureListeners=[],featureEpoch=0,planWork=null,planErrors=new Set(),preparedActivities=new Set(),preparedDay='';
function featureContext(){return {...teamContext(),plans:activityPlans,taskOffers,taskApplications,services,payments:servicePayments,needs,areas:()=>areas,profileName:ownMember.nombre||perfil?.nombre};}
function stopFeatures(){featureEpoch++;for(const stop of featureListeners)stop?.();featureListeners=[];taskOffers=[];taskApplications=[];activityPlans=[];services=[];servicePayments=[];needs=[];planWork=null;planErrors.clear();preparedActivities.clear();preparedDay='';}
function watchFeatures(){const watch=(name,assign,adminOnly=false)=>{if(adminOnly&&!esPropietario())return;const col=sdk.collection(db,'houses',casa.id,name),ref=['activityPlans','taskApplications'].includes(name)&&!esPropietario()?sdk.query(col,sdk.where(name==='activityPlans'?'asignadoA':'uid','==',usuario.uid)):col;featureListeners.push(sdk.onSnapshot(ref,snap=>{assign(snap.docs.map(d=>({id:d.id,...d.data()})));if(app.querySelector('.app-shell'))renderApp();if(name==='activityPlans')prepareTodayActivities();},error=>toast(errorLegible(error),'error')));};watch('taskOffers',v=>taskOffers=v);watch('taskApplications',v=>taskApplications=v);watch('activityPlans',v=>activityPlans=v);watch('needs',v=>needs=v);watch('services',v=>services=v,true);watch('servicePayments',v=>servicePayments=v,true);}
async function prepareTodayActivities(){if(planWork||!usuario||!casa||!navigator.onLine)return;const ctx=featureContext(),epoch=featureEpoch,today=spaceToday(casa);if(preparedDay!==today){preparedDay=today;preparedActivities.clear();}planWork=(async()=>{for(const p of [...activityPlans]){if(epoch!==featureEpoch)break;if(!planOn(p,today)||preparedActivities.has(p.id))continue;try{const result=await materializePlan(ctx,p.id,today);if(result.id||result.repeated)preparedActivities.add(p.id);}catch(error){const key=p.id+today;if(!planErrors.has(key)){planErrors.add(key);console.warn('No se pudo preparar la actividad programada',error.code);ctx.toast('Una actividad programada no pudo prepararse. Revisa conexión, fecha y permisos.','error');}}}})();try{await planWork;}finally{if(epoch===featureEpoch)planWork=null;}}
let taskChanges=[],unsubscribeChanges;let ownWallet={},unsubscribeWallet;let privateProfiles={},unsubscribePrivate,ownMember={},rescues=[],rescueOffers=[],unsubscribeRescues,unsubscribeOffers;let db, auth, sdk, storageSdk, functionsSdk, storage, functions, usuario, perfil, casa, tareas = [], integrantes = [], notificaciones = [], rolCasa = "integrante", vista = "Inicio", slideActual = 0;
let unsubscribeTasks, unsubscribeMembers, unsubscribeNotifications, installPrompt = null, appInstalada = false, filtros = { estado: "todas", categoria: "", area: "", periodo:"hoy" };
let areas = [], unsubscribeAreas, unsubscribeHouse;
const avatarUrls = new Map();
let estadosPendientes = {};let scheduleBlocks={},scheduleListeners=new Map();
function watchSchedules(){for(const m of integrantes){if(scheduleListeners.has(m.id))continue;scheduleListeners.set(m.id,sdk.onSnapshot(sdk.collection(db,'houses',casa.id,'members',m.id,'scheduleBlocks'),s=>{scheduleBlocks[m.id]=s.docs.map(d=>({id:d.id,...d.data()}));if(['Inicio','Horarios'].includes(vista)&&!document.querySelector('.schedule-editor input:focus,.schedule-editor select:focus'))renderApp();},e=>toast(errorLegible(e),'error')));}for(const [uid,stop] of scheduleListeners)if(!integrantes.some(m=>m.id===uid)){stop();scheduleListeners.delete(uid);delete scheduleBlocks[uid];}}

let ultimaVistaRenderizada=null,taskTab='Hoy',rewardTab='Canjear',calendarDate='',menuOpen=false,initialRouteApplied=false;
function navigateTo(next,replace=false){const route=resolveRoute(next);if(route.view==='Pagos'&&!esPropietario())route.view='Inicio';vista=route.view;taskTab=route.taskTab;rewardTab=route.rewardTab;if(interfazInfantil()){if(!['Inicio','Tareas','Horarios','Recompensas','Perfil','Notificaciones','Lo que falta'].includes(vista))vista='Inicio';taskTab='Hoy';rewardTab='Canjear';}if(rewardTab==='Administración'&&!esPropietario())rewardTab='Canjear';menuOpen=false;document.querySelector('#main-content')?.removeAttribute('data-live-view');if(typeof history!=='undefined')history[replace?'replaceState':'pushState'](null,'',routeHash({view:vista,taskTab,rewardTab}));renderApp();}
async function cerrarSesion(){if(!confirm('¿Cerrar sesión?'))return;try{await sdk.signOut(auth);}catch(error){toast(errorLegible(error),'error');}}
if(typeof window!=='undefined')window.addEventListener('popstate',()=>{if(usuario&&casa)navigateTo(location.hash||'Inicio',true);});
if(typeof window!=='undefined')window.addEventListener('hashchange',()=>{if(usuario&&casa)navigateTo(location.hash||'Inicio',true);});

const esPropietario = () => !ownMember.restricted&&!ownMember.supervised&&['propietario','admin','administrador'].includes(rolCasa);
const isRestricted=()=>!!ownMember.restricted||!!ownMember.supervised;
const modoActual=()=>privateProfiles[usuario?.uid]?currentMode(privateProfiles[usuario.uid],casa||{}):ownMember.ageMode||(ownMember.supervised?'nino':'adulto');
const interfazInfantil=()=>childMode(modoActual());
async function callFamily(name,data={}){try{return (await functionsSdk.httpsCallable(functions,name)({houseId:casa.id,...data})).data;}catch(e){if(['functions/not-found','functions/unavailable','functions/internal'].includes(e.code))throw new Error('Los perfiles supervisados y las misiones de apoyo aún no están activados. Contacta a quien administra la aplicación.');throw e;}}
function familyContext(){return {...teamContext(),supervisionReady:supervisedProfilesReady||(typeof location!=='undefined'&&['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('emulator')==='1'),privateProfiles,wallet:ownWallet,rescues,rescueOffers,mode:modoActual(),child:interfazInfantil(),callFamily,enterChild:abrirPerfilSupervisado,completeTask:abrirCamaraEvidencia};}
async function abrirPerfilSupervisado(uid){const modal=document.createElement('div');modal.className='modal-backdrop';modal.innerHTML='<section class="modal" role="dialog" aria-modal="true"><h2>Entrar al perfil supervisado</h2><p>Confirma tu contraseña. Se cerrará tu sesión adulta. Para regresar tendrás que iniciar sesión otra vez.</p><form><div class="field"><label>Tu contraseña<input name="password" type="password" autocomplete="current-password" required></label></div><div class="modal-actions"><button class="btn primary">Abrir perfil</button><button class="btn secondary" type="button" data-cancel>Cancelar</button></div><p role="status"></p></form></section>';document.body.append(modal);modal.querySelector('[data-cancel]').onclick=()=>modal.remove();modal.querySelector('form').onsubmit=async e=>{e.preventDefault();e.submitter.disabled=true;try{await sdk.reauthenticateWithCredential(auth.currentUser,sdk.EmailAuthProvider.credential(auth.currentUser.email,new FormData(e.currentTarget).get('password')));const result=await callFamily('startSupervisedSession',{uid});modal.remove();detenerEscuchas();await sdk.signOut(auth);await sdk.terminate(db);await sdk.clearIndexedDbPersistence(db);sessionStorage.setItem('mq-supervised','1');sessionStorage.setItem('mq-child-token',JSON.stringify({token:result.token,created:Date.now()}));location.reload();}catch(error){modal.querySelector('[role=status]').textContent=error.message;e.submitter.disabled=false;}};}

const rolEtiqueta = () => rolCasa==='propietario'?'Propietario':['admin','administrador'].includes(rolCasa)?'Administrador':'Integrante';
let teamScores=[], calendarSlots=[], rewardRequests=[], baseNotifications=[];
let unsubscribeScores,unsubscribeCalendar,unsubscribeRewardRequests;let scoreBootstrap=new Set();
function syncInboxBase(){notificaciones=[...baseNotifications,...rewardRequests.filter(r=>esPropietario()&&r.status==='pendiente'||r.uid===usuario.uid&&r.status!=='pendiente').map(r=>({id:'reward_'+r.id,rewardRequestId:r.id,adminRequest:esPropietario()&&r.status==='pendiente',titulo:r.status==='pendiente'?'Solicitud de canje':r.status==='aprobada'?'Tu recompensa fue aprobada':'Respuesta a tu canje',mensaje:(integrantes.find(m=>m.id===r.uid)?.nombre||'Una persona')+(r.status==='pendiente'?' quiere canjear ':' · ')+r.nombre+(r.calendarDate?' · Turno '+r.calendarDate:''),tipo:'canje',creadaEn:r.decidedAt||r.createdAt,leida:r.status==='pendiente'?false:!!r.seenByUser}))].sort((a,b)=>(b.creadaEn?.toMillis?.()||0)-(a.creadaEn?.toMillis?.()||0));}
function hasOpenChange(task){return taskChanges.some(r=>r.id===task?.changeRequestId&&OPEN_CHANGES.includes(r.status));}
function syncInbox(){syncInboxBase();for(const r of taskChanges.filter(r=>r.participants.includes(usuario.uid))){const pending=r.status==='pending'&&r.toUid===usuario.uid,counter=r.status==='countered'&&r.fromUid===usuario.uid;notificaciones.push({id:'change_'+r.id,taskChangeId:r.id,titulo:pending?(r.type==='swap'?'Propuesta de intercambio':'Solicitud de transferencia'):counter?'Confirma el intercambio':({accepted:'Cambio de tarea aceptado',rejected:'Cambio no aceptado',cancelled:'Solicitud cancelada'})[r.status]||'Cambio de tareas',mensaje:r.fromName+' ↔ '+r.toName+' · '+r.source.nombre,tipo:'cambio_tarea',creadaEn:r.decidedAt||r.offeredAt||r.createdAt,leida:(r.readBy||[]).includes(usuario.uid)});}notificaciones.sort((a,b)=>(b.creadaEn?.toMillis?.()||0)-(a.creadaEn?.toMillis?.()||0));}
function teamContext(){return {sdk,db,house:casa,houseId:casa.id,uid:usuario.uid,owner:esPropietario(),members:()=>integrantes,tasks:()=>tareas,plans:activityPlans,changes:taskChanges,scores:teamScores,calendar:calendarSlots,scheduleBlocks,status:m=>availabilityStatus(scheduleBlocks[m.id]||[],casa,new Date(),tareas.filter(t=>t.asignadoA===m.id)),toast,openAvatar:abrirEditorAvatar,avatar:m=>avatarHtml(m.id,m.nombre,m.fotoPath,'podium-avatar'),paintAvatars:pintarAvatares,renderTask:tarjetaTarea,connectTasks:conectarAccionesTareas,openTask:abrirModalTarea,navigate:navigateTo,redraw:renderApp};}
async function leerDocumento(ref) {
  if (!navigator.onLine) return sdk.getDocFromCache(ref);
  try { return await sdk.getDoc(ref); }
  catch (error) {
    try { return await sdk.getDocFromCache(ref); }
    catch { throw error; }
  }
}
function registrarPendientes(origen, pendientes) {
  estadosPendientes[origen] = pendientes;
  actualizarRed();
}
async function guardarLote(batch, mensaje) {
  const guardado = batch.commit();
  if (!navigator.onLine) {
    guardado.catch(error => toast(errorLegible(error), "error"));
    toast("Guardado en este dispositivo. Se sincronizará al recuperar Internet.", "success");
    return;
  }
  let temporizador;
  const confirmado = await Promise.race([guardado.then(() => true), new Promise(resolve => { temporizador = setTimeout(() => resolve(false), 1800); })]);
  clearTimeout(temporizador);
  if (confirmado) toast(mensaje, "success");
  else { guardado.catch(error => toast(errorLegible(error), "error")); toast("Guardado localmente. Se sincronizará cuando Firebase vuelva a estar disponible.", "success"); }
}
const hoy = () => spaceToday(casa||{});
const escapar = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fechaTexto = value => value ? new Date(`${value}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "Sin fecha";

function toast(mensaje, tipo = "") {
  const el = document.createElement("div"); el.className = `toast ${tipo}`; el.textContent = mensaje; toastRoot.append(el);
  setTimeout(() => el.remove(), 3600);
}
function errorLegible(error) {
  const map = {
    "auth/email-already-in-use": "Ya existe una cuenta con ese correo.",
    "auth/invalid-email": "Escribe un correo válido.",
    "auth/invalid-credential": "El correo o la contraseña no son correctos.",
    "auth/user-not-found": "No encontramos una cuenta con ese correo.",
    "auth/wrong-password": "El correo o la contraseña no son correctos.",
    "auth/weak-password": "La contraseña debe tener al menos 6 caracteres.",
    "auth/too-many-requests": "Hubo demasiados intentos. Espera un momento e inténtalo de nuevo.",
    "permission-denied": "No tienes permiso para realizar esta acción.",
    "unavailable": "No hay conexión con Firebase. Revisa Internet e inténtalo de nuevo."
  };
  return map[error?.code?.replace(/^firestore\//, "")] || "No se pudo completar la operación. Revisa la conexión e inténtalo de nuevo.";
}
function configurarSinFirebase() {
  app.innerHTML = `<main class="auth-wrap"><section class="auth-card"><div class="brand"><img src="assets/icons/mi-quehacer-192.png" alt="Icono de Mi Quehacer"><span>Mi Quehacer</span></div><h1>Conecta tu proyecto Firebase</h1><p class="muted">La aplicación ya está preparada, pero necesita las credenciales reales de tu proyecto para iniciar sesión y guardar información.</p><div class="setup-box"><strong>Archivo de configuración:</strong><br><code>js/firebase-config.js</code><br><br>En Firebase Console abre <strong>Configuración del proyecto → General → Tus apps → SDK de configuración → Config</strong>. Copia los seis valores en ese archivo. Después activa Authentication con Email/Password, crea Firestore y publica las reglas de <code>firestore.rules</code>.</div><p class="muted">No uses claves inventadas. Al terminar, abre esta página desde un servidor local HTTPS o localhost.</p></section></main>`;
}

function renderAuth(modo = "login") {sessionStorage.removeItem('mq-supervised');delete document.body.dataset.ageMode;
  document.body.classList.remove("child-mode");
  const registro = modo === "registro";
  app.innerHTML = `<main class="auth-wrap"><section class="auth-card"><div class="brand"><img src="assets/icons/mi-quehacer-192.png" alt=""><span>Mi Quehacer</span></div><h1>${registro ? "Crea tu cuenta" : "Bienvenido de nuevo"}</h1><p class="muted">${registro ? "Organicen juntos el cuidado del hogar." : "Inicia sesión para organizar tu hogar."}</p><form id="auth-form">${registro ? '<div class="field"><label for="nombre">Tu nombre</label><input id="nombre" name="nombre" required maxlength="60" autocomplete="name"></div>' : ""}<div class="field"><label for="correo">Correo electrónico</label><input id="correo" name="correo" type="email" required autocomplete="email"></div><div class="field"><label for="contrasena">Contraseña</label><input id="contrasena" name="contrasena" type="password" minlength="6" required autocomplete="${registro ? "new-password" : "current-password"}"></div><button class="btn primary wide" type="submit">${registro ? "Crear cuenta" : "Iniciar sesión"}</button></form><p class="muted">${registro ? "¿Ya tienes cuenta?" : "¿Primera vez en Mi Quehacer?"} <button class="inline-link" id="cambiar-auth">${registro ? "Inicia sesión" : "Regístrate"}</button></p></section></main>`;
  const novedades=document.createElement('div');novedades.className='auth-novelties';novedades.innerHTML='<span class="eyebrow">NUEVA VERSIÓN</span><h2>Tu espacio, a tu manera</h2><p>🏡 Casa &nbsp; 💼 Oficina &nbsp; 🛠️ Taller</p><small>Podio del equipo · Tiempo disponible · Premios con aprobación</small>';document.querySelector('.auth-card .brand').after(novedades);
  document.querySelector("#cambiar-auth").onclick = () => renderAuth(registro ? "login" : "registro");
  document.querySelector("#auth-form").onsubmit = async e => {
    e.preventDefault(); const form = new FormData(e.currentTarget), boton = e.currentTarget.querySelector("button[type=submit]"); boton.disabled = true;
    try {
      const correo = String(form.get("correo")).trim().toLowerCase(), password = String(form.get("contrasena"));
      if (registro) {
        const nombre = String(form.get("nombre")).trim();
        if (nombre.length < 2) throw new Error("Escribe un nombre de al menos 2 caracteres.");
        const cred = await sdk.createUserWithEmailAndPassword(auth, correo, password);
        await sdk.setDoc(sdk.doc(db, "users", cred.user.uid), { nombre, correo, casaId: "", fechaCreacion: sdk.serverTimestamp() });
        toast("Cuenta creada correctamente.", "success");
      } else {await sdk.setPersistence(auth,sdk.browserLocalPersistence);await sdk.signInWithEmailAndPassword(auth, correo, password);}
    } catch (error) { toast(error.message?.startsWith("Escribe") ? error.message : errorLegible(error), "error"); boton.disabled = false; }
  };
}

function detenerEscuchas() {stopFeatures();unsubscribeChanges?.();unsubscribeChanges=null;taskChanges=[];document.querySelector('[data-changes-inbox]')?.remove();unsubscribeWallet?.();unsubscribeWallet=null;ownWallet={};unsubscribeRescues?.();unsubscribeOffers?.();unsubscribeRescues=unsubscribeOffers=null;rescues=[];rescueOffers=[];unsubscribePrivate?.();unsubscribePrivate=null;privateProfiles={}; for(const stop of scheduleListeners.values())stop();scheduleListeners.clear();scheduleBlocks={}; unsubscribeScores?.();unsubscribeCalendar?.();unsubscribeRewardRequests?.();unsubscribeScores=unsubscribeCalendar=unsubscribeRewardRequests=null; stopStarStore(); stopRewards(); stopParticipation(); stopSpaceCatalog(); unsubscribeAreas?.(); unsubscribeHouse?.(); unsubscribeAreas = unsubscribeHouse = null; unsubscribeTasks?.(); unsubscribeMembers?.(); unsubscribeNotifications?.(); unsubscribeTasks = unsubscribeMembers = unsubscribeNotifications = null; }
function renderErrorCarga(user, error) {
  const codigo = error?.code || "desconocido";
  console.error("No se pudo cargar la cuenta", error);
  app.innerHTML = `<main class="auth-wrap"><section class="auth-card"><div class="brand"><img src="assets/icons/mi-quehacer-192.png" alt=""><span>Mi Quehacer</span></div><h1>No se pudo cargar tu hogar</h1><p class="muted">La sesión inició, pero hubo un problema al consultar los datos de tu cuenta. Revisa tu conexión e inténtalo de nuevo.</p><p role="status" class="setup-box">${escapar(errorLegible(error))}<br><small>Código: ${escapar(codigo)}</small></p><div class="modal-actions"><button class="btn primary" id="retry-profile">Reintentar</button><button class="btn secondary" id="signout-profile">Cerrar sesión</button></div></section></main>`;
  document.querySelector("#retry-profile").onclick = async event => {
    event.currentTarget.disabled = true;
    try { await cargarPerfil(user); }
    catch (retryError) { renderErrorCarga(user, retryError); }
  };
  document.querySelector("#signout-profile").onclick = () => sdk.signOut(auth);
}
async function cargarPerfil(user) {
  usuario = user;
  const ref = sdk.doc(db, "users", user.uid), snap = await leerDocumento(ref);
  if (!snap.exists() && !navigator.onLine) { renderOfflineAyuda(); return; }
  if (!snap.exists()) await sdk.setDoc(ref, { nombre: user.displayName || user.email?.split("@")[0] || "Integrante", correo: user.email || "", casaId: "", fechaCreacion: sdk.serverTimestamp() }, { merge: true });
  perfil = (await leerDocumento(ref)).data();
  if (!perfil.casaId) { renderHouseSetup(); return; }
  const houseSnap = await leerDocumento(sdk.doc(db, "houses", perfil.casaId));
  if (!houseSnap.exists()) { if (!navigator.onLine) { renderOfflineAyuda(); return; } perfil.casaId = ""; renderHouseSetup(); return; }
  casa = { id: houseSnap.id, ...houseSnap.data() };
  const memberSnap = await leerDocumento(sdk.doc(db, "houses", casa.id, "members", user.uid));
  if (!memberSnap.exists()) { if (!navigator.onLine) { renderOfflineAyuda(); return; } renderHouseSetup(); return; }
  ownMember=memberSnap.data();rolCasa = ['propietario','admin','administrador'].includes(ownMember.rol)?ownMember.rol:'integrante';
  detenerEscuchas();
  const pp=sdk.collection(db,'houses',casa.id,'privateProfiles');unsubscribePrivate=sdk.onSnapshot(esPropietario()?pp:sdk.query(pp,sdk.where(sdk.documentId(),'==',usuario.uid)),snap=>{privateProfiles=Object.fromEntries(snap.docs.map(d=>[d.id,d.data()]));if(app.querySelector('.app-shell'))renderApp();},e=>toast(errorLegible(e),'error'));
  unsubscribeWallet=sdk.onSnapshot(sdk.doc(db,'houses',casa.id,'starWallets',usuario.uid),snap=>{ownWallet=snap.data()||{};if(interfazInfantil())renderApp();},e=>toast(errorLegible(e),'error'));
  const changeCol=sdk.collection(db,'houses',casa.id,'taskChanges');unsubscribeChanges=sdk.onSnapshot(esPropietario()?changeCol:sdk.query(changeCol,sdk.where('participants','array-contains',usuario.uid)),snap=>{taskChanges=snap.docs.map(d=>({id:d.id,...d.data()}));if(app.querySelector('.app-shell'))renderApp();if(document.querySelector('[data-changes-inbox]'))openChangesInbox(familyContext());},e=>toast(errorLegible(e),'error'));
  const rescueCol=sdk.collection(db,'houses',casa.id,'rescues');unsubscribeRescues=sdk.onSnapshot(esPropietario()?rescueCol:sdk.query(rescueCol,sdk.where('uid','==',usuario.uid)),snap=>{rescues=snap.docs.map(d=>({id:d.id,...d.data()}));if(vista==='Rescates'||interfazInfantil())renderApp();},e=>toast(errorLegible(e),'error'));
  const offers=sdk.collection(db,'houses',casa.id,'rescueOffers');unsubscribeOffers=sdk.onSnapshot(esPropietario()?offers:sdk.query(offers,sdk.where('uid','==',usuario.uid)),snap=>{rescueOffers=snap.docs.map(d=>({id:d.id,...d.data()}));if(vista==='Rescates'||interfazInfantil())renderApp();},e=>toast(errorLegible(e),'error'));
  areas = []; tareas=[];teamScores=[];calendarSlots=[];rewardRequests=[];baseNotifications=[];scoreBootstrap=new Set();
  unsubscribeAreas = sdk.onSnapshot(sdk.collection(db, "houses", casa.id, "areas"), snap => { areas = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => a.nombre.localeCompare(b.nombre)); if (app.querySelector(".app-shell")) renderApp(); }, () => toast("No se pudieron cargar las áreas. Revisa las reglas de Firebase.", "error"));
  unsubscribeHouse = sdk.onSnapshot(sdk.doc(db, "houses", casa.id), snap => { if (snap.exists()) { casa = {id:snap.id,...snap.data()}; if(app.querySelector(".app-shell"))renderApp(); } }, error => toast(errorLegible(error), "error"));
  const tareasRef = sdk.collection(db, "houses", casa.id, "tasks");
  const consultaTareas = esPropietario() ? tareasRef : sdk.query(tareasRef, sdk.where("asignadoA", "==", user.uid));
  unsubscribeTasks = sdk.onSnapshot(consultaTareas, { includeMetadataChanges: true }, snap => { tareas = snap.docs.map(d => ({ id: d.id, ...d.data() })); registrarPendientes("tareas", snap.metadata.hasPendingWrites); if (app.querySelector(".app-shell")) renderApp(); }, error => toast(errorLegible(error), "error"));
  unsubscribeMembers = sdk.onSnapshot(isRestricted()?sdk.query(sdk.collection(db, "houses", casa.id, "members"),sdk.where(sdk.documentId(),"==",user.uid)):sdk.collection(db, "houses", casa.id, "members"), { includeMetadataChanges: true }, snap => { integrantes = snap.docs.map(d => ({ id: d.id, ...d.data() }));const wasRestricted=isRestricted();ownMember=integrantes.find(m=>m.id===usuario.uid)||ownMember;if(wasRestricted!==isRestricted()){vista='Inicio';cargarPerfil(usuario).catch(error=>toast(errorLegible(error),'error'));return;}const ownRole=ownMember.rol;if(ownRole&&ownRole!==rolCasa){vista='Inicio';cargarPerfil(usuario).catch(error=>toast(errorLegible(error),'error'));return;} if(esPropietario())for(const m of integrantes){if(!scoreBootstrap.has(m.id)){scoreBootstrap.add(m.id);syncTeamScore({sdk,db,houseId:casa.id,uid:m.id}).catch(error=>console.warn('No se pudo recuperar el progreso anterior',error.code));}} watchSchedules();invalidarAvatares(); registrarPendientes("integrantes", snap.metadata.hasPendingWrites); if (app.querySelector(".app-shell")) renderApp(); }, error => toast(errorLegible(error), "error"));
  unsubscribeNotifications = sdk.onSnapshot(sdk.query(sdk.collection(db, "houses", casa.id, "notifications"), sdk.where("destinatarioId", "==", user.uid)), { includeMetadataChanges: true }, snap => { baseNotifications = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.creadaEn?.toMillis?.()||0) - (a.creadaEn?.toMillis?.()||0)); registrarPendientes("notificaciones", snap.metadata.hasPendingWrites); if (app.querySelector(".app-shell")) renderApp(); }, error => toast(errorLegible(error), "error"));
  unsubscribeScores=sdk.onSnapshot(isRestricted()?sdk.query(sdk.collection(db,'houses',casa.id,'teamScores'),sdk.where(sdk.documentId(),'==',usuario.uid)):sdk.collection(db,'houses',casa.id,'teamScores'),snap=>{teamScores=snap.docs.map(d=>({id:d.id,...d.data()}));if(app.querySelector('.app-shell'))renderApp();},error=>toast(errorLegible(error),'error'));
  unsubscribeCalendar=sdk.onSnapshot(isRestricted()?sdk.query(sdk.collection(db,'houses',casa.id,'rewardCalendar'),sdk.where('uid','==',usuario.uid)):sdk.collection(db,'houses',casa.id,'rewardCalendar'),snap=>{calendarSlots=snap.docs.map(d=>({id:d.id,...d.data()}));if(app.querySelector('.app-shell'))renderApp();},error=>toast(errorLegible(error),'error'));
  const requestsRef=sdk.collection(db,'houses',casa.id,'rewardRequests');unsubscribeRewardRequests=sdk.onSnapshot(esPropietario()?requestsRef:sdk.query(requestsRef,sdk.where('uid','==',usuario.uid)),snap=>{rewardRequests=snap.docs.map(d=>({id:d.id,...d.data()}));if(app.querySelector('.app-shell'))renderApp();},error=>toast(errorLegible(error),'error'));
  watchFeatures();renderApp(); restaurarPush();syncTeamScore({sdk,db,houseId:casa.id,uid:usuario.uid}).catch(error=>console.warn('No se pudo actualizar el marcador',error.code));
}
function renderHouseSetup() {
  app.innerHTML = `<main class="auth-wrap"><section class="auth-card"><div class="brand"><img src="assets/icons/mi-quehacer-192.png" alt=""><span>Mi Quehacer</span></div><h1>Tu espacio, a tu manera</h1><p class="muted">Organiza tu casa, oficina, taller o farmacia. También puedes unirte con un código.</p><div class="card"><h2>Crear un espacio</h2><form id="crear-casa"><div class="field"><label for="tipo-espacio">Tipo de espacio</label><select id="tipo-espacio" name="tipo">${typeOptions()}</select></div><div class="field"><label for="nombre-casa">Nombre del espacio</label><input id="nombre-casa" name="nombre" maxlength="70" required placeholder="Ej. Casa de los García"></div><div id="template-picker"></div><button class="btn primary wide">Crear espacio</button></form></div><div class="card" style="margin-top:14px"><h2>Unirme a un espacio</h2><form id="unir-casa"><div class="field"><label for="codigo-casa">Código de invitación</label><input id="codigo-casa" name="codigo" required minlength="8" maxlength="12" autocomplete="off" placeholder="ABC123XYZ"></div><button class="btn secondary wide">Unirme con código</button></form></div><p><button id="salir" class="inline-link">Cerrar sesión</button></p></section></main>`;
  prepararPlantillas();
  document.querySelector("#salir").onclick = () => sdk.signOut(auth);
  document.querySelector("#crear-casa").onsubmit = async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector("button"); button.disabled = true;
    try {
      const nombre = new FormData(e.currentTarget).get("nombre").trim(); if (nombre.length < 2) throw new Error("El nombre debe tener al menos 2 caracteres.");
      const tipo = spaceType(new FormData(e.currentTarget).get("tipo"));
      const plantilla = new FormData(e.currentTarget).get("plantilla")||"vacia";
      const code = generarCodigo(), houseRef = sdk.doc(sdk.collection(db, "houses")), uid = usuario.uid;
      const userRef = sdk.doc(db, "users", uid), memberRef = sdk.doc(db, "houses", houseRef.id, "members", uid), inviteRef = sdk.doc(db, "inviteCodes", code);
      const batch = sdk.writeBatch(db);
      batch.set(houseRef, { nombre, tipo, codigo: code, propietarioId: uid, fechaCreacion: sdk.serverTimestamp() });
      SPACE_TYPES[tipo].areas.forEach((nombre,index) => batch.set(sdk.doc(db,"houses",houseRef.id,"areas",`suggested_${tipo}_${index}`),{nombre,activa:true,actualizadaEn:sdk.serverTimestamp()}));
      batch.set(memberRef, { nombre: perfil.nombre, correo: perfil.correo, rol: "propietario", fechaIngreso: sdk.serverTimestamp() });
      batch.set(inviteRef, { houseId: houseRef.id, creadoPor: uid });
      batch.update(userRef, { casaId: houseRef.id }); await batch.commit(); toast("Espacio creado correctamente.", "success"); await cargarPerfil(usuario); if(plantilla!=="vacia")await aplicarPlantilla(tipo,plantilla);
    } catch (error) { toast(error.message?.startsWith("El nombre") ? error.message : errorLegible(error), "error"); button.disabled = false; }
  };
  document.querySelector("#unir-casa").onsubmit = async e => {
    e.preventDefault(); const button = e.currentTarget.querySelector("button"); button.disabled = true;
    try {
      const code = String(new FormData(e.currentTarget).get("codigo")).trim().toUpperCase();
      const invite = await sdk.getDoc(sdk.doc(db, "inviteCodes", code));
      if (!invite.exists()) throw new Error("Código de casa no encontrado.");
      // No leemos houses/{houseId} aquí: las reglas solo dejan leerla
      // a miembros actuales. El código enlaza la casa y la escritura
      // atómica valida el alta del nuevo integrante.
      const houseId = invite.data().houseId;
      const batch = sdk.writeBatch(db);
      batch.set(sdk.doc(db, "houses", houseId, "members", usuario.uid), { nombre: perfil.nombre, correo: perfil.correo, rol: "integrante", fechaIngreso: sdk.serverTimestamp(), codigoInvitacion: code });
      batch.update(sdk.doc(db, "users", usuario.uid), { casaId: houseId }); await batch.commit(); toast("Te has unido correctamente a la casa.", "success"); await cargarPerfil(usuario);
    } catch (error) { toast(error.message === "Código de casa no encontrado." ? error.message : errorLegible(error), "error"); button.disabled = false; }
  };
}
function renderOfflineAyuda() {
  app.innerHTML=`<main class="auth-wrap"><section class="auth-card offline-card"><div class="brand"><img src="assets/icons/mi-quehacer-192.png" alt=""><span>Mi Quehacer</span></div><span class="offline-icon" aria-hidden="true">⌁</span><h1>Tu casa no está disponible sin conexión</h1><p class="muted">Conéctate a Internet una vez para que Mi Quehacer cargue y guarde en este dispositivo la información de tu cuenta y tu hogar. Después podrás consultar los datos guardados. Las operaciones protegidas requieren conexión.</p><p><a href="/offline.html">Abrir mi lista sin conexión</a></p><button class="btn primary wide" id="retry-offline">Intentar de nuevo</button></section></main>`;
  document.querySelector("#retry-offline").onclick=async()=>{if(!navigator.onLine){toast("Aún no hay conexión a Internet.","error");return;}try{await cargarPerfil(usuario);}catch(error){toast(errorLegible(error),"error");}};
}
function generarCodigo() { const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const bytes = crypto.getRandomValues(new Uint8Array(10)); return [...bytes].map(b => chars[b % chars.length]).join(""); }
function navegacion(){return (interfazInfantil()?CHILD_MENU:ADULT_MENU).filter(n=>n!=='Pagos'||esPropietario());}
function renderApp(){
 if(!casa||!perfil||!usuario)return;
 if(!initialRouteApplied){initialRouteApplied=true;const r=resolveRoute(typeof location!=='undefined'?location.hash||vista:vista);vista=r.view;taskTab=r.taskTab;rewardTab=r.rewardTab;}
 syncInbox();applyAgeTheme(modoActual());if(vista==='Pagos'&&!esPropietario())vista='Inicio';
 if(interfazInfantil()&&!['Inicio','Tareas','Horarios','Recompensas','Perfil','Notificaciones','Lo que falta'].includes(vista))vista='Inicio';
 if(vista==='Recompensas'&&rewardTab==='Administración'&&!esPropietario())rewardTab='Canjear';
 const key=vista+':'+(vista==='Recompensas'?rewardTab:vista==='Tareas'?taskTab:'');
 if(ultimaVistaRenderizada!==key){window.scrollTo(0,0);ultimaVistaRenderizada=key;}
 const nav=navegacion(),unread=notificaciones.filter(n=>!n.leida).length+(esPropietario()?paymentAlerts(services,hoy()).length+taskApplications.filter(a=>a.status==='pending').length:0),name=escapar(perfil.nombre||usuario.email||'Mi perfil');
 app.innerHTML=`<div class="app-shell"><header class="topbar"><button class="menu-toggle btn secondary" id="menu-toggle" aria-label="Abrir menú" aria-controls="main-sidebar" aria-expanded="${menuOpen}">${routeIcon('Menú')}</button><div class="brand"><img src="assets/icons/mi-quehacer-192.png" alt=""><span>Mi Quehacer</span></div><div class="user-chip"><button id="header-notifications" class="notification-shortcut" aria-label="Notificaciones${unread?', '+unread+' sin leer':''}">${routeIcon('Notificaciones')}${unread?'<span class="notification-dot">'+unread+'</span>':''}</button><span class="status-pill">${rolEtiqueta()}</span><span class="status-pill" id="network-status">En línea</span><button id="install" class="btn secondary install-btn ${appInstalada?'':'visible'}">Instalar</button><button class="header-profile-button" data-header-profile aria-label="Abrir mi perfil">${avatarHtml(usuario.uid,name,perfil.profilePhotoPath,'header-avatar')}</button><span class="user-name">${name}</span></div></header><div class="layout ${menuOpen?'menu-open':''}"><aside class="sidebar" id="main-sidebar" aria-label="Menú principal"><button class="btn secondary menu-close" data-menu-close>Cerrar menú ✕</button><nav class="nav-list" aria-label="Navegación principal">${nav.map(n=>`<button class="nav-item ${resolveRoute(n).view===vista?'active':''}" data-view="${n}" ${resolveRoute(n).view===vista?'aria-current="page"':''}>${routeIcon(n)}<span>${n}</span></button>`).join('')}</nav><button class="nav-item nav-signout" data-signout>${routeIcon('Cerrar sesión')}<span>Cerrar sesión</span></button></aside><main class="main" id="main-content"></main></div></div>`;
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>navigateTo(b.dataset.view));
 const toggle=open=>{menuOpen=open;document.querySelector('.layout').classList.toggle('menu-open',open);const b=document.querySelector('#menu-toggle');b.setAttribute('aria-expanded',String(open));b.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');if(open)document.querySelector('.nav-list button')?.focus();else b.focus();};
 document.querySelector('#menu-toggle').onclick=()=>toggle(!menuOpen);document.querySelector('[data-menu-close]').onclick=()=>toggle(false);document.querySelector('[data-signout]').onclick=cerrarSesion;
 document.querySelector('#install').onclick=instalar;document.querySelector('#header-notifications').onclick=()=>navigateTo('Notificaciones');document.querySelector('[data-header-profile]').onclick=()=>navigateTo('Perfil');
 renderVista();mejorarExperiencia();actualizarRed();pintarAvatares(app);
}
function avatarPersona(uid){const member=integrantes.find(m=>m.id===uid);return {...(uid===usuario?.uid?perfil:{}),...(uid===usuario?.uid?ownMember:{}),...member};}
function avatarHtml(uid,nombre,path='',clase=''){const person=avatarPersona(uid),has=!!person.avatar;let svg;try{svg=avatarSvg(person.avatar||AVATAR_BASE);}catch{svg=escapar(nombre).slice(0,1).toUpperCase()||'?';}return `<span class="avatar avatar-art ${clase}" data-avatar-uid="${escapar(uid||'')}" data-avatar-path="${escapar(path||person.fotoPath||person.profilePhotoPath||'')}" role="img" aria-label="Avatar de ${escapar(nombre||'integrante')}" ${has?'':'data-default-avatar="true"'}>${svg}</span>`;}
function abrirEditorAvatar() {
  const yo = integrantes.find(m => m.id === usuario.uid) || {};
  let a = { ...AVATAR_BASE, ...(yo.avatar || {}) };
  const azar = n => Math.floor(Math.random() * n);
  const muestras = (clave, lista) => lista.map((c, i) => `<button type="button" class="swatch" data-av="${clave}" data-i="${i}" style="background:${c}" aria-label="${clave} ${i + 1}"></button>`).join("");
  const opciones = (clave, lista) => lista.map((t, i) => `<button type="button" class="chip-opt" data-av="${clave}" data-i="${i}">${t}</button>`).join("");
  const modal = document.createElement("div"); modal.className = "modal-backdrop";
  modal.innerHTML = `<section class="modal avatar-modal" role="dialog" aria-modal="true" aria-labelledby="avatar-title"><h2 id="avatar-title">Crea tu avatar</h2><div class="avatar-editor"><span class="avatar avatar-art avatar-preview" id="av-preview" role="img" aria-label="Vista previa de tu avatar"></span><div class="avatar-controls"><div class="field"><label>Piel</label><div class="swatch-row">${muestras("piel", AV.piel)}</div></div><div class="field"><label>Peinado</label><div class="swatch-row">${opciones("estilo", AV.estilo)}</div></div><div class="field"><label>Color de cabello</label><div class="swatch-row">${muestras("pelo", AV.pelo)}</div></div><div class="field"><label>Ropa</label><div class="swatch-row">${muestras("ropa", AV.ropa)}</div></div><div class="field"><label>Fondo</label><div class="swatch-row">${muestras("fondo", AV.fondo)}</div></div><div class="field"><label>Accesorio</label><div class="swatch-row">${opciones("extra", AV.extra)}</div></div></div></div><div class="modal-actions"><button type="button" class="btn secondary" id="av-random">Sorpréndeme</button>${yo.avatar && yo.fotoPath ? '<button type="button" class="btn secondary" id="av-foto">Usar mi foto</button>' : ""}<button type="button" class="btn secondary" id="av-cancel">Cancelar</button><button type="button" class="btn primary" id="av-save">Guardar avatar</button></div></section>`;
  document.body.append(modal);
  const pintar = () => { modal.querySelector("#av-preview").innerHTML = avatarSvg(a); modal.querySelectorAll("[data-av]").forEach(b => b.setAttribute("aria-pressed", String(a[b.dataset.av] === Number(b.dataset.i)))); };
  modal.querySelectorAll("[data-av]").forEach(b => b.onclick = () => { a[b.dataset.av] = Number(b.dataset.i); pintar(); });
  modal.querySelector("#av-random").onclick = () => { a = { piel: azar(6), estilo: azar(6), pelo: azar(8), ropa: azar(8), fondo: azar(8), extra: azar(4) }; pintar(); };
  modal.querySelector("#av-cancel").onclick = () => modal.remove(); modal.onclick = e => { if (e.target === modal) modal.remove(); };
  const guardar = async (cambios, mensaje) => { try { const batch = sdk.writeBatch(db); batch.update(sdk.doc(db, "houses", casa.id, "members", usuario.uid), cambios); await guardarLote(batch, mensaje);const member=integrantes.find(m=>m.id===usuario.uid);if(member){if(cambios.avatar&&cambios.avatar!==undefined&&!cambios.avatar._methodName)member.avatar={...cambios.avatar};else delete member.avatar;}if(member)ownMember={...member};invalidarAvatares();modal.remove();renderApp(); } catch (error) { toast(errorLegible(error), "error"); } };
  modal.querySelector("#av-save").onclick = () => guardar({ avatar: a }, "Avatar guardado.");
  modal.querySelector("#av-foto")?.addEventListener("click", () => guardar({ avatar: sdk.deleteField() }, "Ahora se muestra tu foto."));
  pintar();
}


function invalidarAvatares() { for(const url of avatarUrls.values())URL.revokeObjectURL(url);avatarUrls.clear(); }
async function pintarAvatares(root){for(const el of root.querySelectorAll('[data-avatar-uid]')){const uid=el.dataset.avatarUid,person=avatarPersona(uid),path=el.dataset.avatarPath;
 if(person.avatar){try{el.innerHTML=avatarSvg(person.avatar);el.removeAttribute('data-default-avatar');}catch{el.textContent=(person.nombre||'?').slice(0,1);}continue;}
 if(!uid||!path)continue;
 try{let url=avatarUrls.get(path);if(!url){if(path===`firestore:users/${uid}/profileImages/avatar`){const snap=await withDeadline(sdk.getDoc(sdk.doc(db,'users',uid,'profileImages','avatar')));url=snap.data()?.inlinePhoto;if(!isInlinePhoto(url))throw Error('Foto no disponible');}else if(path===`users/${uid}/profile/avatar.jpg`){url=URL.createObjectURL(await storageSdk.getBlob(storageSdk.ref(storage,path),5*1024*1024));}else continue;avatarUrls.set(path,url);}if(el.isConnected&&!avatarPersona(uid).avatar){const image=document.createElement('img');image.src=url;image.alt='';image.className='avatar-photo';el.replaceChildren(image);}}
 catch(error){console.warn('Se conserva el avatar por defecto',error.message);}
 }}
function icono(n) {
  const dibujos={
    "Recompensas":'<rect x="3" y="8" width="18" height="5"/><path d="M5 13v8h14v-8M12 8v13M12 8C4 8 5 1 9 4l3 4c8 0 7-7 3-4z"/>',
    "Inicio":'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-6v-7h-4v7H4a1 1 0 0 1-1-1z"/>',
    "Tareas":'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6M8 10h8M8 14h8M8 18h5"/>',
    "Mis tareas":'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6M8 10h8M8 14h8M8 18h5"/>',
    "Mi croquis":'<path d="M3 3h18v18H3zM3 11h10V3M13 11v10M13 16h8"/>',
    "Mi espacio":'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-7h6v7M7 11h.01M17 11h.01"/>',
    "Estadísticas":'<path d="M4 20V11h4v9M10 20V5h4v15M16 20V8h4v12"/>',
    "Perfil":'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    "Notificaciones":'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>'
  };
  return `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${dibujos[n]||dibujos.Perfil}</svg>`;
}
function renderVista(){
 const main=document.querySelector('#main-content');if(!main)return;stopStarStore();stopSpaceCatalog();stopRewards();stopParticipation();
 const ctx={sdk,db,houseId:casa.id,uid:usuario.uid,owner:esPropietario(),house:casa,tasks:()=>tareas,members:()=>integrantes,toast,navigate:navigateTo};
 if(interfazInfantil()){
  if(vista==='Tareas'){mountChildTasks(main,familyContext());mountTaskPool(main,featureContext());}
  else if(vista==='Horarios')mountChildSchedule(main,familyContext());
  else if(vista==='Recompensas'){mountStarStore(main,{...ctx,owner:false},'Recompensas');main.classList.add('child-prizes');}
  else if(vista==='Perfil'){main.innerHTML='<section class="card"><h1>Mi perfil</h1>'+avatarHtml(usuario.uid,perfil.nombre,perfil.profilePhotoPath,'profile-avatar')+'<p class="profile-mode">Modo: '+modeLabel()+'</p><button class="btn primary" data-child-avatar>Elegir mi avatar</button></section>';main.querySelector('[data-child-avatar]').onclick=abrirEditorAvatar;}
  else if(vista==='Lo que falta')mountNeeds(main,featureContext());
  else if(vista==='Notificaciones')renderNotificaciones(main);
  else mountChildHome(main,familyContext());
  appendProfileNotices(main);return;
 }
 if(vista==='Tareas'){
  main.innerHTML='<div class="view-actions"><button class="btn secondary" data-open-changes>Cambios de tareas</button><button class="btn secondary" data-open-close>Cierre del día</button><button class="btn secondary" data-open-rescue>Misiones de apoyo</button></div>'+tabsHtml(['Hoy','Calendario'],taskTab,'Vistas de tareas');
  connectTabs(main,tab=>navigateTo(tab==='Hoy'?'Tareas':'Tareas/Calendario'));const panel=main.querySelector('#section-panel');
  if(taskTab==='Calendario'){mountTaskCalendar(panel,teamContext(),calendarDate||hoy(),day=>calendarDate=day);mountPlansList(panel,featureContext());}else {filtros.periodo='hoy';renderTareas(panel);panel.querySelector('#filtro-periodo')?.closest('.field')?.remove();}
  mountTaskPool(main,featureContext());main.querySelector('[data-open-changes]').onclick=()=>openChangesInbox(familyContext());main.querySelector('[data-open-close]').onclick=()=>navigateTo('Cierre del día');main.querySelector('[data-open-rescue]').hidden=!familyContext().supervisionReady;main.querySelector('[data-open-rescue]').onclick=()=>navigateTo('Rescates');
 }
 else if(vista==='Recompensas'){
  const tabs=['Canjear','Clasificación',...(esPropietario()?['Administración']:[])];main.innerHTML=tabsHtml(tabs,rewardTab,'Vistas de recompensas');connectTabs(main,tab=>navigateTo('Recompensas/'+({Canjear:'Canjear',Clasificación:'Clasificación',Administración:'Administración'}[tab])));const panel=main.querySelector('#section-panel');
  if(rewardTab==='Clasificación')mountRanking(panel,teamContext());
  else if(rewardTab==='Administración')renderSpaceCatalog(panel,{house:casa,owner:esPropietario(),sdk,db,toast});
  else {mountStarStore(panel,ctx,'Recompensas');const calendar=document.createElement('section');calendar.className='reward-turn-calendar';panel.append(calendar);mountCalendar(calendar,teamContext());}
 }
 else if(vista==='Pagos')mountServices(main,featureContext());
 else if(vista==='Lo que falta')mountNeeds(main,featureContext());
 else if(vista==='Horarios')mountSchedules(main,familyContext());
 else if(vista==='Cierre del día')mountClosing(main,teamContext());
 else if(vista==='Rescates')mountRescues(main,familyContext());
 else if(vista==='Mi croquis')mountPlan(main,{sdk,db,house:casa,areas,tasks:tareas.filter(t=>t.fecha===hoy()),members:integrantes,changes:taskChanges,avatar:m=>avatarHtml(m.id,m.nombre,m.fotoPath,'map-avatar'),paintAvatars:pintarAvatares,owner:esPropietario(),uid:usuario.uid,toast,openTask:abrirModalTarea,completeTask:abrirCamaraEvidencia,viewPhoto:verEvidenciaTarea});
 else if(vista==='Inicio'){renderDashboard(main);const button=document.createElement('button');button.className='btn secondary';button.textContent='Cierre del día';button.onclick=()=>navigateTo('Cierre del día');main.append(button);}
 else if(vista==='Mi espacio')renderCasa(main);
 else if(vista==='Notificaciones')renderNotificaciones(main);
 else renderPerfil(main);
 appendProfileNotices(main);
}
function ppModeOverride(){return privateProfiles[usuario?.uid]?.modeOverride;}
function modeLabel(){if(!privateProfiles[usuario?.uid]?.fechaNacimiento)return 'Pendiente de fecha de nacimiento';if(ppModeOverride()==='normal')return 'General · ajuste de administración';return ({peque:'Peque',nino:'Niño',adolescente:'Adolescente',adulto:'General'})[modoActual()]||'General';}
function appendProfileNotices(root){if(!['Inicio','Perfil'].includes(vista))return;const pp=privateProfiles[usuario.uid];if(!pp?.fechaNacimiento){const notice=document.createElement('section');notice.className='profile-notice';notice.setAttribute('role','status');notice.innerHTML='<p>Falta la fecha de nacimiento para activar el modo correcto</p>'+(!isRestricted()?'<button class="inline-link" data-fix-birth>Completar mi perfil</button>':'<small>Tu tutor o administrador puede completarla desde Mi espacio.</small>');root.prepend(notice);notice.querySelector('button')?.addEventListener('click',()=>navigateTo('Perfil'));}
 if(!avatarPersona(usuario.uid).avatar){const notice=document.createElement('p');notice.className='avatar-notice';notice.innerHTML='Elige tu avatar · <button class="inline-link">Elegir mi avatar</button>';notice.querySelector('button').onclick=abrirEditorAvatar;root.prepend(notice);}
}
function taskEstado(t) { return t.estado || (t.completada ? "completada" : "pendiente"); }
function estadoEtiqueta(estado) { return ({pendiente:"Pendiente",en_progreso:"En progreso",pendiente_revision:"Pendiente de revisión",rechazada:"Rechazada",completada:"Completada",cancelada:"Cancelada"})[estado] || "Pendiente"; }
function taskOrdenadas(items) { return [...items].sort((a,b) => (a.completada === b.completada ? (String(a.fecha||"").localeCompare(String(b.fecha||""))||((a.inicioMinutos??1440)-(b.inicioMinutos??1440))) : a.completada ? 1 : -1)); }
function tarjetaTareaBase(t) {
  const integrante=integrantes.find(m=>m.id===t.asignadoA);
  const asignado=integrante?.nombre||"Sin asignar";
  const estado=taskEstado(t), esAsignada=t.asignadoA===usuario.uid;
  const simbolos={"Cocina":"♨","Limpieza":"✧","Mascotas":"♡","Compras":"▣","Otros":"•"};
  const botonIntegrante=esAsignada&&!t.blockedBy&&!t.rescueId&&t.fecha===hoy()&&!t.selectionRoundId&&["pendiente","en_progreso","rechazada"].includes(estado)
    ? `<div class="task-evidence-action">${estado==="pendiente"||estado==="rechazada"?`<button class="btn secondary" data-start="${t.id}">${estado==="rechazada"?"Volver a realizar":"Iniciar actividad"}</button>`:""}<button class="btn primary" data-evidence="${t.id}">Completar tarea</button></div>` : "";
  const mensajeEstado=t.selectionRoundId?"En selección semanal. El administrador puede cancelar la ronda para asignar manualmente.":estado==="pendiente_revision"?"Evidencia enviada. Esperando revisión del administrador.":estado==="rechazada"?`Motivo de rechazo: ${escapar(t.motivoRechazo||"Revisa la tarea y vuelve a enviar una foto.")}`:estado==="en_progreso"?"Actividad en progreso.":estado==="completada"?`Completada${t.fechaCompletada?.toDate?` el ${t.fechaCompletada.toDate().toLocaleString("es-MX")}`:""}.`:"";
  return `<article class="task-card"><div class="task-row"><span class="task-category-icon" aria-hidden="true">${escapar(t.icono||simbolos[t.categoria]||simbolos.Otros)}</span><div class="task-copy"><h3>${escapar(t.nombre)} ${t.frecuencia&&t.frecuencia!=="Una vez"?"↻":""}</h3><p>${t.fecha===hoy()?"Para hoy":"Otro día: "+fechaTexto(t.fecha)}${Number.isInteger(t.inicioMinutos)?' · '+featureTimeText(t.inicioMinutos):''} · ${taskMinutes(t)} min · ${escapar(t.categoria||"Otros")} · Prioridad: ${escapar(t.prioridad||"Media")}</p><span class="space-area-name">Área: ${escapar(areaName(areas,t.areaId))}</span>${t.descripcion?`<p>${escapar(t.descripcion)}</p>`:""}${t.instrucciones?`<p><strong>Instrucciones:</strong> ${escapar(t.instrucciones)}</p>`:""}</div><div class="task-assignee" aria-label="Asignada a ${escapar(asignado)}" title="${escapar(asignado)}">${avatarHtml(integrante?.id||"",asignado,integrante?.fotoPath)}<span>${escapar(asignado)}</span></div><span class="badge task-status status-${estado}">${estadoEtiqueta(estado)}</span>${esPropietario()?`<div class="task-actions"><button class="btn secondary" data-edit="${t.id}" aria-label="Editar ${escapar(t.nombre)}">Editar</button><button class="btn danger" data-delete="${t.id}" aria-label="Eliminar ${escapar(t.nombre)}">Eliminar</button></div>`:""}</div>${mensajeEstado?`<p class="task-state-message ${estado==="rechazada"?"rejected":""}" role="status">${mensajeEstado}</p>`:""}${estado==="completada"&&t.evidenciaActualId?`<div class="task-evidence-action"><button class="btn secondary" data-view-evidence="${t.id}">Ver fotografía</button></div>`:""}${botonIntegrante}</article>`;
}
function tarjetaTarea(t){if(t._planned)return projectedTaskHtml(featureContext(),t);let html=tarjetaTareaBase(t);if(t.planId)html=html.replace(/<button\b[^>]*data-delete="[^"]*"[^>]*>[\s\S]*?<\/button>/g,'');const extra=(t.planId?'<p class="task-clock">Actividad programada · solo la tarea de hoy</p>':'')+(!t.completada&&(t.asignadoA===usuario.uid||esPropietario())?'<div class="task-change-actions"><button class="btn secondary" data-add-need-task="'+escapar(t.id)+'">Falta material</button></div>':'');html=html.replace('</article>',extra+'</article>');const notice=t.blockedBy?'<p class="time-warning is-over">'+(interfazInfantil()?'🤝 Espera a la misión anterior: ':'Bloqueada por ')+escapar(t.blockedByName||'otra actividad')+'</p>':t.rescuedByName?'<p class="time-warning">Tu tarea fue rescatada por '+escapar(t.rescuedByName)+'</p>':'';const changeActions=changeEligible(t)&&(t.asignadoA===usuario.uid||esPropietario())?(hasOpenChange(t)?'<div class="task-change-actions"><button class="btn secondary" data-change-inbox>Cambio pendiente · Ver solicitud</button></div>':`<div class="task-change-actions"><button class="btn secondary" data-transfer-task="${escapar(t.id)}">Transferir</button><button class="btn secondary" data-swap-task="${escapar(t.id)}">Intercambiar</button></div>`):'';return html.replace('</article>',notice+changeActions+'</article>');}
function conectarAccionesTareas(root = document) {
  root.querySelectorAll('[data-add-need-task]').forEach(b=>b.onclick=()=>openNeed(featureContext(),tareas.find(t=>t.id===b.dataset.addNeedTask))); 
  root.querySelectorAll('[data-transfer-task]').forEach(b=>b.onclick=()=>openTaskChange(familyContext(),tareas.find(t=>t.id===b.dataset.transferTask),'transfer'));root.querySelectorAll('[data-swap-task]').forEach(b=>b.onclick=()=>openTaskChange(familyContext(),tareas.find(t=>t.id===b.dataset.swapTask),'swap'));root.querySelectorAll('[data-change-inbox]').forEach(b=>b.onclick=()=>openChangesInbox(familyContext()));
  root.querySelectorAll("[data-start]").forEach(el => el.onclick = () => iniciarTarea(el.dataset.start, el));
  root.querySelectorAll("[data-evidence]").forEach(el => el.onclick = () => abrirCamaraEvidencia(el.dataset.evidence));
  root.querySelectorAll("[data-view-evidence]").forEach(el => el.onclick = () => verEvidenciaTarea(el.dataset.viewEvidence));
  root.querySelectorAll("[data-edit]").forEach(el => el.onclick = () => abrirModalTarea(tareas.find(t=>t.id===el.dataset.edit)));
  root.querySelectorAll("[data-delete]").forEach(el => el.onclick = () => eliminarTarea(el.dataset.delete));
}
function renderDashboard(root){mountHome(root,teamContext());}
function nombreSaludo(){const hora=new Date().getHours();return `Hola, ${hora<12?"buenos días":hora<19?"buenas tardes":"buenas noches"}, ${escapar(perfil.nombre?.split(" ")[0]||"")}.`;}
function renderTareas(root) {
  let lista = taskOrdenadas(tareas.filter(t=>filtros.periodo==="historial"?t.fecha!==hoy():t.fecha===hoy()));
  if(filtros.area) lista=lista.filter(t=>filtros.area === "__none" ? !t.areaId : t.areaId === filtros.area);
  if (filtros.estado==="pendientes") lista=lista.filter(t=>!t.completada); if(filtros.estado==="completadas") lista=lista.filter(t=>t.completada); if(filtros.categoria) lista=lista.filter(t=>t.categoria===filtros.categoria);
  root.innerHTML=`<div class="page-heading"><div><h1>${esPropietario()?"Tareas":"Mis tareas"}</h1><p>${esPropietario()?"Organiza responsabilidades y consulta las evidencias de tu espacio.":"Aquí aparecen únicamente las tareas que te asignaron."}</p></div>${esPropietario()?'<button class="btn primary" id="new-task">+ Nueva tarea</button>':""}</div>${esPropietario()?'<section class="card review-section" id="evidence-review"><h2>Evidencias de tareas completadas</h2><p class="muted">Consulta las fotografías y el historial de entregas de tu espacio.</p><div class="review-list">Cargando evidencias…</div></section>':""}<div class="card" style="margin:16px 0"><div style="display:flex;gap:10px;flex-wrap:wrap"><div class="field" style="margin:0;min-width:170px"><label for="filtro-periodo">Día</label><select id="filtro-periodo"><option value="hoy">Para hoy</option><option value="historial">Otros días e historial</option></select></div><div class="field" style="margin:0;min-width:170px"><label for="filtro-area">Área</label><select id="filtro-area"><option value="">Todas las áreas</option><option value="__none">Sin área</option>${areas.map(a=>`<option value="${escapar(a.id)}">${escapar(a.nombre)}${a.activa?"":" (archivada)"}</option>`).join("")}</select></div><div class="field" style="margin:0;min-width:170px"><label for="filtro-estado">Estado</label><select id="filtro-estado"><option value="todas">Todas</option><option value="pendientes">Pendientes</option><option value="completadas">Completadas</option></select></div><div class="field" style="margin:0;min-width:170px"><label for="filtro-categoria">Categoría</label><select id="filtro-categoria"><option value="">Todas las categorías</option>${categorias().map(c=>`<option>${c}</option>`).join("")}</select></div></div></div><div class="task-list">${lista.map(tarjetaTarea).join("") || '<div class="card empty">No hay tareas para mostrar con estos filtros.</div>'}</div>`;
  const period=root.querySelector('#filtro-periodo');period.value=filtros.periodo;period.onchange=()=>{filtros.periodo=period.value;renderVista();};
  const areaFilter=root.querySelector("#filtro-area");areaFilter.value=filtros.area;areaFilter.onchange=()=>{filtros.area=areaFilter.value;renderVista();};
  if(esPropietario()) { document.querySelector("#new-task").onclick=()=>abrirModalTarea(); cargarPanelEvidencias(root.querySelector(".review-list")); } const s=document.querySelector("#filtro-estado"), c=document.querySelector("#filtro-categoria");s.value=filtros.estado;c.value=filtros.categoria;s.onchange=()=>{filtros.estado=s.value;renderVista();};c.onchange=()=>{filtros.categoria=c.value;renderVista();}; conectarAccionesTareas(root);pintarAvatares(root);
}
function categorias(){return ["Limpieza","Cocina","Compras","Mantenimiento","Mascotas","Otros"];}
function renderCasa(root) {
  root.innerHTML=`<div class="page-heading"><div><h1>Mi espacio</h1><p>${spaceName(casa)}: integrantes y responsabilidades.</p></div>${esPropietario()?'<button class="btn secondary" id="rename-house">Cambiar nombre</button>':""}</div><section class="grid dashboard-grid"><div class="card"><h2 style="margin-top:0">${escapar(casa.nombre)}</h2>${esPropietario()?`<p class="muted">Comparte este código con las personas que quieras invitar.</p><div class="house-code">${escapar(casa.codigo||"—")}</div><button class="btn secondary" id="copy-code">Copiar código</button>`:'<p class="muted">Tu equipo comparte este espacio.</p>'}<p class="muted">${casa.propietarioId===usuario.uid?"Espacio creado por ti.":"Gestionada por la persona propietaria."}</p></div><div class="card"><h2 style="margin-top:0">Integrantes (${integrantes.length})</h2>${integrantes.map(m=>`<div class="member-row">${avatarHtml(m.id,m.nombre,m.fotoPath)}<div class="member-details"><strong>${escapar(m.nombre)}</strong><div class="muted">${escapar(m.correo||"")} · ${escapar(m.rol||"integrante")}</div></div>${esPropietario()&&m.id!==usuario.uid&&m.rol!=="propietario"&&(casa.propietarioId===usuario.uid||!["admin","administrador"].includes(m.rol))?`<button class="btn danger" data-remove-member="${m.id}">Quitar</button>`:""}</div>`).join("")}</div></section>`;pintarAvatares(root);
  renderSpaceAreas(root,{house:casa,areas,owner:esPropietario(),sdk,db,toast});
  document.querySelector("#copy-code")?.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(casa.codigo);toast("Código copiado.","success");}catch{toast(`Código: ${casa.codigo}`);}});
  document.querySelector("#rename-house")?.addEventListener("click",async()=>{const nombre=prompt("Nuevo nombre para el espacio:",casa.nombre)?.trim();if(!nombre||nombre.length<2||nombre.length>70)return;try{const batch=sdk.writeBatch(db);batch.update(sdk.doc(db,"houses",casa.id),{nombre});await guardarLote(batch,"Nombre del espacio actualizado.");casa.nombre=nombre;renderApp();}catch(error){toast(errorLegible(error),"error");}});
  root.querySelectorAll("[data-remove-member]").forEach(button=>button.onclick=()=>eliminarIntegrante(button.dataset.removeMember));
}
async function eliminarIntegrante(uid){const member=integrantes.find(m=>m.id===uid);if(!esPropietario()||!member)return;if(casa.propietarioId!==usuario.uid&&member.rol==="admin"){toast("Solo quien creó el espacio puede retirar administradores.","error");return;}if(!confirm(`¿Quitar a ${member.nombre} de esta casa? Sus tareas existentes permanecerán visibles para ti.`))return;try{const batch=sdk.writeBatch(db);batch.delete(sdk.doc(db,"houses",casa.id,"members",uid));batch.update(sdk.doc(db,"users",uid),{casaId:""});await guardarLote(batch,"Integrante retirado de la casa.");}catch(error){toast(errorLegible(error),"error");}}
function renderNotificaciones(root){const unread=notificaciones.filter(n=>!n.leida).length;root.innerHTML=`<div class="page-heading"><div><h1>Notificaciones</h1><p>${unread?'Tienes '+unread+' avisos por revisar.':'Estás al día.'}</p></div></div><section class="card notification-list">${notificaciones.map(n=>`<article class="notification-row ${n.leida?'read':'unread'}"><div class="notification-mark">${n.rewardRequestId?'🎁':n.taskChangeId?'⇄':'✓'}</div><div class="notification-copy"><strong>${escapar(n.titulo||'Aviso')}</strong><p>${escapar(n.mensaje||'')}</p><small>${n.creadaEn?.toDate?n.creadaEn.toDate().toLocaleString('es-MX'):'Reciente'}</small></div>${n.taskChangeId?'<button class="btn primary" data-open-task-changes>Revisar cambio</button>':n.rewardRequestId?'<button class="btn primary" data-open-canjes>Revisar canje</button>':n.tipo==='tarea_completada'&&n.tareaId?'<button class="btn secondary" data-notice-evidence="'+n.tareaId+'">Ver fotografía</button>':''}${!n.leida&&!n.adminRequest?'<button class="btn secondary" data-read="'+n.id+'">Marcar leído</button>':''}</article>`).join('')||'<p class="empty">Aquí aparecerán los avisos de tu equipo.</p>'}</section>`;root.querySelectorAll('[data-open-task-changes]').forEach(b=>b.onclick=()=>openChangesInbox(familyContext()));root.querySelectorAll('[data-open-canjes]').forEach(b=>b.onclick=()=>{navigateTo('Recompensas');});root.querySelectorAll('[data-notice-evidence]').forEach(b=>b.onclick=()=>verEvidenciaTarea(b.dataset.noticeEvidence));root.querySelectorAll('[data-read]').forEach(b=>b.onclick=async()=>{const notice=notificaciones.find(n=>n.id===b.dataset.read);try{if(notice.taskChangeId)await sdk.updateDoc(sdk.doc(db,'houses',casa.id,'taskChanges',notice.taskChangeId),{readBy:sdk.arrayUnion(usuario.uid)});else if(notice.rewardRequestId)await sdk.updateDoc(sdk.doc(db,'houses',casa.id,'rewardRequests',notice.rewardRequestId),{seenByUser:true});else await sdk.updateDoc(sdk.doc(db,'houses',casa.id,'notifications',notice.id),{leida:true});}catch(error){toast(errorLegible(error),'error');}});}
function renderEstadisticas(root) {
  if(!esPropietario()){root.innerHTML='<div class="card"><h1>Estadísticas</h1><p class="muted">Esta sección está disponible para la persona propietaria de la casa.</p></div>';return;}
  const hoyISO=hoy(), estado=t=>taskEstado(t), hechas=tareas.filter(t=>t.completada).length, total=tareas.length, pct=total?Math.round(hechas/total*100):0;
  const conteos={total,pendientes:tareas.filter(t=>estado(t)==="pendiente").length,enProgreso:tareas.filter(t=>estado(t)==="en_progreso").length,revision:tareas.filter(t=>estado(t)==="pendiente_revision").length,rechazadas:tareas.filter(t=>estado(t)==="rechazada").length,aprobadas:hechas,vencidas:tareas.filter(t=>!t.completada&&t.fecha&&t.fecha<hoyISO&&estado(t)!=="cancelada").length};
  const porPersona=integrantes.map(m=>{const asignadas=tareas.filter(t=>t.asignadoA===m.id), completadas=asignadas.filter(t=>t.completada).length;return {...m,total:asignadas.length,hechas:completadas,pct:asignadas.length?Math.round(completadas/asignadas.length*100):0};}).sort((a,b)=>b.total-a.total);
  const stat=(titulo,valor)=>`<div class="card"><div class="stat-label">${titulo}</div><div class="stat-number">${valor}</div></div>`;
  root.innerHTML=`<div class="page-heading"><div><h1>Estadísticas</h1><p>El progreso real de ${escapar(casa.nombre)}.</p></div></div><section class="grid stats-grid">${stat("Total de tareas",conteos.total)}${stat("Pendientes",conteos.pendientes)}${stat("En progreso",conteos.enProgreso)}${stat("Por revisar",conteos.revision)}${stat("Rechazadas",conteos.rechazadas)}${stat("Completadas",conteos.aprobadas)}${stat("Vencidas",conteos.vencidas)}${stat("Cumplimiento",`${pct}%`)}</section><section class="card"><h2 style="margin-top:0">Avance general</h2><div class="progress" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${pct}%"></span></div><p class="muted">${hechas} de ${total} tareas completadas.</p><h2 class="section-title">Cumplimiento por integrante</h2>${porPersona.map(m=>`<div class="member-row">${avatarHtml(m.id,m.nombre,m.fotoPath)}<span style="min-width:100px">${escapar(m.nombre)}</span><div class="progress" role="progressbar" aria-valuenow="${m.pct}" aria-valuemin="0" aria-valuemax="100"><span style="width:${m.pct}%"></span></div><span class="badge">${m.pct}% · ${m.hechas}/${m.total}</span></div>`).join("") || '<p class="muted">Aún no hay integrantes.</p>'}</section>`;pintarAvatares(root);
}
function renderPerfil(root){root.innerHTML=`<div class="page-heading"><div><h1>Perfil</h1><p>Tu cuenta de Mi Quehacer.</p></div></div><section class="card profile-card"><div class="profile-photo-area">${avatarHtml(usuario.uid,perfil.nombre,perfil.profilePhotoPath,"profile-avatar") }<div><h2>${escapar(perfil.nombre)}</h2><p class="muted">${rolEtiqueta()} de ${escapar(casa.nombre)}</p></div></div><p class="muted">Tu fotografía solo la pueden ver las personas autorizadas de tu espacio.</p><div class="profile-photo-actions"><button type="button" class="btn secondary" id="profile-camera">Tomar fotografía</button></div><div class="profile-preview-wrap" hidden><img id="profile-preview" class="profile-preview" alt="Vista previa de tu fotografía"><button id="save-profile-photo" class="btn primary" type="button">Guardar fotografía</button><button id="cancel-profile-photo" class="btn ghost" type="button">Cancelar</button><span id="profile-upload-status" class="muted" role="status"></span></div><div class="profile-info"><strong>Correo</strong><span>${escapar(perfil.correo||usuario.email)}</span></div><div class="profile-info"><strong>Espacio</strong><span>${escapar(casa.nombre)}</span></div><div style="margin-top:20px;display:flex;gap:10px;flex-wrap:wrap"><button class="btn secondary" id="install-profile" style="display:${appInstalada?"none":"inline-flex"}">Instalar Mi Quehacer</button><button class="btn danger" id="logout">Cerrar sesión</button></div><p class="muted">Sin conexión puedes consultar los recursos guardados. Para guardar fotografías necesitas conectarte.</p></section>`;pintarAvatares(root);let selected=null,previewUrl=null;const previewWrap=root.querySelector(".profile-preview-wrap"),preview=root.querySelector("#profile-preview"),status=root.querySelector("#profile-upload-status");const clear=()=>{selected=null;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;previewWrap.hidden=true;};const selectFile=file=>{if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)){toast("Elige una imagen JPEG, PNG o WebP.","error");return;}if(file.size>5*1024*1024){toast("La imagen debe pesar menos de 5 MB.","error");return;}selected=file;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);preview.src=previewUrl;previewWrap.hidden=false;status.textContent="Revisa la imagen antes de guardarla.";};root.querySelector("#profile-camera").onclick=()=>openCameraCapture({title:"Mi fotografía de perfil",facingMode:"user",onSubmit:async blob=>{selectFile(blob);}});root.querySelector("#cancel-profile-photo").onclick=clear;root.querySelector("#save-profile-photo").onclick=async e=>{if(!selected||!navigator.onLine){toast("Conéctate a Internet para guardar la fotografía.","error");return;}const button=e.currentTarget;button.disabled=true;status.textContent="Preparando imagen…";try{const blob=await compressPhoto(selected);status.textContent="Guardando fotografía…";const path=await saveProfilePhoto({sdk,db,uid:usuario.uid,houseId:casa.id,blob});invalidarAvatares();perfil.profilePhotoPath=path;perfil.avatarId="";const member=integrantes.find(m=>m.id===usuario.uid);if(member){member.fotoPath=path;member.avatarId="";}toast("Fotografía de perfil guardada.","success");clear();renderApp();}catch(error){console.error("Error al guardar foto de perfil",error);status.textContent=error?.message||"No se pudo guardar la fotografía. Inténtalo de nuevo.";button.disabled=false;}};root.querySelector("#logout").onclick=async()=>{await desactivarDispositivo();detenerEscuchas();invalidarAvatares();await sdk.signOut(auth);toast("Sesión cerrada.","success");};root.querySelector("#install-profile").onclick=instalar;}

function abrirModalTarea(tarea=null,defaults={}) {if(!tarea&&Object.keys(defaults).length===0){openQuickActivity(featureContext());return;}if(tarea&&hasOpenChange(tarea)){toast('Cancela primero la solicitud de cambio para editar esta tarea.','error');return;}
  if(!esPropietario()){toast("Solo la persona propietaria puede administrar tareas.","error");return;}
  const modal=document.createElement("div");modal.className="modal-backdrop";modal.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><h2 id="modal-title">${tarea?"Editar tarea":"Nueva tarea"}</h2><form id="task-form"><div class="field"><label for="task-object">Mueble en el croquis</label><select id="task-object" name="objeto">${Object.entries(OBJECT_NAMES).map(([k,n])=>`<option value="${k}" ${(tarea?objectForTask(tarea):defaults.objeto||'otro')===k?'selected':''}>${escapar(n)}</option>`).join('')}</select></div><div class="field"><label for="task-name">Nombre</label><input id="task-name" name="nombre" required maxlength="100" value="${escapar(tarea?.nombre||defaults.nombre||"")}"></div><div class="field"><label for="task-description">Descripción</label><textarea id="task-description" name="descripcion" rows="2" maxlength="400">${escapar(tarea?.descripcion||"")}</textarea></div><div class="field"><label for="task-instructions">Instrucciones para realizarla</label><textarea id="task-instructions" name="instrucciones" rows="3" maxlength="1000">${escapar(tarea?.instrucciones||"")}</textarea></div><div class="field"><label for="task-area">Área del espacio</label><select id="task-area" name="areaId">${areaOptions(areas,tarea?.areaId||defaults.areaId||"")}</select><small class="muted">El administrador configura las áreas en Mi espacio.</small></div><div class="field"><label for="task-category">Categoría</label><select id="task-category" name="categoria">${categorias().map(c=>`<option ${tarea?.categoria===c?"selected":""}>${c}</option>`).join("")}</select></div><div class="field"><label for="task-assignee">Asignar a</label><select id="task-assignee" name="asignadoA" required><option value="">Elige una persona</option>${integrantes.map(m=>`<option value="${m.id}" ${tarea?.asignadoA===m.id?"selected":""}>${escapar(m.nombre)} · ${escapar(m.funcion||"Integrante")} · ${workload(m,tareas,tarea?.fecha||hoy(),tarea?.id).free} min libres</option>`).join("")}</select></div><div class="field"><label for="task-date">${!tarea||tarea.fecha===hoy()?"Para hoy":"Día programado"}</label><input id="task-date" name="fecha" type="${!tarea?'hidden':'date'}" value="${escapar(tarea?.fecha||hoy())}" ${tarea?.planId?'readonly':''} required></div><div class="field"><label for="task-duration">Duración estimada en minutos</label><input id="task-duration" name="duracionMinutos" type="number" min="1" max="720" required value="${taskMinutes(tarea||{})}"></div><p id="task-time-warning" class="time-warning" role="status"></p><label id="task-overload-confirm" class="overload-confirm" hidden><input type="checkbox" name="confirmOverload"> Revisé el tiempo y el horario; quiero asignarla de todos modos.</label><div class="field"><label for="task-priority">Prioridad</label><select id="task-priority" name="prioridad">${["Baja","Media","Alta"].map(x=>`<option ${tarea?.prioridad===x?"selected":""}>${x}</option>`).join("")}</select></div><div class="field"><label for="task-frequency">Frecuencia</label><select id="task-frequency" name="frecuencia">${["Una vez","Diariamente","Semanalmente","Mensualmente"].map(x=>`<option ${tarea?.frecuencia===x?"selected":""}>${x}</option>`).join("")}</select></div><div class="modal-actions"><button type="button" class="btn secondary" id="cancel-modal">Cancelar</button><button class="btn primary">${tarea?"Guardar cambios":"Crear tarea"}</button></div></form></section>`;
  document.body.append(modal);if(tarea?.planId){const frequency=modal.querySelector('[name=frecuencia]');frequency.disabled=true;const keep=document.createElement('input');keep.type='hidden';keep.name='frecuencia';keep.value='Una vez';frequency.after(keep);}if(tarea&&!changeEligible(tarea)){const assignee=modal.querySelector('#task-assignee');assignee.disabled=true;const field=document.createElement('input');field.type='hidden';field.name='asignadoA';field.value=tarea.asignadoA;assignee.after(field);}modal.querySelector("#task-name").focus();modal.querySelector("#cancel-modal").onclick=()=>modal.remove();modal.onclick=e=>{if(e.target===modal)modal.remove();};
  const taskForm=modal.querySelector('#task-form');const timeWarning=()=>{const target=integrantes.find(m=>m.id===taskForm.elements?.asignadoA?.value||m.id===modal.querySelector('#task-assignee').value),duration=Number(modal.querySelector('#task-duration').value),date=modal.querySelector('#task-date').value;if(!target){modal.querySelector('#task-time-warning').textContent='Elige una persona para consultar su tiempo.';modal.querySelector('#task-overload-confirm').hidden=true;return false;}const load=workload(target,tareas,date,tarea?.id),over=duration>load.free;modal.querySelector('#task-time-warning').textContent=over?target.nombre+' tiene '+load.free+' min libres y esta actividad requiere '+duration+' min. Ya no cuenta con tiempo para toda esta asignación.':target.nombre+' tendrá '+(load.free-duration)+' min libres después de esta actividad.';if(!Array.isArray(target.minutosSemana))modal.querySelector('#task-time-warning').textContent+=' Su horario aún usa la referencia inicial de 60 minutos; puede ajustarlo en Perfil.';modal.querySelector('#task-time-warning').classList.toggle('is-over',over);modal.querySelector('#task-overload-confirm').hidden=!over;return over;};for(const input of modal.querySelectorAll('#task-assignee,#task-duration,#task-date'))input.addEventListener('input',()=>{modal.querySelector('[name=confirmOverload]').checked=false;timeWarning();});timeWarning();
  const iconField=document.createElement('div');iconField.className='field';iconField.innerHTML=`<label>Icono de actividad<input name="icono" maxlength="16" value="${escapar(tarea?.icono||defaults.icono||'📌')}" list="activity-icons"></label><datalist id="activity-icons">${['🧹','🧽','🛠️','🧺','🍽️','📚','🌱','⭐','📌'].map(i=>`<option value="${i}">`).join('')}</datalist>`;modal.querySelector('#task-form').prepend(iconField);
 const rescueFields=document.createElement('fieldset');rescueFields.className='rescue-config';rescueFields.innerHTML=`<legend>Dependencias y apoyo</legend><div class="field"><label>Depende de<select name="dependsOnId"><option value="">Sin dependencia</option>${tareas.filter(t=>t.id!==tarea?.id&&!t.completada).map(t=>`<option value="${escapar(t.id)}" ${tarea?.dependsOnId===t.id?'selected':''}>${escapar(t.nombre)}</option>`).join('')}</select></label></div><div class="field"><label>Hora límite<input type="time" name="limite" value="${Number.isInteger(tarea?.limiteMinutos)?String(Math.floor(tarea.limiteMinutos/60)).padStart(2,'0')+':'+String(tarea.limiteMinutos%60).padStart(2,'0'):''}"></label></div><label>También pueden apoyar<select name="rescueAllowedUids" multiple>${integrantes.map(m=>`<option value="${escapar(m.id)}" ${tarea?.rescueAllowedUids?.includes(m.id)?'selected':''}>${escapar(m.nombre)}</option>`).join('')}</select></label><p class="muted">Quien tiene una tarea dependiente puede apoyar después del límite. Al pasar la hora límite se habilitan las misiones de apoyo.</p>`;modal.querySelector('#task-form').prepend(rescueFields);rescueFields.hidden=!familyContext().supervisionReady;
 const scheduleField=document.createElement('div');scheduleField.className='field';scheduleField.innerHTML=`<label for="task-start-time">Hora de inicio (opcional)</label><input id="task-start-time" type="time" name="inicio" value="${Number.isInteger(tarea?.inicioMinutos)?String(Math.floor(tarea.inicioMinutos/60)).padStart(2,'0')+':'+String(tarea.inicioMinutos%60).padStart(2,'0'):''}"><p class="time-warning" data-schedule-warning role="status"></p>`;modal.querySelector('#task-form').prepend(scheduleField);
  const scheduleCheck=()=>{const form=modal.querySelector('#task-form'),uid=form.querySelector('[name=asignadoA]').value,date=form.querySelector('[name=fecha]').value,duration=Number(form.querySelector('[name=duracionMinutos]').value),start=clockMinutes(form.querySelector('[name=inicio]').value),warning=scheduleWarning(scheduleBlocks[uid]||[],date,start,duration);modal.querySelector('[data-schedule-warning]').textContent=warning;const checkbox=modal.querySelector('[name=confirmOverload]');if(checkbox){checkbox.closest('label').hidden=!(warning||modal.querySelector('#task-time-warning').classList.contains('is-over'));}return warning;};modal.querySelector('#task-form').addEventListener('input',scheduleCheck);modal.querySelector('#task-form').addEventListener('change',scheduleCheck);scheduleCheck();
  modal.querySelector("#task-form").onsubmit=async e=>{e.preventDefault();if((timeWarning()||scheduleCheck())&&!modal.querySelector("[name=confirmOverload]").checked){toast("Revisa la disponibilidad o confirma la sobrecarga.","error");return;}const button=e.currentTarget.querySelector("button[type=submit],button:not([type])");button.disabled=true;const data=Object.fromEntries(new FormData(e.currentTarget));try{const ref=tarea?sdk.doc(db,"houses",casa.id,"tasks",tarea.id):sdk.doc(sdk.collection(db,"houses",casa.id,"tasks"));const base={icono:data.icono||"📌",inicioMinutos:data.inicio?clockMinutes(data.inicio):null,nombre:data.nombre.trim(),descripcion:data.descripcion.trim(),instrucciones:data.instrucciones.trim(),categoria:data.categoria,duracionMinutos:Number(data.duracionMinutos),serieId:tarea?.serieId||ref.id,objeto:data.objeto||"otro",...(data.areaId||tarea?.areaId?{areaId:data.areaId||""}:{}),asignadoA:data.asignadoA||"",fecha:data.fecha,prioridad:data.prioridad,frecuencia:data.frecuencia,completada:tarea?.completada||false,creadoPor:tarea?.creadoPor||usuario.uid,fechaActualizacion:sdk.serverTimestamp()};const batch=sdk.writeBatch(db);if(tarea)batch.update(ref,base);else batch.set(ref,{...base,estado:"pendiente",fechaCreacion:sdk.serverTimestamp()});if(data.asignadoA!==usuario.uid&&(!tarea||tarea.asignadoA!==data.asignadoA)){const notification=sdk.doc(sdk.collection(db,"houses",casa.id,"notifications"));batch.set(notification,{destinatarioId:data.asignadoA,tipo:"tarea_asignada",titulo:"Nueva tarea asignada",mensaje:`${perfil.nombre} te asignó: ${data.nombre.trim()}`,tareaId:ref.id,tareaNombre:data.nombre.trim(),creadaEn:sdk.serverTimestamp(),leida:false});}await guardarLote(batch,tarea?"Tarea actualizada.":"Tarea creada.");if(data.dependsOnId||data.limite||tarea?.dependsOnId||Number.isInteger(tarea?.limiteMinutos)||modal.querySelector('[name=rescueAllowedUids]').selectedOptions.length){try{await callFamily('configureTaskRescue',{taskId:ref.id,dependsOnId:data.dependsOnId||'',limiteMinutos:data.limite?clockMinutes(data.limite):null,rescueAllowedUids:[...modal.querySelector('[name=rescueAllowedUids]').selectedOptions].map(o=>o.value)});}catch(error){throw new Error('La tarea se guardó, pero la dependencia no: '+error.message);}}modal.remove();}catch(error){toast(errorLegible(error),"error");button.disabled=false;}};
}

async function iniciarTarea(id, button) {
  const task=tareas.find(t=>t.id===id); if(!task||task.asignadoA!==usuario.uid)return;if(task.blockedBy||task.rescueId){toast('Espera a que termine la misión anterior.','error');return;}
  button.disabled=true;
  try { await sdk.updateDoc(sdk.doc(db,"houses",casa.id,"tasks",id),{estado:"en_progreso",iniciadaEn:sdk.serverTimestamp()}); toast("Actividad iniciada.","success"); }
  catch(error){toast(errorLegible(error),"error");button.disabled=false;}
}

function abrirCamaraEvidencia(taskId) {
  const task=tareas.find(t=>t.id===taskId);
  if(!task||task.asignadoA!==usuario.uid){toast("Solo puedes enviar evidencia de tus propias tareas.","error");return;}
  if(task.blockedBy){toast('Primero debe completarse la actividad anterior.','error');return;}if(task.rescueId&&!task.completada){toast('Esta tarea está en una misión de apoyo.','error');return;}if(task.fecha>hoy()){toast("Esta actividad todavía no es para hoy.","error");return;}
  if(!navigator.onLine){toast("Conéctate a Internet para enviar una evidencia.","error");return;}
  let evidenceId=null;
  openCameraCapture({title:'Completar: '+task.nombre,submitLabel:'Enviar y completar tarea',onSubmit:async photo=>{
    if(!navigator.onLine)throw Error('Conéctate a Internet para enviar la evidencia.');
    evidenceId ||= crypto.randomUUID();
    const inlinePhoto=await photoDataUrl(photo);
    await withDeadline(saveTaskPhoto({sdk,db,houseId:casa.id,uid:usuario.uid,taskId,evidenceId,blob:photo,inlinePhoto}));
    celebrate(modoActual());toast('Fotografía guardada y tarea completada.','success');
  }});
}

async function cargarPanelEvidencias(container) {
  if(!container)return;
  const conHistorial=tareas.filter(t=>t.evidenciaActualId&&(filtros.periodo==="historial"?t.fecha!==hoy():t.fecha===hoy()));
  if(!conHistorial.length){container.innerHTML='<p class="empty">Todavía no hay entregas.</p>';return;}
  const historial=await Promise.all(conHistorial.map(async task=>{
    try{const snap=await sdk.getDocs(sdk.collection(db,"houses",casa.id,"tasks",task.id,"evidence"));return {task,items:snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.enviadaEn?.toMillis?.()||0)-(a.enviadaEn?.toMillis?.()||0))};}
    catch(error){console.warn("No se pudo cargar historial",error);return {task,items:[]};}
  }));
  const nombrePersona=uid=>integrantes.find(m=>m.id===uid)?.nombre||"Integrante";
  container.innerHTML=historial.map(({task,items})=>{
    const cards=items.map(item=>`<article class="evidence-card" data-evidence-id="${item.id}"><div class="evidence-meta"><strong>${escapar(nombrePersona(item.usuarioId))}</strong><span>${item.enviadaEn?.toDate?item.enviadaEn.toDate().toLocaleString("es-MX"):"Fecha registrada por servidor"}</span><span class="badge">${estadoEtiqueta(item.estado==="aprobada"?"completada":item.estado)}</span></div><img class="evidence-image" data-evidence-image="${escapar(item.storagePath||"")}" alt="Fotografía de evidencia de ${escapar(task.nombre)}" loading="lazy"><p class="evidence-load-message">Cargando fotografía…</p>${item.motivoRechazo?`<p class="task-state-message rejected"><strong>Motivo:</strong> ${escapar(item.motivoRechazo)}</p>`:""}${item.estado==="pendiente_revision"?`<div class="evidence-actions"><button class="btn primary" data-review="aprobar" data-task="${task.id}" data-evidence-id="${item.id}">Aprobar</button><button class="btn danger" data-review="rechazar" data-task="${task.id}" data-evidence-id="${item.id}">Rechazar</button></div>`:""}</article>`).join("");
    return `<section class="evidence-task" data-task-id="${task.id}"><h3>${escapar(task.nombre)} <span class="badge task-status status-${taskEstado(task)}">${estadoEtiqueta(taskEstado(task))}</span></h3><div class="evidence-history">${cards||'<p class="muted">No se encontró el registro de evidencia.</p>'}</div></section>`;
  }).join("");
  for(const img of container.querySelectorAll('[data-evidence-image]')){
    const message=img.nextElementSibling;try{const card=img.closest('.evidence-card'),taskId=img.closest('.evidence-task')?.dataset.taskId,evidenceId=card?.dataset.evidenceId;const src=await obtenerFotoEvidencia(taskId,evidenceId);if(!img.isConnected)continue;img.onload=()=>message?.remove();img.onerror=()=>{img.hidden=true;if(message)message.textContent='No se pudo mostrar esta fotografía.';};img.src=src;}catch(error){img.hidden=true;if(message)message.textContent=error.message||'No se pudo cargar esta fotografía.';}
  }
  container.querySelectorAll("[data-review]").forEach(button=>button.onclick=()=>revisarEvidencia(button));
}

async function obtenerFotoEvidencia(taskId,evidenceId){
 const snap=await withDeadline(sdk.getDoc(sdk.doc(db,'houses',casa.id,'tasks',taskId,'evidence',evidenceId)));
 if(!snap.exists())throw new Error('No se encontró el registro de la fotografía.');
 if(isInlinePhoto(snap.data().inlinePhoto))return snap.data().inlinePhoto;
 const response=await withDeadline(functionsSdk.httpsCallable(functions,'getTaskEvidenceViewUrl')({houseId:casa.id,taskId,evidenceId}));return response.data.url;
}
async function verEvidenciaTarea(taskId) {
  const task=tareas.find(item=>item.id===taskId);
  if(!task?.evidenciaActualId){toast("Esta tarea no tiene una fotografía registrada.","error");return;}
  const modal=document.createElement("div");modal.className="modal-backdrop";modal.innerHTML=`<section class="modal" role="dialog" aria-modal="true" aria-labelledby="evidence-view-title"><h2 id="evidence-view-title">Evidencia: ${escapar(task.nombre)}</h2><p class="muted">Fotografía privada compartida con las personas autorizadas de la casa.</p><p role="status" class="evidence-load-message">Cargando imagen…</p><img class="evidence-image" hidden alt="Fotografía de evidencia de ${escapar(task.nombre)}"><div class="modal-actions"><button type="button" class="btn secondary">Cerrar</button></div></section>`;document.body.append(modal);modal.querySelector("button").onclick=()=>modal.remove();modal.onclick=e=>{if(e.target===modal)modal.remove();};
  try{const src=await obtenerFotoEvidencia(taskId,task.evidenciaActualId);if(!modal.isConnected)return;const image=modal.querySelector('img');image.onload=()=>{image.hidden=false;modal.querySelector('.evidence-load-message')?.remove();};image.onerror=()=>{modal.querySelector('.evidence-load-message').textContent='La fotografía no se pudo mostrar. Intenta recargarla.';};image.src=src;}catch(error){modal.querySelector('.evidence-load-message').textContent=error?.message||'No se pudo cargar la fotografía.';}
}

async function revisarEvidencia(button){
  if(!esPropietario())return;const decision=button.dataset.review;let motivo="";
  if(decision==="rechazar"){motivo=prompt("Escribe el motivo por el que se rechaza esta evidencia:")?.trim()||"";if(!motivo){toast("El motivo es obligatorio para rechazar.","error");return;}if(motivo.length>500){toast("El motivo no debe superar 500 caracteres.","error");return;}}
  button.disabled=true;
  try{await functionsSdk.httpsCallable(functions,"reviewTaskEvidence")({houseId:casa.id,taskId:button.dataset.task,evidenceId:button.dataset.evidenceId,decision,motivo});toast(decision==="aprobar"?"Tarea aprobada.":"Evidencia rechazada. El integrante puede volver a intentarlo.","success");}
  catch(error){toast(error?.message||"No se pudo registrar la revisión.","error");button.disabled=false;}
}

async function eliminarTarea(id){if(!esPropietario()){toast("Solo la persona propietaria puede eliminar tareas.","error");return;}if(!confirm("¿Eliminar esta tarea? Esta acción no se puede deshacer."))return;try{await sdk.deleteDoc(sdk.doc(db,"houses",casa.id,"tasks",id));toast("Tarea eliminada.","success");}catch(error){toast(errorLegible(error),"error");}}

function actualizarRed(){const pill=document.querySelector("#network-status"),offline=!navigator.onLine,pending=Object.values(estadosPendientes).some(Boolean);if(pill){pill.textContent=offline?"Sin conexión":pending?"Sincronizando":"En línea";pill.classList.toggle("offline-pill",offline);pill.classList.toggle("sync-pill",!offline&&pending);}let aviso=document.querySelector(".offline");if(offline||pending){if(!aviso){aviso=document.createElement("div");aviso.className="offline";aviso.setAttribute("role","status");aviso.setAttribute("aria-live","polite");document.body.append(aviso);}aviso.textContent=offline?"Sin conexión · Puedes consultar datos guardados. Enviar evidencias, canjear y transferir requieren conexión.":"Sincronizando tus cambios guardados…";aviso.classList.toggle("syncing",!offline&&pending);}else aviso?.remove();}
window.addEventListener("online",()=>{planErrors.clear();prepareTodayActivities();actualizarRed();toast("Conexión recuperada. Sincronizando los cambios pendientes.","success");});
window.addEventListener("offline",actualizarRed);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;const b=document.querySelector("#install");if(b)b.classList.add("visible");const side=document.querySelector("#install-side");if(side)side.hidden=false;const p=document.querySelector("#install-profile");if(p)p.style.display="inline-flex";if(vista==="Inicio"&&app.querySelector(".app-shell"))renderApp();});
window.addEventListener("appinstalled",()=>{installPrompt=null;appInstalada=true;document.querySelector("#install")?.classList.remove("visible");toast("Mi Quehacer se instaló correctamente.","success");if(app.querySelector(".app-shell"))renderApp();});
async function instalar(){if(!installPrompt){toast(/iPad|iPhone|iPod/.test(navigator.userAgent)?"Para instalarla, toca Compartir en Safari y elige Agregar a pantalla de inicio.":"Abre el menú del navegador y elige Instalar aplicación o Agregar a pantalla de inicio.");return;}installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;document.querySelector("#install")?.classList.remove("visible");}
if("serviceWorker" in navigator && location.protocol!=="file:") navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(reg=>reg.update()).catch(()=>{});


const AVATARES={zorro:'🦊',gato:'🐱',oso:'🐻',rana:'🐸',robot:'🤖',estrella:'🌟',conejo:'🐰',panda:'🐼'};
function avatarEfectivo(persona,uid){if(!persona)return '';if(Object.hasOwn(persona,'avatarId'))return persona.avatarId;if(persona.profilePhotoPath||persona.fotoPath)return '';let hash=0;for(const char of String(uid||''))hash=(hash*31+char.charCodeAt(0))>>>0;const keys=Object.keys(AVATARES);return keys[hash%keys.length];}
const PLANTILLAS={
 farmacia:{diaria:{nombre:'Orden de farmacia',tareas:['Ordenar el mostrador','Limpiar las áreas comunes','Revisar los insumos de limpieza']},cierre:{nombre:'Cierre de farmacia',tareas:['Organizar pendientes del turno','Ordenar el área de almacén','Separar residuos comunes']}} ,
 casa:{diaria:{nombre:'Rutina del hogar',tareas:['Ordenar mi habitación','Lavar los platos','Sacar la basura']},familia:{nombre:'En familia',tareas:['Guardar los juguetes','Regar las plantas','Preparar la mesa']}},
 oficina:{diaria:{nombre:'Oficina en orden',tareas:['Ordenar el escritorio','Limpiar el área común','Revisar los insumos']},equipo:{nombre:'Cierre del equipo',tareas:['Organizar pendientes','Ordenar la sala de reuniones','Separar los residuos']}},
 taller:{diaria:{nombre:'Taller organizado',tareas:['Guardar las herramientas','Limpiar el banco de trabajo','Revisar el equipo de protección']},cierre:{nombre:'Cierre del taller',tareas:['Ordenar los materiales','Registrar insumos faltantes','Revisar el área de trabajo']}}
};
function prepararPlantillas(){
 const select=document.querySelector('#tipo-espacio'),box=document.querySelector('#template-picker');
 const pintar=()=>{box.innerHTML=`<fieldset class="template-options"><legend>Elige cómo empezar</legend><label><input type="radio" name="plantilla" value="vacia" checked> Empezar sin tareas</label>${Object.entries(PLANTILLAS[select.value]).map(([id,t])=>`<label><input type="radio" name="plantilla" value="${id}"><strong>${t.nombre}</strong><small>${t.tareas.join(' · ')}</small></label>`).join('')}</fieldset>`;};select.onchange=pintar;pintar();
}
async function aplicarPlantilla(tipo,id){
 const plantilla=PLANTILLAS[tipo]?.[id];if(!plantilla)return;
 try {const batch=sdk.writeBatch(db);for(const nombre of plantilla.tareas)batch.set(sdk.doc(sdk.collection(db,'houses',casa.id,'tasks')),{nombre,descripcion:'Puedes editar esta tarea y asignarla a otra persona.',instrucciones:'',categoria:'Otros',asignadoA:usuario.uid,fecha:hoy(),prioridad:'Media',frecuencia:'Una vez',estado:'pendiente',completada:false,creadoPor:usuario.uid,fechaCreacion:sdk.serverTimestamp(),fechaActualizacion:sdk.serverTimestamp()});await batch.commit();toast('Tu plantilla está lista. Personaliza las tareas.','success');}
 catch(error){toast('No se pudieron agregar las tareas de ejemplo. Revisa la conexión y los permisos.','error');}
}
let deviceNotices;
function webPushController(){return createWebPush({sdk,db,publicKey:webPushPublicKey,ready:webPushReady,context:()=>({uid:usuario?.uid,houseId:casa?.id})});}
function deviceNoticeController(){return deviceNotices??=createDeviceNotices({context:()=>({uid:usuario?.uid,houseId:casa?.id,owner:esPropietario(),services,house:casa,preference:perfil?.reminder,tasks:tareas.filter(t=>t.asignadoA===usuario?.uid)})});}
if(typeof setInterval==='function')setInterval(()=>{if(usuario&&casa)deviceNoticeController().tick().catch(()=>{});},30000);
function mejorarExperiencia(){
 const main=document.querySelector('#main-content');
 applyAgeTheme(modoActual());if(interfazInfantil()){if(taskChanges.some(r=>r.participants.includes(usuario.uid)&&OPEN_CHANGES.includes(r.status))){const button=document.createElement('button');button.className='btn secondary';button.textContent='🤝 Cambios de mis tareas';button.onclick=()=>openChangesInbox(familyContext());main.prepend(button);}return;}
 const badge=document.createElement('span');badge.className='version-badge';badge.textContent='NUEVO · v43';document.querySelector('.brand').append(badge);

 if(vista==='Mi espacio' && esPropietario()){montarPlantillasExistentes(main);mountTeamSettings(main,teamContext());mountFamilyAdmin(main,familyContext());}
 if(vista==='Perfil'){const card=document.createElement('section');card.className='card preferences-card';card.innerHTML='<h2>Mi avatar y presentación</h2><p class="profile-mode">Modo: '+modeLabel()+'</p><button class="btn primary" data-profile-avatar>Elegir mi avatar</button>';card.querySelector('button').onclick=abrirEditorAvatar;main.append(card);}
 if(vista==='Perfil'){mountAvailability(main,teamContext());mountBirthProfile(main,familyContext());}
 if(vista==='Inicio')mountWeekly(main,featureContext());
 if(esPropietario()&&['Inicio','Notificaciones','Pagos'].includes(vista)){const alerts=paymentAlerts(services,hoy()),requests=taskApplications.filter(a=>a.status==='pending');if(alerts.length||requests.length){const section=document.createElement('section');section.className='card payment-alerts';section.innerHTML='<h2>Por revisar</h2>'+alerts.map(s=>'<p>🔔 '+escapar(s.name)+' · '+escapar(s.nextDueDate)+(s.nextDueDate<hoy()?' · Vencido':s.nextDueDate===hoy()?' · Pagar hoy':' · Vence pronto')+'</p>').join('')+(requests.length?'<p>'+requests.length+' solicitudes de tareas pendientes.</p>':'')+'<button class="btn secondary" data-review-payments>Ver pagos</button>'+(requests.length?'<button class="btn secondary" data-review-applications>Revisar solicitudes</button>':'');main.prepend(section);section.querySelector('[data-review-payments]').onclick=()=>navigateTo('Pagos');section.querySelector('[data-review-applications]')?.addEventListener('click',()=>navigateTo('Tareas'));}}
 if(vista==='Perfil'||vista==='Notificaciones'){montarRecordatorios(main);mountWebPush(main,webPushController(),{ready:webPushReady,toast});mountDeviceNotices(main,deviceNoticeController(),toast,{owner:esPropietario()});const help=document.createElement('section');help.className='card';help.innerHTML='<h2>Cuando necesitas ayuda</h2><p><a href="/ayuda/">Cómo usar Mi Quehacer</a></p><p><a href="/offline.html">Mi lista de este dispositivo · sin internet</a></p>';main.append(help);}
}
async function guardarPreferencia(changes){try{const batch=sdk.writeBatch(db);batch.update(sdk.doc(db,'users',usuario.uid),changes);if('avatarId' in changes)batch.update(sdk.doc(db,'houses',casa.id,'members',usuario.uid),{avatarId:changes.avatarId,avatar:sdk.deleteField()});await batch.commit();Object.assign(perfil,changes);document.querySelector("#main-content")?.removeAttribute("data-live-view");renderApp();}catch(error){toast(errorLegible(error),'error');}}
function abrirRecompensas(){navigateTo('Recompensas');}
function montarRecordatorios(main){
 const pref=perfil.reminder||{},zone=pref.timeZone||Intl.DateTimeFormat().resolvedOptions().timeZone;
 const card=document.createElement('section');card.className='card preferences-card';card.innerHTML=`<h2>🔔 A tu hora</h2><p>Elige la hora de tus recordatorios. Activa abajo los avisos de este dispositivo para recibirlos mientras la app está abierta.</p><form id="reminder-form"><div class="field"><label for="reminder-time">Mi horario</label><input id="reminder-time" name="time" type="time" required value="${escapar(pref.time||'18:00')}"></div><div class="field"><label for="reminder-zone">Zona horaria</label><input id="reminder-zone" name="timeZone" required value="${escapar(zone)}" maxlength="80"></div><div class="reminder-actions"><button class="btn primary" type="submit">Guardar mi horario</button><button class="btn secondary" id="disable-reminder" type="button">Desactivar horario</button></div><p role="status" id="push-status">${pref.enabled?'Horario guardado. Los avisos del dispositivo requieren la app abierta; el push con la app cerrada no está activado.':'Los recordatorios están desactivados.'}</p></form>`;main.append(card);
 card.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,button=e.submitter,status=card.querySelector('#push-status');button.disabled=true;try{const saved=Object.fromEntries(new FormData(form));new Intl.DateTimeFormat('es',{timeZone:saved.timeZone});await sdk.updateDoc(sdk.doc(db,'users',usuario.uid),{reminder:{...saved,enabled:true}});perfil.reminder={...saved,enabled:true};if(!vapidKey){status.textContent='Horario guardado. Los avisos del dispositivo requieren la app abierta; el push con la app cerrada no está activado.';return;}if(!('Notification' in window)||!('serviceWorker' in navigator))throw new Error('Este navegador no admite push. En iPhone instala la app en pantalla de inicio y ábrela desde ahí.');const data=Object.fromEntries(new FormData(form));new Intl.DateTimeFormat('es',{timeZone:data.timeZone});if(await Notification.requestPermission()!=='granted')throw new Error('Permiso no concedido. Puedes habilitarlo en la configuración del navegador.');const messagingSdk=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js');if(!await messagingSdk.isSupported())throw new Error('Este navegador no admite Firebase Messaging.');const messaging=messagingSdk.getMessaging();const registration=await navigator.serviceWorker.ready;const token=await messagingSdk.getToken(messaging,{vapidKey,serviceWorkerRegistration:registration});await functionsSdk.httpsCallable(functions,'saveReminder')({...data,token,enabled:true});perfil.reminder={...data,enabled:true};if(!window.miQuehacerMessageListener){window.miQuehacerMessageListener=messagingSdk.onMessage(messaging,payload=>toast(payload.notification?.body||payload.data?.body||'Tienes tareas pendientes.'));}status.textContent='¡Listo! Te avisaremos según tu horario, aunque cierres la app.';}catch(error){status.textContent=error.message||'No se pudo activar el recordatorio.';}finally{button.disabled=false;}};
 card.querySelector('#disable-reminder').onclick=async()=>{try{await sdk.updateDoc(sdk.doc(db,'users',usuario.uid),{reminder:{time:perfil.reminder?.time||'18:00',timeZone:perfil.reminder?.timeZone||zone,enabled:false}});perfil.reminder={...perfil.reminder,enabled:false};card.querySelector('#push-status').textContent='Horario desactivado.';}catch(error){toast(error.message,'error');}};
}
async function restaurarPush(){
 if(!vapidKey||!perfil?.reminder?.enabled||!('Notification' in window)||Notification.permission!=='granted')return;
 try{const m=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js');if(!await m.isSupported())return;const messaging=m.getMessaging();const token=await m.getToken(messaging,{vapidKey,serviceWorkerRegistration:await navigator.serviceWorker.ready});await functionsSdk.httpsCallable(functions,'saveReminder')({...perfil.reminder,token});if(!window.miQuehacerMessageListener)window.miQuehacerMessageListener=m.onMessage(messaging,p=>toast(p.data?.body||p.notification?.body||'Revisa tus tareas.'));}catch(error){console.warn('No se pudo renovar push',error.code);}
}
async function desactivarDispositivo(){if(webPushReady){try{await webPushController().disable();}catch(error){console.warn("No se pudo revocar push web",error.code);}}try{if(!vapidKey)return;const m=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js');if(await m.isSupported()){const token=await m.getToken(m.getMessaging(),{vapidKey,serviceWorkerRegistration:await navigator.serviceWorker.ready});await functionsSdk.httpsCallable(functions,'removePushDevice')({token});await m.deleteToken(m.getMessaging());}}catch(error){console.warn('No se pudo revocar el token push',error);}}


function montarPlantillasExistentes(main){const card=document.createElement('section');card.className='card preferences-card';card.innerHTML='<h2>Plantillas para tu espacio</h2><p>Agrega tareas de ejemplo y repártelas a tu equipo. Tus tareas actuales se conservan.</p><div class="field"><label for="existing-template">Elige una plantilla</label><select id="existing-template">'+Object.entries(PLANTILLAS[casa.tipo||'casa']||PLANTILLAS.casa).map(([id,t])=>'<option value="'+id+'">'+t.nombre+'</option>').join('')+'</select></div><p class="muted" id="template-details"></p><button class="btn primary" id="apply-template">Agregar estas tareas</button>';main.append(card);const select=card.querySelector('select'),detail=card.querySelector('#template-details');const describe=()=>detail.textContent=(PLANTILLAS[casa.tipo||'casa']||PLANTILLAS.casa)[select.value].tareas.join(' · ');select.onchange=describe;describe();card.querySelector('button').onclick=async e=>{const button=e.currentTarget;button.disabled=true;await aplicarPlantilla(casa.tipo||'casa',select.value);if(button.isConnected)button.disabled=false;};}

if (!firebaseConfigurado) configurarSinFirebase();
else {
  try {
    const [appSdk, authSdk, fsSdk, storageModule, functionsModule] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js"),
      import("https://www.gstatic.com/firebasejs/11.10.0/firebase-functions.js")
    ]);
    sdk={...authSdk,...fsSdk}; storageSdk=storageModule;functionsSdk=functionsModule;
    const localEmulator=['localhost','127.0.0.1'].includes(location.hostname)&&new URLSearchParams(location.search).get('emulator')==='1';const config=localEmulator?{...firebaseConfig,projectId:'demo-mi-quehacer',storageBucket:'demo-mi-quehacer.appspot.com',apiKey:'demo-key'}:firebaseConfig;
    const firebaseApp=appSdk.initializeApp(config);auth=authSdk.getAuth(firebaseApp);db=fsSdk.initializeFirestore(firebaseApp,{localCache:sessionStorage.getItem('mq-supervised')?fsSdk.memoryLocalCache():fsSdk.persistentLocalCache({tabManager:fsSdk.persistentMultipleTabManager()})});
    storage=storageModule.getStorage(firebaseApp);functions=functionsModule.getFunctions(firebaseApp,"us-central1");
    if(localEmulator){authSdk.connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});fsSdk.connectFirestoreEmulator(db,'127.0.0.1',8080);storageModule.connectStorageEmulator(storage,'127.0.0.1',9199);functionsModule.connectFunctionsEmulator(functions,'127.0.0.1',5001);}
    const pendingToken=sessionStorage.getItem('mq-child-token');if(pendingToken){sessionStorage.removeItem('mq-child-token');const pending=JSON.parse(pendingToken);if(Date.now()-pending.created<60000){await authSdk.setPersistence(auth,authSdk.inMemoryPersistence);await authSdk.signInWithCustomToken(auth,pending.token);}}
    let shownDay='',shownHour=-1;setInterval(()=>{if(!usuario||!casa)return;prepareTodayActivities();const date=spaceToday(casa),hour=spaceNow(casa).getUTCHours();if(!shownDay){shownDay=date;shownHour=hour;return;}if(date!==shownDay||['Inicio','Horarios','Cierre del día','Calendario'].includes(vista)){shownDay=date;shownHour=hour;renderApp();}},60000);
    authSdk.onAuthStateChanged(auth,async user=>{if(!user){detenerEscuchas();usuario=perfil=casa=null;renderAuth();return;}try{await cargarPerfil(user);}catch(error){if(!navigator.onLine||["auth/network-request-failed","unavailable","failed-precondition"].includes(error.code)){renderOfflineAyuda();return;}renderErrorCarga(user,error);}});
  } catch(error) { app.innerHTML=`<main class="auth-wrap"><section class="auth-card"><h1>No se pudo iniciar Firebase</h1><p class="muted">${escapar(error.message)}</p><p>Revisa la conexión a Internet y la configuración en <code>js/firebase-config.js</code>.</p></section></main>`; }
}











