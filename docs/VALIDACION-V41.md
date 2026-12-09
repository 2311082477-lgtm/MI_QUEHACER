# Validación v41

Revisión: 2 de diciembre de 2026.

## Funcionamiento

Pagos permite registrar servicios, costos en MXN, vencimientos, notas y repetición única, semanal, mensual o anual. Mensual es el valor inicial. Solo propietarios y administradores pueden consultar o modificar estos datos, también mediante las reglas de Firestore. Registrar pagado conserva un recibo y avanza el vencimiento; no hace cobros ni transferencias bancarias. El día original del mes se conserva después de meses más cortos.

Lo que falta permite a los integrantes agregar productos, cantidades, notas y tarea relacionada. Conserva quién sugirió cada producto. Solo administración marca conseguido; el autor no se puede sustituir mediante escrituras directas.

La asignación breve incluye persona, fecha, hora, duración y repetición. Se advierte sobre carga prevista y horario libre, con confirmación para continuar. Calendario muestra actividades futuras; Inicio y Hoy muestran tareas del día. Una actividad futura no puede completarse por adelantado.

## Modelo y permisos

Colecciones dentro de `houses/{hid}`:

| Colección | Uso | Permisos |
| --- | --- | --- |
| services | Servicio, amountCents, currency, nextDueDate, anchorDay, frequency y auditoría | Solo administración |
| servicePayments | Recibo por servicio y fecha, importe, paidBy y paidAt | Solo administración; inmutable |
| needs | Producto, cantidad, nota, tarea, autor y estado | Miembros agregan; administración cambia estado |
| activityPlans | Persona, rango, días 0–6 (lunes 0), inicio en minutos, duración y versión | Administración edita; miembro consulta sus planes |
| planOccurrences | Constancia diaria con planId, date, taskId, uid y createdAt | Inmutable; integrante correspondiente y administración |

Las transacciones y reglas vinculan recibo con avance de vencimiento e instancia con constancia. Los identificadores estables por fecha evitan duplicar el mismo pago o instancia diaria.

## Decisiones y límites

La tarea diaria se prepara al abrir la app con conexión o mientras permanece abierta. No hay un nuevo proceso de servidor a medianoche ni recuperación de días anteriores. Editar o pausar un plan conserva la tarea existente de hoy y afecta las próximas. Transferir la tarea de hoy no cambia el destinatario del plan mañana. Cierre del día no duplica instancias programadas. Los nuevos formularios requieren conexión para guardar.

Se conservan croquis, roles, avatares, evidencia, puntos, recompensas y transferencias. No se cambiaron funciones ni reglas de Storage para esta versión. No se activó facturación ni un nuevo servicio de cobros o push.

## Verificación

Aprobadas 186 comprobaciones: 108 locales y 78 en emuladores (25 nuevas, 19 de transferencias y 34 de reglas y funciones existentes). Cubren permisos privados de Pagos, autoría de faltantes, restricciones de miembros y menores, estado conseguido, duplicados, fechas, programación y navegación.

Se inspeccionaron Pagos en escritorio y a 390 px, valores iniciales del formulario, lista con autor y calendario futuro con hora y sin completar. Se usaron datos ficticios sin modificar cuentas reales. No se verificó cámara ni push en teléfonos físicos de todos los modelos. Las comprobaciones no sustituyen una auditoría integral de seguridad.

## Reproducir y publicar

Requisitos: Node 20 y Java 21. Ejecutar `npm ci`, `npm ci --prefix tests`, `npm ci --prefix functions`, `npm run build`, `npm test` y `npm run test:emulators`. Los emuladores usan `demo-mi-quehacer`; abrir Hosting local con `?emulator=1`. No usar producción para pruebas de escritura.

Publicar primero `firebase deploy --only firestore:rules --project casaclean10` y después `firebase deploy --only hosting --project casaclean10`. Si otra versión cambia funciones, publicarlas entre reglas y sitio. V41 no requiere desplegar funciones ni Storage. Hosting excluye Git, reglas, documentación, pruebas y servidor.

Aplicación: https://casaclean10.web.app/
