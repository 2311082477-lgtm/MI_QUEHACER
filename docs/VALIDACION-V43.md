# Pagos, semana y solicitudes — v43

8 de diciembre de 2026.

## Funciones disponibles en el cliente

Inicio incorpora resumen de la semana actual o anterior, de lunes a domingo: tareas registradas, completadas, pendientes, porcentaje y minutos de las completadas. Administración ve el equipo; cada integrante ve únicamente sus datos. No se confunden estrellas acumuladas con puntos semanales. Las proyecciones futuras no se cuentan como tareas ya registradas.

La campana y los avisos de Inicio/Pagos presentan servicios activos vencidos o con fecha dentro de tres días. Solo administración consulta esos datos. El aviso de sistema se intenta diariamente desde las 09:00; el resumen se avisa el domingo desde las 18:00. Se utiliza la zona de Perfil o del dispositivo. Las preferencias y la deduplicación están separadas por cuenta, espacio y navegador. Los mensajes de la pantalla bloqueada no contienen importes ni nombres de personas.

Los avisos locales requieren permiso, Service Worker y app abierta. El sistema puede suspender pestañas en segundo plano. No equivalen a push remoto con la app cerrada.

## Solicitar una tarea

Administración publica un resumen mínimo en `houses/{hid}/taskOffers`. Conserva el responsable actual hasta aprobar una solicitud. Se excluyen tareas iniciadas, con evidencia, cambios pendientes, dependencias, rescates o programaciones. Los integrantes crean `taskApplications/{offerId}_{uid}` y solo consultan sus solicitudes; administración las revisa. La interfaz advierte sobre horario/carga antes de aprobar.

La aprobación usa una transacción que verifica versión de la tarea, cierra la oferta, cambia responsable y marca la solicitud aprobada. Las reglas exigen esas escrituras juntas. Una solicitud no asigna la tarea por sí sola y dos aprobaciones simultáneas no pueden ganar. Si la tarea se modifica o inicia, se debe cerrar y volver a publicar. Las solicitudes de una oferta cerrada pueden rechazarse conservando su historial.

## Push remoto gratuito conectado

`notifications/send.mjs` y `.github/workflows/reminders-free.yml` preparan un emisor externo mediante GitHub Actions y Web Push. No dependen de Cloud Functions ni activan Blaze. El trabajo solo puede ejecutarse en un repositorio público, en main, con FREE_PUSH_READY explícitamente habilitado. Un repositorio privado hace que el trabajo se omita, evitando usar minutos pagados mediante este flujo.

El cliente registra suscripciones privadas en `users/{uid}/webPushDevices`; solo el titular puede leerlas, crearlas o revocarlas. Los endpoints se restringen a proveedores push conocidos. El emisor comprueba membresía y rol actuales antes de enviar recordatorios de pagos. Usa mensajes genéricos, elimina suscripciones caducadas y registra entregas por dispositivo/tipo/fecha para reducir duplicados. No incluye llaves privadas en el sitio ni en el repositorio.

La identidad propuesta usa federación OIDC restringida al repositorio y main; necesita lectura de Firestore y escritura de estados de entrega, además de eliminación de suscripciones vencidas. IAM de Firestore no limita estos permisos a colecciones; debe aprobarse este alcance antes de crear la identidad. La clave privada VAPID se guardaría como secreto del entorno push-production de GitHub. La persona propietaria autorizó expresamente este alcance. La identidad ya fue creada, restringida al ID del repositorio, main, el workflow de recordatorios y el entorno push-production. La clave VAPID privada permanece fuera del repositorio y no se ha transmitido a GitHub.

**El emisor remoto ya está conectado**: GitHub está autorizado solo para MI_QUEHACER, el workflow y sus variables están publicados y la clave privada está guardada en push-production. `webPushReady` está activo. La ejecución 48238309571 fue exitosa. Falta confirmar la recepción con una suscripción real y permiso en el dispositivo; no se afirma una prueba física ya completada.

## Límites de la alternativa gratuita

GitHub puede retrasar o suspender ejecuciones programadas; en repositorios públicos las desactiva después de 60 días sin actividad. El cron corre cada media hora y no garantiza minuto exacto. El emisor recorre hasta 10 cuentas por ejecución y 5 dispositivos por cuenta, con cursor rotativo; equipos mayores pueden esperar más. Examina hasta 20 servicios por espacio y 30 tareas asignadas por cuenta para recordatorios personales. Se mantiene Spark: exceder sus cuotas puede detener operaciones, no habilita facturación automáticamente. No se promete capacidad ilimitada.

La PWA necesita permiso, conexión y compatibilidad del navegador. En iPhone debe instalarse en pantalla de inicio. Cerrar la ventana de la app es distinto de forzar el cierre del navegador, bloquear notificaciones o apagar el dispositivo. Aun con el emisor conectado, la recepción queda sujeta al sistema y al proveedor push.

Fuentes: https://firebase.google.com/products/cloud-messaging ; https://developer.mozilla.org/en-US/docs/Web/API/Push_API ; https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows

## Pruebas y publicación

Se ejecutan las suites existentes de PWA, dominio, interfaz y navegación, más pruebas de límites semanales, privacidad, vencimientos, deduplicación de avisos y solicitudes. En emuladores se valida que un integrante no pueda autoaprobarse, que solo gane una aprobación simultánea y que los datos de pagos y suscripciones sigan privados. No se envían notificaciones reales a usuarios para realizar estas pruebas.

Publicar primero reglas de Firestore y después Hosting. Functions y Storage no cambian. El workflow remoto se activa solo tras revisar acceso, conectar GitHub y comprobar una entrega real. Hosting excluye `notifications/**`, pruebas, Git, reglas y documentación.


## Activación del emisor

GitHub conectado solo a MI_QUEHACER. Se configuró push-production, restringido a main, con secreto VAPID y variables de identidad. La ejecución 48238309571 terminó correctamente después de ajustar el subject OIDC al formato inmutable vigente de GitHub. El registro de cada dispositivo requiere permiso; la prueba real de recepción debe comprobarse por separado. Firebase permanece sin facturación.
