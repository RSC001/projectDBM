# 04. Analisis Evolutivo entre Versiones

## 1. Linea evolutiva del proyecto

El **Marketplace Estudiantil** se ha construido de manera incremental a traves de cinco etapas evolutivas claramente delimitadas: una **Version Base (v1.0)** y cuatro iteraciones gobernadas por especificaciones formales SDD (**Spec 001** a **Spec 004**). Cada version amplio las capacidades del sistema respetando la compatibilidad con el protocolo `file://`, la ausencia total de dependencias externas y la integridad de los datos persistidos en versiones anteriores.

```text
+---------------------------------------------------------------------------+
| v1.0 - Version Base                                                       |
| - 3 claves localStorage (usuarios, sesion, productos)                     |
| - Registro/Login, publicacion con JPEG 1000 px, catalogo, busqueda        |
| - Compra inmediata de 1 unidad desde la tarjeta sin registro de pedido    |
+---------------------------------------------------------------------------+
                                      |
                                      v
+---------------------------------------------------------------------------+
| v1.1 - Spec 001: Seccion de Comentarios por Producto                      |
| - Sin claves nuevas (campo opcional `comments` en `marketplace_productos`)|
| - Hilo de 1 nivel (principales + respuestas), etiqueta "Vendedor"         |
| - Edicion por autor, borrado en cascada y moderacion del vendedor         |
| - Suite `tests/comments.test.js` (33 pruebas iniciales)                   |
+---------------------------------------------------------------------------+
                                      |
                                      v
+---------------------------------------------------------------------------+
| v1.2 - Spec 002: Pedidos y Ventas, Entrega por Codigo y Chat              |
| - Enmienda constitucional: +2 claves (`pedidos`, `mensajes` -> total 5)   |
| - Compra desde modal con selector de cantidad y bloqueo de autocompra     |
| - Estados `Pendiente` / `Entregado` / `Cancelado` y codigo de 5 digitos   |
| - Diario de reconciliacion (`pending_purchase`, `pending_cancel`) y chat  |
| - Suite `tests/orders.test.js` (+79 pruebas -> 112 pruebas acumuladas)    |
+---------------------------------------------------------------------------+
                                      |
                                      v
+---------------------------------------------------------------------------+
| v1.3 - Spec 003: Valoraciones con Estrellas e Hilo Integrado              |
| - Enmienda constitucional: +1 clave (`valoraciones` -> total 6) e idioma  |
| - Valoracion anonima e inmutable 1..5 estrellas en pedidos `Entregado`    |
| - Media half-up en tarjeta y sobre imagen del modal + desglose 5..1       |
| - Hilo integrado (raices descendentes, respuestas ascendentes)            |
| - Recordatorios "Sin valorar", contador nav y borrado en sembrarDatos     |
| - Suites `ratings.test.js` y `seed.test.js` (205 pruebas acumuladas)      |
+---------------------------------------------------------------------------+
                                      |
                                      v
+---------------------------------------------------------------------------+
| v1.4 - Spec 004: Informacion y Evaluacion del Vendedor                    |
| - Sin claves nuevas (calculo derivado en memoria al cargar cada pagina)   |
| - Nombre del vendedor (`vendedorNombre` + fallback) y media de medias     |
| - Ocultacion de productos con vendedor inexistente (`seller_not_found`)   |
| - Fallback seguro `D-9` cuando `marketplace_usuarios` es ilegible         |
| - Suite `tests/seller.test.js` (+99 pruebas -> 304 pruebas acumuladas)    |
+---------------------------------------------------------------------------+
```

---

### 1.1. Version Base (v1.0): Catalogo y compraventa directa

- **Alcance funcional:**
  - Registro (`registroUsuario.html`) e inicio de sesion (`inicioSesion.html`) con proteccion sincrona en `<head>` (`protegerPagina`).
  - Publicacion de productos (`registroProducto.html`) con compresion automatica de imagenes en `<canvas>` a JPEG (`1000 px` de lado maximo, calidad `0.82`, entrada maxima de `10 MB`).
  - Catalogo de inicio (`index.html`) ordenado por numero de visitas descendentes y pagina de busqueda (`busqueda.html?q=`) con filtros combinables de categoria y rangos de precio.
  - Compra directa: pulsar **Comprar** en la tarjeta o en el modal descontaba 1 unidad del stock del producto inmediatamente.
- **Limitaciones que motivaron las siguientes versiones:**
  - No existia un canal para que los estudiantes resolvieran dudas sobre un producto antes de comprarlo.
  - La compra no dejaba ningun registro historico ni permitia comprar varias unidades de una vez, coordinar la entrega presencial ni cancelar la operacion.
  - Un vendedor podia pulsar por error el boton de compra de su propio anuncio.

---

### 1.2. Version 1.1 (Spec 001): Seccion de comentarios en el detalle del producto

- **Archivos creados o modificados:** creacion de `comments-ui.js` y `tests/comments.test.js`; modificacion de `app.js`, `index.html`, `busqueda.html` e `index.css`.
- **Evolucion del modelo de datos:**
  - Sin crear claves nuevas en `localStorage`, se anadio la propiedad opcional `comments` (array de objetos `{ id, parentId, authorId, authorName, text, createdAt }`) dentro de cada producto en `marketplace_productos`.
  - Los productos antiguos sin campo `comments` siguieron funcionando de forma transparente al interpretarse como lista vacia (`[]`).
- **Capacidades introducidas:**
  - Hilo de dos niveles en el modal de detalle: comentarios principales (`parentId: null`) y respuestas de un solo nivel (`parentId: <id_raiz>`), bloqueando respuestas a respuestas (`reply_to_reply`).
  - Identificacion automatica del autor del anuncio con la insignia `Vendedor` (`authorId === producto.vendedorId`).
  - Edicion inline restringida al autor del comentario (`canEditComment`) y eliminacion con confirmacion (`window.confirm`) permitida al autor y al vendedor del producto (`canDeleteComment`), con borrado en cascada de todas las respuestas al eliminar un comentario principal.
- **Pruebas:** introduccion del arnes con `node:test` y `node:vm` en `tests/comments.test.js` (33 pruebas en el cierre de la Spec 001).

---

### 1.3. Version 1.2 (Spec 002): Pedidos y Ventas con entrega por codigo, chat y cancelacion

- **Archivos creados o modificados:** creacion de `pedidos.html`, `pedidos.css`, `pedidos.js` y `tests/orders.test.js`; modificacion de `app.js`, `index.html`, `busqueda.html`, `registroProducto.html`, `index.css` y `docs/constitution.md`.
- **Cambio de paradigma en el flujo de compra:**
  - El boton **Comprar** de la tarjeta dejo de descontar stock directamente: paso a abrir el modal de detalle del producto.
  - La confirmacion de compra se traslado exclusivamente al boton **Comprar ahora** dentro del modal, acompanado de un selector numerico de cantidad (`1..stock`).
  - Se prohibio la autocompra (`self_purchase`): para el vendedor del producto, la tarjeta muestra el boton deshabilitado **Tu producto** y el modal muestra el aviso `"Este producto es tuyo; no puedes comprarlo."`.
- **Capacidades introducidas:**
  - **Maquina de estados del pedido:** todo pedido nace `Pendiente` con una copia historica inmutable del producto (`product`) y los nombres congelados de comprador y vendedor (`buyerName`, `sellerName`). Solo puede transicionar a `Entregado` o `Cancelado` (estados terminales).
  - **Entrega presencial por codigo de 5 digitos:** generacion de `deliveryCode` unico (`00000`–`99999`), visible solo para el comprador en el detalle de su pedido y validado por el vendedor en la pestana **Ventas** (`entregarPedido`).
  - **Cancelacion y diario de reconciliacion:** comprador y vendedor pueden cancelar un pedido `Pendiente` (`cancelarPedido`), devolviendo el stock si el producto sigue existiendo. Tanto la compra como la cancelacion utilizan marcadores internos (`pending_purchase`, `pending_cancel`) en `marketplace_pedidos` para revertir fallos intermedios o alertar al recargar (`detectarInconsistencias`).
  - **Chat por pedido:** conversacion persistente en `marketplace_mensajes` entre comprador y vendedor mientras el pedido esta `Pendiente`, que pasa automaticamente a modo de solo lectura al entregarse o cancelarse.
- **Pruebas:** se anadieron 79 pruebas en `tests/orders.test.js`, alcanzando **112 pruebas** en total.

---

### 1.4. Version 1.3 (Spec 003): Valoracion de productos con estrellas integrada en los comentarios

- **Archivos creados o modificados:** creacion de `tests/ratings.test.js` y `tests/seed.test.js`; modificacion de `docs/constitution.md`, `AGENTS.md`, `app.js`, `comments-ui.js`, `pedidos.js`, `pedidos.css`, `index.css`, `sembrarDatos.html`, `specs/001-comments-section-for-product/spec.md` y `tests/comments.test.js`.
- **Capacidades introducidas:**
  - **Sexta clave `marketplace_valoraciones`:** almacenamiento de valoraciones verificadas (`{ id, pedidoId, productoId, compradorId, estrellas, comentario, fecha }`) sin ningun dato de identidad visible del comprador (`compradorNombre`, `correo`, `contrasena` prohibidos).
  - **Elegibilidad estricta e inmutabilidad:** solo el comprador de un pedido `Entregado` cuyo producto siga existiendo puede enviar una unica valoracion de 1 a 5 estrellas con comentario opcional de hasta 500 puntos de codigo. Una vez enviada, no puede editarse, borrarse ni responderse.
  - **Visualizacion de agregados:** nota media redondeada `half-up` a un decimal con coma espanola (`"4,5 de 5 estrellas · 2 valoraciones"`) en la tarjeta y en un distintivo de alto contraste sobre la esquina inferior derecha de la imagen del modal, mas un desglose de 5 a 1 estrellas al inicio de la seccion de comentarios.
  - **Integracion en el hilo y cambio deliberado del orden de raices:** las valoraciones se integraron como entradas raiz anonimas (`"Valoración anónima"`) junto con los comentarios principales. El orden de las raices paso a ser **de mas reciente a mas antigua** (con desempate por `id` ascendente), manteniendo las respuestas de cada comentario principal en orden cronologico (de mas antigua a mas reciente). Esto motivo una actualizacion formal de `RF-5` en la Spec 001 y la ampliacion de `tests/comments.test.js` de 33 a 49 pruebas.
  - **Recordatorios y limpieza de semilla:** insignia `Sin valorar` en el listado de Pedidos, aviso en el detalle del pedido, contador accesible en el enlace `Pedidos y Ventas` de todas las paginas autenticadas (`actualizarContadorValoraciones`) y borrado transaccional previo de `marketplace_valoraciones` en `sembrarDatos.html`.
- **Pruebas:** se sumaron 74 pruebas en `tests/ratings.test.js`, 3 en `tests/seed.test.js` y 16 adicionales en `tests/comments.test.js`, alcanzando **205 pruebas** en total.

---

### 1.5. Version 1.4 (Spec 004): Informacion y evaluacion del vendedor en los productos

- **Archivos creados o modificados:** creacion de `tests/seller.test.js`; modificacion de `app.js`, `index.js`, `busqueda.js`, `pedidos.js`, `index.css`, `specs/003-product-ratings/spec.md`, `specs/003-product-ratings/tasks.md`, `AGENTS.md` y `MEMORY.md`.
- **Capacidades introducidas:**
  - **Nombre y evaluacion derivada del vendedor:** cada tarjeta y modal de producto muestra `"Vendedor: [nombre]"` (`vendedorNombre` congelado con fallback al usuario en `marketplace_usuarios`) y `"Evaluación del vendedor: X,Y de 5 estrellas (N productos valorados)"`, calculada en cada carga (sin persistirse en `localStorage`) como la media aritmetica no ponderada de las medias exactas sin redondear de los productos de ese vendedor que poseen al menos una valoracion valida.
  - **Ocultacion de productos con vendedor inexistente (`SP-9`):** cuando `marketplace_usuarios` es legible, los productos cuyo `vendedorId` no corresponde a ningun usuario registrado se ocultan del catalogo (`index.js`), de la busqueda (`busqueda.js`), del modal de detalle (`abrirModalProducto`, sin incrementar `vistas`) y de la lectura/escritura de comentarios (`seller_not_found`), conservandose intactos en `marketplace_productos` a traves de `obtenerProductos()`.
  - **Ampliacion de elegibilidad de valoracion:** un pedido `Entregado` cuyo vendedor ya no existe en `marketplace_usuarios` (siendo los usuarios legibles) deja de ser valorable (`reason: "seller_not_found"`, estado `"vendedor_inexistente"`) y muestra en el detalle del pedido el aviso `"No se puede valorar porque el producto ya no está disponible."`.
  - **Degradacion elegante ante usuarios ilegibles (`D-9`):** si `marketplace_usuarios` falta, contiene JSON corrupto o no es un array (`leerUsuariosLegibles().legibles === false`), el sistema emite un unico `console.warn` por carga, no oculta ningun producto, omite el bloque de vendedor y no bloquea operaciones por vendedor inexistente.
- **Pruebas:** se anadieron 99 pruebas en `tests/seller.test.js`, alcanzando las **304 pruebas** actuales.

---

## 2. Proceso de gobernanza y revisiones previas a cada actualizacion

Ninguna de las transiciones entre versiones se ejecuto como una modificacion ad-hoc sobre el codigo. Antes de escribir codigo en cada version, se aplico un protocolo de cuatro controles de gobernanza:

### 2.1. Control 1: Auditoria de conformidad constitucional y procedimiento de enmienda
En la Fase 2 (Clarificacion) de cada spec, `@reviewer` contrasto los requisitos propuestos frente a los 6 puntos de `docs/constitution.md`:
- Cuando la **Spec 001** necesito persistir comentarios, el control constitucional rechazo crear una clave nueva y determino embeber el array `comments` dentro de `marketplace_productos`.
- Cuando la **Spec 002** requirio persistir pedidos y mensajes de chat (entidades con ciclo de vida independiente del producto), se solicito autorizacion expresa al usuario para aprobar una **excepcion constitucional acotada** que anadio exactamente `marketplace_pedidos` y `marketplace_mensajes` al punto 5 de `docs/constitution.md`.
- Cuando la **Spec 003** introdujo las valoraciones y detecto que el punto 6 original de la constitucion mencionaba identificadores en ingles mientras `AGENTS.md` y el codigo base usaban espanol (decision `D-17`), la Tarea `T1` del plan se dedico exclusivamente a enmendar `docs/constitution.md` (autorizando la sexta clave `marketplace_valoraciones` en el punto 5 y armonizando el idioma espanol en el punto 6) y `AGENTS.md` **antes** de escribir una sola linea de codigo en `app.js`.
- En la **Spec 004**, el control verifico que la evaluacion del vendedor podia y debia calcularse en memoria sin crear una septima clave.

### 2.2. Control 2: Analisis de impacto cruzado entre especificaciones
Cada nueva especificacion incluye una seccion obligatoria (*Relacion con las specs anteriores*) y una tabla de contradicciones resueltas (`C-1..C-n`, `A..G`):
- En la transicion **v1.2 -> v1.3**, se documento como el nuevo orden de raices del hilo integrado (mas reciente primero) afectaba a `RF-5` de la Spec 001 sin invertir el orden cronologico de las respuestas, planificando en `T9` la actualizacion sincronizada de `specs/001-comments-section-for-product/spec.md` y `tests/comments.test.js`.
- En la transicion **v1.3 -> v1.4**, el analisis detecto 7 contradicciones potenciales (`A` a `G` en `specs/004-seller-info/plan.md`, seccion 13), tales como la interaccion entre un vendedor eliminado y la elegibilidad de valoracion de la Spec 003 (contradiccion `A`) o el aviso en `pedidos.js` (contradiccion `B`). Las partes afectadas de `tasks.md` se marcaron como bloqueadas hasta que el usuario resolvio explicitamente cada punto.

### 2.3. Control 3: Retrocompatibilidad de datos en `localStorage`
Antes de aprobar cada plan tecnico, se verifico que los registros guardados por versiones anteriores siguieran siendo validos sin requerir scripts de migracion destructivos:
- Productos de `v1.0` sin propiedad `comments` son leidos por `v1.1+` como `comments: []`.
- Llamadas a `comprarProducto(productId, callback)` con la firma antigua de 2 argumentos siguen funcionando en `v1.2+` gracias a la normalizacion polimorfica de argumentos al inicio de `comprarProducto` (`if (typeof quantity === "function") { ... quantity = 1; }`).
- Productos antiguos o de prueba sin propiedad `vendedorNombre` son resueltos en `v1.4` buscando el nombre del usuario por `vendedorId` en `marketplace_usuarios` (`resolverNombreVendedor`).

### 2.4. Control 4: Ejecucion acumulativa de la suite de regresion
Cada tarea de una nueva version debio mantener en verde el 100% de las pruebas de todas las versiones anteriores (`33 -> 112 -> 205 -> 304`) antes de poder marcarse como completada.

---

## 3. Matriz comparativa integral entre versiones

| Dimension | Version Base (v1.0) | Version 1.1 (Spec 001) | Version 1.2 (Spec 002) | Version 1.3 (Spec 003) | Version 1.4 (Spec 004) |
|---|---|---|---|---|---|
| **Foco funcional** | Autenticacion, publicacion, catalogo, busqueda y compra simple. | Hilo de comentarios y respuestas por producto con moderacion. | Pedidos y Ventas, cantidad en modal, codigo de 5 digitos, reconciliacion y chat. | Valoraciones verificadas 1–5 estrellas, media, desglose, hilo integrado y recordatorios. | Nombre y evaluacion del vendedor, filtro `seller_not_found` y fallback `D-9`. |
| **Claves en `localStorage`** | 3 (`usuarios`, `sesion`, `productos`) | 3 (`usuarios`, `sesion`, `productos`) | 5 (+`pedidos`, `mensajes`) | 6 (+`valoraciones`) | 6 (sin claves nuevas; evaluacion derivada en memoria) |
| **Archivos de codigo principales** | `app.js`, `index.*`, `busqueda.*`, `registroProducto.*`, `inicioSesion.*`, `registroUsuario.*`, `sembrarDatos.html` | +`comments-ui.js` | +`pedidos.html`, `pedidos.css`, `pedidos.js` | Modificacion de `app.js`, `comments-ui.js`, `pedidos.js`, `sembrarDatos.html`, CSS | Modificacion de `app.js`, `index.js`, `busqueda.js`, `pedidos.js`, `index.css` |
| **Suites de prueba (`tests/`)** | Ninguna | `comments.test.js` | +`orders.test.js` | +`ratings.test.js`, `seed.test.js` | +`seller.test.js` |
| **Total de pruebas (`node --test`)** | 0 | 33 | 112 (33 + 79) | 205 (49 + 79 + 74 + 3) | **304** (49 + 79 + 74 + 3 + 99) |
| **Modelo de compra** | Clic en tarjeta descuenta 1 unidad sin crear pedido. | Igual que v1.0. | Tarjeta abre modal; selector `1..stock`; bloqueo `self_purchase`; crea pedido `Pendiente`. | Igual que v1.2; al entregarse habilita la valoracion del comprador. | Igual que v1.3; conserva `comprarProducto` intacto. |
| **Orden del hilo del producto** | No existia hilo. | Raices y respuestas ordenadas de mas antigua a mas reciente. | Igual que v1.1. | Raices (comentarios y valoraciones) de mas reciente a mas antigua; respuestas cronologicas. | Igual que v1.3; oculta el hilo si el vendedor del producto no existe (`seller_not_found`). |
| **Visibilidad del catalogo** | Muestra todos los productos de `marketplace_productos`. | Igual que v1.0. | Igual que v1.0. | Igual que v1.0. | Muestra solo productos con vendedor existente en `marketplace_usuarios` (salvo fallback `D-9`). |
| **Enmiendas de gobernanza** | Documentacion inicial en `AGENTS.md`. | Adicion del campo opcional `comments` en productos. | Enmienda de `docs/constitution.md` (punto 5: +2 claves). | Enmienda de `docs/constitution.md` (punto 5: 6a clave; punto 6: espanol) y Spec 001 (`RF-5`). | Enmienda de Spec 003 (`RF-1`: bloqueo `seller_not_found`) y actualizacion de `AGENTS.md`. |
