# Validación v40

Fecha local de la entrega: 27 de noviembre de 2026 (America/Mexico_City).

132 comprobaciones: 57 regresiones de lógica e interfaz, 22 casos nuevos PWA y 53 pruebas en emuladores. Se verificó con Node 20 y Java 21. Las pruebas incluyen servidor HTTP SSR, escape de HTML, límites de archivos públicos, persistencia de lista local, tratamiento de datos corruptos, controles de avisos, permisos denegados, zona y hora, deduplicación diaria, caché offline, separación de ayuda/entrada y exclusiones de Hosting. Las 53 reglas/funciones se volvieron a ejecutar sobre demo-mi-quehacer: 19 de transferencias y 34 del backend previo.

La revisión visual utilizó un canal de Hosting de prueba con datos ficticios: ayuda en escritorio, lista y panel de avisos a 390x844. Se agregó una lista ficticia, se recargó y se comprobó su persistencia. No se editaron tareas, perfiles, roles o evidencias reales. Se corrigió el espacio entre botones del panel después de la inspección.

## Límites comprobables

- SSR por solicitud: implementado en Node y verificado mediante HTTP local. En Hosting la ayuda es prerenderizada en build, no SSR dinámico de Firebase.
- Offline: probado mediante emulación de fetch/cache y persistencia real en navegador. No se afirma prueba física en modo avión.
- Avisos: lógica, permisos y llamada a showNotification probados con adaptadores. El panel se inspeccionó en navegador, sin cambiar permisos del usuario ni certificar recepción en cada sistema operativo. Requiere app abierta y puede verse afectado por suspensión del navegador.
- Cámara: se conserva la implementación y pruebas de archivo/compresión. No se tomó una fotografía del usuario ni se habilitó cámara sin permiso.
- No se activaron FCM con app cerrada, facturación, Storage, funciones avanzadas o perfiles supervisados previamente desactivados.

## Decisiones

Se eligió una vista pública de ayuda, sin datos privados, para demostrar generación HTML del servidor. Se añadió una lista local separada para ofrecer edición offline real sin simular transacciones de tareas compartidas. Se conservaron reglas y modelos de v39 y se añadieron módulos independientes. La rúbrica se vincula a código y pruebas sin atribuir al Hosting estático ejecución dinámica de Node ni llamar push a los avisos locales.
