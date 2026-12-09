const recent=(value,now)=>{const t=value?.toMillis?.();return Number.isFinite(t)&&t<=now.getTime()&&t>=now.getTime()-7*86400000;};
export function eventNotices({uid,admin,changes=[],rewards=[],now=new Date()}){
 const result=[];
 for(const r of changes){
  if(!r.participants?.includes(uid)||(r.readBy||[]).includes(uid)||!recent(r.decidedAt||r.offeredAt||r.createdAt,now))continue;
  const pending=r.status==='pending'&&r.toUid===uid,counter=r.status==='countered'&&r.fromUid===uid,answered=['accepted','rejected','cancelled'].includes(r.status);
  if(pending||counter||answered)result.push({kind:'transfers',key:r.id+'_'+r.status,title:'Mi Quehacer · Cambio de tarea',body:pending?'Tienes una propuesta de transferencia o intercambio. Revísala en la app.':counter?'Revisa la propuesta para confirmar el intercambio.':'Una propuesta de cambio tiene respuesta. Abre la app para verla.',url:'/#notificaciones'});
 }
 for(const r of rewards){
  const pending=admin&&r.status==='pendiente',answered=r.uid===uid&&['aprobada','rechazada'].includes(r.status)&&!r.seenByUser;
  if((pending||answered)&&recent(r.decidedAt||r.createdAt,now))result.push({kind:'rewards',key:r.id+'_'+r.status,title:'Mi Quehacer · Recompensas',body:pending?'Hay una solicitud de canje por revisar.':'Tu solicitud de recompensa tiene respuesta.',url:'/#recompensas'});
 }
 return result;
}
export function wantsNotice(preferences,kind){return preferences?.[kind]!==false;}
