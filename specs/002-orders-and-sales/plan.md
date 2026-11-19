# Plan técnico: Pedidos y Ventas con entrega por código, chat y cancelación

## 0. Supuestos y límites

- La especificación de referencia es `specs/002-orders-and-sales/spec.md`, aprobada por el usuario. Aunque el archivo conserva el encabezado `Estado: borrador`, se toma como aprobada la revisión actual.
- Se mantiene el stack: HTML, CSS y JavaScript clásico; sin dependencias, frameworks, módulos ES, build, servidor ni backend. Todo debe seguir funcionando con `file://`.
- La lógica de datos, validación, permisos y estado sigue en `app.js`. La página nueva se limita a conectar eventos y renderizar en `pedidos.js`.
- Se autorizan sólo dos claves nuevas de `localStorage`: `marketplace_pedidos` y `marketplace_mensajes`. No se crea ninguna tercera clave. Al implementar debe enmendarse el punto 5 de `docs/constitution.md`.
- Los identificadores nuevos de código se escriben en inglés; la interfaz, los textos, los estados visibles y la documentación siguen en español.
- Las fechas se guardan en ISO 8601 y se muestran con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.
- Los precios se muestran con `$` y formato `es-ES`, reutilizando `formatearPrecio()`.
- No se modifica `sembrarDatos.html`: seguirá reemplazando usuarios y productos y limpiando la sesión, pero no tocará pedidos ni mensajes. Los datos huérfanos resultantes se omiten en lectura.
- Los tests se ejecutan con `node --test`, sin `package.json` ni dependencias. Se carga `app.js` mediante `node:vm` con `localStorage`, `document` y `window` simulados, como en `tests/comments.test.js`.
- La spec deja fuera de alcance la sincronización entre pestañas, el cifrado de `localStorage` y la confidencialidad frente a la consola del navegador.
- Se reutilizan `leer()`, `guardar()`, `crearId()`, `obtenerSesion()`, `obtenerUsuarios()`, `obtenerProductos()`, `guardarProductos()`, `formatearPrecio()` y `mostrarAviso()`.
- El diario de reconciliación descrito en el apartado 7 vive dentro de `marketplace_pedidos`, que ya está autorizada. No es una clave nueva, pero añade registros internos distintos de los pedidos; se marca como decisión que requiere confirmación del usuario.

## 1. Archivos que se crean o modifican

| Archivo | Acción | Responsabilidad | RF principal |
|---|---|---|---|
| `app.js` | Modificar | Claves, contrato de pedido y mensaje, validaciones, permisos, ordenación, generación de códigos, compra atómica, entrega, cancelación, chat, detección de inconsistencias, cambios de la tarjeta y del modal de producto | RF-1 a RF-3, RF-5 a RF-13 |
| `pedidos.html` | Crear | Página única **Pedidos y Ventas** con pestañas, paneles, estados vacíos, región de avisos y contenedor del modal de detalle | RF-4, RF-5, RF-6, RF-13 |
| `pedidos.js` | Crear | Render de pestañas, listados, detalle modal, formulario de entrega, cancelación, chat, foco, teclado y anuncios | RF-4 a RF-8, RF-10, RF-13 |
| `pedidos.css` | Crear | Estilos de pestañas, listados, detalle, chat, avisos y adaptación desde 320 px, usando las variables existentes | No funcionales de accesibilidad y adaptabilidad |
| `index.html` | Modificar | Enlace **Pedidos y Ventas** en la navegación principal | RF-4, RF-12 |
| `busqueda.html` | Modificar | Enlace **Pedidos y Ventas** en la navegación principal | RF-4, RF-12 |
| `registroProducto.html` | Modificar | Enlace **Pedidos y Ventas** en la navegación principal | RF-4, RF-12 |
| `index.css` | Modificar | Selector de cantidad y aviso de autocompra en el modal de producto; ajuste de la navegación para el nuevo enlace | RF-1, RF-12 |
| `tests/orders.test.js` | Crear | Pruebas de lógica pura, datos, atomicidad, permisos, chat, huérfanos y aislamiento con `node --test` | RF-1 a RF-13 |
| `docs/constitution.md` | Modificar | Enmendar el punto 5 para dejar constancia de las dos claves autorizadas | Proceso |
| `MEMORY.md` | Modificar al terminar | Estado, decisiones, riesgos y resultados de verificación | Proceso |

No se modifican `sembrarDatos.html`, `datosPrueba.js`, `usuariosPrueba.txt`, `registroProducto.js` ni `comments-ui.js`.

## 2. Contrato de datos

### 2.1. Claves

| Clave | Contenido |
|---|---|
| `marketplace_pedidos` | Lista de pedidos y, de forma interna, registros de diario para reconciliación. |
| `marketplace_mensajes` | Lista de mensajes de chat de todos los pedidos. |

Ambas claves se tratan como listas vacías si no existen, no son arrays o no se pueden leer.

### 2.2. Pedido

Cada pedido almacenado tiene esta forma:

- `id`: identificador único del pedido, generado con `crearId()`.
- `buyerId`: identificador del comprador.
- `buyerName`: nombre visible del comprador congelado en la compra.
- `sellerId`: identificador del vendedor.
- `sellerName`: nombre visible del vendedor congelado en la compra.
- `product`: copia histórica congelada del producto:
  - `id`: identificador del producto en el momento de la compra.
  - `name`: nombre.
  - `category`: categoría.
  - `unitPrice`: precio unitario pagado.
  - `image`: data URL de la imagen en el momento de la compra.
  - `quantity`: cantidad comprada, entero positivo.
- `total`: importe total pagado. Debe ser `unitPrice * quantity`.
- `createdAt`: fecha de compra en ISO 8601.
- `status`: `"Pendiente"`, `"Entregado"` o `"Cancelado"`.
- `deliveryCode`: cadena de exactamente 5 dígitos, con ceros iniciales conservados.
- `deliveredAt`: ISO 8601 o `null`.
- `cancelledAt`: ISO 8601 o `null`.
- `cancelledBy`: `"buyer"`, `"seller"` o `null`.
- `stockReturned`: `true`, `false` o `null`; sólo tiene valor tras una cancelación.

Reglas del contrato:

- `status` se guarda con los valores visibles en español para no duplicar traducciones entre datos e interfaz.
- La copia `product` es inmutable: nunca se recalcula desde `marketplace_productos` ni desde `marketplace_usuarios`.
- No se guardan correos, contraseñas, códigos de otros pedidos ni datos personales distintos de los nombres visibles.
- El código pertenece al pedido y nunca se regenera.
- Un pedido con `buyerId` o `sellerId` inexistente en `marketplace_usuarios` se omite de todas las vistas, pero no se borra.
- Un pedido con participantes existentes y producto eliminado sigue siendo válido y visible usando `product`.
- El producto de la copia no se actualiza si cambia el producto real, su precio, su imagen o su disponibilidad.

### 2.3. Mensaje de chat

Cada mensaje tiene:

- `id`: identificador único, generado con `crearId()`.
- `orderId`: pedido al que pertenece.
- `authorId`: identificador del autor; debe ser el comprador o el vendedor del pedido.
- `authorName`: copia del nombre congelado del pedido (`buyerName` o `sellerName`) en el momento del envío.
- `text`: texto recortado y validado.
- `createdAt`: fecha ISO 8601.

Reglas del contrato:

- El nombre mostrado sale de `authorName` congelado en el mensaje, no del usuario actual.
- Un mensaje cuyo pedido no exista, no sea visible para la sesión o sea ilegible se omite.
- No se permiten ediciones, borrados ni adjuntos.
- El texto se muestra siempre como texto plano.

### 2.4. Registro interno de reconciliación

Para poder avisar al recargar cuando falla una reversión, `marketplace_pedidos` puede contener registros auxiliares que no son pedidos:

- `kind`: `"pending_purchase"` o `"pending_cancel"`.
- `id`: identificador del registro.
- `orderId`: pedido que se intentaba crear o cancelar.
- `productId`: producto afectado.
- `previousStock`: stock exacto antes de la operación.
- `quantity`: cantidad comprada o devuelta.
- `createdAt`: fecha ISO del intento.

Estos registros se excluyen de los listados, del detalle, del código y de los tests de pedidos. Su lectura se documenta como diario interno dentro de una clave ya autorizada. Se eliminan únicamente con confirmación explícita del usuario, nunca de forma automática.

## 3. Funciones puras de lógica

Todas reciben datos y devuelven valores nuevos. No leen `localStorage`, no consultan el DOM, no muestran mensajes y reciben la fecha como argumento cuando la necesitan.

| Función | Responsabilidad | RF |
|---|---|---|
| `validatePurchaseQuantity(value, stock)` | Convertir a número, exigir entero entre 1 y `stock`, rechazar 0, negativos, decimales, `NaN` y valores superiores al stock. Devuelve `{ ok, value }` o `{ ok: false, reason }`. | RF-1 |
| `isValidOrderCode(code)` | Verificar que sea una cadena de exactamente 5 dígitos, incluidos ceros iniciales. | RF-3, RF-7 |
| `generateOrderCode(orders, random)` | Elegir un código libre entre `00000` y `99999`; primero con intentos aleatorios y, si se agotan, con barrido determinista desde un punto aleatorio. Devuelve `null` si los 100.000 están ocupados. | RF-3 |
| `createProductSnapshot(product, quantity)` | Crear la copia congelada con `id`, `name`, `category`, `unitPrice`, `image` y `quantity`. | RF-1, RF-9 |
| `createOrder(fields)` | Construir un pedido nuevo con estado `Pendiente`, código recibido, fecha recibida y total calculado. | RF-1, RF-2, RF-3, RF-9 |
| `isValidStoredOrder(order)` | Validar forma, campos obligatorios, código, estados, fechas, importes, cantidades y ausencia de datos privados. Rechaza registros de diario. | RF-3, RF-9, RF-11 |
| `isValidStoredMessage(message)` | Validar forma, autor, texto, fecha y ausencia de datos privados. | RF-6, RF-11 |
| `sortOrdersNewestFirst(orders)` | Ordenar por `createdAt` descendente y, con la misma fecha, por `id` ascendente, sin mutar la lista. | RF-4 |
| `sortMessagesOldestFirst(messages)` | Ordenar por `createdAt` ascendente y, con la misma fecha, por `id` ascendente. | RF-6 |
| `isOrderParticipant(order, session)` | Comprobar que la sesión es el comprador o el vendedor. | RF-5, RF-10 |
| `canViewOrder(order, session)` | Permitir el detalle y el chat sólo al comprador o al vendedor. | RF-5, RF-10 |
| `canDeliverOrder(order, session)` | Permitir la entrega sólo al vendedor y sólo en estado `Pendiente`. | RF-2, RF-7, RF-10 |
| `canCancelOrder(order, session)` | Permitir la cancelación a comprador o vendedor y sólo en estado `Pendiente`. | RF-2, RF-8, RF-10 |
| `canSendChatMessage(order, session)` | Permitir mensajes sólo a participantes y sólo con el pedido `Pendiente`. | RF-6, RF-10 |
| `validateChatMessage(text)` | Reutilizar `validateCommentText()` para recortar extremos, rechazar vacío y contar 500 puntos de código. | RF-6 |
| `filterOrdersForSession(orders, users, session, role)` | Filtrar pedidos por rol (`buyer` o `seller`), descartar pedidos con participantes inexistentes y aplicar la ordenación. | RF-4, RF-10, RF-11 |

## 4. Funciones de datos y estado

Viven en `app.js`, usan las funciones puras y son las únicas que acceden a `localStorage`.

| Función | Responsabilidad | RF |
|---|---|---|
| `obtenerPedidosCrudos()` | Leer `marketplace_pedidos` como array; devolver `[]` si falta, no es array o falla la lectura. | RF-11 |
| `obtenerPedidos()` | Devolver sólo los registros que no son de diario, conservando pedidos aunque sean huérfanos para no reutilizar códigos. | RF-3, RF-11 |
| `guardarPedidosCrudos(lista)` | Guardar la lista completa, incluidos registros de diario; devolver éxito o error. | RF-11 |
| `obtenerMarcadoresReconciliacion()` | Devolver los registros internos `pending_purchase` y `pending_cancel`. | RF-11 |
| `descartarMarcador(id)` | Eliminar un registro de diario sólo después de una confirmación explícita del usuario. | RF-11 |
| `obtenerMensajes()` | Leer `marketplace_mensajes` como array; devolver `[]` si falta, no es array o falla la lectura. | RF-11 |
| `guardarMensajes(mensajes)` | Persistir la lista completa de mensajes. | RF-6, RF-11 |
| `obtenerPedidosComprador(session)` | Leer pedidos, usuarios y devolver los del comprador, ordenados y sin huérfanos. | RF-4, RF-10, RF-11 |
| `obtenerPedidosVendedor(session)` | Leer pedidos, usuarios y devolver los del vendedor, ordenados y sin huérfanos. | RF-4, RF-10, RF-11 |
| `obtenerPedidoVisible(orderId, session)` | Releer el pedido y devolverlo sólo si la sesión es participante y el pedido es válido. | RF-5, RF-10, RF-13 |
| `obtenerMensajesPedido(orderId, session)` | Devolver los mensajes visibles del pedido, ordenados, si el pedido es visible; si no, lista vacía. | RF-6, RF-10, RF-11 |
| `comprarProducto(productId, quantity, callback, options)` | Ejecutar la compra atómica con cantidad, relectura, código, un pedido y descuento de stock. `options` permite inyectar `now` y `random` en tests. | RF-1, RF-2, RF-3, RF-9, RF-11, RF-12 |
| `entregarPedido(orderId, code, session)` | Releer, validar vendedor, estado `Pendiente` y código, y guardar el pedido como `Entregado`. | RF-2, RF-7, RF-11 |
| `cancelarPedido(orderId, session)` | Releer, validar participante y estado, devolver stock si existe y guardar `Cancelado` con los datos de cancelación. | RF-2, RF-8, RF-11 |
| `enviarMensaje(orderId, text, session)` | Releer pedido y mensajes, validar participante, estado pendiente y texto, y persistir el mensaje. | RF-6, RF-10, RF-11 |
| `detectarInconsistencias()` | Comparar los marcadores con el stock y los pedidos actuales; devolver avisos para la recarga. No corrige ni borra datos. | RF-11 |
| `formatearFechaHora(iso)` | Formatear fechas con el `Intl.DateTimeFormat` indicado; devolver un texto seguro si la fecha es inválida. | RF-4, RF-6, RF-9 |

Todas las operaciones comprueban la sesión con `obtenerSesion()` antes de aplicar cambios. Si falta, devuelven `no_session`; la interfaz redirige a `inicioSesion.html` o muestra el aviso correspondiente sin presentar la acción como exitosa.

## 5. Algoritmo de compra atómica

```text
FUNCIÓN comprarProducto(productId, quantity, callback, options):
  session = obtenerSesion()
  SI no hay session: DEVOLVER no_session

  validación = validatePurchaseQuantity(quantity, Infinity)
  SI falla: DEVOLVER invalid_quantity

  // Primera lectura y validación de negocio
  products = obtenerProductos()
  product = buscar productId
  SI no existe: DEVOLVER product_not_found
  SI product.vendedorId == session.id: DEVOLVER self_purchase
  SI product.cantidad no es entero o product.cantidad < quantity: DEVOLVER insufficient_stock

  orders = obtenerPedidosCrudos()
  code = generateOrderCode(obtenerPedidos(), options.random)
  SI code es null: DEVOLVER codes_exhausted

  // Relectura inmediatamente antes de guardar
  products = obtenerProductos()
  orders = obtenerPedidosCrudos()
  product = buscar productId
  SI no existe o cambió el vendedor: DEVOLVER product_not_found
  SI product.vendedorId == session.id: DEVOLVER self_purchase
  SI product.cantidad no es entero o product.cantidad < quantity: DEVOLVER insufficient_stock
  SI code ya está ocupado en los pedidos releídos:
      code = generateOrderCode(obtenerPedidos(), options.random)
      SI code es null: DEVOLVER codes_exhausted

  previousStock = product.cantidad
  order = createOrder({ ..., quantity, code, createdAt: options.now })
  marker = registro pending_purchase con previousStock, quantity y orderId

  // Diario previo en la misma clave autorizada, antes de tocar el stock
  SI NO guardarPedidosCrudos(orders + [marker]):
      DEVOLVER save_failed_sin_cambios

  // Paso 1: producto con el stock descontado
  updatedProducts = copia de products con product.cantidad = previousStock - quantity
  SI NO guardarProductos(updatedProducts):
      intentar quitar el marker
      DEVOLVER save_failed_sin_cambios

  // Paso 2: pedido definitivo, sustituyendo el marker
  SI NO guardarPedidosCrudos(orders + [order]):
      // Reversión exacta del stock
      currentProducts = obtenerProductos()
      restaurar el producto a previousStock
      SI guardarProductos(currentProducts) es correcto:
          intentar quitar el marker
          DEVOLVER order_save_failed
      SI NO:
          DEJAR el marker
          DEVOLVER inconsistent_stock

  DEVOLVER ok con el pedido creado
```

Reglas asociadas:

- El marcador no es un pedido y no se muestra. Sirve para que, si la reversión falla, al recargar se pueda comparar `previousStock`, la cantidad y el stock actual y avisar.
- Si el guardado del marcador falla, no se toca el stock ni se crea pedido.
- Si el producto cambia de stock o desaparece entre la apertura del modal y la confirmación, la relectura lo detecta y no se crea pedido ni se descuenta stock.
- El código se genera una sola vez por operación. Si la operación falla, no se reutiliza para otro pedido ni se regenera un pedido existente.
- Un doble clic se evita en la interfaz deshabilitando el botón desde la primera activación. Dos llamadas separadas y completadas sí generan dos pedidos.
- No hay bloqueo entre pestañas ni sincronización en vivo; la relectura reduce la ventana de inconsistencia, no la elimina entre pestañas.

### 5.1. Entrega atómica

```text
FUNCIÓN entregarPedido(orderId, code, session):
  SI no hay session: no_session
  SI code no es 5 dígitos: invalid_code
  orders = releer pedidos
  order = buscar orderId
  SI no existe: order_not_found
  SI order.sellerId != session.id: forbidden
  SI order.status != "Pendiente": invalid_state
  SI code != order.deliveryCode: wrong_code
  SI NO guardar el mismo pedido con status "Entregado" y deliveredAt:
      DEVOLVER save_failed  // sigue Pendiente y el chat sigue operativo
  DEVOLVER ok
```

No se modifica el stock, no se borra el código y no se guarda un campo de chat cerrado: el cierre se deduce de `status`.

### 5.2. Cancelación atómica

```text
FUNCIÓN cancelarPedido(orderId, session):
  SI no hay session: no_session
  orders = releer pedidos
  order = buscar orderId
  SI no existe: order_not_found
  SI order.buyerId != session.id y order.sellerId != session.id: forbidden
  SI order.status != "Pendiente": invalid_state

  products = releer productos
  product = buscar order.product.id
  stockReturned = product existe y es legible
  marker = registro pending_cancel (sólo si hay que devolver stock)

  SI stockReturned:
      SI NO guardar orders + marker: save_failed_sin_cambios
      actualizar productos sumando order.product.quantity
      SI NO guardarProductos: quitar marker; DEVOLVER save_failed_sin_cambios
      actualizar order a Cancelado, cancelledAt, cancelledBy, stockReturned=true
      SI NO guardarPedidosCrudos (sin marker):
          restaurar stock exacto anterior
          SI reversión correcta: DEVOLVER cancel_save_failed
          SI NO: DEJAR marker; DEVOLVER inconsistent_stock
  SI NO stockReturned:
      actualizar order a Cancelado, cancelledAt, cancelledBy, stockReturned=false
      SI NO guardarPedidosCrudos: DEVOLVER save_failed_sin_cambios
      // no se crea ni modifica ningún producto

  DEVOLVER ok
```

Reglas asociadas:

- Cancelar dos veces no devuelve stock dos veces porque la segunda lectura encuentra el pedido ya `Cancelado`.
- Si el producto fue eliminado, la cancelación se guarda sin devolver stock y la interfaz lo explica.
- La leyenda indica quién canceló: comprador o vendedor.
- No se borran el pedido, la copia ni los mensajes.

### 5.3. Reconciliación al recargar

`detectarInconsistencias()` compara cada marcador con el estado actual:

- `pending_purchase` con pedido ya existente: la operación terminó; el marcador es residual.
- `pending_purchase` sin pedido, producto con stock `previousStock - quantity`: stock descontado sin pedido; aviso de posible inconsistencia.
- `pending_purchase` sin pedido, producto con stock `previousStock`: la reversión fue correcta; aviso informativo.
- `pending_purchase` sin pedido y stock distinto: aviso de revisión manual.
- `pending_cancel` con pedido `Cancelado`: la cancelación terminó; marcador residual.
- `pending_cancel` con pedido `Pendiente` y stock `previousStock + quantity`: stock devuelto sin cancelación; aviso de posible inconsistencia.
- `pending_cancel` con pedido `Pendiente` y stock `previousStock`: reversión correcta; aviso informativo.

La página `pedidos.html` muestra los avisos en una región persistente, con un botón de confirmación para descartar el marcador. Ningún proceso corrige ni borra datos automáticamente.

## 6. Página, pestañas y modal de detalle

### 6.1. Estructura de `pedidos.html`

1. `data-pagina="pedidos"` y `protegerPagina()` incluye `"pedidos"` en la lista de páginas protegidas.
2. Cabecera con la misma navegación que el resto y el enlace **Pedidos y Ventas** marcado como activo.
3. `<main>` con título, descripción breve y una región `aria-live` para avisos.
4. `div` con `role="tablist"` y dos botones `role="tab"`:
   - **Pedidos**: pedidos donde la sesión es compradora.
   - **Ventas**: pedidos donde la sesión es vendedora.
5. Dos paneles `role="tabpanel"` con `aria-labelledby`, `hidden` en el inactivo y listas independientes.
6. Estado vacío por panel cuando no hay resultados.
7. Contenedor vacío para el modal de detalle.

### 6.2. Pestañas accesibles

- Sólo la pestaña activa tiene `tabindex="0"`; la otra, `tabindex="-1"`.
- `aria-selected` refleja la pestaña activa y `aria-controls` apunta a su panel.
- Flecha izquierda y derecha cambian de pestaña; Home va a **Pedidos** y End a **Ventas**.
- Al cambiar de pestaña se mueve el foco al botón correspondiente y se muestra el panel correcto.
- Al abrir y cerrar el modal se conserva la pestaña activa.

### 6.3. Listados

Cada tarjeta o fila de pedido muestra:

- Imagen histórica del producto; si falta, un marcador visual sin romper la fila.
- Nombre del producto y categoría histórica.
- Fecha de compra formateada.
- Cantidad comprada.
- Importe total formateado.
- Estado con texto e insignia, no sólo color.
- Nombre visible de la otra parte.
- Botón **Ver detalle**.

No se muestra el código en ningún listado. Los pedidos `Entregado` y `Cancelado` siguen apareciendo. No hay filtros, búsqueda ni paginación.

### 6.4. Modal de detalle

- `role="dialog"`, `aria-modal="true"` y `aria-labelledby` con el título del pedido.
- Se abre sobre la misma página, sin cambiar la URL.
- Muestra la copia histórica, cantidad, precio unitario, total, fecha, estado y nombre de la otra parte.
- El comprador ve el código en el detalle, también en estados terminales.
- El vendedor no ve el código; en `Pendiente` dispone del formulario de entrega.
- En `Pendiente`, comprador y vendedor ven **Cancelar pedido** con confirmación nativa (`window.confirm`).
- En `Entregado`, se muestra la fecha de entrega y no hay validación ni cancelación.
- En `Cancelado`, se muestra la fecha, quién canceló y si se devolvió stock; no hay nuevas acciones.
- Si el producto ya no existe, se usa la copia histórica.
- El chat está cerrado por defecto y se despliega con un botón; no se abre automáticamente.
- Al abrir, el foco va al título o al primer control focusable. Se mantiene el foco dentro, Escape cierra y al cerrar el foco vuelve al botón **Ver detalle** que lo abrió.
- Los errores de validación, la cancelación y el cierre del chat se anuncian en una región `aria-live`.

### 6.5. Cambios del modal de producto

- El botón **Comprar** de la tarjeta deja de comprar: abre `abrirModalProducto()`.
- Si la sesión es la vendedora, la tarjeta muestra **Tu producto** deshabilitado.
- Si no hay stock, el botón de compra queda deshabilitado como **Agotado**.
- El selector de cantidad existe sólo en el modal de producto, con etiqueta **Cantidad**, valor inicial 1, mínimo 1 y máximo el stock.
- **Comprar ahora** valida la cantidad y llama a `comprarProducto(productId, quantity, ...)`.
- Si el producto es propio, el modal muestra un aviso y no pinta selector ni **Comprar ahora**.
- Si el producto está agotado, el bloque de compra se deshabilita y el detalle, los comentarios y el resto del modal siguen disponibles.
- El botón se deshabilita desde el primer clic y se muestra el error en el propio modal; no se cierra como si la compra hubiera funcionado si falla.

## 7. Chat

1. Cada pedido tiene una conversación independiente en `marketplace_mensajes`, unida por `orderId`.
2. El historial se lee al desplegar el chat; el botón alterna **Abrir chat** y **Ocultar chat** con `aria-expanded`.
3. Mientras el pedido está `Pendiente`, comprador y vendedor ven el historial y un formulario con etiqueta, `textarea`, ayuda de 500 caracteres y mensaje de error.
4. Al enviar: recorte de extremos, rechazo de vacío, rechazo de más de 500 puntos de código, relectura del pedido y de los mensajes, comprobación de que sigue `Pendiente`, guardado y re-render.
5. El botón de envío se deshabilita desde la primera activación hasta que termina la operación. Si falla el guardado, el mensaje no se muestra como enviado.
6. Cada mensaje muestra el nombre congelado del autor, el texto como `textContent` y la fecha formateada.
7. Los mensajes se ordenan por fecha ascendente y, con empate, por `id` ascendente.
8. En `Entregado` o `Cancelado`, el historial sigue visible en sólo lectura, con un aviso que explica que el pedido ya terminó; no se guarda un campo de chat cerrado.
9. No hay edición, borrado, moderación, adjuntos ni envío a servicios externos.
10. Si el pedido no es visible, no existe o es ilegible, no se pintan sus mensajes ni el formulario.

## 8. Decisiones técnicas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| Guardar pedidos en `marketplace_pedidos` y mensajes en `marketplace_mensajes`. | Son las dos claves autorizadas expresamente por la spec aprobada. | Reutilizar productos o crear una tercera clave; se descarta por violar la autorización. |
| Enmendar `docs/constitution.md` punto 5 al implementar. | Deja constancia formal de la excepción aprobada. | No tocar la constitución; se descarta porque dejaría la norma y la práctica en contradicción. |
| Una sola página con dos pestañas y detalle en modal. | Es el requisito explícito y evita URLs y páginas extra. | Dos páginas o página independiente de detalle; se descartan por la spec. |
| Pedido con copia histórica completa. | Conserva el estado del momento de la compra aunque el producto o los usuarios cambien. | Leer producto y usuarios en cada vista; se descarta porque rompe RF-9 y la trazabilidad. |
| Guardar `status` como texto visible en español. | Evita una tabla de traducción y mantiene coherencia con la spec y la interfaz. | Guardar `"pending"`, `"delivered"`, `"cancelled"`; se descarta por duplicar vocabulario sin necesidad. |
| Código aleatorio con reintentos y barrido determinista final. | Mantiene el código impredecible y garantiza encontrar un hueco si existe. | Secuencial desde `00000`; se descarta porque revela el volumen de pedidos. UUID o cadena alfanumérica; se descarta porque la spec exige 5 dígitos. |
| Código como cadena, no como número. | Conserva ceros iniciales al mostrar y validar. | `Number`; se descarta porque perdería `00042`. |
| Diario de reconciliación dentro de `marketplace_pedidos`. | Permite avisar al recargar sin una tercera clave y sin corregir automáticamente. | Guardar sólo en memoria; se descarta porque se pierde al recargar. Crear una tercera clave; se descarta por no estar autorizada. |
| Reutilizar `validateCommentText()` para el chat. | Ya aplica recorte y conteo por puntos de código; evita duplicar reglas. | Una validación nueva; se descarta por riesgo de divergencia. |
| Deduplicar por deshabilitado del botón y bandera en la interfaz. | Es suficiente para el doble clic local y no requiere una cola. | Bloqueo global o idempotencia persistida; se descartan por complejidad y por impedir dos compras intencionadas separadas. |
| Usar `window.confirm` para cancelar. | Es nativo, accesible y no añade un segundo modal con foco propio. | Modal de confirmación propio; se descarta por complejidad para esta versión. |
| Renderizar con `textContent`. | Evita interpretar HTML del chat o de los nombres. | `innerHTML`; se descarta por riesgo de inyección. |
| Cargar `pedidos.js` sólo en `pedidos.html`. | La lógica de página no se necesita en inicio ni en búsqueda. | Incluirlo en todas las páginas; se descarta por peso y acoplamiento. |
| Cargar `app.js` en `node:vm` para las pruebas. | No obliga a añadir `module.exports` ni código sólo para tests. | Exportar módulos o añadir un framework; se descarta por alterar producción o añadir dependencias. |
| Ordenar por ISO y desempatar por `id`. | Es determinista y no depende de la zona horaria. | Orden de inserción; se descarta por inestable tras recargar. |

## 9. Estrategia de tests con `node --test`

Comando principal:

```text
node --test tests/orders.test.js
```

También debe funcionar la ejecución completa:

```text
node --test
```

El archivo usa sólo módulos integrados de Node: `node:test`, `node:assert/strict`, `node:fs`, `node:path` y `node:vm`. No necesita `package.json`, instalación ni red.

Carga de `app.js`:

1. Leer el archivo como texto.
2. Crear un contexto de `node:vm` con `document`, `window`, `localStorage`, `Date`, `Intl`, temporizadores y consola simulados.
3. Configurar `document.documentElement.dataset.pagina` con un valor no protegido para evitar redirecciones.
4. Ejecutar `app.js` y usar las funciones globales declaradas.
5. Reiniciar el almacenamiento entre pruebas.

Ampliaciones del almacenamiento simulado:

- `failWrites` global, como en `tests/comments.test.js`.
- `failKeys` o `failOnKey` para fallar sólo al guardar productos, pedidos o mensajes.
- `failAfterWrites` o contador de escrituras para simular el fallo del pedido después de haber guardado el producto.
- Semilla inicial de usuarios, productos, pedidos y mensajes.
- `random` determinista inyectado para los códigos.
- `now` fijo inyectado para fechas reproducibles.

Cobertura automatizada:

| Área | Casos | RF |
|---|---|---|
| Cantidad | 1, 3, stock completo, 0, negativo, decimal, `NaN`, mayor que stock, stock cambiado entre lecturas. | RF-1 |
| Compra | Un pedido por compra, importe total, descuento exacto, producto agotado, producto inexistente, sin sesión, autocompra y doble operación separada. | RF-1, RF-12 |
| Códigos | 5 dígitos, ceros iniciales, unicidad entre todos los pedidos, colisión con reintento, espacio agotado, código no regenerado y código visible sólo al comprador. | RF-3, RF-7, RF-10 |
| Estados | Nacimiento `Pendiente`, entrega con código correcto, código incorrecto, pedido ya terminal, fecha de entrega y transiciones rechazadas. | RF-2, RF-7 |
| Permisos | Comprador, vendedor, tercero y visitante en listado, detalle, código, entrega, cancelación y chat. | RF-5, RF-10, RF-13 |
| Cancelación | Comprador, vendedor, stock devuelto, producto eliminado, doble cancelación, pedido entregado y campos de cancelación. | RF-2, RF-8 |
| Chat | Persistencia, aislamiento por pedido, 500/501 puntos de código, vacío, sólo espacios, recorte, orden, nombres congelados, pedido cerrado y autor no participante. | RF-6, RF-10, RF-11 |
| Atomicidad | Fallo al guardar marcador, fallo al guardar producto, fallo al guardar pedido con reversión correcta, fallo de reversión, fallo al cancelar y fallo al guardar mensaje o entrega. | RF-11 |
| Huérfanos | Pedido con comprador o vendedor inexistente, producto eliminado, mensaje sin pedido, claves ausentes, valores que no son array y registros corruptos. | RF-11 |
| Aislamiento | Pedidos de dos compradores y dos vendedores no se mezclan; mensajes de dos pedidos no se mezclan. | RF-4, RF-6, RF-10 |
| Privacidad | No se guardan correos, contraseñas ni datos privados; no hay terceras claves. | RF-9, RF-10 |
| Fechas | Formato ISO, formato `es-ES` y desempate estable por `id`. | RF-4, RF-6 |

La interfaz, el foco, las pestañas y el responsive no se prueban en `node --test`; se verifican manualmente en navegador con `file://`.

Prueba manual mínima:

1. Abrir `index.html` sin sesión y comprobar la redirección; abrir `pedidos.html` sin sesión y comprobar que también redirige.
2. Iniciar sesión y verificar el enlace **Pedidos y Ventas** en inicio, búsqueda y publicación.
3. Pulsar **Comprar** en una tarjeta con stock y comprobar que abre el modal sin descontar stock.
4. Comprar 3 unidades con **Comprar ahora**; verificar un solo pedido, stock reducido en 3, total correcto y código de 5 dígitos.
5. Comprobar que la tarjeta del producto propio muestra **Tu producto** y que el modal no ofrece compra.
6. Abrir **Pedidos**, verificar orden descendente, datos, estado y que el código no aparece en la lista; abrir el detalle y verlo.
7. Abrir **Ventas**; verificar que el vendedor no ve el código.
8. Introducir un código incorrecto y después el correcto; comprobar error, reintento, entrega y fecha.
9. Cancelar un pedido pendiente desde comprador y desde vendedor; comprobar stock, leyenda y fecha.
10. Cancelar un pedido cuyo producto fue eliminado; comprobar que no se devuelve stock y se explica.
11. Abrir el chat, enviar mensajes, comprobar orden, nombres congelados y límite de 500; recargar y verificar persistencia.
12. Entregar o cancelar y comprobar que el chat queda visible en sólo lectura y no admite mensajes.
13. Simular un fallo de guardado y comprobar que no se presenta como éxito; si se puede, comprobar el aviso de reconciliación al recargar.
14. Ejecutar `sembrarDatos.html` y verificar que pedidos huérfanos y mensajes huérfanos se omiten sin romper la página.
15. Probar teclado en pestañas y modal, foco, Escape, etiquetas, errores anunciados y 320/375/escritorio sin scroll horizontal.
16. Revisar la consola sin errores y comprobar que sigue funcionando con `file://`.

## 10. Matriz de cobertura de requisitos

| RF | Lógica pura | Datos/estado | Interfaz | Verificación |
|---|---|---|---|---|
| RF-1 | `validatePurchaseQuantity`, `createProductSnapshot`, `createOrder` | `comprarProducto` | Tarjeta abre modal; selector y **Comprar ahora**; **Tu producto** | Tests de cantidad/compra y prueba manual |
| RF-2 | `createOrder`, `canDeliverOrder`, `canCancelOrder` | `entregarPedido`, `cancelarPedido` | Insignias, fechas de entrega/cancelación y acciones condicionadas | Tests de estados y prueba manual |
| RF-3 | `generateOrderCode`, `isValidOrderCode`, `isValidStoredOrder` | `comprarProducto` | Código sólo en detalle del comprador | Tests de códigos y prueba manual |
| RF-4 | `sortOrdersNewestFirst`, `filterOrdersForSession` | `obtenerPedidosComprador`, `obtenerPedidosVendedor` | Pestañas, listados, estados vacíos y orden | Tests de orden/aislamiento y prueba manual |
| RF-5 | `canViewOrder` | `obtenerPedidoVisible` | Modal de detalle, foco, código y acciones | Tests de permisos y prueba manual |
| RF-6 | `validateChatMessage`, `canSendChatMessage`, `sortMessagesOldestFirst` | `obtenerMensajes`, `enviarMensaje`, `obtenerMensajesPedido` | Chat desplegable, sólo lectura y nombres congelados | Tests de chat y prueba manual |
| RF-7 | `canDeliverOrder`, `isValidOrderCode` | `entregarPedido` | Formulario de código en Ventas | Tests de entrega y prueba manual |
| RF-8 | `canCancelOrder` | `cancelarPedido` | Cancelación con confirmación y leyenda | Tests de cancelación y prueba manual |
| RF-9 | `createProductSnapshot`, `createOrder`, `isValidStoredOrder` | Lectura de pedidos | Copia histórica en listado y detalle | Tests de contrato y prueba manual |
| RF-10 | `canViewOrder`, `canDeliverOrder`, `canCancelOrder`, `canSendChatMessage` | Filtros por sesión y participantes | Visibilidad por rol; sin correos ni contraseñas | Tests de permisos/privacidad y prueba manual |
| RF-11 | `isValidStoredOrder`, `isValidStoredMessage` | `obtener*`, `guardar*`, `detectarInconsistencias` | Avisos, errores y datos omitidos | Tests de atomicidad/huérfanos y prueba manual |
| RF-12 | Reutilización de `formatearPrecio` y funciones existentes | `comprarProducto` mantiene descuento de stock | Tarjetas, modal, búsqueda, publicación y comentarios intactos | Tests de regresión y prueba manual |
| RF-13 | Comprobaciones de sesión en permisos | `obtenerSesion` antes de cada operación | Redirección y avisos de sesión | Tests de sesión y prueba manual |

## 11. Riesgos y pendientes

- **Requiere aprobación:** el diario de reconciliación añade registros internos dentro de `marketplace_pedidos`, además de pedidos. Sin él no se puede avisar de forma fiable al recargar cuando falla la reversión sin crear una tercera clave. Si no se aprueba, la alternativa es avisar sólo en la sesión actual y asumir que el aviso se pierde al recargar.
- **Requiere aprobación:** enmendar `docs/constitution.md` punto 5 para autorizar `marketplace_pedidos` y `marketplace_mensajes`. Ya está aprobado en la spec, pero es un cambio documental fuera de `specs/`.
- **Riesgo aceptado por la spec:** intentos ilimitados de código. Un tercero con acceso a la interfaz del vendedor podría probar códigos sin bloqueo; no se añade límite.
- **Riesgo aceptado por la spec:** cada pedido guarda una copia de la imagen en `localStorage`, lo que aumenta el uso de cuota. Un fallo de cuota debe seguir el algoritmo de compra y no confirmar el pedido.
- **Riesgo de rendimiento:** listados y chat se renderizan completos, sin paginación. Con muchos registros pueden ralentizar la página; es una decisión de la spec.
- La compra atómica cambia la firma de `comprarProducto()`. Sus únicas llamadas actuales están en `app.js` (tarjeta y modal), pero debe revisarse cualquier uso futuro.
- La detección de huérfanos depende de que `marketplace_usuarios` sea legible. Si esa clave está corrupta o vacía, todos los pedidos se omiten; es coherente con RF-11 pero puede ocultar datos válidos.
- La navegación gana un tercer enlace; a 320-400 px puede necesitar compactación. Debe verificarse en `index.html`, `busqueda.html`, `registroProducto.html` y `pedidos.html`.
- No hay sincronización entre pestañas: dos operaciones simultáneas pueden competir. La relectura reduce el riesgo, pero no hay bloqueo distribuido.
- La app no tiene un lugar central para textos de error de pedidos; `pedidos.js` debe mantener un mapa de mensajes en español y `app.js` devolver códigos de error estables.
- El encabezado de la spec dice `Estado: borrador`. Se asume que la aprobación del usuario prevalece; conviene actualizarlo cuando se implemente.
