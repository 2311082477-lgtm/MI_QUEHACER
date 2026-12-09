// One-use diagnostic. This private document is accessible only to the server.
// A manual workflow or local invocation must never count as a scheduled test.
export async function scheduledProbe({db,webpush,validEndpoint,now=new Date(),event=process.env.GITHUB_EVENT_NAME,runId=process.env.GITHUB_RUN_ID}){
 if(event!=='schedule')return {status:'not-scheduled'};
 const ref=db.doc('notificationRunner/probe');
 const claim=await db.runTransaction(async tx=>{
  const snap=await tx.get(ref),p=snap.data();
  if(!p||p.status!=='pending'||!Number.isFinite(p.dueAt)||!Number.isFinite(p.expiresAt)||p.dueAt>now.getTime()||p.expiresAt<=now.getTime()||p.leaseUntil>now.getTime()||!String(p.uid||'').match(/^[A-Za-z0-9_-]{1,128}$/))return null;
  tx.update(ref,{leaseUntil:now.getTime()+120000});return p;
 });
 if(!claim)return {status:'not-due'};
 try{
  const user=await db.doc('users/'+claim.uid).get(),hid=user.get('casaId');
  if(!String(hid||'').match(/^[A-Za-z0-9_-]{1,100}$/))throw Error('No active space');
  const member=await db.doc(`houses/${hid}/members/${claim.uid}`).get();
  if(!member.exists)throw Error('No active membership');
  const devices=await db.collection(`users/${claim.uid}/webPushDevices`).where('enabled','==',true).limit(5).get();
  let sent=0;
  for(const device of devices.docs){const d=device.data();if(d.houseId!==hid||!validEndpoint(d.subscription?.endpoint))continue;
   await webpush.sendNotification(d.subscription,JSON.stringify({mq:true,title:'Mi Quehacer · Recordatorio automático',body:'Prueba programada por GitHub. No necesitas tener Mi Quehacer abierta 💛',kind:'scheduled-test',key:String(claim.dueAt),url:'/#perfil'}),{TTL:300,urgency:'normal',timeout:15000});sent++;
  }
  if(!sent)throw Error('No registered device');
  await ref.update({status:'sent',leaseUntil:0,sentAt:now.getTime(),runId:String(runId||''),accepted:sent});
  return {status:'sent',accepted:sent};
 }catch(e){await ref.update({status:'failed',leaseUntil:0,failedAt:now.getTime(),errorCode:String(e.statusCode||'delivery-failed')});throw Error('Scheduled diagnostic delivery failed');}
}
