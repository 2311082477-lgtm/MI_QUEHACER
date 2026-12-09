const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { setGlobalOptions } = require("firebase-functions/v2");

initializeApp();
setGlobalOptions({ region: "us-central1", maxInstances: 10 });

const db = getFirestore();
const bucket = getStorage().bucket();
const idValido = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(value);
const error = (code, message) => { throw new HttpsError(code, message); };

async function exigirUsuario(uid) {
  if (!uid) error("unauthenticated", "Inicia sesión para continuar.");
}


async function prepareDailyServer(tx,houseId,taskId,task,house,uid,evidenceId){
 const dayKey=new Date(Date.now()+(house.get('dayOffsetMinutes')??-360)*60000).toISOString().slice(0,10);
 if(task.get('fecha')>dayKey)error('failed-precondition','No puedes completar una actividad futura.');
 const serieId=task.get('serieId')||taskId,daily=db.doc(`houses/${houseId}/dailySubmissions/${serieId}_${dayKey}`),credit=db.doc(`houses/${houseId}/starCredits/${taskId}`),wallet=db.doc(`houses/${houseId}/starWallets/${uid}`),score=db.doc(`houses/${houseId}/teamScores/${uid}`);
 if(task.get('rescueId'))error('failed-precondition','La actividad está en una misión de apoyo.');if(task.get('dependsOnId')){const previous=await tx.get(db.doc(`houses/${houseId}/tasks/${task.get('dependsOnId')}`));if(previous.exists&&require('./family-domain.cjs').isLate(previous.data(),house.data()))error('failed-precondition','La actividad anterior está pendiente.');}
 const [d,c,w,b]=await Promise.all([tx.get(daily),tx.get(credit),tx.get(wallet),tx.get(db.doc(`houses/${houseId}/rescueBonuses/${uid}`))]);if(d.exists)error('already-exists','Esta actividad ya se completó hoy.');return {dayKey,serieId,daily,credit,wallet,score,credited:c.exists,old:w.data()||{},bonus:b.get('earned')||0,uid,taskId,evidenceId};
}
function writeDailyServer(tx,state,now){tx.create(state.daily,{uid:state.uid,taskId:state.taskId,evidenceId:state.evidenceId,serieId:state.serieId,dayKey:state.dayKey,createdAt:now});if(!state.credited){const old=state.old,earned=(old.earned||0)+10;tx.create(state.credit,{uid:state.uid,amount:10,createdAt:now});tx.set(state.wallet,{balance:(old.balance||0)+10,earned,reserved:old.reserved||0,lastCredit:state.taskId,lastClaim:old.lastClaim||'',lastRequest:old.lastRequest||'',lastDecision:old.lastDecision||''});tx.set(state.score,{earned,completedTasks:(earned-(state.bonus||0))/10,updatedAt:now});}}

exports.submitTaskEvidence = onCall({ enforceAppCheck: false }, async request => {
  const uid = request.auth?.uid;
  await exigirUsuario(uid);
  const { houseId, taskId, evidenceId } = request.data || {};
  if (![houseId, taskId, evidenceId].every(idValido)) error("invalid-argument", "La referencia de la tarea no es válida.");

  const taskRef = db.doc(`houses/${houseId}/tasks/${taskId}`);
  const evidenceRef = taskRef.collection("evidence").doc(evidenceId);
  const filePath = `houses/${houseId}/tasks/${taskId}/evidence/${evidenceId}.jpg`;
  const file = bucket.file(filePath);
  const [exists] = await file.exists();
  if (!exists) error("failed-precondition", "No se encontró la fotografía en el almacenamiento.");
  const [metadata] = await file.getMetadata();
  if (metadata.contentType !== "image/jpeg" || Number(metadata.size) <= 0 || Number(metadata.size) > 5 * 1024 * 1024
      || metadata.metadata?.uploaderUid !== uid || metadata.metadata?.houseId !== houseId
      || metadata.metadata?.taskId !== taskId || metadata.metadata?.evidenceId !== evidenceId) {
    error("failed-precondition", "La fotografía no cumple los requisitos de seguridad.");
  }
  const [header] = await file.download({ start: 0, end: 2 });
  if (header.length < 3 || header[0] !== 0xff || header[1] !== 0xd8 || header[2] !== 0xff) {
    error("failed-precondition", "El archivo no contiene una imagen JPEG válida.");
  }

  await db.runTransaction(async tx => {
    const [house, member, task, priorEvidence] = await Promise.all([
      tx.get(db.doc(`houses/${houseId}`)),
      tx.get(db.doc(`houses/${houseId}/members/${uid}`)),
      tx.get(taskRef),
      tx.get(evidenceRef)
    ]);
    if (!house.exists || !member.exists || !task.exists || task.get("asignadoA") !== uid) error("permission-denied", "Esta tarea no está asignada a tu cuenta.");
    if (priorEvidence.exists && task.get('completada') && task.get('evidenciaActualId')===evidenceId)return;
    if (priorEvidence.exists) error('already-exists','Esta evidencia ya fue registrada.');
    if (task.get("completada") === true || !["pendiente", "en_progreso", "rechazada", undefined].includes(task.get("estado"))) {
      error("failed-precondition", "La tarea no está disponible para recibir evidencia.");
    }
    const dailyState=await prepareDailyServer(tx,houseId,taskId,task,house,uid,evidenceId);
    const now = FieldValue.serverTimestamp();
    tx.create(evidenceRef, {
      tareaId: taskId, usuarioId: uid, storagePath: filePath,
      contentType: "image/jpeg", size: Number(metadata.size), estado: "completada",
      enviadaEn: now, revisadaPor: null, revisadaEn: null, motivoRechazo: null
    });
    tx.update(taskRef, {
      completada: true, estado: "completada", evidenciaActualId: evidenceId, completionDayKey:dailyState.dayKey,
      entregadaEn: now, fechaCompletada: now, completadaPor: uid, fechaActualizacion: now,
      motivoRechazo: FieldValue.delete()
    });
    writeDailyServer(tx,dailyState,now);
    const ownerId = house.get("propietarioId");
    tx.create(db.collection(`houses/${houseId}/notifications`).doc(), {
      destinatarioId: ownerId, tipo: "tarea_completada", titulo: "Quehacer completado",
      mensaje: `${member.get("nombre") || "Un integrante"} completó “${task.get("nombre") || "una tarea"}” y envió una fotografía.`,
      tareaId: taskId, tareaNombre: task.get("nombre") || "Tarea", completadaPor: uid,
      creadaEn: now, leida: false
    });

  });
  return { ok: true, estado: "completada" };
});

exports.getTaskEvidenceViewUrl = onCall({ enforceAppCheck: false }, async request => {
  const uid = request.auth?.uid;
  await exigirUsuario(uid);
  const { houseId, taskId, evidenceId } = request.data || {};
  if (![houseId, taskId, evidenceId].every(idValido)) error("invalid-argument", "La referencia de la evidencia no es válida.");
  const [house, member, task, evidence] = await Promise.all([
    db.doc(`houses/${houseId}`).get(),
    db.doc(`houses/${houseId}/members/${uid}`).get(),
    db.doc(`houses/${houseId}/tasks/${taskId}`).get(),
    db.doc(`houses/${houseId}/tasks/${taskId}/evidence/${evidenceId}`).get()
  ]);
  if (!house.exists || !member.exists || !task.exists || !evidence.exists
      || (house.get("propietarioId") !== uid && !['admin','administrador'].includes(member.get("rol")) && task.get("asignadoA") !== uid)) {
    error("permission-denied", "No tienes permiso para consultar esta evidencia.");
  }
  const expectedPath = `houses/${houseId}/tasks/${taskId}/evidence/${evidenceId}.jpg`;
  if (evidence.get("storagePath") !== expectedPath) error("failed-precondition", "La ruta de la evidencia no es válida.");
  const file = bucket.file(expectedPath);
  const [exists] = await file.exists();
  if (!exists) error("not-found", "No se encontró la fotografía.");
  const [url] = await file.getSignedUrl({ action: "read", expires: Date.now() + 5 * 60 * 1000 });
  return { url, expiresInSeconds: 300 };
});

exports.reviewTaskEvidence = onCall({ enforceAppCheck: false }, async request => {
  const uid = request.auth?.uid;
  await exigirUsuario(uid);
  const { houseId, taskId, evidenceId, decision, motivo } = request.data || {};
  if (![houseId, taskId, evidenceId].every(idValido) || !["aprobar", "rechazar"].includes(decision)) {
    error("invalid-argument", "Los datos de revisión no son válidos.");
  }
  if (decision === "rechazar" && (typeof motivo !== "string" || !motivo.trim() || motivo.trim().length > 500)) {
    error("invalid-argument", "Escribe un motivo de rechazo de hasta 500 caracteres.");
  }
  const taskRef = db.doc(`houses/${houseId}/tasks/${taskId}`);
  const evidenceRef = taskRef.collection("evidence").doc(evidenceId);
  await db.runTransaction(async tx => {
    const [house, task, evidence, actor] = await Promise.all([tx.get(db.doc(`houses/${houseId}`)), tx.get(taskRef), tx.get(evidenceRef),tx.get(db.doc(`houses/${houseId}/members/${uid}`))]);
    if (!house.exists || !actor.exists || (house.get("propietarioId") !== uid && !['admin','administrador'].includes(actor.get("rol")))) error("permission-denied", "Solo la persona propietaria puede revisar evidencias.");
    if (!task.exists || !evidence.exists || evidence.get("usuarioId") !== task.get("asignadoA") || task.get("estado") !== "pendiente_revision"
      || task.get("evidenciaActualId") !== evidenceId || evidence.get("estado") !== "pendiente_revision") {
      error("aborted", "La evidencia cambió o ya fue revisada. Actualiza la pantalla e inténtalo de nuevo.");
    }
    const approved = decision === "aprobar";
    const dailyState=approved?await prepareDailyServer(tx,houseId,taskId,task,house,task.get("asignadoA"),evidenceId):null;
    const now = FieldValue.serverTimestamp();
    tx.update(evidenceRef, {
      estado: approved ? "aprobada" : "rechazada", revisadaPor: uid, revisadaEn: now,
      motivoRechazo: approved ? null : motivo.trim()
    });
    const taskUpdates = {
      estado: approved ? "completada" : "rechazada", completada: approved,
      completadaPor: approved ? task.get("asignadoA") : FieldValue.delete(),
      completionDayKey:approved?dailyState.dayKey:FieldValue.delete(),
      fechaCompletada: approved ? now : FieldValue.delete(),
      aprobadaEn: approved ? now : FieldValue.delete(),
      revisadaPor: uid, motivoRechazo: approved ? FieldValue.delete() : motivo.trim(),
      fechaActualizacion: now
    };
    tx.update(taskRef, taskUpdates);
    if(approved)writeDailyServer(tx,dailyState,now);

    const assigneeId = task.get("asignadoA");
    tx.create(db.collection(`houses/${houseId}/notifications`).doc(), {
      destinatarioId: assigneeId, tipo: approved ? "tarea_aprobada" : "tarea_rechazada",
      titulo: approved ? "Tarea aprobada" : "Evidencia rechazada",
      mensaje: approved ? `Tu tarea fue aprobada: ${task.get("nombre") || "Tarea"}.` : `Vuelve a realizarla. Motivo: ${motivo.trim()}`,
      tareaId: taskId, tareaNombre: task.get("nombre") || "Tarea", creadaEn: now, leida: false
    });
  });
  return { ok: true, estado: decision === "aprobar" ? "completada" : "rechazada" };
});
const { getMessaging } = require('firebase-admin/messaging');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { createHash } = require('node:crypto');
exports.saveReminder=onCall(async request=>{
 const uid=request.auth?.uid;await exigirUsuario(uid);const {enabled,time,timeZone,token}=request.data||{};
 if(enabled===false){await db.doc(`users/${uid}`).update({'reminder.enabled':false});return {ok:true};}
 if(enabled!==true||typeof time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||typeof timeZone!=='string'||timeZone.length>80||typeof token!=='string'||token.length<20||token.length>4096)error('invalid-argument','Horario o dispositivo inválido.');
 try{new Intl.DateTimeFormat('es',{timeZone});}catch{error('invalid-argument','Zona horaria inválida.');}
 const user=await db.doc(`users/${uid}`).get();if(!user.exists)error('not-found','Cuenta no encontrada.');
 const batch=db.batch();batch.update(user.ref,{reminder:{enabled:true,time,timeZone}});batch.set(user.ref.collection('pushDevices').doc(createHash('sha256').update(token).digest('hex')),{token,updatedAt:FieldValue.serverTimestamp()});await batch.commit();return {ok:true};
});
exports.removePushDevice=onCall(async request=>{const uid=request.auth?.uid;await exigirUsuario(uid);const token=request.data?.token;if(typeof token!=='string'||token.length>4096)error('invalid-argument','Dispositivo inválido.');await db.doc(`users/${uid}/pushDevices/${createHash('sha256').update(token).digest('hex')}`).delete();return {ok:true};});
function localClock(date,timeZone){const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(date).map(p=>[p.type,p.value]));return {date:`${parts.year}-${parts.month}-${parts.day}`,time:`${parts.hour}:${parts.minute}`};}
exports.sendPersonalReminders=onSchedule({schedule:'every 1 minutes',timeZone:'UTC',retryCount:0,maxInstances:1},async()=>{
 let cursor;do{
 let query=db.collection('users').where('reminder.enabled','==',true).orderBy('__name__').limit(100);if(cursor)query=query.startAfter(cursor);const page=await query.get();if(page.empty)break;
 for(const user of page.docs){try{await sendUserReminder(user);}catch(e){console.error('Reminder failed',user.id,e.code||e.message);}}
 cursor=page.docs.at(-1);if(page.size<100)break;
 }while(cursor);
});
async function sendUserReminder(user){
 const {reminder,casaId}=user.data();if(!casaId||!reminder?.enabled)return;
 const clock=localClock(new Date(),reminder.timeZone);if(clock.time<reminder.time)return;
 const member=await db.doc(`houses/${casaId}/members/${user.id}`).get();if(!member.exists)return;
 // One assignment filter avoids adding a compound index to existing tasks.
 const tasks=await db.collection(`houses/${casaId}/tasks`).where('asignadoA','==',user.id).get();
 const pending=tasks.docs.filter(d=>!d.get('completada')&&d.get('estado')!=='cancelada'&&d.get('fecha')&&d.get('fecha')<=clock.date);if(!pending.length)return;
 const devices=await user.ref.collection('pushDevices').get();if(devices.empty)return;
 const delivery=user.ref.collection('pushDeliveries').doc(clock.date);
 const acquired=await db.runTransaction(async tx=>{const state=await tx.get(delivery);if(state.get('sent')||state.get('leaseUntil')>Date.now())return false;tx.set(delivery,{leaseUntil:Date.now()+120000},{merge:true});return true;});if(!acquired)return;
 try{
 let successes=0;const all=devices.docs;
 for(let i=0;i<all.length;i+=500){const chunk=all.slice(i,i+500);const result=await getMessaging().sendEachForMulticast({tokens:chunk.map(d=>d.get('token')),data:{title:'Mi Quehacer · Tu momento',body:`Tienes ${pending.length} tarea(s) para hoy o pendientes de días anteriores. ¡Cada paso cuenta!`},webpush:{headers:{TTL:'3600'}}});successes+=result.successCount;
 await Promise.all(result.responses.map((response,j)=>['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(response.error?.code)?chunk[j].ref.delete():Promise.resolve()));}
 await delivery.set({sent:successes>0,leaseUntil:0,sentAt:FieldValue.serverTimestamp()},{merge:true});
 }catch(e){await delivery.set({leaseUntil:0},{merge:true});throw e;}
}

const familyFunctions=require('./family');for(const [name,fn] of Object.entries(familyFunctions))if(name!=='_test')exports[name]=fn;

const rescueFunctions=require('./rescues');for(const [name,fn] of Object.entries(rescueFunctions))if(name!=='_test')exports[name]=fn;
