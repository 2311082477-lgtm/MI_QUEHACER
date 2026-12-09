# Mi Quehacer v39

Actualización de la base v36 con menú agrupado, avatares personalizados, nacimiento privado y horarios. Conserva tareas, fotos comprimidas, puntos, recompensas, turnos, tipo de espacio y roles. Reconoce tanto admin como administrador; no migra datos existentes de forma masiva.


## Transferencias e intercambios (v39)

En cada tarea pendiente aparecen Transferir e Intercambiar. La persona destinataria acepta la transferencia desde la campana o Tareas > Cambios de tareas. Para intercambiar, primero recibe la propuesta, elige una tarea propia y el emisor confirma ambas. Ambas asignaciones se guardan juntas en una transacción; no cambian puntos ni fechas. La administración conserva la reasignación directa y cancela las solicitudes pendientes de las tareas afectadas.

Solo tareas pendientes sin iniciar ni evidencia, rescate o ronda de selección. Si una tarea se inicia mientras espera aceptación, el cambio ya no se puede aceptar. Se puede cancelar o rechazar y enviar otra solicitud. No hay vencimiento automático. Se avisa de sobrecarga y horarios y se requiere confirmación explícita para continuar; un día de descanso registrado impide el cambio.

js/task-changes.js implementa transacciones compartidas; js/task-changes-ui.js implementa formularios y bandeja adaptable. Firestore guarda houses/{hid}/taskChanges/{id}: type (transfer|swap), status (pending|countered|accepted|rejected|cancelled), taskId, fromUid, toUid, participants, nombres, source (nombre, fecha, minutos, inicio, prioridad), sourceVersion, createdAt y readBy. El intercambio añade offeredTaskId, target, targetVersion y offeredAt; una decisión añade decidedBy y decidedAt. Cada tarea enlaza changeRequestId. Se conserva el historial. No hace falta migrar documentos existentes.

Las reglas permiten consultar solicitudes solo a participantes y administradores. Una propuesta válida permite leer únicamente la tarea pendiente propuesta, nunca listar todas las tareas ajenas ni ver sus fotos. Las escrituras verifican autoría, estado, versiones y cambios recíprocos con getAfter. Las evidencias conservan sus permisos originales. No se añaden Cloud Functions ni cambios de Storage para esta función; no requiere facturación. Los avisos son internos en la campana, sin activar push FCM.

Publicar primero firestore:rules y después hosting. La publicación conjunta de Firebase respeta ese orden. Para comprobarlo con cuentas ficticias: A propone transferir a B; B acepta; repetir aceptación no duplica cambios. Para intercambio, B ofrece una tarea propia y A confirma. Intentar hacerlo como C, transferir una tarea iniciada o aceptar tras iniciarla debe rechazarse sin cambios parciales. Probar administrador directo y avisos de horario.

## Organización

- index.html, manifest.json y sw.js: entrada, instalación y caché PWA v39.
- js/app.js: Auth, escuchas, barra superior, editor de avatar y montaje de vistas.
- js/navigation.js: menú, iconos únicos, rutas compatibles y pestañas accesibles.
- js/avatar.js: única función avatarSvg(), escalable mediante viewBox, con los seis índices originales.
- js/plan.js: croquis; avatares de responsables en muebles, zonas y leyenda; hasta tres y +N; detalle al tocar.
- js/team-ui.js: Inicio, posiciones, resumen del equipo, cierre y calendario de premios.
- js/task-calendar.js: calendario de actividades por fecha.
- js/age-modes.js y js/family-ui.js: edad, temas, avisos y captura privada del nacimiento.
- js/schedules.js: semana, selector de día móvil, vista infantil y estado automático.
- css/navigation.css y css/family.css: diseño adaptable y variables de los modos.
- firestore.rules y storage.rules: permisos y validaciones. functions/: backend supervisado y funciones anteriores.

## Menú y compatibilidad

Menú normal: Inicio, Mi croquis, Tareas, Horarios, Recompensas, Mi espacio, Perfil y Cerrar sesión al final. Cada entrada tiene un icono propio. En celular el menú es desplegable y ocupa espacio en el flujo, sin cubrir el contenido; al navegar se cierra. La salida pregunta únicamente «¿Cerrar sesión?».

Tareas tiene Hoy y Calendario. Recompensas tiene Canjear, Clasificación y, solo para administración, Administración. La campana abre Notificaciones; no existe esa entrada en el menú. Cierre del día se abre desde Inicio o Tareas.

Rutas antiguas y botones:

| Antes | Destino |
|---|---|
| Mis tareas / Tareas | #tareas/hoy |
| Calendario | #tareas/calendario |
| Clasificación / Ver posiciones / Estadísticas | #recompensas/clasificacion |
| Administración de recompensas | #recompensas/administracion, solo administradores |
| Mis premios / Mis méritos | #recompensas/canjear |
| Notificaciones | Campana; #notificaciones sigue funcionando |
| Cierre del día | Botón interno; #cierre-del-dia sigue funcionando |
| Ver calendario de un premio | Canjear, donde se conserva el calendario de turnos |

También admite etiquetas antiguas, acentos y espacios. El historial del navegador conserva Atrás y Adelante. La pestaña administrativa se verifica al resolver la ruta y al pintar la vista.

La barra mantiene campana, rol, conexión, Instalar, avatar y nombre. Se eliminó el selector/badge de modo de la barra; la presentación activa aparece solo en Perfil. Los elementos se acomodan en filas en celular, sin ocultar campana ni avatar.

## Avatares

El perfil general vive en users/{uid}; los integrantes, en houses/{espacioId}/members/{uid}. El avatar personalizado está en members/{uid}.avatar:

    { piel: 0..5, estilo: 0..5, pelo: 0..7, ropa: 0..7, fondo: 0..7, extra: 0..3 }

Toda la app utiliza el mismo render SVG: barra, posiciones, equipo, Perfil, Horarios y croquis. Se prioriza el avatar personalizado sobre las fotografías y las antiguas preferencias visuales. Una persona sin avatar personalizado recibe un avatar vectorial por defecto y el aviso «Elige tu avatar»; la inicial solo se usa si el render falla. Las fotografías existentes siguen disponibles como alternativa.

Elegir mi avatar en Inicio abre directamente el editor. Guardar actualiza el documento del miembro y el estado local, para que el cambio se vea inmediatamente sin recargar. Las reglas validan los rangos de los seis números.

## Nacimiento y presentación

El nacimiento se conserva fuera del perfil público, en:

    houses/{espacioId}/privateProfiles/{uid}
    { fechaNacimiento: 'YYYY-MM-DD', modeOverride: 'auto', updatedBy, updatedAt }

Se mantienen los campos de consentimiento de los perfiles supervisados existentes. Solo el propio integrante y la administración pueden leer el documento; los demás integrantes no reciben la fecha. La edad se calcula; no se almacena una edad fija.

La captura funciona directamente con Firestore, sin Cloud Functions. La transacción guarda nacimiento y los campos derivados ageMode/restricted del miembro. Las reglas comprueban la fecha usando el reloj del servidor y el del espacio, los permisos y la coherencia de ambos documentos. No se puede falsear el modo modificando solo el miembro ni mediante un lote con una fecha falsa si la cuenta ya está restringida como menor.

- 0 a 5: Peque, avatar e iconos grandes y una misión principal.
- 6 a 12: Niño, mis tareas de hoy, avatar, puntos, horario simple, progreso y celebración.
- 13 a 17: Adolescente, interfaz normal y logros visibles.
- 18 o más: General.

Sin nacimiento aparece «Falta la fecha de nacimiento para activar el modo correcto» en Inicio y Perfil. La interfaz existente sigue utilizable, pero no se presenta un modo como confirmado. Los administradores corrigen cualquier integrante desde Mi espacio; cada perfil indica si falta el dato.

La administración puede seleccionar automático, Peque, Niño o interfaz normal. Desactivar la presentación infantil NO cambia las restricciones de privacidad del menor. El niño no puede cambiar nacimiento, modo ni restricciones, tampoco por API. Un adulto sin restricciones puede capturar su propio nacimiento. Una cuenta con administración no puede convertirse en perfil de menor hasta transferir esos permisos.

El menú infantil muestra Inicio, Mis tareas, Mi horario, Mis premios y Cerrar sesión. Perfil propio se alcanza desde su avatar. No descarga los perfiles, marcadores ni horarios de otros miembros. Mis premios conserva solo sus solicitudes y puntos.

## Horarios

    houses/{espacioId}/members/{uid}/scheduleBlocks/{bloqueId}
    { dia: 0, inicioMinutos: 900, finMinutos: 1020,
      tipo: 'libre', etiqueta: '', updatedAt: serverTimestamp() }

Día 0 = lunes, 6 = domingo. Inicio incluido y fin excluido; el fin puede llegar a 1440. Dividir los bloques que cruzan medianoche. Tipos: escuela, trabajo, libre, descanso, otro. Cada uno tiene color e icono. La etiqueta es opcional, hasta 60 caracteres.

Cada persona puede editar sus bloques; los administradores pueden editar cualquiera. En la presentación infantil se muestra el día con bloques grandes; su tutor puede organizar la semana desde Horarios. En celular, el selector de días y los gestos horizontales recorren la semana sin una tabla que desborde.

El reloj usa dayOffsetMinutes del espacio, inicialmente UTC-6; no ajusta horario de verano automáticamente. Los bloques calculan Disponible, Ocupado en otra área o Fuera y su explicación en el resumen del equipo. Sin bloque libre no se presume disponibilidad. Si se importan cruces por API, se prioriza ocupado sobre libre; la interfaz impide crearlos y las reglas validan cada bloque individual.

La asignación conserva el aviso por minutos y agrega aviso si no cabe en un bloque Libre o falta indicar una hora para comprobarlo. Se puede continuar con confirmación explícita. freeWindowsForDistribution() queda preparado y sin activar: el reparto conserva el algoritmo de minutos de v36.

## Perfiles supervisados sin correo

Se conserva el enfoque acordado: el tutor administrador crea un apodo y nacimiento, sin correo ni contraseña del niño. Una función emite un custom token para un UID limitado, después de reautenticar al tutor vinculado. Se cierra la sesión adulta, se elimina la caché persistente y se abre la sesión infantil en memoria. Volver requiere iniciar sesión como adulto.

Esta parte requiere publicar el backend; no se sustituye por ocultar botones mientras se mantienen credenciales adultas. supervisedProfilesReady permanece en false. Los controles indican que la activación está pendiente. En emuladores se habilitan con ?emulator=1 en localhost.

No se activó facturación: el proyecto sigue con billingEnabled=false. La captura de nacimiento, modos de integrantes existentes, menú, avatar y horarios no dependen de esa activación. La creación/entrada supervisada y las misiones de rescate del código previo sí requieren Functions. No se desplegaron funciones nuevas ni se activó push.

## Publicación

Orden para un proyecto de ensayo o una publicación completa:

    cd functions
    npm install
    cd ..
    firebase login
    firebase deploy --project casaclean10 --only firestore:rules,storage
    firebase deploy --project casaclean10 --only functions
    firebase deploy --project casaclean10 --only hosting

Publicar Functions solo si se va a activar el acceso supervisado o el backend previo. La cuenta de servicio debe poder firmar custom tokens; no guardar claves privadas en el navegador. Cambiar supervisedProfilesReady a true únicamente después de verificar el flujo real.

En el proyecto actual Storage todavía no está configurado: su despliegue se rechaza antes de publicar reglas. No se activó ni provisionó un bucket. Las fotografías actuales usan Firestore y conservan privacidad. storage.rules actualizado está incluido y probado en emuladores para cuando se configure el servicio. Para publicar los cambios que ya funcionan en el plan actual se usan firestore:rules y hosting.

## Pruebas locales

Requisitos: Node 20, Java 21 y Firebase CLI. No usar datos reales de menores.

    cd functions
    npm install
    cd ../tests
    npm install
    npm test
    cd ..
    firebase emulators:exec --project demo-mi-quehacer --only auth,firestore,functions,storage,hosting "node tests/task-changes-emulator.mjs && node tests/emulator.mjs"

Para navegar manualmente:

    firebase emulators:start --project demo-mi-quehacer --only auth,firestore,functions,storage,hosting

Abrir http://127.0.0.1:5000/?emulator=1. Solo ese parámetro en localhost conecta al proyecto demo. La suite borra la base de ese proyecto antes de empezar; no apunta a producción. Scheduler no se dispara solo: las pruebas invocan los manejadores programados sobre la base emulada.

Probar: guardar avatar desde Inicio; abrir menú móvil; visitar enlaces antiguos y pestañas; salir cancelando y confirmando; capturar nacimiento de un integrante y corregir el menor existente; verificar privacidad y modos; crear bloques en Horarios y recorrer días; asignar fuera de Libre y confirmar; completar con foto; solicitar canje y aprobar turno.

## Privacidad

Pedir solo apodo y nacimiento para un perfil infantil. Preferir avatares a fotografías personales y evitar domicilios, ubicación o nombres concretos de escuelas en las etiquetas. Las evidencias de menores solo las consultan el propio menor y administración; se aplican permisos equivalentes en las reglas de Storage incluidas.

Quien opere la aplicación debe revisar consentimiento del tutor, aviso de privacidad, conservación y eliminación según su contexto. El registro de consentimiento no sustituye esa revisión; esta nota no es asesoría legal.

Ver VALIDACION.md para lo comprobado, límites y decisiones.

Estado de esta entrega: Hosting y reglas de Firestore v39 publicados el 18 de noviembre de 2026. El acceso supervisado sin correo permanece pendiente de activar; no se habilitó facturación. Ver VALIDACION.md.

