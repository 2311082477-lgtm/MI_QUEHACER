# Mi Quehacer v43

Aplicación PWA para organizar tareas de casas, oficinas y talleres. Conserva la base v39, croquis, roles, avatares, horarios, evidencias, puntos, recompensas y transferencias con consentimiento.

- Aplicación: https://casaclean10.web.app/
- Ayuda generada con Node: https://casaclean10.web.app/ayuda/
- Lista local: https://casaclean10.web.app/offline.html
- Repositorio: https://github.com/2311082477-lgtm/MI_QUEHACER

## Novedades v43

Recordatorios privados de pagos, resumen semanal y solicitudes de tareas con aprobación administrativa. El emisor gratuito de Web Push está conectado mediante GitHub Actions y OIDC. La ejecución 48238309571 terminó correctamente; cada dispositivo debe conceder permiso y registrar su suscripción. No se activó facturación. Consulta [validación v43](docs/VALIDACION-V43.md).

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

La campana conserva avisos internos. Perfil → Avisos con la app cerrada registra este dispositivo para Web Push. El emisor externo corre en un ejecutor estándar gratuito de GitHub Actions, en el repositorio público, cada media hora (minutos 5 y 35). Usa identidad OIDC restringida y una clave VAPID privada guardada como secreto del entorno push-production. No usa Blaze ni Cloud Functions para este envío. Los mensajes no exponen importes ni nombres privados.

Los pagos se revisan desde las 09:00, con tres días de anticipación o mientras estén vencidos, solo para administradores actuales. El resumen se avisa el domingo desde las 18:00. Los recordatorios personales requieren habilitar el horario en Perfil. Las preferencias y deduplicación del modo local siguen disponibles como alternativa con la app abierta.

La hora puede retrasarse por GitHub, red o sistema operativo. En repositorios públicos GitHub suspende cron tras 60 días sin actividad. Se necesita permiso, conexión y navegador compatible; en iPhone se requiere la PWA instalada. Cerrar la app es distinto de forzar la detención del navegador o bloquear los avisos del sistema. La prueba de ejecución del emisor no sustituye una prueba de recepción física.

## Dispositivo físico

El modal de evidencia usa `navigator.mediaDevices.getUserMedia` con audio desactivado, cámara trasera ideal y tamaño ideal 1600x1200. No hay selector de galería: se captura desde cámara, se comprime y se cierran las pistas. Requiere HTTPS/localhost y permiso. Las pruebas DOM verifican captura simulada, compresión y guardado; la cámara física debe demostrarse con un dispositivo de prueba autorizado.

## Publicación

```sh
npm run publish
```

Requiere una sesión Firebase autorizada. Publica reglas y Hosting; no habilita servicios nuevos. Las reglas de Firestore incluyen pagos privados, solicitudes y suscripciones privadas; Functions y Storage no se cambiaron para el emisor gratuito. El directorio Git, funciones, pruebas, scripts, documentos y credenciales están excluidos del sitio. El workflow `.github/workflows/reminders-free.yml` ejecuta el emisor gratuito; las pruebas locales y los emuladores siguen disponibles mediante los scripts de npm.

## Seguridad y funciones existentes

Consultar `docs/BASE-V39.md` para modelos y permisos previos. No se migraron datos ni se alteraron puntos o asignaciones reales para pruebas. Los menores no pueden editar su nacimiento ni consultar evidencias ajenas. No subir fotos privadas a las evidencias del repositorio. El perfil supervisado sin correo y funciones avanzadas previas conservan sus indicadores desactivados hasta publicar su backend.

Ver `docs/VALIDACION-V40.md` y el documento PDF para evidencias, límites y trazabilidad.
