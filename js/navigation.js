export const ADULT_MENU=['Inicio','Mi croquis','Tareas','Horarios','Recompensas','Pagos','Lo que falta','Mi espacio','Perfil'];
export const CHILD_MENU=['Inicio','Mis tareas','Mi horario','Mis premios','Lo que falta'];
const clean=s=>String(s||'').replace(/^#\/?/,'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll(' ','-');
export function resolveRoute(value){let input;try{input=decodeURIComponent(value||'Inicio');}catch{input='Inicio';}const key=clean(input),route={view:'Inicio',taskTab:'Hoy',rewardTab:'Canjear'};
 if(['tareas','mis-tareas','tareas/hoy'].includes(key))route.view='Tareas';
 else if(['calendario','tareas/calendario'].includes(key))Object.assign(route,{view:'Tareas',taskTab:'Calendario'});
 else if(['clasificacion','recompensas/clasificacion','ver-posiciones','estadisticas'].includes(key))Object.assign(route,{view:'Recompensas',rewardTab:'Clasificación'});
 else if(['administracion-de-recompensas','recompensas/administracion'].includes(key))Object.assign(route,{view:'Recompensas',rewardTab:'Administración'});
 else if(['recompensas','mis-premios','mis-meritos','recompensas/canjear','turnos-de-recompensas'].includes(key))route.view='Recompensas';
 else if(['horarios','mi-horario'].includes(key))route.view='Horarios';
 else if(['mi-croquis','croquis'].includes(key))route.view='Mi croquis';
 else if(['mi-espacio','mi-casa'].includes(key))route.view='Mi espacio';
 else if(['pagos','servicios'].includes(key))route.view='Pagos';
 else if(['lo-que-falta','lista','faltantes'].includes(key))route.view='Lo que falta';
 else if(key==='perfil')route.view='Perfil';
 else if(key==='notificaciones')route.view='Notificaciones';
 else if(key==='cierre-del-dia')route.view='Cierre del día';
 else if(key==='rescates')route.view='Rescates';
 return route;
}
export function routeHash(route){if(route.view==='Tareas')return '#tareas/'+(route.taskTab==='Calendario'?'calendario':'hoy');if(route.view==='Recompensas')return '#recompensas/'+({Canjear:'canjear',Clasificación:'clasificacion',Administración:'administracion'}[route.rewardTab]||'canjear');return '#'+clean(route.view);}
export function routeIcon(name){const paths={
 Inicio:'<path d="m3 10 9-7 9 7v10H14v-7h-4v7H3z"/>',
 'Mi croquis':'<path d="M3 3h18v18H3zM3 11h10V3M13 11v10M13 16h8"/>',
 Tareas:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M8 9l1 1 2-2M13 9h3M8 15l1 1 2-2M13 15h3"/>',
 Horarios:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 Recompensas:'<rect x="3" y="8" width="18" height="5"/><path d="M5 13v8h14v-8M12 8v13M12 8C4 8 5 1 9 4l3 4c8 0 7-7 3-4z"/>',
 'Mi espacio':'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 7v10M7 8h10M13 12h4M13 16h4"/>',
 Pagos:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M7 15h4"/>',
 'Lo que falta':'<path d="M7 4h10v4H7zM7 6H4v15h16V6h-3M8 13h8M8 17h5"/>',
 Perfil:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 'Cerrar sesión':'<path d="M9 4H4v16h5M9 12h12m-4-4 4 4-4 4"/>',
 Notificaciones:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
 Menú:'<path d="M4 6h16M4 12h16M4 18h16"/>'};const alias={'Mis tareas':'Tareas','Mi horario':'Horarios','Mis premios':'Recompensas'};return `<svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[alias[name]||name]||paths.Perfil}</svg>`;}
export function tabsHtml(tabs,active,label){return `<div class="section-tabs" role="tablist" aria-label="${label}">${tabs.map((tab,i)=>`<button type="button" role="tab" id="section-tab-${i}" aria-controls="section-panel" aria-selected="${tab===active}" tabindex="${tab===active?'0':'-1'}" data-section-tab="${tab}">${tab}</button>`).join('')}</div><section id="section-panel" role="tabpanel" tabindex="0" aria-labelledby="section-tab-${Math.max(0,tabs.indexOf(active))}"></section>`;}
export function connectTabs(root,onSelect){const buttons=[...root.querySelectorAll('[data-section-tab]')];buttons.forEach((b,i)=>{b.onclick=()=>onSelect(b.dataset.sectionTab);b.onkeydown=e=>{let next=i;if(e.key==='ArrowRight')next=(i+1)%buttons.length;else if(e.key==='ArrowLeft')next=(i-1+buttons.length)%buttons.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=buttons.length-1;else return;e.preventDefault();onSelect(buttons[next].dataset.sectionTab);root.ownerDocument.querySelector(`[data-section-tab="${buttons[next].dataset.sectionTab}"]`)?.focus();};});}
