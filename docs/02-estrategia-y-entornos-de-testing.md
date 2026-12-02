# 02. Estrategia, Catalogo y Entornos de Testing

## 1. Estrategia de pruebas automatizadas

De acuerdo con el punto 4 de la constitucion del proyecto (`docs/constitution.md`), la logica de negocio del Marketplace Estudiantil se verifica mediante pruebas automatizadas ejecutadas con **`node --test`** sin instalar frameworks de testing ni dependencias de terceros, complementadas por pruebas de extremo a extremo en navegador sobre el protocolo `file://`.

### 1.1. Desarrollo guiado por pruebas (TDD) por tarea

En cada tarea de implementacion del flujo SDD (`T1..Tn`), el agente implementador escribe primero los casos de prueba correspondientes a los requisitos funcionales (`RF`) asignados, verifica que fallen frente al codigo previo y, a continuacion, implementa la logica minima necesaria en `app.js` o en los scripts de vista hasta que la suite completa pasa en verde. Ninguna tarea puede cerrarse con pruebas pendientes o en rojo.

### 1.2. Aislamiento de scripts clasicos mediante `node:vm`

Dado que la aplicacion no utiliza modulos ES (`import` / `export`) ni CommonJS (`module.exports`) en `app.js` para mantener la compatibilidad directa con `file://` sin introducir codigo exclusivo para pruebas en produccion, el arnes de pruebas utiliza los modulos nativos de Node.js (`node:test`, `node:assert/strict`, `node:fs`, `node:path` y `node:vm`):

1. Se lee el codigo fuente de `app.js` (o el bloque `<script>` en linea de `sembrarDatos.html` en `tests/seed.test.js`) mediante `fs.readFileSync`.
2. Se construye un contexto aislado con `vm.createContext(context)` que inyecta:
   - Un doble de `localStorage` en memoria (`createStorage()`).
   - Un objeto `document` con `documentElement.dataset.pagina = "tests"` para que la llamada inicial a `protegerPagina()` al final de `app.js` no dispare redirecciones.
   - Un objeto `window` con `location: { href: "", replace() {} }`.
   - Un interceptor de `console.warn` (en `tests/seller.test.js`) que acumula los avisos emitidos para verificar que la degradacion por usuarios ilegibles (`D-9`) avisa exactamente una vez por carga.
   - Los constructores estandar de JavaScript (`Date`, `Math`, `JSON`, `Intl`, `Map`, `Set`, `Array`, `Object`, `String`, `Number`, `Boolean`, `Error`, `RegExp`, `Promise`).
3. Se evalua el script con `vm.runInContext(source, context, { filename: "app.js" })`, exponiendo todas las funciones globales de `app.js` como propiedades invocables del objeto `context`.

### 1.3. Simulacion determinista de `localStorage` e inyeccion de fallos

El doble `createStorage()` implementado en las suites de pruebas va mucho mas alla de un diccionario clave-valor simple:

```javascript
// Capacidades del doble de almacenamiento en tests/orders.test.js y tests/ratings.test.js
storage.failWrites = true;                       // Fuerza fallo en cualquier setItem
storage.failKeys.add("marketplace_pedidos");     // Fuerza fallo solo en una clave concreta
storage.failWriteAt("marketplace_pedidos", [2]); // Falla en la 2a escritura (tras el marcador)
storage.overrideRead("marketplace_pedidos", 2, JSON.stringify([...])); // Simula carrera entre pestanas
storage.writeError = Object.assign(new Error("Quota"), { name: "QuotaExceededError", code: 22 });
```

Estas primitivas permiten probar de forma 100% determinista escenarios que en un navegador real serian dificiles de reproducir:
- **Fallos parciales en operaciones multi-paso:** en `comprarProducto` o `cancelarPedido`, `failWriteAt("marketplace_pedidos", [2])` permite que la escritura del marcador (`1a escritura`) y la actualizacion de `marketplace_productos` tengan exito, pero hace fallar el guardado final del pedido (`2a escritura`), verificando asi que el sistema ejecuta la reversion automatica del stock y limpia el marcador.
- **Fallo doble (operacion + reversion):** combinando `failWriteAt("marketplace_pedidos", [2])` con `failWriteAt("marketplace_productos", [2])`, se verifica que el marcador permanece en `marketplace_pedidos` y que `detectarInconsistencias()` genera la alerta de revision manual al recargar.
- **Condiciones de carrera entre pestanas (TOCTOU):** `overrideRead` modifica el contenido devuelto por `getItem` en la segunda lectura de una misma operacion, simulando que otra pestana agoto el stock, ocupo el mismo `deliveryCode`, cambio el estado del pedido o registro una valoracion un instante antes de guardar.
- **Exceso de cuota de almacenamiento:** la inyeccion de errores con `name: "QuotaExceededError"`, `name: "NS_ERROR_DOM_QUOTA_REACHED"` o `code: 22` / `1014` verifica que `guardarValoraciones` distingue `{ ok: false, reason: "storage_full" }` frente a `"save_failed"`.
- **Auditoria de lecturas y escrituras:** los contadores `readCounts`, `writeCounts` y la lista `writes` permiten demostrar que las funciones de consulta pura y el calculo de evaluacion del vendedor realizan **cero escrituras** en `localStorage` y solo utilizan las 6 claves autorizadas.

### 1.4. Inyeccion de relojes, identificadores y aleatoriedad

Las operaciones transaccionales aceptan un parametro opcional `options` (`{ now, random, id }`):
- `options.now`: permite fijar marcas de tiempo ISO 8601 exactas para probar criterios de ordenacion y desempate cuando dos pedidos, comentarios o valoraciones comparten el mismo milisegundo.
- `options.random`: permite inyectar un generador pseudoaleatorio determinista en `generateOrderCode(orders, random)` para forzar colisiones durante los primeros 200 intentos y verificar la transicion al barrido lineal circular sobre los 100.000 codigos posibles.
- `options.id`: permite fijar el identificador de una valoracion para verificar el desempate lexicografico por `id` ascendente.

---

## 2. Revision y catalogo de casos de prueba (304 pruebas automatizadas)

La suite completa consta de **304 pruebas automatizadas** distribuidas en 5 archivos bajo el directorio `tests/`, con un tiempo total de ejecucion inferior a 500 ms y un resultado de **304 aprobadas, 0 fallidas**.

### 2.1. Resumen cuantitativo por suite

| Archivo de suite | N.º de pruebas | Especificaciones cubiertas | Enfoque principal |
|---|---:|---|---|
| `tests/comments.test.js` | 49 | Spec 001, Spec 003 (T9) | Validacion de texto (500 puntos de codigo), mapa jerarquico de 1 nivel, permisos de autor/vendedor, edicion, borrado en cascada e hilo integrado con valoraciones. |
| `tests/orders.test.js` | 79 | Spec 002 | Validacion de cantidades, bloqueo de autocompra, codigos de 5 digitos, maquina de estados (`Pendiente`, `Entregado`, `Cancelado`), compra y cancelacion atomicas, diario de reconciliacion y chat por pedido. |
| `tests/ratings.test.js` | 74 | Spec 003 | Validacion de estrellas (1..5) y comentario opcional, elegibilidad global, unicidad por pedido, deduplicacion determinista, persistencia con control de cuota, medias half-up, desglose 5..1 y recordatorios. |
| `tests/seed.test.js` | 3 | Spec 003 (T8) | Orden de operaciones en `sembrarDatos.html`: borrado previo de `marketplace_valoraciones`, preservacion de pedidos/mensajes y aborto seguro si falla el borrado. |
| `tests/seller.test.js` | 99 | Spec 004 | Lectura de usuarios con estado (`leerUsuariosLegibles`), fallback `D-9`, resolucion de nombre, visibilidad de productos, bloqueo `seller_not_found`, evaluacion media de medias exactas y DOM accesible de tarjeta/modal. |
| **Total general** | **304** | **Specs 001 a 004** | **100% de los requisitos funcionales automatizables y casos limite.** |

### 2.2. Desglose detallado de cobertura por suite

#### 1. Suite de Comentarios e Hilo Integrado (`tests/comments.test.js` - 49 pruebas)
- **Validacion de texto (`validateCommentText`):** recorte de espacios extremos (`trim`), rechazo de cadenas vacias o de solo espacios (`reason: "empty"`), conteo por puntos de codigo Unicode hasta 500 caracteres (`reason: "too_long"` en 501) y preservacion de saltos de linea internos.
- **Integridad estructural (`isValidStoredComment`):** aceptacion de comentarios raiz (`parentId: null`) y respuestas (`parentId: "c0"`), y rechazo de registros con datos privados infiltrados (`correo`, `contrasena`), fechas invalidas o campos vacios.
- **Ordenacion y construccion del arbol (`sortComments`, `buildCommentMap`):** ordenacion cronologica ascendente con desempate por `id`, descarte de respuestas huerfanas o respuestas a respuestas (`reply_to_reply`) y omision silenciosa de registros corruptos.
- **Permisos y moderacion (`isSeller`, `canEditComment`, `canDeleteComment`):** verificacion de que solo el autor puede editar su propio comentario, mientras que tanto el autor como el vendedor del producto pueden eliminar comentarios (aplicando borrado en cascada a todas las respuestas cuando se elimina un comentario raiz).
- **Persistencia y aislamiento (`getProductComments`, `addProductComment`, `editProductComment`, `deleteProductComment`):** aislamiento estricto entre productos distintos, revalidacion de sesion activa (`no_session`), tratamiento de `comments` corruptos (`invalid_comments`) y preservacion del estado previo ante fallo de escritura (`save_failed`).
- **Hilo integrado (`obtenerTituloHilo`, `construirHiloProducto`, `obtenerHiloProducto`):** adaptacion dinamica del titulo (`"Comentarios"`, `"Valoraciones"`, `"Comentarios y valoraciones"`), ordenacion de raices de mas reciente a mas antigua mezclando comentarios principales y valoraciones con desempate por `id` ascendente, conservacion del orden cronologico ascendente en las respuestas y exclusion de valoraciones huerfanas, invalidas o duplicadas.

#### 2. Suite de Pedidos, Ventas, Entrega, Reconciliacion y Chat (`tests/orders.test.js` - 79 pruebas)
- **Cantidades y codigos (`validatePurchaseQuantity`, `isValidOrderCode`, `generateOrderCode`):** rechazo de `0`, negativos, decimales, `NaN` y cantidades superiores al stock; conservacion de ceros iniciales (`"00042"`); unicidad entre los 100.000 codigos posibles; paso a barrido lineal tras 200 colisiones aleatorias; retorno de `null` (`codes_exhausted`) cuando los 100.000 codigos estan ocupados.
- **Contrato e inmutabilidad (`createProductSnapshot`, `createOrder`, `isValidStoredOrder`):** verificacion de que `total === unitPrice * quantity`, rechazo de registros con `kind` (marcadores de diario) o con claves privadas (`correo`, `contrasena`, `email`, `password`), y coherencia entre `status` y los campos `deliveredAt`, `cancelledAt`, `cancelledBy` y `stockReturned`.
- **Visibilidad y filtrado por participante (`filterOrdersForSession`, `obtenerPedidosComprador`, `obtenerPedidosVendedor`, `obtenerPedidoVisible`):** aislamiento entre comprador, vendedor y terceros; omision logica de pedidos cuyos `buyerId` o `sellerId` ya no existan en `marketplace_usuarios`; conservacion de pedidos cuyo producto haya sido eliminado utilizando su copia historica.
- **Compra atomica y diario (`comprarProducto`, `detectarInconsistencias`, `descartarMarcador`):** compra de multiples unidades en un solo pedido, bloqueo de autocompra (`self_purchase`), relectura previa al guardado para detectar agotamiento de stock o colision de codigo, reversion automatica del stock si falla el guardado del pedido (`order_save_failed`), y deteccion al recargar de marcadores `pending_purchase` y `pending_cancel` (`possible_inconsistency`, `reverted`, `completed`, `manual_review`).
- **Entrega y cancelacion (`entregarPedido`, `cancelarPedido`):** entrega exclusiva por el vendedor con el codigo exacto de 5 digitos, reintentos ilimitados ante `wrong_code`, bloqueo de estados terminales (`invalid_state`), cancelacion por comprador o vendedor con devolucion atomica de stock si el producto existe (`stockReturned: true`) o sin devolucion si el producto fue eliminado (`stockReturned: false`).
- **Chat por pedido (`enviarMensaje`, `obtenerMensajesPedido`):** envio permitido solo en estado `Pendiente` a comprador o vendedor, uso del nombre congelado del pedido (`buyerName` / `sellerName`), limite de 500 puntos de codigo y paso automatico a solo lectura al entregar o cancelar.

#### 3. Suite de Valoraciones con Estrellas y Recordatorios (`tests/ratings.test.js` - 74 pruebas)
- **Modelo puro (`validarEstrellas`, `normalizarComentarioValoracion`, `crearValoracion`, `esValoracionAlmacenadaValida`):** aceptacion exclusiva de enteros `1..5`; comentario opcional recortado de hasta 500 puntos de codigo (tratando solo espacios como `null`); rechazo de registros con `compradorNombre`, `correo` o `contrasena`.
- **Unicidad y validez global (`seleccionarValoracionesUnicas`, `resolverValoracionesValidas`):** descarte determinista de duplicados por `pedidoId` conservando el de `fecha` mas antigua (y menor `id` en empate); exigencia de pedido `Entregado`, coincidencia de `productoId` y `compradorId`, existencia de comprador y vendedor en `marketplace_usuarios` y existencia del producto actual con el mismo `vendedorId`.
- **Elegibilidad y envio (`puedeValorarPedido`, `obtenerEstadoValoracionPedido`, `enviarValoracion`):** rechazo de `no_session`, `order_not_found`, `invalid_order`, `forbidden` (vendedor o tercero), `invalid_state` (`Pendiente` o `Cancelado`), `product_not_found` y `already_rated`; soporte para productos agotados (`cantidad: 0`); doble lectura antes de guardar y distincion entre `storage_full` (`QuotaExceededError`) y `save_failed`.
- **Agregados y formato (`calcularResumenValoraciones`, `redondearMediaHalfUp`, `formatearMedia`, `formatearDesgloseValoraciones`):** redondeo half-up exacto (`4.25 -> "4,3"`, `4.24 -> "4,2"`, `5 -> "5,0"`), desglose de 5 a 1 estrellas y ocultacion total cuando no existen valoraciones validas.
- **Recordatorios y contador (`esPedidoPendienteDeValorar`, `contarPendientesValoracion`, `actualizarContadorValoraciones`):** calculo personal para el comprador e inyeccion en el DOM del enlace `a[href="pedidos.html"]` con numero visual `aria-hidden="true"` y texto `.solo-lector` en singular/plural.

#### 4. Suite del Sembrador de Datos (`tests/seed.test.js` - 3 pruebas)
- Verifica que al pulsar `#boton-cargar` en `sembrarDatos.html`, la secuencia exacta de llamadas a `localStorage` es:
  1. `removeItem("marketplace_valoraciones")`
  2. `setItem("marketplace_usuarios", ...)`
  3. `setItem("marketplace_productos", ...)`
  4. `removeItem("marketplace_sesion")`
- Comprueba que `marketplace_pedidos` y `marketplace_mensajes` no se modifican ni se borran.
- Demuestra que si `removeItem("marketplace_valoraciones")` lanza una excepcion, se aborta la carga: no se sobrescriben usuarios ni productos, no se cierra la sesion activa y se muestra un mensaje de error con `className = "mensaje-formulario error"`.

#### 5. Suite de Informacion y Evaluacion del Vendedor (`tests/seller.test.js` - 99 pruebas)
- **Lectura con estado y fallback `D-9` (`leerUsuariosLegibles`):** distincion entre `marketplace_usuarios` legible (`legibles: true`) e ilegible (clave ausente, JSON malformado o tipo distinto de array, `legibles: false`), verificando que se emite un unico `console.warn` por carga y que con `legibles: false` todos los productos con `id` permanecen visibles sin nombre ni evaluacion.
- **Resolucion de nombre y filtrado (`resolverNombreVendedor`, `esProductoVisible`, `filtrarProductosVisibles`, `obtenerProductosVisibles`):** prioridad de `vendedorNombre` congelado sobre el nombre actual del usuario; fallback al usuario cuando `vendedorNombre` falta, esta vacio o contiene solo espacios; preservacion de etiquetas como `"<b>Luis</b>"` en texto plano; ocultacion de productos con vendedor inexistente sin mutar `obtenerProductos()`.
- **Bloqueo de productos ocultos (`seller_not_found`):** verificacion de que `abrirModalProducto` no incrementa `vistas` ni escribe en `localStorage` para un producto oculto (y que al abrir un producto visible se guarda la lista completa sin perder los ocultos); rechazo con `seller_not_found` en `getProductComments`, `addProductComment`, `editProductComment`, `deleteProductComment`, `puedeValorarPedido` y `enviarValoracion`, y estado `"vendedor_inexistente"` en `obtenerEstadoValoracionPedido`.
- **Evaluacion del vendedor (`calcularEvaluacionVendedor`, `formatearEvaluacionVendedor`, `construirInfoVendedor`):** media no ponderada de las medias exactas por producto (`4` y `4,5` -> `4,25` -> `"4,3 de 5 estrellas"`; `2,25` y `5` -> `3,625` -> `"3,6 de 5 estrellas"`), inclusion de productos agotados, exclusion de productos sin valoraciones validas, y construccion del bloque DOM (`crearBloqueVendedor`) en tarjeta y modal con `aria-hidden="true"` y `.solo-lector`.

---

## 3. Entornos de prueba

La verificacion integral del sistema se articula en tres entornos complementarios que cubren desde la logica pura hasta la experiencia visual y de accesibilidad en el navegador final:

```text
+-------------------------------------------------------------------------+
| ENTORNO 1: Desarrollo y Pruebas Logicas (Node.js + node:vm)             |
| - Ejecucion: `node --test` (304 pruebas en < 0.5 s).                    |
| - Valida funciones puras, persistencia simulada, fallos de escritura,   |
|   reversion transaccional, carreras entre pestanas y contratos JSON.    |
+-------------------------------------------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| ENTORNO 2: Pre-validacion / Staging Local (Chromium/Brave Headless CDP) |
| - Navegador real controlado via Chrome DevTools Protocol (MCP).         |
| - Perfil temporal aislado (`mktemp -d`), carga desde `file://`.         |
| - Semilla controlada con `sembrarDatos.html` y manipulacion dirigida    |
|   de `localStorage` para simular corrupcion (`D-9`) y vendedores        |
|   eliminados (`seller_not_found`).                                      |
+-------------------------------------------------------------------------+
                                    |
                                    v
+-------------------------------------------------------------------------+
| ENTORNO 3: Produccion Local Estatica (Navegador sobre `file://`)        |
| - Apertura directa de `index.html` sin servidor web.                    |
| - Inspeccion visual y adaptativa en 320 px, 375 px y 1280 px+.          |
| - Auditoria de navegacion por teclado, foco, contraste WCAG AA y ARIA.  |
+-------------------------------------------------------------------------+
```

### 3.1. Entorno 1: Desarrollo y pruebas unitarias/integracion logica (`Node.js` + `node:vm`)
- **Infraestructura:** motor V8 de Node.js ejecutando el corredor nativo `node:test`.
- **Alcance:** valida todas las funciones de `app.js` y el script de `sembrarDatos.html`.
- **Ventaja clave:** permite inyectar fallos deterministas en momentos exactos de una transaccion (por ejemplo, entre la escritura del descuento de stock y la escritura del pedido) que no pueden provocarse manualmente con fiabilidad desde la interfaz grafica.

### 3.2. Entorno 2: Pre-validacion / Staging local (Navegador Headless via CDP)
- **Infraestructura:** instancia real de Chromium / Brave Browser ejecutada en modo headless con un directorio de perfil de usuario temporal y limpio (`--user-data-dir`), conectada mediante el servidor MCP de Chrome DevTools.
- **Alcance:** ejecucion automatizada e interactiva de los flujos de usuario sobre URLs locales `file:///home/lev/pruebasOP/index.html`.
- **Verificaciones especificas:**
  - Ejecucion de `sembrarDatos.html` y comprobacion del estado de las 6 claves de `localStorage`.
  - Evaluacion de scripts en el contexto de la pagina (`evaluate_script`) para preparar escenarios de prueba complejos (por ejemplo, eliminar un usuario de `marketplace_usuarios` tras entregar un pedido para verificar el bloqueo `seller_not_found`, o corromper `marketplace_usuarios` con `"{"` para comprobar el fallback `D-9` y la emision de un unico `console.warn`).
  - Inspeccion del arbol de accesibilidad (`take_snapshot`), estilos computados (`get_css_styles`), capturas de pantalla (`take_screenshot`) y ausencia de errores en la consola del navegador (`list_console_messages`).

### 3.3. Entorno 3: Ejecucion final (Produccion local estatica `file://`)
- **Infraestructura:** navegador web de escritorio abriendo los archivos HTML directamente desde el sistema de archivos local (`file://`).
- **Dimensiones de viewport verificadas:**
  - **Movil compacto (`320 x 640 px`):** comprobacion de que la barra de navegacion (incluido el contador de valoraciones pendientes), las tarjetas, los filtros, las pestanas de Pedidos y Ventas, el bloque de vendedor y los modales no generan desbordamiento horizontal (`document.documentElement.scrollWidth <= window.innerWidth`).
  - **Movil estandar (`375 x 812 px`):** verificacion de legibilidad, apilado vertical de botones y formularios inline de comentarios y valoraciones.
  - **Escritorio (`1280 x 800 px` y superior):** verificacion de rejillas multi-columna, maquetacion de dos columnas en busqueda y en el modal de producto.
- **Auditoria de accesibilidad y teclado:**
  - Recorrido completo con `Tab` y `Shift+Tab`, activacion de pestanas con `ArrowLeft`, `ArrowRight`, `Home` y `End`, seleccion de estrellas con flechas en el grupo de radios nativos, cierre de modales con `Escape` y restauracion determinista del foco al boton de origen (`enfocarTrasCerrarModal`).
  - Verificacion de relacion de contraste (`17,16:1` en texto principal `#111c17` sobre superficie `#fffdf6`, superando ampliamente el umbral `4,5:1` de WCAG AA).

---

## 4. Analisis de comportamiento esperado vs. observado por perfil de usuario

Durante las fases de validacion QA (`Fase 5` del flujo SDD) se contrasto el comportamiento especificado en `specs/001..004` frente al comportamiento real observado en la aplicacion para cada uno de los cuatro perfiles de usuario del sistema.

### 4.1. Perfil 1: Visitante no autenticado (sin sesion en `localStorage`)

| Escenario / Operacion | Comportamiento esperado (Specs 001–004) | Comportamiento observado en verificacion | Estado |
|---|---|---|---|
| Apertura directa de `index.html`, `busqueda.html`, `registroProducto.html` o `pedidos.html` | Redireccion sincrona inmediata a `inicioSesion.html` antes de renderizar el cuerpo de la pagina. | `protegerPagina()` en `<head>` ejecuta `window.location.replace("inicioSesion.html")`. No se renderiza contenido protegido. | Conforme |
| Apertura de `inicioSesion.html`, `registroUsuario.html` o `sembrarDatos.html` | Acceso permitido sin redireccion; formularios operativos. | Las vistas no estan en `paginasProtegidas` y se muestran correctamente. | Conforme |
| Caducidad o borrado de `marketplace_sesion` con un modal de producto o pedido abierto | Cualquier intento de comprar, comentar, editar, borrar comentario, entregar, cancelar, enviar mensaje o valorar debe abortar sin modificar datos y redirigir a `inicioSesion.html`. | Todas las operaciones invocan `obtenerSesion()` / `getActiveOperationSession()` / `getActiveCommentSession()`, devuelven `{ ok: false, reason: "no_session" }`, muestran aviso y redirigen a `inicioSesion.html`. | Conforme |

### 4.2. Perfil 2: Comprador autenticado

| Escenario / Operacion | Comportamiento esperado (Specs 002–004) | Comportamiento observado en verificacion | Estado |
|---|---|---|---|
| Visualizacion de tarjeta y modal de un producto ajeno con stock | Tarjeta con boton `Comprar` activo (que abre el modal sin descontar stock), nombre y evaluacion del vendedor, media del producto y selector de cantidad `1..stock` dentro del modal. | El clic en `Comprar` abre el modal e incrementa `vistas` en 1. El selector `#modal-cantidad-producto` inicia en `1` y limita al stock disponible. | Conforme |
| Confirmacion de compra con cantidad `N` (`Comprar ahora`) | Deshabilitacion inmediata del boton, creacion de un unico pedido `Pendiente` con codigo de 5 digitos, descuento de `N` unidades y aviso flotante de confirmacion. | El boton cambia a `"Comprobando..."` y se deshabilita. `comprarProducto` crea el pedido, descuenta `N` unidades, cierra el modal y anuncia la compra en `#aviso-flotante`. | Conforme |
| Consulta del codigo de entrega | El codigo de 5 digitos (incluidos ceros iniciales) solo es visible en el modal de detalle de la pestana **Pedidos**, nunca en la tarjeta del listado. | En el listado `#orders-list` no aparece el codigo; al pulsar `Ver detalle`, se muestra la fila `<dt>Código de entrega</dt><dd class="orders-code">04829</dd>`. | Conforme |
| Recordatorios de valoracion tras la entrega | Al pasar el pedido a `Entregado` (con producto y vendedor existentes), deben mostrarse simultaneamente: insignia `Sin valorar` en la tarjeta del pedido, aviso `Sin valorar` + formulario en el detalle, y contador en el enlace `Pedidos y Ventas` de todas las paginas autenticadas. | Se observan los tres recordatorios simultaneamente. El contador en la barra de navegacion incluye el texto `.solo-lector` `"1 pedido pendiente de valorar"` (o `"N pedidos pendientes de valorar"`). | Conforme |
| Envio de valoracion (1–5 estrellas y comentario opcional) | Seleccion obligatoria de 1 a 5 estrellas, comentario opcional recortado de hasta 500 puntos de codigo, envio unico e inmutable; tras enviar, el formulario se reemplaza por el resumen en modo lectura y disminuye el contador. | Sin estrellas seleccionadas, marca error y enfoca el primer radio. Al enviar una valoracion valida, anuncia `"Valoración enviada: X de 5 estrellas"`, enfoca `#order-rating-summary`, oculta `Sin valorar` y actualiza el contador. | Conforme |
| Pedido `Entregado` cuyo producto fue eliminado o cuyo vendedor ya no existe | El pedido no debe contarse como pendiente de valorar ni ofrecer formulario; en su detalle debe mostrar `"No se puede valorar porque el producto ya no está disponible."`. | `obtenerEstadoValoracionPedido` devuelve `"producto_eliminado"` o `"vendedor_inexistente"`, y `createRatingSection` renderiza el aviso exacto sin formulario. | Conforme |

### 4.3. Perfil 3: Vendedor autenticado

| Escenario / Operacion | Comportamiento esperado (Specs 001–004) | Comportamiento observado en verificacion | Estado |
|---|---|---|---|
| Visualizacion de sus propios productos en catalogo y modal | En la tarjeta, el boton aparece deshabilitado con el texto `Tu producto`. En el modal, el selector de cantidad y el boton de compra se sustituyen por el aviso `"Este producto es tuyo; no puedes comprarlo."`. | Verificado en tarjeta y modal. Si se invoca `comprarProducto` directamente por codigo, rechaza con `{ ok: false, reason: "self_purchase" }` sin tocar stock. | Conforme |
| Visualizacion de su propio nombre y evaluacion de vendedor | El vendedor ve exactamente el mismo bloque `Vendedor: [nombre]` y `Evaluación del vendedor: X,Y de 5 estrellas (N productos valorados)` que cualquier otro usuario. | `construirInfoVendedor` no depende de la sesion del espectador; el vendedor observa la misma nota promediada que los compradores y terceros. | Conforme |
| Gestion de una venta en la pestana **Ventas** | El vendedor ve el pedido en `#sales-list`, puede abrir el chat y cancelar mientras este `Pendiente`, pero **nunca** ve el `deliveryCode` ni la seccion de valoracion del comprador. | El modal de detalle para el vendedor omite la fila `Código de entrega` y la seccion `#order-rating` (`createRatingSection` devuelve `null` si `order.buyerId !== session.id`). | Conforme |
| Confirmacion de entrega mediante codigo (`Marcar como entregado`) | Si el codigo introducido no tiene 5 digitos (`invalid_code`) o no coincide (`wrong_code`), muestra error, mantiene el pedido `Pendiente` y permite reintentar sin limite. Si coincide, pasa a `Entregado` y cierra el chat en solo lectura. | Al introducir un codigo erroneo, el campo recibe `.campo-invalido`, selecciona el texto y anuncia el error. Con el codigo correcto, cambia el estado a `Entregado` y muestra el aviso de conversacion en solo lectura. | Conforme |
| Participacion y moderacion en el hilo del producto | Sus comentarios muestran la insignia `Vendedor`. Puede eliminar cualquier comentario o respuesta del hilo de su producto, pero no puede editar comentarios ajenos ni eliminar o responder a valoraciones anonimas. | `buildCommentHeader` anade `<span class="etiqueta-vendedor">Vendedor</span>`. El boton `Eliminar` aparece en todos los comentarios para el vendedor, pero las entradas `.comentario-valoracion` carecen de botones de accion. | Conforme |

### 4.4. Perfil 4: Tercero autenticado (usuario que no es comprador ni vendedor del pedido)

| Escenario / Operacion | Comportamiento esperado (Specs 001–004) | Comportamiento observado en verificacion | Estado |
|---|---|---|---|
| Acceso a pedidos, ventas, codigos y chats ajenos | Sus pestanas **Pedidos** y **Ventas** no deben listar pedidos de otros usuarios. Si intenta abrir un `orderId` ajeno o leer/enviar mensajes, el sistema debe denegarlo. | `filterOrdersForSession`, `obtenerPedidoVisible` y `obtenerMensajesPedido` filtran por `buyerId === session.id` o `sellerId === session.id`; `enviarMensaje`, `entregarPedido`, `cancelarPedido` y `enviarValoracion` devuelven `{ ok: false, reason: "forbidden" }`. | Conforme |
| Visualizacion publica de valoraciones de producto e informacion del vendedor | Debe ver exactamente la misma media del producto, recuento, desglose 5..1, hilo integrado de comentarios/valoraciones (con valoraciones anonimas) y evaluacion del vendedor que cualquier otro usuario autenticado. | Los calculos `obtenerValoracionesValidas()`, `calcularResumenValoraciones()` y `calcularEvaluacionVendedor()` aplican validez global independiente de la sesion activa. | Conforme |
| Permisos en el hilo de comentarios de un producto ajeno | Puede publicar comentarios principales y respuestas, y editar o eliminar unicamente los comentarios de los que es autor (`authorId === session.id`). | Solo los comentarios propios muestran `Editar` y `Eliminar`; los comentarios de otros usuarios solo muestran `Responder` si son comentarios principales. | Conforme |

---

## 5. Casos particulares observados y corregidos durante el proceso de QA

El rigor de las fases 2 (Clarificacion documental) y 5 (Validacion QA de implementacion) permitio detectar y corregir de forma temprana varios casos particulares de interaccion entre el DOM y la logica de dominio:

1. **Delegacion de eventos en botones de comentarios y respuestas anidadas (`comments-ui.js`):**
   - *Observacion:* un comentario principal (`article.comentario-principal`) contiene dentro de su subarbol un contenedor `.comentario-respuestas` con multiples `article.comentario-respuesta`.
   - *Solucion verificada:* el manejador delegado de clics utiliza `actionButton.closest("article.comentario")` y, para cerrar formularios inline de edicion o respuesta, emplea selectores de hijo directo (`article.querySelector(":scope > .comentario-formulario-inline")`), evitando que una accion en el comentario raiz oculte o elimine accidentalmente el texto o los botones de una respuesta anidada.

2. **Restauracion del foco al cerrar el modal de producto tras re-renderizar el listado (`app.js`):**
   - *Observacion:* al abrir `abrirModalProducto(idProducto, alTerminar)`, se incrementan las `vistas` del producto (o se realiza una compra). Al cerrar el modal, el callback `alTerminar` (`mostrarProductos` en `index.js` o `mostrarResultados` en `busqueda.js`) vacia `#lista-productos` y regenera todas las tarjetas para reflejar el nuevo orden por visitas y el nuevo stock. Como consecuencia, el nodo DOM `elementoOrigen` que tenia el foco antes de abrir el modal queda desconectado del documento (`elementoOrigen.isConnected === false`).
   - *Solucion verificada:* cada boton de imagen de tarjeta almacena `botonImagen.dataset.idProducto = producto.id`, y `enfocarTrasCerrarModal(idProducto, origen)` comprueba primero `origen && origen.isConnected`; si el nodo original fue reemplazado por el re-renderizado, localiza en el nuevo DOM el boton `.tarjeta-imagen-boton` con el mismo `data-id-producto` y le devuelve el foco de teclado.

3. **Consistencia entre el contador en vivo y la validacion del comentario de valoracion (`pedidos.js` y `app.js`):**
   - *Observacion:* la especificacion (Spec 003, `D-4` y `RF-3`) exige recortar los espacios extremos (`trim`) antes de comprobar el limite de 500 puntos de codigo Unicode. Si la interfaz validara la longitud sin recortar antes de invocar a la capa de dominio, rechazaria un comentario de 500 caracteres rodeado de espacios finales.
   - *Solucion verificada:* el contador en vivo de `pedidos.js` calcula `Array.from(textarea.value.trim()).length`, y el manejador `submit` delega integramente el recorte y la validacion de longitud en `enviarValoracion` (que invoca a `normalizarComentarioValoracion`), garantizando una unica fuente de verdad entre interfaz y modelo.
