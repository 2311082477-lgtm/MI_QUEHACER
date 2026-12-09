# Mi Quehacer v43

Aplicación PWA para organizar tareas de casas, oficinas y talleres. Conserva la base v39, croquis, roles, avatares, horarios, evidencias, puntos, recompensas y transferencias con consentimiento.

- Aplicación: https://casaclean10.web.app/
- Ayuda generada con Node: https://casaclean10.web.app/ayuda/
- Lista local: https://casaclean10.web.app/offline.html
- Repositorio: https://github.com/2311082477-lgtm/MI_QUEHACER

## Novedades v43

Recordatorios privados de pagos, resumen semanal y solicitudes de tareas con aprobación administrativa. El emisor gratuito de Web Push está preparado, pendiente de conectar GitHub y probar una entrega real con la app cerrada; no se activó facturación. Consulta [validación v43](docs/VALIDACION-V43.md).

## Novedades v42

Captura directa desde cámara en tareas, rescates y perfil, sin selector de galería. Vista móvil ajustada para barra superior, botones y visor. Consulta [validación v42](docs/VALIDACION-V42.md).

## Novedades v41

Pagos privados para administración, actividades con fecha, hora y repetición, y lista compartida de faltantes. MXN y repetición mensual por defecto. Todos sugieren productos; solo administración los marca conseguidos. Consulta [validación v41](docs/VALIDACION-V41.md).

## Instalación y pruebas

Requisitos: Node 20, Java 21 para emuladores. Ejecutar desde la raíz:

```sh
npm ci
npm ci --prefix tests
npm ci --prefix functions
npm run build
npm test
npm run test:emulators
```

`npm run setup` instala las dependencias y genera la ayuda. `npm run verify` agrupa pruebas locales y emuladas. Los scripts detienen el flujo con código de error si un paso falla. No usar producción para pruebas de escritura. El proyecto emulado es `demo-mi-quehacer`.

Para abrir el cliente con emuladores:

```sh
npx firebase emulators:start --project demo-mi-quehacer --only auth,firestore,functions,storage,hosting
```

Abrir http://127.0.0.1:5000/?emulator=1. El parámetro solo conecta a emuladores desde localhost/127.0.0.1.

## Vistas del cliente y del servidor

Las vistas privadas son generadas en el navegador por `js/app.js` y sus módulos. `server/render.mjs` genera HTML completo de la ayuda pública sin depender de JavaScript del cliente. No consulta ni expone miembros, nacimientos o evidencias.

```sh
npm start
```

Abrir http://127.0.0.1:5000/ayuda. Esta ruta ejecuta renderizado Node por solicitud (SSR). `/healthz` informa el estado. El servidor limita los archivos públicos y rechaza consultas al código del backend y a las reglas.

En Firebase Hosting se publica la misma vista **prerenderizada** por `npm run build` en `ayuda/index.html` (SSG). Hosting continúa siendo estático, no se afirma ejecutar Node por solicitud en producción. El SSR dinámico queda ejecutable y probado en el repositorio; requiere un alojamiento Node si se desea mantenerlo activo en internet. No se habilitó facturación.

## Datos locales remotos y offline

Firestore conserva datos remotos y caché persistente en las sesiones normales. El service worker guarda recursos estáticos, ayuda y lista local. La primera carga requiere internet. La lista de `/offline.html` guarda hasta 100 elementos en localStorage, permite completar y quitar, y conserva datos al recargar. Es una lista del dispositivo, no se envía a Firestore. Evitar datos personales en equipos compartidos y borrar al terminar.

Las tareas ya consultadas pueden leerse desde caché según lo disponible. Completar con foto, transacciones de puntos, canjes y transferencias requieren conexión. No se promete funcionamiento offline de esas operaciones. La actualización elimina solo cachés anteriores de Mi Quehacer; visitar ayuda no sobrescribe la entrada de la app.

## Notificaciones

La campana mantiene los avisos internos existentes. Perfil > Avisos en este dispositivo solicita permiso y muestra una prueba mediante `ServiceWorkerRegistration.showNotification`. La hora y zona se guardan en el perfil; la activación del dispositivo y la última fecha de aviso se guardan por cuenta y espacio en este navegador. Se consulta cada 30 segundos si la app está ejecutándose; temporizadores en segundo plano pueden ser retrasados por el sistema. Los avisos no incluyen nombres de tareas ni datos privados.

**Necesita la app abierta**, incluso en otra pestaña. No es push programado con la app cerrada. El código FCM previo se conserva, pero VAPID sigue vacía y el envío de Cloud Functions/Cloud Scheduler no está activado. El criterio genérico de notificaciones se demuestra con campana y avisos del sistema; si se exige expresamente push cerrado, hay que configurar y publicar ese backend por separado.

## Dispositivo físico

El modal de evidencia usa `navigator.mediaDevices.getUserMedia` con audio desactivado, cámara trasera ideal y tamaño ideal 1600x1200. Hay selección de imagen alternativa, compresión y cierre de pistas. Requiere HTTPS/localhost y permiso. Las pruebas DOM verifican selección, compresión y guardado; la cámara física debe demostrarse con un dispositivo de prueba autorizado.

## Publicación

```sh
npm run publish
```

Requiere una sesión Firebase autorizada. Publica reglas y Hosting; no habilita servicios nuevos. En esta entrega las reglas y Functions permanecen iguales que v39; la nueva publicación solo cambia Hosting. El directorio Git, funciones, pruebas, scripts, documentos y credenciales están excluidos del sitio. El workflow `.github/workflows/verify.yml` ejecuta build, pruebas y emuladores; no contiene credenciales de despliegue.

## Seguridad y funciones existentes

Consultar `docs/BASE-V39.md` para modelos y permisos previos. No se migraron datos ni se alteraron puntos o asignaciones reales para pruebas. Los menores no pueden editar su nacimiento ni consultar evidencias ajenas. No subir fotos privadas a las evidencias del repositorio. El perfil supervisado sin correo y funciones avanzadas previas conservan sus indicadores desactivados hasta publicar su backend.

Ver `docs/VALIDACION-V40.md` y el documento PDF para evidencias, límites y trazabilidad.
