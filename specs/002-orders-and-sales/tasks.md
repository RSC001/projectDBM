# Tareas: Pedidos y Ventas con entrega por código, chat y cancelación

## T1. Lógica pura de pedidos, códigos y permisos

- [x] Implementar en `app.js`: `validatePurchaseQuantity`, `isValidOrderCode`, `generateOrderCode`, `createProductSnapshot`, `createOrder`, `isValidStoredOrder`, `isValidStoredMessage`, `sortOrdersNewestFirst`, `sortMessagesOldestFirst`, `isOrderParticipant`, `canViewOrder`, `canDeliverOrder`, `canCancelOrder`, `canSendChatMessage`, `validateChatMessage` y `filterOrdersForSession`.
- [x] Crear `tests/orders.test.js` con el arnés de `node:vm` y `localStorage` simulado, incluyendo `random` y `now` deterministas.
- [x] Cubrir cantidades, códigos con ceros iniciales, unicidad, espacio agotado, orden, desempate por `id`, validación de registros y permisos.
- [x] No implementar almacenamiento, UI, CSS ni pruebas manuales en esta tarea.
- Archivos: `app.js`, `tests/orders.test.js`.
- RF: RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10.
- Hecho cuando: `node --test tests/orders.test.js` pasa las pruebas puras y no se accede a `localStorage` ni al DOM desde estas funciones.

## T2. Claves, persistencia robusta, fechas y enmienda de la constitución

- [x] Añadir `marketplace_pedidos` y `marketplace_mensajes` a `CLAVES` y las funciones `obtenerPedidosCrudos`, `obtenerPedidos`, `guardarPedidosCrudos`, `obtenerMarcadoresReconciliacion`, `obtenerMensajes`, `guardarMensajes`, `formatearFechaHora` y el filtrado de huérfanos.
- [x] Tratar claves ausentes, valores que no son array y registros ilegibles como vacíos u omitidos sin borrar datos.
- [x] Enmendar `docs/constitution.md` punto 5 para dejar constancia de las dos claves autorizadas.
- [x] Añadir pruebas de lectura/escritura, claves inválidas, huérfanos, fechas y ausencia de terceras claves.
- Archivos: `app.js`, `docs/constitution.md`, `tests/orders.test.js`.
- RF: RF-3, RF-4, RF-6, RF-9, RF-10, RF-11, RF-13.
- Hecho cuando: las claves se leen de forma segura, los huérfanos se omiten sin romper, el formato de fecha es el exigido, la constitución refleja la excepción y las pruebas pasan.

## T3. Compra atómica con cantidad, autocompra y reconciliación

- [x] Implementar `comprarProducto(productId, quantity, callback, options)` con relectura de productos y pedidos, validación de cantidad, sesión, propiedad y stock.
- [x] Crear un único pedido con copia histórica, código, cantidad e importe total; descontar exactamente N unidades.
- [x] Implementar el diario `pending_purchase`, la reversión exacta del stock y `detectarInconsistencias`.
- [x] Cubrir fallo del marcador, fallo del producto, fallo del pedido con reversión correcta, fallo de reversión y doble operación separada.
- Archivos: `app.js`, `tests/orders.test.js`.
- RF: RF-1, RF-2, RF-3, RF-9, RF-11, RF-12.
- Hecho cuando: comprar 3 unidades genera un solo pedido, el stock baja 3, el total es correcto, la autocompra y el stock insuficiente no crean pedido, y los fallos de guardado no se presentan como éxito.

## T4. Entrega y cancelación atómicas

- [x] Implementar `entregarPedido(orderId, code, session)` y `cancelarPedido(orderId, session)`.
- [x] Validar vendedor, estado `Pendiente`, código de 5 dígitos, participantes y relectura antes de guardar.
- [x] En la cancelación, devolver stock si el producto existe y registrar `false` sin tocar productos si no existe; guardar `cancelledAt`, `cancelledBy` y `stockReturned`.
- [x] Implementar el diario `pending_cancel`, la reversión del stock y los avisos de reconciliación.
- [x] Cubrir código correcto e incorrecto, reintentos, terminales, cancelación doble, producto eliminado y fallos de guardado.
- Archivos: `app.js`, `tests/orders.test.js`.
- RF: RF-2, RF-7, RF-8, RF-10, RF-11.
- Hecho cuando: la entrega sólo la ejecuta el vendedor con el código correcto, la cancelación sólo ocurre en `Pendiente`, no se devuelve stock dos veces y los fallos conservan o revierten el estado correctamente.

## T5. Datos y permisos del chat

- [x] Implementar `obtenerMensajesPedido` y `enviarMensaje(orderId, text, session)`.
- [x] Reutilizar `validateChatMessage`, relectura de pedido y mensajes, comprobación de participante y estado `Pendiente`.
- [x] Guardar `authorName` congelado desde `buyerName` o `sellerName` y ordenar por fecha ascendente con desempate por `id`.
- [x] Cubrir persistencia, aislamiento por pedido, límite 500/501, vacío, recorte, pedido cerrado, autor ajeno y fallo de guardado.
- Archivos: `app.js`, `tests/orders.test.js`.
- RF: RF-6, RF-10, RF-11.
- Hecho cuando: sólo comprador y vendedor leen y escriben, los mensajes no se mezclan entre pedidos, los nombres son los congelados y un fallo no muestra el mensaje como enviado.

## T6. Página, navegación, protección y pestañas accesibles

- [x] Crear `pedidos.html` con `data-pagina="pedidos"`, cabecera, título, región `aria-live`, `tablist`, dos `tab`, dos `tabpanel`, estados vacíos y contenedor del modal.
- [x] Añadir `"pedidos"` a `protegerPagina()` y el enlace **Pedidos y Ventas** en `index.html`, `busqueda.html`, `registroProducto.html` y la propia página.
- [x] Crear `pedidos.js` con el cambio de pestaña y `pedidos.css` con el sistema visual existente.
- [x] Implementar `aria-selected`, `aria-controls`, `tabindex` móvil, flechas izquierda/derecha, Home/End y conservación de la pestaña activa.
- [x] Ajustar la navegación en `index.css` para el tercer enlace sin desbordes.
- Archivos: `pedidos.html`, `pedidos.js`, `pedidos.css`, `index.html`, `busqueda.html`, `registroProducto.html`, `index.css`.
- RF: RF-4, RF-12, RF-13.
- Hecho cuando: sin sesión redirige, con sesión se llega desde la navegación, las pestañas se manejan con teclado y a 320 px no hay scroll horizontal.

## T7. Listados, estados vacíos y detalle modal de sólo lectura

- [x] Renderizar en `pedidos.js` los pedidos del comprador y las ventas del vendedor, con imagen histórica, nombre, categoría, fecha, cantidad, total, estado, otra parte y **Ver detalle**.
- [x] Ocultar el código en ambos listados; mostrarlo sólo en el detalle del comprador, también en estados terminales.
- [x] Pintar el modal de detalle con la copia histórica, estado, fechas de entrega/cancelación, leyenda de cancelación, aviso de producto eliminado y botón de chat cerrado por defecto.
- [x] Implementar `role="dialog"`, `aria-modal`, foco inicial, trampa de foco, Escape y devolución del foco al botón que abrió el modal.
- [x] Omitir pedidos huérfanos y mostrar estados vacíos claros; mantener el orden descendente con desempate por id.
- Archivos: `pedidos.js`, `pedidos.html`, `pedidos.css`.
- RF: RF-4, RF-5, RF-9, RF-10, RF-11.
- Hecho cuando: cada pestaña muestra sólo lo suyo, el código no aparece en listas, el detalle abre y cierra sin cambiar la URL, el foco vuelve al origen y los datos corruptos no rompen la vista.

## T8. Cantidad y autocompra en tarjetas y modal de producto

- [x] Cambiar `crearTarjetaProducto`: **Comprar** abre el modal; el producto propio muestra **Tu producto** deshabilitado; sin stock queda deshabilitado.
- [x] Añadir al modal de producto el selector **Cantidad** con valor 1, mínimo 1, máximo stock y etiqueta accesible.
- [x] Conectar **Comprar ahora** con `comprarProducto(productId, quantity, ...)`, deshabilitar el botón desde el primer clic y mostrar el error dentro del modal.
- [x] En producto propio, sustituir el bloque de compra por un aviso; en agotado, deshabilitar sólo la compra y mantener detalle y comentarios.
- [x] Añadir estilos del selector y del aviso en `index.css`.
- Archivos: `app.js`, `index.css`.
- RF: RF-1, RF-12, RF-13.
- Hecho cuando: pulsar **Comprar** no descuenta stock, **Comprar ahora** usa la cantidad, el producto propio no se puede comprar ni forzando la operación y el flujo existente de compra, comentarios y búsqueda sigue funcionando.

## T9. Entrega, cancelación y chat en la interfaz

- [x] Añadir al detalle del vendedor el formulario de código de 5 dígitos, con etiqueta, `inputmode` numérico, errores anunciados e intentos ilimitados.
- [x] Añadir la cancelación con confirmación para comprador y vendedor en estado `Pendiente`, mostrando la leyenda y el resultado de la devolución de stock.
- [x] Implementar el botón **Abrir chat/Ocultar chat** con `aria-expanded`, el historial, el formulario de 500 caracteres y el envío deshabilitado durante el guardado.
- [x] En estados `Entregado` y `Cancelado`, ocultar el formulario y mostrar el historial en sólo lectura con un aviso del motivo.
- [x] Completar `pedidos.css` para detalle, acciones, chat y responsive; verificar foco, anuncios `aria-live`, contraste y ausencia de desbordes.
- Archivos: `pedidos.js`, `pedidos.html`, `pedidos.css`.
- RF: RF-2, RF-5, RF-6, RF-7, RF-8, RF-10, RF-11, RF-13.
- Hecho cuando: el vendedor entrega con el código correcto y no con el incorrecto, la cancelación devuelve stock si existe y lo explica si no, el chat no se abre solo, persiste, se cierra en terminales y no permite mensajes nuevos.

## T10. Verificación final y memoria

- [x] Ejecutar `node --test` y comprobar que pasan las pruebas nuevas y las existentes de comentarios.
- [x] Verificar manualmente con `file://`: redirección sin sesión, navegación, compra con cantidad, autocompra, pedidos, ventas, código, entrega, cancelación, producto eliminado, chat, persistencia y recarga.
- [x] Ejecutar `sembrarDatos.html` y comprobar la omisión de pedidos y mensajes huérfanos.
- [x] Revisar teclado, foco, etiquetas, `aria-live`, consola sin errores y responsive en 320, 375 y escritorio.
- [x] Actualizar `MEMORY.md` con estado, decisiones, riesgos aceptados y resultado de la verificación.
- Archivos: `MEMORY.md` y revisión del resto.
- RF: RF-1 a RF-13.
- Hecho cuando: las pruebas automatizadas pasan, el flujo manual completo funciona con `file://`, no hay errores de consola ni regresiones y `MEMORY.md` refleja el estado final.
