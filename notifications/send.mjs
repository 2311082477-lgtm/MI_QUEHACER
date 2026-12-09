import {initializeApp,applicationDefault} from 'firebase-admin/app';
import {getFirestore,FieldValue,FieldPath} from 'firebase-admin/firestore';
import webpush from 'web-push';
import {reminderClock} from '../js/device-notices.js';
import {paymentAlerts,weekRange} from '../js/team-week.js';
import {validPushEndpoint} from '../js/web-push.js';
import {scheduledProbe} from './scheduled-probe.mjs';
import {eventNotices,wantsNotice} from './event-notices.mjs';

// Auth uses GitHub OIDC, never a service-account JSON key in the repository.
if(!process.env.PUSH_VAPID_PUBLIC||!process.env.PUSH_VAPID_PRIVATE)throw Error('Missing push configuration');
initializeApp({credential:applicationDefault(),projectId:'casaclean10'});
const db=getFirestore();webpush.setVapidDetails('https://casaclean10.web.app',process.env.PUSH_VAPID_PUBLIC,process.env.PUSH_VAPID_PRIVATE);
try{console.log('Scheduled diagnostic:',await scheduledProbe({db,webpush,validEndpoint:validPushEndpoint}));}
catch{console.error('Scheduled diagnostic failed; continuing normal reminders.');process.exitCode=1;}
const now=new Date(),state=db.doc('notificationRunner/state'),checkpoint=await state.get();
let query=db.collection('users').orderBy(FieldPath.documentId()).select('casaId','reminder').limit(10);
if(checkpoint.get('cursor'))query=query.startAfter(checkpoint.get('cursor'));
const users=await query.get();
const houses=new Map();let sent=0;
for(const user of users.docs){
 try{
 const data=user.data(),hid=data.casaId;if(!hid||!String(hid).match(/^[A-Za-z0-9_-]{1,100}$/))continue;
 const member=await db.doc(`houses/${hid}/members/${user.id}`).get();if(!member.exists)continue;
 const clock=reminderClock(now,data.reminder?.timeZone||'America/Mexico_City');if(!clock)continue;
 const devices=await user.ref.collection('webPushDevices').where('enabled','==',true).limit(5).get();if(devices.empty)continue;
 const house=await db.doc('houses/'+hid).get();const admin=!member.get('restricted')&&(house.get('propietarioId')===user.id||['propietario','admin','administrador'].includes(member.get('rol')));
 const notices=[];
 const [changes,rewards]=await Promise.all([
  db.collection(`houses/${hid}/taskChanges`).where('participants','array-contains',user.id).limit(30).get(),
  (admin?db.collection(`houses/${hid}/rewardRequests`):db.collection(`houses/${hid}/rewardRequests`).where('uid','==',user.id)).limit(30).get()
 ]);
 notices.push(...eventNotices({uid:user.id,admin,now,changes:changes.docs.map(d=>({id:d.id,...d.data()})),rewards:rewards.docs.map(d=>({id:d.id,...d.data()}))}));
 if(data.reminder?.enabled&&clock.time>=data.reminder.time){const tasks=await db.collection('houses/'+hid+'/tasks').where('asignadoA','==',user.id).limit(30).get();if(tasks.docs.some(t=>!t.get('completada')&&t.get('estado')!=='cancelada'&&t.get('fecha')<=clock.day))notices.push({kind:'tasks',key:clock.day,title:'Mi Quehacer · Tu momento',body:'Tienes actividades pendientes. Abre Mi Quehacer para revisarlas.',url:'/#tareas/hoy'});}
 if(admin&&clock.time>='09:00'){
 if(!houses.has(hid)){const services=await db.collection(`houses/${hid}/services`).limit(20).get();houses.set(hid,services.docs.map(d=>d.data()));}
 if(paymentAlerts(houses.get(hid),clock.day).length)notices.push({kind:'payments',key:clock.day,title:'Mi Quehacer · Pagos por revisar',body:'Hay servicios próximos a vencer o pendientes. Revisa Pagos.',url:'/#pagos'});
 }
 const week=weekRange(clock.day).start;
 if(new Date(clock.day+'T12:00:00Z').getUTCDay()===0&&clock.time>='18:00')notices.push({kind:'weekly',key:week,title:'Mi Quehacer · Tu semana',body:'Tu resumen semanal está disponible en Inicio.',url:'/#inicio'});
 for(const device of devices.docs){const d=device.data(),sub=d.subscription;if(d.houseId!==hid||!validPushEndpoint(sub?.endpoint))continue;
 for(const notice of notices){if(!wantsNotice(d.preferences,notice.kind))continue;const delivery=user.ref.collection('webPushDeliveries').doc(device.id+'_'+notice.kind+'_'+notice.key),lease=await db.runTransaction(async tx=>{const old=await tx.get(delivery);if(old.get('sent')||old.get('leaseUntil')>Date.now())return false;tx.set(delivery,{leaseUntil:Date.now()+120000},{merge:true});return true;});if(!lease)continue;
 try{await webpush.sendNotification(sub,JSON.stringify({mq:true,...notice}),{TTL:86400,urgency:'normal',timeout:15000});await delivery.set({sent:true,leaseUntil:0,sentAt:FieldValue.serverTimestamp()},{merge:true});sent++;}catch(e){await delivery.set({leaseUntil:0},{merge:true});if([404,410].includes(e.statusCode))await device.ref.delete();else throw e;}
 }
 }
 }catch(e){console.error('Push delivery failed',e.code||e.statusCode||'unknown');}
}
await state.set({cursor:users.size===10?users.docs.at(-1).id:'',updatedAt:FieldValue.serverTimestamp()});
console.log('Notifications accepted by push provider:',sent);
