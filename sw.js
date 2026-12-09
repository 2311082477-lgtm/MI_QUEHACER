self.addEventListener('push',event=>{let p;try{p=event.data?.json();}catch{return;}if(p?.mq!==true)return;event.waitUntil(self.registration.showNotification(p.title||'Mi Quehacer',{body:p.body||'Abre la app para revisar.',icon:'/assets/icons/mi-quehacer-192.png',tag:'mq-'+(p.kind||'notice')+'-'+(p.key||''),data:{url:p.url||'/'}}));});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{let target=new URL(event.notification.data?.url||'/',self.location.origin);if(target.origin!==self.location.origin)target=new URL('/',self.location.origin);const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});const client=windows.find(c=>new URL(c.url).origin===self.location.origin);if(client){if(client.navigate)await client.navigate(target.href);return client.focus();}return self.clients.openWindow(target.href);})());});
try {
importScripts('https://www.gstatic.com/firebasejs/11.10.0/firebase-app-compat.js','https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging-compat.js');
firebase.initializeApp({
  apiKey: "AIzaSyC5TC3J7-JlEwf8lMSj5the110pZH2BMvM",
  authDomain: "casaclean10.firebaseapp.com",
  projectId: "casaclean10",
  storageBucket: "casaclean10.firebasestorage.app",
  messagingSenderId: "729713514543",
  appId: "1:729713514543:web:ba19f9963d8333934e0eda"
});
firebase.messaging().onBackgroundMessage(payload=>{if(payload.notification)return;return self.registration.showNotification(payload.data?.title||'Mi Quehacer',{body:payload.data?.body||'Revisa tus tareas.',icon:'./assets/icons/mi-quehacer-192.png',tag:'mi-quehacer-reminder'});});

} catch(error) { console.warn("Push no disponible; se conserva el modo offline."); }
const CACHE_NAME = "mi-quehacer-v45";
const APP_FILES = ["./js/web-push.js?v=45","./js/web-push-config.js?v=45","./js/team-week.js?v=43","./js/task-pool.js?v=43","./js/camera.js?v=43","./js/feature-ui.js?v=43","./js/activity-plans.js?v=43","./js/activity-plans-ui.js?v=43","./js/space-services.js?v=43","./js/space-services-ui.js?v=43","./js/shared-needs.js?v=43","./offline.html","./ayuda/index.html","./css/public.css","./js/local-list.js?v=43","./js/device-notices.js?v=43","./js/task-changes.js?v=43","./js/task-changes-ui.js?v=43","./js/navigation.js?v=43","./js/task-calendar.js?v=43","./css/navigation.css?v=43","./js/avatar.js?v=43","./js/schedules.js?v=43","./js/age-modes.js?v=43","./js/family-ui.js?v=43","./js/rescues-ui.js?v=43","./css/family.css?v=43","./js/daily.js?v=43","./js/points.js?v=43","./js/team-ui.js?v=43","./js/reward-flow.js?v=43","./css/team.css?v=43","./js/plan.js?v=43","./js/photos.js?v=43","./css/plan.css?v=43","./js/stars.js?v=43","./js/deployment-status.js?v=43", "./js/rewards.js?v=43", "./js/participation.js?v=43", "./css/rewards.css?v=43", "./", "./index.html", "./manifest.json", "./css/estilos.css?v=43", "./js/app.js?v=45", "./js/firebase-config.js?v=43", "./js/spaces.js?v=43", "./css/spaces.css?v=43", "./assets/icons/mi-quehacer-192.png", "./assets/icons/mi-quehacer-512.png", "./assets/icons/mi-quehacer-maskable-512.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("mi-quehacer-v") && key !== CACHE_NAME).map(key => caches.delete(key)))));
  self.clients.claim();
});
self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET") return;
  // El SDK de Firebase se sirve como código estático; cachearlo permite abrir
  // la interfaz offline sin guardar información privada de Firestore.
  if (url.hostname === "www.gstatic.com" && url.pathname.startsWith("/firebasejs/")) {
    event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy)); }
      return response;
    })));
    return;
  }
  if (url.origin !== self.location.origin) return;
  const entry=url.pathname==='/'||url.pathname==='/index.html'?'./index.html':(['/ayuda','/ayuda/','/ayuda/index.html'].includes(url.pathname)?'./ayuda/index.html':null);
  if(entry){event.respondWith(fetch(event.request,{signal:AbortSignal.timeout(4000)}).then(response=>{if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put(entry,response.clone()));return response;}).catch(async()=>await caches.match(entry)||await caches.match('./offline.html')||new Response('Sin conexión',{status:503})));return;}
  if(!APP_FILES.some(file=>new URL(file,self.location.origin+'/').pathname===url.pathname))return;
  event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request).then(response=>{if(response.ok)caches.open(CACHE_NAME).then(cache=>cache.put(event.request,response.clone()));return response;})));
});
