# Cámara y presentación móvil — v42

8 de diciembre de 2026.

## Cambios

El módulo `js/camera.js` comparte la captura entre tareas, rescates y perfil. Utiliza `getUserMedia` sin audio, con cámara trasera preferida para evidencia y frontal para perfil. Dibuja el fotograma en un canvas antes de comprimirlo; no intenta convertir directamente un elemento video en ImageBitmap. No hay entradas de archivo, pegado de imágenes ni alternativa de galería. La persona abre la cámara, toma la foto, revisa y confirma o toma otra.

Los recursos se liberan tras capturar, cancelar o pasar la página a segundo plano. Si el permiso llega después de cancelar, también se cierran sus pistas. Una falla al guardar conserva la captura para reintentar. Los botones se bloquean durante el envío. Escape y navegación por Tab funcionan en el diálogo.

La barra móvil organiza campana, rol, conexión, instalación, avatar y nombre sin superponerlos. El visor limita su altura y mantiene acciones accesibles, con espacios para áreas seguras. Los campos usan texto de 16 px en móvil y los controles tienen al menos 44 px. Se respeta la preferencia de movimiento reducido.

## Validación

Se aprobó la suite local de PWA, dominio, interfaz y navegación. La prueba de la aplicación ahora captura un fotograma simulado y verifica guardado, puntos, clasificación, visualización y foto de perfil. Se añadieron comprobaciones para permiso rechazado sin galería, cancelación durante la solicitud y navegador sin cámara. Se revisaron Inicio y el diálogo en vista móvil, con anchos de 320 y 390 px y datos ficticios. No se envió información de usuarios reales.

No se verificó una cámara física de Android o iPhone en esta sesión. Se requiere HTTPS, navegador compatible y permiso de cámara. La restricción de origen se aplica al flujo oficial de captura: un backend web no puede demostrar por sí solo que un JPEG procede de una cámara física ni impedir cámaras virtuales. La hora de envío del servidor sigue siendo distinta de una prueba de autenticidad del contenido.

## Publicación

No cambian Firestore, Storage ni Cloud Functions. No se migran datos ni se modifican fotos existentes. Ejecutar `npm test` y `npm run build`; publicar Hosting con `firebase deploy --only hosting --project casaclean10`. El Service Worker v42 precarga el nuevo módulo y renueva las versiones de los recursos. La documentación histórica v41 conserva los detalles de Pagos y programación.
