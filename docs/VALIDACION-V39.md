# Mi Quehacer v39 - verificación y decisiones

Fecha: 18 de noviembre de 2026.

## Publicado

Hosting y reglas de Firestore de v39 publicados en https://casaclean10.web.app/. Se comprobó la app real tras recargar, con menú simplificado, aviso de nacimiento faltante, avatar vectorial y campana conservada. Se verificó que los archivos servidos coinciden con los locales.

No se modificaron tareas, fechas de nacimiento ni roles reales durante las pruebas. La aplicación puede actualizar sus marcadores derivados mediante el comportamiento existente de sincronización. Las pruebas de escritura se hicieron en el proyecto local demo-mi-quehacer.

## Verificado en v39

- 110 comprobaciones aprobadas: 85 anteriores, 19 de reglas y transacciones de cambios y 6 nuevas de interfaz.
- Transferencia con consentimiento, intercambio atómico, cancelación, rechazo, permisos, lectura privada, descanso, idempotencia y rechazo de tareas iniciadas o con evidencia.
- Vista móvil del formulario revisada; se corrigió el selector oculto de intercambio. Las escrituras se probaron en emuladores, sin enviar solicitudes a personas reales.
- No se probaron solicitudes entre cuentas reales ni entrega push; los avisos de esta función son internos.
- Decisión: intercambio en tres pasos para que cada persona pueda elegir y confirmar las tareas, conforme a la aceptación del destinatario.

## Verificado anteriormente

- Sintaxis de todos los módulos del cliente y del backend; reglas de Firestore compiladas sin errores.
- 14 pruebas de lógica de v36: foto y crédito único, repetición, tiempos, podio, puntos, reservas y turnos de premios.
- 8 pruebas de las vistas de v36: disponibilidad, roles, cierre, clasificación, calendario y canjes.
- 8 pruebas del código real de la app en DOM: croquis, inicio, compresión/envío/visor de fotos, perfil y sobrecarga.
- 9 pruebas de edad, horarios, dependencia temporal, avatares del croquis y modo Peque.
- 12 pruebas nuevas: menú sin repetidos, iconos distintos, barra, avatar por defecto, editor directo y actualización inmediata, rutas antiguas, pestañas, controles administrativos, menú móvil, confirmación de salida, nacimiento faltante, modo Niño y selector de día.
- 34 pruebas en emuladores de Auth, Firestore, Storage y Functions. Incluyen la captura del nacimiento sin Functions, actualización atómica del modo, corrección administrativa de un menor existente y rechazo de una edad falsa enviada por el niño mediante lote. También se probaron privacidad de evidencias, horarios, perfiles supervisados, puntos, canjes y compatibilidad del backend previo.

Total: **85 pruebas aprobadas**, además de sintaxis y compilación. Las denegaciones esperadas aparecen como PERMISSION_DENIED en los registros de pruebas.

## Revisión visual

Se revisó la vista de prueba con datos ficticios en navegador, a 1440 x 1000 y 390 x 844: barra, posiciones con avatares, menú desplegable sin overlay, horarios de un día y presentación Niño. Se verificó que no había desbordamiento horizontal. Se ajustaron el tamaño del panel infantil y la ubicación visible de Cerrar sesión.

Se comprobó además el inicio y el menú móvil de la app publicada con la sesión existente, sin guardar información real. Las capturas de ejemplo con datos ficticios están identificadas como vista de prueba.

## Pendiente / límites

- Perfiles supervisados sin correo: código incluido y probado en emuladores, pero sin activar en producción. Requiere Functions, firma de custom tokens y un backend publicado. supervisedProfilesReady permanece false y los controles informan del estado pendiente.
- billingEnabled sigue false. No se habilitó facturación ni se desplegaron funciones nuevas.
- Firebase Storage no está configurado en el proyecto: el intento de desplegar sus reglas fue rechazado por ese motivo. Sus reglas actualizadas están incluidas y probadas localmente; las fotos activas usan Firestore.
- No se activó push con la app cerrada. La campana usa avisos internos de la app.
- No se probaron todos los teléfonos físicos ni navegadores; no se hizo una auditoría completa de accesibilidad o consumo en producción.
- Los manejadores programados se probaron sobre Firestore emulado; no se activó Cloud Scheduler real.

## Decisiones

- Reutilizar la base v36 y la integración anterior, sin eliminar recompensas ni el croquis.
- Conservar el nacimiento en privateProfiles, separado de los datos del equipo; calcular edad y modo desde la fecha.
- Hacer la captura y corrección del nacimiento con Firestore y reglas atómicas, para que funcione en integrantes existentes sin depender de un backend por activar.
- Mantener los roles admin y administrador compatibles, sin migración masiva.
- El avatar personalizado tiene prioridad; si falta se utiliza el SVG por defecto. Las fotos existentes permanecen disponibles. La inicial es una alternativa solo ante fallo de render.
- Calendario antiguo redirige a la pestaña Calendario de Tareas; los botones del calendario de premios conservan los turnos dentro de Canjear.
- El modo manual normal no elimina las restricciones del menor. Los cambios de nacimiento y modo infantil siguen sujetos a permisos del tutor/administrador.
- Horarios con lunes 0, domingo 6, minutos desde medianoche, fin excluido y reloj compartido del espacio. Se puede confirmar una asignación fuera del horario libre.
- El reparto automático no utiliza todavía los bloques semanales: su punto de extensión está preparado e inactivo.

## Referencias

- https://firebase.google.com/docs/auth/admin/create-custom-tokens
- https://firebase.google.com/docs/auth/web/auth-state-persistence
- https://firebase.google.com/docs/emulator-suite/install_and_configure
