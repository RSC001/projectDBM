# Tareas: sección de comentarios por producto

## T1. Lógica pura de comentarios y pruebas base

- [x] Implementar en `app.js`: validación de texto, validación de comentarios almacenados, orden, mapa de un nivel, permisos, creación de comentarios y mutaciones puras de alta, edición y eliminación.
- [x] Crear `tests/comments.test.js` con `node --test`, cargando `app.js` mediante `node:vm` y almacenamiento simulado.
- [x] No implementar almacenamiento, interfaz, CSS ni pruebas manuales en esta tarea.
- RF: RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9 y RF-11; RF-10 solo en comprobaciones puras de sesión.
- Estado: completada. `node --test tests/comments.test.js`: 20 pruebas, 20 correctas.

## T2. Acceso a datos y persistencia

- [ ] Implementar `getProductComments`, `addProductComment`, `editProductComment` y `deleteProductComment`.
- [ ] Reutilizar `obtenerSesion`, `obtenerProductos`, `guardarProductos` y `crearId`.
- [ ] Añadir pruebas de persistencia, fallo de guardado, aislamiento y campo `comments` inválido.
- RF: RF-9, RF-10 y soporte de RF-1 a RF-8.

## T3. Render de solo lectura en el modal

- [ ] Crear `comments-ui.js` y montar la sección desde `abrirModalProducto`.
- [ ] Cargar el script en `index.html` y `busqueda.html`.
- [ ] Pintar título, estado vacío, comentarios, respuestas, fecha, autor e insignia de vendedor.
- RF: RF-1, RF-2, RF-5, RF-9 y RF-11.

## T4. Formularios de comentario y respuesta

- [ ] Añadir formulario principal y formularios de respuesta inline.
- [ ] Validar y mostrar errores en español.
- [ ] Actualizar el hilo solo tras guardado exitoso.
- RF: RF-2, RF-3, RF-4, RF-10 y RF-11.

## T5. Edición, eliminación y moderación

- [ ] Añadir edición inline solo para autores.
- [ ] Añadir eliminación con confirmación, aviso de cascada y borrado en cascada.
- [ ] Permitir al vendedor eliminar cualquier comentario y ocultar acciones no permitidas.
- RF: RF-6, RF-7, RF-8 y RF-11.

## T6. Estilos y accesibilidad

- [ ] Estilar la sección, respuestas, formularios y acciones en `index.css`.
- [ ] Añadir estilos compartidos de `textarea`, foco, errores y adaptación desde 320 px.
- [ ] Verificar teclado, etiquetas, anuncios de error y ausencia de scroll horizontal.
- RF: RF-2 a RF-9 y RF-11.

## T7. Verificación final

- [ ] Ejecutar `node --test`.
- [ ] Probar manualmente el flujo completo con `file://`, incluido inicio y búsqueda.
- [ ] Verificar persistencia, sesión, producto agotado, consola y responsive.
- [ ] Actualizar `MEMORY.md`.
- RF: RF-1 a RF-11.
