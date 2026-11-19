# Plan técnico: valoración de productos con estrellas integrada en los comentarios

## 0. Supuestos y límites

- La especificación de referencia es `specs/003-product-ratings/spec.md`, aprobada por el usuario. Este plan no implementa nada ni modifica código, HTML, CSS, pruebas, `docs/constitution.md`, `AGENTS.md` ni la spec 001.
- Se mantiene el stack: HTML, CSS y JavaScript clásico; sin dependencias, frameworks, módulos ES, build, servidor ni backend. Todo debe seguir funcionando con `file://`.
- La lógica de datos, validación, permisos, agregados y estado vive en `app.js`. La interfaz de Pedidos/Ventas se implementa en `pedidos.js`, `pedidos.html` y `pedidos.css`; el hilo integrado se renderiza en `comments-ui.js`.
- Se autoriza una única clave nueva: `marketplace_valoraciones`. Las cinco claves existentes conservan su formato. No se crea ninguna otra clave.
- La enmienda de `docs/constitution.md` (puntos 5 y 6) y de `AGENTS.md` es la primera tarea de implementación y debe completarse antes de crear o usar `marketplace_valoraciones`.
- Los identificadores nuevos del código se escriben en español (D-17), coherentes con `AGENTS.md` y el código actual. La interfaz y la documentación siguen en español.
- Las fechas se guardan en ISO 8601 y se muestran con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.
- No se añade una interfaz ni una función de eliminación de productos. La cascada de valoraciones al eliminar un producto queda como requisito latente, sin disparador actual.
- El único borrado físico de valoraciones ejecutable en esta entrega es `sembrarDatos.html`.
- Los tests se ejecutan con `node --test`, sin `package.json` ni dependencias. Se carga `app.js` mediante `node:vm`, como en `tests/orders.test.js` y `tests/comments.test.js`.
- Queda fuera de alcance la sincronización en vivo entre pestañas, el cifrado de `localStorage` y la confidencialidad frente a la consola del navegador.

## 1. Archivos que se crean o modifican

| Archivo | Acción | Responsabilidad | RF principal |
|---|---|---|---|
| `docs/constitution.md` | Modificar en T1 | Punto 5: autorizar `marketplace_valoraciones` como sexta clave y única excepción nueva. Punto 6: armonizar “código en inglés” con los identificadores en español de `AGENTS.md`. | Proceso, RF-10, RF-12 |
| `AGENTS.md` | Modificar en T1 | Documentar la sexta clave, el flujo de valoraciones, el borrado previo en `sembrarDatos.html` y los comandos de verificación. | Proceso, RF-10 |
| `app.js` | Modificar | `CLAVES.valoraciones`, validación pura, permisos, persistencia robusta, envío atómico, agregados, hilo integrado, resumen en tarjeta, media sobre imagen, recordatorios y contador de navegación. | RF-1 a RF-14 |
| `comments-ui.js` | Modificar | Título dinámico del hilo, desglose antes de la lista, render de valoraciones anónimas y orden integrado de raíces/respuestas. | RF-7, RF-8, RF-13, RF-14 |
| `pedidos.js` | Modificar | Distintivo “Sin valorar” en la lista, formulario de valoración en el detalle del comprador, valoración en modo lectura, estados no valorables y actualización del contador. | RF-1 a RF-5, RF-9, RF-11, RF-12, RF-13 |
| `pedidos.html` | Revisar; modificar sólo si hace falta | Contenedores o regiones accesibles para el formulario, el aviso y la confirmación si no se crean dinámicamente. | RF-9, RF-13 |
| `pedidos.css` | Modificar | Estilos del formulario, estrellas, valoración en lectura, distintivo, anuncios y adaptación desde 320 px. | RF-13 |
| `index.css` | Modificar | Resumen de valoración en tarjeta, media sobre la imagen del modal, contador de navegación, entrada anónima del hilo y desglose. | RF-7, RF-8, RF-9, RF-13 |
| `sembrarDatos.html` | Modificar | Borrar `marketplace_valoraciones` primero; si falla, no reemplazar usuarios/productos ni limpiar sesión. | RF-10, RF-14 |
| `specs/001-comments-section-for-product/spec.md` | Modificar en T9 | Registrar que el hilo integrado ordena raíces de más reciente a más antiguo y respuestas cronológicas. | RF-8, RF-14 |
| `tests/ratings.test.js` | Crear | Pruebas puras, persistencia, permisos, agregados, hilo, recordatorios, carreras y fallos. | RF-1 a RF-14 |
| `tests/seed.test.js` | Crear | Pruebas del orden y del fallo de borrado de valoraciones en `sembrarDatos.html`. | RF-10, RF-14 |
| `tests/comments.test.js` | Modificar | Añadir cobertura del hilo integrado y del nuevo orden sin romper las pruebas existentes de comentarios. | RF-8, RF-14 |
| `MEMORY.md` | Modificar al terminar | Estado, decisiones, riesgos, resultados de pruebas y verificación manual. | Proceso |

No se modifican ahora `specs/003-product-ratings/spec.md`, `datosPrueba.js`, `usuariosPrueba.txt`, `index.js`, `busqueda.js` ni `registroProducto.js`, salvo que una revisión de implementación demuestre que un archivo existente necesita un ajuste mínimo de compatibilidad.

## 2. Contrato de datos

### 2.1. Clave

| Clave | Contenido |
|---|---|
| `marketplace_valoraciones` | Lista de registros de valoración. |

La clave se lee como lista vacía si no existe, no es un array o no se puede leer. Los registros inválidos, huérfanos o duplicados se conservan en almacenamiento y se omiten lógicamente en lectura. No se corrigen ni se borran automáticamente.

### 2.2. Registro de valoración

Cada registro tiene esta forma:

- `id`: texto único de la valoración.
- `pedidoId`: texto del pedido valorado; único entre las valoraciones válidas.
- `productoId`: texto del producto tomado de la copia histórica del pedido.
- `compradorId`: texto del comprador del pedido; se usa para permisos e integridad y no se renderiza.
- `estrellas`: entero 1, 2, 3, 4 o 5.
- `comentario`: texto recortado de hasta 500 puntos de código, o ausente/null. Un texto de sólo espacios equivale a ausente.
- `fecha`: texto ISO 8601 parseable.

No se guarda `compradorNombre`, `vendedorNombre`, correo, contraseña ni ningún dato visible de autoría. El estado del pedido no se copia en la valoración: se deriva del pedido al leer.

Reglas del contrato:

- La valoración no modifica el producto, el pedido, el stock, el precio, el código de entrega, los mensajes ni los comentarios.
- El `productoId` se toma de `pedido.product.id`, no de un dato introducido por la interfaz.
- El `compradorId` se toma de la sesión y debe coincidir con `pedido.buyerId`.
- `id` y `fecha` se generan en el envío; en tests se pueden inyectar con `options.id` y `options.now`.
- El comentario se guarda como texto plano y se renderiza con `textContent`.
- La valoración es inmutable: no se ofrecen acciones de edición ni borrado.

### 2.3. Validez global

Una valoración es válida para todos los espectadores sólo si cumple todo lo siguiente:

1. Pasa la validación estructural de campos, tipos, estrellas, comentario y fecha.
2. Su `pedidoId` corresponde a un pedido que pasa `isValidStoredOrder()`.
3. El pedido está en estado `Entregado`.
4. `valoracion.productoId === pedido.product.id`.
5. `valoracion.compradorId === pedido.buyerId`.
6. Existen el comprador y el vendedor del pedido en `marketplace_usuarios`.
7. Existe un producto actual con `id === valoracion.productoId` y `vendedorId === pedido.sellerId`.
8. No es un duplicado descartado por la regla determinista.

La validez no depende del espectador. La media, el recuento, el desglose y el hilo usan exclusivamente valoraciones válidas.

### 2.4. Descartado lógico de duplicados

Agrupar por `pedidoId` y conservar una sola valoración por grupo:

1. La de `fecha` más antigua.
2. Si hay empate de fecha, la de `id` menor comparado como texto.

Las demás se omiten de media, recuento, desglose, hilo y formulario, pero no se borran de `localStorage`.

## 3. Funciones puras de lógica

Todas reciben datos y devuelven valores nuevos. No leen `localStorage`, no consultan el DOM y no muestran mensajes.

| Función | Responsabilidad | RF |
|---|---|---|
| `validarEstrellas(valor)` | Aceptar sólo números enteros de 1 a 5. Rechazar 0, 6, negativos, decimales, cadenas, `null`, `NaN`, objetos y selección vacía. Devuelve `{ ok, value }` o `{ ok: false, reason: "invalid_stars" }`. | RF-2 |
| `normalizarComentarioValoracion(comentario)` | Aceptar ausencia (`null`/`undefined`), recortar extremos, tratar sólo espacios como ausente y contar puntos de código con `Array.from`. 500 se acepta; 501 se rechaza. Devuelve `{ ok, value }` o `{ ok: false, reason }`. | RF-3 |
| `crearValoracion(campos)` | Construir el registro con `id`, `pedidoId`, `productoId`, `compradorId`, `estrellas`, `comentario` opcional y `fecha`. No incluye datos privados ni de autoría. | RF-3, RF-4 |
| `esValoracionAlmacenadaValida(valoracion)` | Validar forma, campos obligatorios, tipos, estrellas, comentario y fecha parseable. Rechazar `correo`, `contrasena` y `compradorNombre` si aparecen. No resuelve pedido ni producto. | RF-11 |
| `seleccionarValoracionesUnicas(valoraciones)` | Filtrar primero las estructuralmente válidas y aplicar el descarte determinista por `pedidoId` (fecha más antigua y, en empate, id menor). No muta la lista. | RF-4, RF-11 |
| `resolverValoracionesValidas(valoraciones, pedidos, productos, usuarios)` | Aplicar validez global: pedido existente, `Entregado`, producto histórico coincidente, comprador coincidente, participantes existentes y producto actual existente. Devuelve sólo las válidas y deduplicadas. | RF-1, RF-6, RF-11 |
| `puedeValorarPedido(pedido, producto, sesion, valoracionesValidas)` | Devolver `{ ok, reason }` con motivos estables: `no_session`, `order_not_found`, `invalid_order`, `forbidden`, `invalid_state`, `product_not_found`, `already_rated`. Exigir comprador, estado `Entregado`, producto existente y ausencia de valoración válida. | RF-1, RF-4, RF-6, RF-12 |
| `obtenerEstadoValoracionPedido(pedido, producto, sesion, valoracionesValidas)` | Derivar un estado de presentación: `sin_valorar`, `valorada`, `pendiente`, `cancelado`, `producto_eliminado`, `no_comprador`, `no_valorable`. | RF-1, RF-7, RF-9 |
| `calcularResumenValoraciones(valoraciones, productoId)` | Devolver `{ hay, media, recuento, desglose }` usando sólo valoraciones válidas del producto. Si no hay, `hay: false` y sin media. | RF-7 |
| `redondearMediaHalfUp(media)` | Redondear a un decimal con half-up: 4,25 → 4,3; 4,24 → 4,2. | RF-7 |
| `formatearMedia(media)` | Devolver un decimal con coma española: `"4,5"`, `"5,0"`. | RF-7 |
| `formatearRecuentoValoraciones(recuento)` | Devolver `"1 valoración"` o `"N valoraciones"`. | RF-7 |
| `formatearResumenValoraciones(resumen)` | Devolver `"4,5 de 5 estrellas · 12 valoraciones"` o `null` si no hay valoraciones. | RF-7 |
| `textoAccesibleValoraciones(resumen)` | Devolver `"Media: 4,5 de 5 estrellas. 12 valoraciones."` para la alternativa textual. | RF-7, RF-13 |
| `formatearDesgloseValoraciones(desglose)` | Producir líneas `"5 estrellas: 5 valoraciones"` para cada nota de 5 a 1. | RF-7, RF-13 |
| `formatearEtiquetaEstrellas(estrellas)` | Devolver `"4 de 5 estrellas"` y etiquetas individuales `"1 estrella"` a `"5 estrellas"`. | RF-2, RF-13 |
| `formatearTextoContadorValoraciones(cantidad)` | Devolver `"1 pedido pendiente de valorar"` o `"N pedidos pendientes de valorar"`. | RF-9, RF-13 |
| `contarPendientesValoracion(pedidos, productos, valoraciones, sesion)` | Contar sólo compras del comprador autenticado, `Entregado`, con producto existente y sin valoración válida. No contar Pendiente, Cancelado, producto eliminado ni pedidos de otros. | RF-9 |
| `esPedidoPendienteDeValorar(pedido, productos, valoraciones, sesion)` | Predicado para el distintivo “Sin valorar” del listado y del detalle. | RF-9 |
| `obtenerTituloHilo(recuentoComentarios, recuentoValoraciones)` | Devolver `"Valoraciones"`, `"Comentarios"` o `"Comentarios y valoraciones"`; sin contenido (0 y 0) devuelve `"Comentarios y valoraciones"`. | RF-8 |
| `construirHiloProducto(comentarios, valoraciones, productoId)` | Crear raíces y respuestas de dos niveles. Raíces: comentarios principales y valoraciones, ordenadas por fecha descendente y, en empate, `id` ascendente. Respuestas: sólo de comentarios principales, ordenadas por fecha ascendente y, en empate, `id` ascendente. Las valoraciones nunca son respuestas. | RF-8 |

## 4. Funciones de datos y estado

Viven en `app.js` y son las únicas que acceden a `localStorage` para valoraciones.

| Función | Responsabilidad | RF |
|---|---|---|
| `obtenerValoracionesCrudas()` | Leer `marketplace_valoraciones` como array; devolver `[]` si falta, no es array o falla la lectura. Conserva registros inválidos. | RF-10, RF-11 |
| `guardarValoraciones(valoraciones)` | Escribir la lista completa en una sola llamada a `setItem`. Devolver `{ ok: true }` o `{ ok: false, reason: "storage_full" \| "save_failed" }`. | RF-10, RF-11 |
| `obtenerValoracionesValidas()` | Leer valoraciones, pedidos, productos y usuarios; devolver el resultado de `resolverValoracionesValidas()`. | RF-1, RF-7, RF-11 |
| `obtenerValoracionDePedido(pedidoId, valoracionesValidas)` | Devolver la única valoración válida del pedido o `null`. | RF-4, RF-7 |
| `enviarValoracion(pedidoId, estrellas, comentario, sesion, opciones)` | Releer sesión, pedido, producto, usuarios y valoraciones; validar; comprobar duplicado; releer inmediatamente antes de guardar; comprobar duplicado otra vez; añadir a la lista fresca y escribir una sola vez. Devolver motivos estables y no confirmar éxito si falla el guardado. | RF-1 a RF-6, RF-10 a RF-12 |
| `obtenerHiloProducto(productoId)` | Leer el producto, sus comentarios y las valoraciones válidas; devolver `{ ok, product, comments, valoraciones, raices, titulo, resumen }` o un error de producto/comentarios. | RF-7, RF-8, RF-11 |
| `actualizarContadorValoraciones()` | Calcular el contador del comprador y actualizar el enlace “Pedidos y Ventas” de la navegación. Se invoca al cargar cada página y después de valorar. | RF-9 |

### 4.1. Algoritmo de `enviarValoracion`

```text
FUNCIÓN enviarValoracion(pedidoId, estrellas, comentario, sesion, opciones):
  activeSession = getActiveOperationSession(sesion)
  SI no hay activeSession: DEVOLVER no_session

  validaciónEstrellas = validarEstrellas(estrellas)
  SI falla: DEVOLVER invalid_stars
  validaciónComentario = normalizarComentarioValoracion(comentario)
  SI falla: DEVOLVER invalid_comment

  // Primera lectura y validación de negocio
  pedidos = obtenerPedidos()
  productos = obtenerProductos()
  usuarios = obtenerUsuarios()
  crudas = obtenerValoracionesCrudas()
  válidas = resolverValoracionesValidas(crudas, pedidos, productos, usuarios)

  pedido = buscar pedidoId en pedidos
  SI no existe o no es válido: DEVOLVER order_not_found / invalid_order
  SI pedido.buyerId != activeSession.id: DEVOLVER forbidden
  SI pedido.status != "Entregado": DEVOLVER invalid_state

  producto = buscar pedido.product.id en productos
  SI no existe o no coincide el vendedor: DEVOLVER product_not_found

  SI existe valoración válida para pedidoId: DEVOLVER already_rated

  // Relectura inmediatamente antes de guardar
  pedidos = obtenerPedidos()
  productos = obtenerProductos()
  usuarios = obtenerUsuarios()
  crudas = obtenerValoracionesCrudas()
  válidas = resolverValoracionesValidas(crudas, pedidos, productos, usuarios)

  repetir las mismas comprobaciones de sesión, pedido, estado, comprador, producto y duplicado
  SI alguna falla: DEVOLVER el motivo correspondiente

  valoración = crearValoracion({
    id: opciones.id o crearId(),
    pedidoId,
    productoId: pedido.product.id,
    compradorId: activeSession.id,
    estrellas: validaciónEstrellas.value,
    comentario: validaciónComentario.value,
    fecha: resolvePurchaseDate(opciones)
  })

  // Una única escritura: no hay estado parcial posible en la clave
  SI NO guardarValoraciones(crudas.concat([valoración])):
      DEVOLVER save_failed / storage_full

  DEVOLVER ok con la valoración creada
```

Reglas asociadas:

- La escritura es de una sola clave y de una sola llamada. Si `setItem` falla, no hay valoración a medias.
- La lista que se escribe es la recién releída, no una copia antigua, para reducir la pérdida de valoraciones de otras pestañas.
- No hay compare-and-swap en `localStorage`; dos pestañas pueden competir. Si la carrera deja duplicados, la lectura aplica el descarte determinista de la sección 2.4.
- Un fallo de guardado mantiene el formulario disponible y no actualiza la media.
- La interfaz deshabilita el botón desde la primera activación; además, la relectura rechaza un segundo envío ya guardado.
- No se borran registros inválidos, huérfanos ni duplicados.

## 5. Agregados, formato y recordatorios

### 5.1. Media, recuento y desglose

- La media se calcula sólo con valoraciones válidas del producto.
- El redondeo es half-up a un decimal con `Math.round((media + Number.EPSILON) * 10) / 10`.
- El formato visible usa coma y siempre un decimal: `4,5`, `5,0`.
- El recuento se muestra sólo si hay al menos una valoración válida: `1 valoración` o `N valoraciones`.
- El desglose cuenta las notas 5, 4, 3, 2 y 1; se muestra sólo en el detalle del producto.
- Si no hay valoraciones válidas: no se muestra media, no se muestra “0 valoraciones”, no se muestra desglose y no se muestra un sustituto equivalente.

### 5.2. Contador de pendientes

- Se calcula con `obtenerPedidosComprador(session)`, productos actuales y valoraciones válidas.
- Cuenta sólo pedidos `Entregado` del comprador, con producto existente y sin valoración válida.
- Excluye Pendiente, Cancelado, pedidos de otros usuarios y pedidos cuyo producto fue eliminado.
- Si el comprador o el vendedor ya no existen, el pedido se omite y no cuenta.
- Texto accesible completo, no sólo el número: `"3 pedidos pendientes de valorar"` o `"1 pedido pendiente de valorar"`.
- Se oculta cuando el número es cero.

## 6. Interfaz

### 6.1. Tarjeta de producto

- En `crearTarjetaProducto()` se calcula o recibe el resumen de valoraciones del producto.
- Si hay al menos una valoración válida, se añade un bloque `tarjeta-valoracion` con el texto visible `"4,5 de 5 estrellas · 12 valoraciones"` y una alternativa textual accesible completa.
- La tarjeta no muestra desglose ni formulario.
- Si no hay valoraciones, no se añade ningún nodo de media ni texto sustituto.
- El orden del catálogo por vistas no cambia.

### 6.2. Modal del producto

- La imagen se envuelve en un contenedor `modal-media` con posición relativa.
- Si hay valoraciones, se añade en la esquina inferior derecha un distintivo `modal-media-valoracion` con la media y el recuento. Debe tener texto visible suficiente (no sólo iconos), contraste mínimo 4.5:1, borde/fondo sólido y una alternativa textual completa.
- Si no hay valoraciones, el distintivo no se crea.
- El formulario de valoración no aparece en el modal ni en el hilo.

### 6.3. Hilo integrado

- `renderCommentsSection()` deja de construir el hilo sólo con `buildCommentMap()` y usa `obtenerHiloProducto(productId)`.
- El título es dinámico: `"Valoraciones"`, `"Comentarios"` o `"Comentarios y valoraciones"`. Si no hay ni comentarios ni valoraciones válidas, el título es `"Comentarios y valoraciones"` junto al estado vacío.
- Orden visual: cabecera/título, aviso, formulario de comentario existente, **desglose 5/4/3/2/1** y lista de entradas. El desglose queda justo antes de la primera entrada del hilo y fuera de la imagen.
- Si no hay valoraciones válidas, el desglose no se crea.
- Las raíces se pintan de más reciente a más antiguo; las respuestas de cada comentario principal se pintan de más antiguo a más reciente.
- Cada valoración se pinta como `article` raíz con:
  - etiqueta `"Valoración anónima"`;
  - estrellas visuales decorativas con `aria-hidden`;
  - texto accesible `"4 de 5 estrellas"`;
  - comentario opcional como texto plano;
  - `<time datetime="...">` con fecha en español;
  - ninguna acción de responder, editar, eliminar o moderar.
- Los comentarios conservan autor, etiqueta “Vendedor”, fecha, texto, respuestas y acciones existentes.
- El estado vacío se mantiene cuando no hay ni comentarios ni valoraciones.
- `buildCommentMap()` y `sortComments()` pueden conservarse para respuestas y compatibilidad; el nuevo orden de raíces se implementa en `construirHiloProducto()` para no invertir por accidente las respuestas.

### 6.4. Detalle del pedido: comprador

En `openOrderDetail()` / `render()` de `pedidos.js` se añade una sección de valoración sólo cuando la sesión es el comprador del pedido. El vendedor y los terceros no ven la sección.

Estados:

| Estado del pedido / producto | Interfaz |
|---|---|
| `Pendiente` | Aviso “Podrás valorar este producto cuando el pedido se entregue.” Sin formulario. |
| `Cancelado` | Aviso “Este pedido no se puede valorar porque fue cancelado.” Sin formulario. |
| `Entregado`, producto inexistente | Aviso “No se puede valorar porque el producto ya no está disponible.” Sin formulario. |
| `Entregado`, producto existente, sin valoración | Aviso `"Sin valorar"` + formulario. |
| `Entregado`, con valoración válida | Valoración en modo lectura, sin formulario ni acciones. |

Formulario:

- `fieldset` con `legend` `"Tu calificación"`.
- Cinco `input type="radio"` nativos con el mismo `name`, valores 1 a 5 y etiquetas `"1 estrella"` a `"5 estrellas"`. Sin preselección.
- Estrellas visuales decorativas con `aria-hidden="true"`; el nombre accesible procede de la etiqueta textual.
- Texto de valor seleccionado en una región `aria-live="polite"`, por ejemplo `"4 de 5 estrellas"`.
- `textarea` con etiqueta `"Comentario (opcional)"`, ayuda de máximo 500 caracteres y validación por puntos de código. No se usa `maxlength` como única garantía.
- Error en `role="alert"`/`aria-live="assertive"`, asociado al campo con `aria-describedby`.
- Botón `"Enviar valoración"` deshabilitado desde la primera activación hasta que termine la operación. Si falla, se vuelve a habilitar y se muestra el error.
- Al guardar correctamente: actualizar el contador de navegación, repintar la lista de pedidos, sustituir el formulario por la valoración en modo lectura, anunciar `"Valoración enviada: 4 de 5 estrellas"` con `aria-live="polite"` y mover el foco al resumen o confirmación.
- Si la sesión se pierde, no se aplica la valoración y se redirige a `inicioSesion.html`.
- La valoración en modo lectura muestra estrellas, texto accesible, comentario si existe y fecha con `<time>`, sin nombre del comprador ni identificador.

### 6.5. Detalle del pedido: vendedor y terceros

- No se muestra formulario, valoración ni indicación de si el comprador valoró.
- El vendedor conserva el resto del detalle de la venta, la entrega, la cancelación y el chat.
- El vendedor puede ver la media y el hilo público en el detalle del producto, pero no puede responder a una valoración.

### 6.6. Listado de Pedidos y navegación

- En `createOrderCard()` se añade el distintivo `"Sin valorar"` sólo si la sesión es el comprador, el pedido está `Entregado`, el producto existe y no hay valoración válida.
- El distintivo se muestra junto al estado, con texto (no sólo color).
- El detalle del mismo pedido muestra además el aviso de valoración; ambos recordatorios coexisten.
- `actualizarContadorValoraciones()` busca el enlace `a[href="pedidos.html"]` de la navegación autenticada y crea o actualiza un `span.nav-contador-valoraciones` con el número visible y `aria-label`/texto accesible completo. Si el contador es cero, se oculta o se elimina.
- Se invoca al cargar cada página desde `inicializarNavegacion()` y después de valorar desde `pedidos.js`.
- No se añaden filtros, orden por valoración, paginación ni notificaciones externas.

### 6.7. Accesibilidad y adaptabilidad

- Contraste mínimo 4.5:1 para texto normal, especialmente la media sobre la imagen y las estrellas.
- Foco visible de al menos 2 px en radios, botones, enlaces y textarea.
- El grupo de estrellas se recorre con Tab y se cambia con flechas/Espacio según el comportamiento nativo de los radios.
- Los iconos de estrella son decorativos y no duplican información para el lector de pantalla.
- Fechas con `<time datetime="ISO">` y formato español.
- Sin desbordamiento horizontal desde 320 px; el formulario, el desglose y las entradas del hilo se adaptan.
- Al cerrar el detalle, el foco vuelve al control que lo abrió, manteniendo el comportamiento actual de `pedidos.js`.

## 7. `sembrarDatos.html`

Secuencia obligatoria dentro del manejador del botón:

1. `localStorage.removeItem("marketplace_valoraciones")` **primero**, dentro del `try`.
2. Si ese borrado lanza una excepción:
   - mostrar un mensaje de error;
   - no escribir `marketplace_usuarios` ni `marketplace_productos`;
   - no eliminar `marketplace_sesion`;
   - no mostrar las acciones de éxito ni el estado de carga correcta.
3. Si el borrado funciona, continuar con la secuencia existente: guardar usuarios, guardar productos y eliminar la sesión.
4. No borrar `marketplace_pedidos` ni `marketplace_mensajes`.
5. Mantener el mensaje de éxito y el botón “Volver a cargar datos”.

La prueba de `sembrarDatos.html` verifica el orden de las operaciones y el comportamiento ante fallo, no sólo el texto del mensaje.

## 8. Enmienda documental previa (T1)

Antes de crear `marketplace_valoraciones`:

- `docs/constitution.md`, punto 5: autorizar expresamente `marketplace_valoraciones` como tercera excepción y sexta clave; mantener la prohibición de cualquier otra clave nueva y la inmutabilidad de las cinco existentes.
- `docs/constitution.md`, punto 6: armonizar “Código en inglés” con la decisión D-17; los identificadores nuevos se escriben en español, coherentes con `AGENTS.md`, la interfaz y la documentación.
- `AGENTS.md`: actualizar la lista de claves a seis, documentar que las valoraciones viven en `marketplace_valoraciones`, que sólo el comprador de un pedido `Entregado` valora, que son inmutables y anónimas en la interfaz, que `sembrarDatos.html` las borra primero y que la verificación sigue siendo `node --test` más flujo manual con `file://`.

T1 no crea la clave ni implementa lógica. Se verifica que la documentación queda coherente y que las 112 pruebas actuales siguen pasando.

## 9. Compatibilidad y actualización de la spec 001

- No se cambia el formato de `marketplace_usuarios`, `marketplace_sesion`, `marketplace_productos`, `marketplace_pedidos` ni `marketplace_mensajes`.
- La valoración no altera stock, precio, estado, código de entrega, chat ni comentarios.
- La compra, la entrega, la cancelación, el chat, la búsqueda, los filtros, la publicación y el cierre de sesión deben seguir funcionando.
- Los pedidos históricos sin valoración siguen visibles y son valorables si están `Entregado` y el producto existe.
- El producto agotado conserva sus valoraciones y sigue siendo valorable por compradores de pedidos entregados.
- Si un producto se elimina por una vía futura, sus valoraciones se eliminarán en la misma operación; hoy no se añade esa vía.
- La spec 001 conserva sus comentarios, acciones y etiqueta de vendedor. En T9 se actualiza su RF-5 para indicar que, en el hilo integrado, las raíces se ordenan de más reciente a más antiguo y las respuestas siguen cronológicas. No se edita la spec 001 en esta tarea de planificación.
- Las pruebas de comentarios existentes deben seguir pasando; se añaden pruebas del hilo integrado sin invertir las respuestas.

## 10. Decisiones técnicas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| Sexta clave `marketplace_valoraciones`. | Es la decisión aprobada D-1 y separa las valoraciones de pedidos y productos. | Guardar dentro del pedido, del producto o de mensajes; se descarta porque mezcla dominios, complica la cascada y altera formatos existentes. |
| Enmendar constitución y `AGENTS.md` antes de implementar. | Evita que la norma y la práctica estén en contradicción y cumple la condición de la spec. | Crear la clave primero y documentar después; se descarta por riesgo de incumplimiento. |
| Una sola escritura de la lista completa por valoración. | `localStorage` no ofrece transacciones; una sola clave y una sola llamada evitan estados parciales. | Escribir primero un marcador y luego la valoración; se descarta porque no aporta atomicidad y añade complejidad. |
| Releer antes de guardar y volver a comprobar duplicado. | Reduce carreras y evita dobles registros desde la misma pestaña. | Confiar sólo en el botón deshabilitado; se descarta porque no protege llamadas forzadas ni recargas. |
| Descartar duplicados lógicamente al leer. | No borra datos automáticamente y da un resultado determinista. | Borrar duplicados al detectarlos; se descarta por la inmutabilidad y por el riesgo de perder datos. |
| Mantener `sortComments()` para respuestas y crear `construirHiloProducto()` para raíces. | Evita invertir respuestas y permite cambiar sólo el orden de raíces del hilo integrado. | Invertir `sortComments()` globalmente; se descarta porque rompería respuestas y pruebas de la spec 001. |
| Desglose dentro de la sección de comentarios, justo antes de la lista. | Cumple D-10 y queda fuera de la imagen. | Desglose en la tarjeta o dentro de la imagen; se descarta por la spec. |
| Media sobre la imagen con texto visible y `aria-label` completo. | Cumple contraste y alternativa textual sin depender de iconos. | Sólo iconos o color; se descarta por accesibilidad. |
| Formulario con radios nativos en `fieldset`. | Teclado y lector de pantalla funcionan sin JavaScript adicional de navegación. | Estrellas clicables con `div`; se descarta por accesibilidad. |
| Contador calculado desde pedidos, productos y valoraciones válidas. | Coincide con la definición de “pendiente de valorar” y excluye huérfanos. | Guardar un contador persistido; se descarta porque se desincroniza y añade estado. |
| Render con `textContent`. | Evita interpretar HTML del comentario. | `innerHTML`; se descarta por inyección y por perder texto plano. |
| `tests/seed.test.js` con `node:vm` sobre el script inline. | Permite verificar el orden y el fallo sin añadir dependencias ni extraer lógica de producción. | Prueba sólo visual; se descarta porque no cubre el requisito de “borrar primero”. |
| Actualizar la spec 001 en T9. | La sustitución del orden es deliberada y debe quedar registrada. | Dejar la spec 001 contradictoria; se descarta por deuda documental. |

## 11. Estrategia de tests con `node --test`

Comandos:

```text
node --test tests/ratings.test.js
node --test tests/seed.test.js
node --test tests/comments.test.js
node --test tests/orders.test.js
node --test
```

No se añade `package.json`, framework ni instalación. Los archivos usan `node:test`, `node:assert/strict`, `node:fs`, `node:path` y `node:vm`.

### 11.1. Arnés de `tests/ratings.test.js`

Reutilizar el patrón de `tests/orders.test.js`:

- `createStorage()` con `failWrites`, `failKeys`, `failWriteAt`, `overrideRead`, contadores de lectura/escritura y `resetFailures()`.
- `loadApp()` con `document`, `window`, `localStorage`, `Date`, `Intl`, temporizadores, `Math`, `JSON`, etc.
- Semilla de usuarios, productos, pedidos, mensajes, comentarios y valoraciones.
- Inyección de `now` y `id` en `enviarValoracion` mediante `options`.
- `document.documentElement.dataset.pagina = "tests"` para evitar redirecciones.

### 11.2. Cobertura automatizada

| Área | Casos | RF |
|---|---|---|
| Estrellas | 1, 2, 3, 4, 5; 0, 6, negativos, decimales, cadenas, `null`, `NaN`, objeto y vacío. | RF-2 |
| Comentario | Ausente, `null`, vacío, sólo espacios, recorte, 500/501 puntos de código, texto plano, ausencia de HTML interpretado. | RF-3 |
| Contrato | Campos obligatorios, fecha parseable, id/pedido/producto/comprador, rechazo de correo/contraseña/nombre de comprador. | RF-3, RF-11 |
| Elegibilidad | Comprador de `Entregado`; rechazo de Pendiente, Cancelado, vendedor, tercero, pedido ajeno, producto eliminado, producto agotado, sesión ausente o perdida. | RF-1, RF-6, RF-12 |
| Unicidad | Segundo envío, doble clic, dos pedidos del mismo producto, relectura con valoración ya existente, carrera con duplicados y descarte determinista. | RF-4, RF-11 |
| Persistencia | Guardar/leer, recarga, clave ausente, clave no array, registro corrupto, huérfano de pedido/comprador/vendedor/producto, no crear otras claves. | RF-10, RF-11 |
| Fallos | `setItem` fallido, cuota llena, error tras relectura, formulario no confirmado, media sin actualizar. | RF-10, RF-11 |
| Agregados | Una y varias valoraciones, media exacta, half-up 4,25/4,24, coma, un decimal, recuento singular/plural, desglose 5/4/3/2/1, sin valoraciones oculta todo. | RF-7 |
| Hilo | Raíces descendentes, empate por id, respuestas ascendentes, mezcla comentarios/valoraciones, títulos, valoración no respondible, comentarios con acciones. | RF-8 |
| Recordatorios | Distintivo y aviso para el mismo pedido, contador en cero/uno/varios, singular/plural, exclusión de vendedor/terceros/Pendiente/Cancelado/producto eliminado/ya valorado. | RF-9 |
| Privacidad | No se renderiza nombre, correo ni id de comprador; no se envían datos externos; el vendedor no ve la valoración en Ventas. | RF-12 |
| Compatibilidad | Las pruebas de comentarios y pedidos siguen pasando; no se altera stock, estado, pedidos, mensajes ni comentarios al valorar. | RF-14 |

### 11.3. `tests/seed.test.js`

- Cargar `sembrarDatos.html`, extraer el script inline y ejecutarlo en `node:vm` con un DOM mínimo y `localStorage` simulado.
- Verificar que `removeItem("marketplace_valoraciones")` ocurre antes de escribir usuarios y productos y antes de eliminar la sesión.
- Verificar que, si `removeItem` de valoraciones falla, no se escriben usuarios ni productos, no se elimina la sesión, no se muestran acciones de éxito y se muestra un mensaje de error.
- Verificar que pedidos y mensajes no se tocan.

### 11.4. `tests/comments.test.js`

- Mantener las pruebas existentes de `sortComments`, `buildCommentMap`, creación, edición, borrado y permisos.
- Añadir pruebas de `construirHiloProducto()`: raíces de comentarios y valoraciones ordenadas de más reciente a más antiguo, respuestas cronológicas y títulos dinámicos.
- Ajustar sólo las expectativas que la spec 001 actualice en T9; no cambiar el orden interno de `buildCommentMap` sin necesidad.

### 11.5. Verificación manual con `file://`

1. Registro, inicio de sesión, compra y entrega de un pedido.
2. El comprador ve el formulario sólo en el detalle de un pedido `Entregado` con producto existente.
3. Calificar con 1, 2, 3, 4 y 5 estrellas; comprobar el valor guardado y el anuncio “N de 5 estrellas”.
4. Valorar sin comentario, con comentario y con 500/501 puntos de código; comprobar recorte y error.
5. Comprobar que Pendiente, Cancelado, vendedor, tercero y producto eliminado no ofrecen formulario.
6. Comprobar que un segundo envío no duplica y que dos pedidos del mismo producto permiten dos valoraciones.
7. Comprobar media, recuento y desglose en tarjeta y detalle; 4,25 → 4,3 y 4,24 → 4,2.
8. Comprobar la media sobre la imagen en la esquina inferior derecha, con contraste 4.5:1, y el desglose fuera de la imagen justo antes del hilo.
9. Comprobar que las valoraciones aparecen como raíces anónimas sin acciones y que los comentarios conservan las suyas.
10. Comprobar los tres recordatorios: “Sin valorar” en el listado, aviso en el detalle y contador en la navegación de inicio, búsqueda, publicación y Pedidos y Ventas.
11. Comprobar que los recordatorios desaparecen al valorar y que el contador disminuye al recargar.
12. Comprobar persistencia tras recargar y tras cerrar y volver a iniciar sesión.
13. Comprobar que un producto agotado conserva sus valoraciones.
14. Ejecutar `sembrarDatos.html`: no queda ninguna valoración, pedidos y mensajes siguen, y las vistas funcionan.
15. Simular fallo de cuota de `localStorage`: no se confirma la valoración y se informa.
16. Probar teclado y lector de pantalla: grupo de estrellas, error, confirmación, media, desglose, hilo y foco.
17. Probar a 320 px, 375 px y escritorio: sin scroll horizontal.
18. Revisar consola sin errores y confirmar que sólo existe `marketplace_valoraciones` como clave nueva.

## 12. Matriz de cobertura de requisitos

| RF | Lógica pura | Datos/estado | Interfaz | Verificación |
|---|---|---|---|---|
| RF-1 | `puedeValorarPedido`, `obtenerEstadoValoracionPedido` | `enviarValoracion` | Formulario sólo para comprador de `Entregado` con producto | Tests de elegibilidad y prueba manual |
| RF-2 | `validarEstrellas` | `enviarValoracion` | `fieldset` con radios 1–5 y texto del valor | Tests de estrellas y teclado manual |
| RF-3 | `normalizarComentarioValoracion`, `crearValoracion` | `enviarValoracion` | Textarea opcional, error y texto plano | Tests de 500/501 y prueba manual |
| RF-4 | `seleccionarValoracionesUnicas`, `puedeValorarPedido` | `enviarValoracion` con relectura | Botón deshabilitado y modo lectura tras enviar | Tests de doble envío/carrera |
| RF-5 | `puedeValorarPedido` | Inmutabilidad de la lista | Sin acciones sobre la valoración | Tests y prueba manual |
| RF-6 | `puedeValorarPedido` | `enviarValoracion` | Estados Pendiente/Cancelado/producto eliminado/agotado | Tests de retroactividad y producto |
| RF-7 | `calcularResumenValoraciones`, `redondearMediaHalfUp`, `formatearResumenValoraciones` | `obtenerValoracionesValidas` | Tarjeta, media sobre imagen, desglose y modo lectura | Tests de agregados y prueba manual |
| RF-8 | `construirHiloProducto`, `obtenerTituloHilo` | `obtenerHiloProducto` | `comments-ui.js` integrado | Tests de hilo y prueba manual |
| RF-9 | `contarPendientesValoracion`, `esPedidoPendienteDeValorar` | `actualizarContadorValoraciones` | Distintivo, aviso y contador de navegación | Tests de recordatorios y prueba manual |
| RF-10 | `esValoracionAlmacenadaValida` | `obtenerValoracionesCrudas`, `guardarValoraciones` | Mensajes de error y persistencia | Tests de persistencia y `sembrarDatos.html` |
| RF-11 | `resolverValoracionesValidas`, `seleccionarValoracionesUnicas` | `enviarValoracion`, `obtenerValoracionesValidas` | Omisión de huérfanas/corruptas | Tests de huérfanos, duplicados y fallos |
| RF-12 | `puedeValorarPedido` | `enviarValoracion` con `getActiveOperationSession` | Sin nombre ni id de comprador; vendedor sin formulario | Tests de privacidad y prueba manual |
| RF-13 | Formateadores accesibles | No aplica | `fieldset`, radios, `aria-live`, `<time>`, foco, contraste, 320 px | Prueba manual de teclado/lector y responsive |
| RF-14 | Compatibilidad de hilo y agregados | Claves existentes intactas | Resto del marketplace sin cambios | `node --test` y flujo manual completo |

## 13. Riesgos, límites y pendientes

- **Carreras entre pestañas:** `localStorage` no ofrece compare-and-swap. La relectura reduce la ventana, pero dos pestañas pueden competir. Se acepta el resultado determinista al leer y no se añade bloqueo distribuido.
- **Pérdida de una valoración por escritura completa:** si dos pestañas escriben listas basadas en lecturas distintas, la última puede reemplazar a la primera. Es coherente con “no hay sincronización en vivo”; los tests cubren duplicados y el descarte lógico, no una garantía transaccional inexistente.
- **Cuota de `localStorage`:** el fallo se informa y no se confirma la valoración. No se corrige ni se compacta automáticamente el almacenamiento.
- **Huérfanos:** se omiten en lectura y no se borran. Un `marketplace_usuarios` corrupto puede ocultar valoraciones válidas, igual que ocurre con pedidos.
- **Producto eliminado:** la cascada queda latente y sin disparador. No se añade una interfaz de eliminación de productos.
- **Hilo integrado:** el cambio de orden de raíces sustituye el de la spec 001 sólo para este hilo. Las respuestas no se invierten. La spec 001 y `tests/comments.test.js` se actualizan en T9.
- **Accesibilidad:** `node --test` no valida foco, contraste ni lector de pantalla; se verifica manualmente con `file://`.
- **Navegación:** el contador añade contenido al enlace “Pedidos y Ventas”; debe comprobarse que no desborda a 320 px y que mantiene el texto accesible.
- **Documentación:** la spec 003 conserva `Estado: borrador`; este plan no la modifica. La enmienda de constitución y `AGENTS.md` es obligatoria y previa a la clave.
