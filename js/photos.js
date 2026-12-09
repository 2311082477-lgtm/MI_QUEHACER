import {spaceToday} from './daily.js?v=43';
import {prepareAward,writeAward} from './points.js?v=43';
export const MAX_PHOTO_BYTES=260000;
export const MAX_PHOTO_CHARS=360000;
export function isInlinePhoto(value){return typeof value==='string'&&value.length<=MAX_PHOTO_CHARS&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/=]+$/.test(value);}
export function withDeadline(promise,ms=25000){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('No llegó la confirmación a tiempo. Revisa la conexión y el estado del cambio antes de reintentar.')),ms);})]).finally(()=>clearTimeout(timer));}
export async function compressPhoto(source){
 const bitmap=await createImageBitmap(source);try{let scale=Math.min(1,1200/bitmap.width,1200/bitmap.height);const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
 for(let attempt=0;attempt<9;attempt++){canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(bitmap,0,0,canvas.width,canvas.height);const quality=Math.max(.45,.82-attempt*.045);const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo preparar la foto.')),'image/jpeg',quality));if(blob.size<=MAX_PHOTO_BYTES)return blob;scale*=.82;}
 throw new Error('La foto es demasiado grande. Elige otra imagen.');}finally{bitmap.close();}
}
export function photoDataUrl(blob){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>isInlinePhoto(reader.result)?resolve(reader.result):reject(new Error('La fotografía no contiene un JPEG válido.'));reader.onerror=()=>reject(new Error('No se pudo leer la fotografía.'));reader.readAsDataURL(blob);});}
export function nextOccurrence(date,frequency){
 if(!['Diariamente','Semanalmente','Mensualmente'].includes(frequency))return null;
 const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date||'');if(!match)throw new Error('La tarea recurrente necesita una fecha válida.');
 const [year,month,day]=match.slice(1).map(Number),d=new Date(Date.UTC(year,month-1,day));if(d.getUTCFullYear()!==year||d.getUTCMonth()!==month-1||d.getUTCDate()!==day)throw new Error('La fecha de la tarea no es válida.');
 if(frequency==='Mensualmente'){d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+1);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));}else d.setUTCDate(d.getUTCDate()+(frequency==='Semanalmente'?7:1));
 return d.toISOString().slice(0,10);
}
export async function saveTaskPhoto({sdk,db,houseId,uid,taskId,evidenceId,blob,inlinePhoto}){
 if(!isInlinePhoto(inlinePhoto)||!blob||blob.size<=0||blob.size>MAX_PHOTO_BYTES)throw new Error('La fotografía supera el tamaño permitido o no es JPEG.');
 const taskRef=sdk.doc(db,'houses',houseId,'tasks',taskId),evidenceRef=sdk.doc(db,'houses',houseId,'tasks',taskId,'evidence',evidenceId),houseRef=sdk.doc(db,'houses',houseId);
 return sdk.runTransaction(db,async tx=>{
  const [taskSnap,evidence,house]=await Promise.all([tx.get(taskRef),tx.get(evidenceRef),tx.get(houseRef)]);if(!taskSnap.exists()||!house.exists())throw new Error('La tarea o el espacio ya no están disponibles.');const task=taskSnap.data();
  if(task.asignadoA!==uid)throw new Error('Solo puedes completar tus propias tareas.');
  if(task.completada&&task.evidenciaActualId===evidenceId&&evidence.exists())return {ok:true,repeated:true};
  if(task.rescueId||task.blockedBy)throw new Error('Espera a que termine la misión anterior o la revisión del apoyo.');
  if(task.completada||task.selectionRoundId||!['pendiente','en_progreso','rechazada',undefined].includes(task.estado))throw new Error('La tarea cambió o ya fue completada. Revisa su estado.');
  if(evidence.exists())throw new Error('Esta entrega ya está registrada.');
  const dayKey=spaceToday(house.data()),serieId=task.serieId||taskId;if(task.fecha>dayKey)throw new Error('Esta tarea es de otro día. Podrás completarla cuando corresponda.');
  const daily=sdk.doc(db,'houses',houseId,'dailySubmissions',serieId+'_'+dayKey);const [already,award]=await Promise.all([tx.get(daily),prepareAward(tx,{sdk,db,houseId,uid,taskId})]);if(already.exists())throw new Error('Esta actividad ya se completó hoy. No admite otra evidencia el mismo día.');const now=sdk.serverTimestamp();
  tx.set(daily,{uid,taskId,evidenceId,serieId,dayKey,createdAt:now});
  tx.set(evidenceRef,{tareaId:taskId,usuarioId:uid,inlinePhoto,contentType:'image/jpeg',size:blob.size,estado:'completada',enviadaEn:now,revisadaPor:null,revisadaEn:null,motivoRechazo:null});
  tx.update(taskRef,{completada:true,estado:'completada',evidenciaActualId:evidenceId,entregadaEn:now,fechaCompletada:now,completadaPor:uid,fechaActualizacion:now,motivoRechazo:null,completionDayKey:dayKey});
  const ownerId=house.data().propietarioId;
  tx.set(sdk.doc(db,'houses',houseId,'notifications','evidence_'+evidenceId),{destinatarioId:ownerId,tipo:'tarea_completada',titulo:'Quehacer completado',mensaje:'Se completó una tarea y se adjuntó una fotografía.',tareaId:taskId,tareaNombre:task.nombre,completadaPor:uid,creadaEn:now,leida:false});
  writeAward(tx,{sdk,uid},award);
  return {ok:true};
 });
}
export async function saveProfilePhoto({sdk,db,uid,houseId,blob}){
 const inlinePhoto=await photoDataUrl(blob),path=`firestore:users/${uid}/profileImages/avatar`,batch=sdk.writeBatch(db);
 batch.set(sdk.doc(db,'users',uid,'profileImages','avatar'),{inlinePhoto,contentType:'image/jpeg',size:blob.size,actualizadaEn:sdk.serverTimestamp()});batch.update(sdk.doc(db,'users',uid),{profilePhotoPath:path,avatarId:''});batch.update(sdk.doc(db,'houses',houseId,'members',uid),{fotoPath:path,avatarId:'',avatar:sdk.deleteField()});await withDeadline(batch.commit());return path;
}
