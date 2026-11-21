# Plan técnico: información del vendedor en los productos (nombre y evaluación)

## 0. Supuestos y límites

- Especificación de referencia: `specs/004-seller-info/spec.md`, con estado "aprobada e incorporada al plan".
- Este plan no implementa nada. No modifica código, HTML, CSS, pruebas, `AGENTS.md`, `docs/constitution.md` ni otras specs.
- Stack sin cambios: HTML, CSS y JavaScript clásico; sin dependencias, módulos ES, build ni servidor. Debe funcionar con `file://`.
- **No se crea ninguna clave de `localStorage`.** Solo se leen `marketplace_productos`, `marketplace_usuarios` y `marketplace_valoraciones`. No se guarda ninguna evaluación.
- No se crea ningún archivo JavaScript nuevo. La lógica pura va en `app.js`. El único archivo de prueba nuevo es `tests/seller.test.js`.
- Base de partida: 205 pruebas en verde (`node --test`).
- Identificadores nuevos en español, textos en español.
- Fuera de alcance de este plan: `pedidos.js`, `pedidos.html`, `sembrarDatos.html`, `registroProducto.js`, `specs/001` y `specs/002`, salvo que una contradicción de la sección 13 se resuelva en otro sentido.
- **Cambio en la spec 003:** la decisión R-4 añade una condición a la elegibilidad de valoración (RF-1 de la spec 003). Esa spec no se modifica aquí; ver contradicción A.

## 1. Archivos que se crean o modifican

| Archivo | Acción | Responsabilidad | Tareas | RF principal |
|---|---|---|---|---|
| `app.js` | Modificar | Lectura de usuarios con estado de legibilidad; funciones puras de nombre, visibilidad, evaluación y textos; filtro en `abrirModalProducto`, `getProductComments` y escrituras de comentarios; bloqueo de valoración por vendedor inexistente en `puedeValorarPedido` y `validarEnvioValoracion`; bloque de vendedor en tarjeta y modal. | T1–T5 | RF-1 a RF-9 |
| `index.js` | Modificar (mínimo) | Usar `obtenerProductosVisibles()` y pasar el contexto de vendedores a la tarjeta. | T3, T4 | RF-9, RF-15 |
| `busqueda.js` | Modificar (mínimo) | Igual que `index.js`. | T3, T4 | RF-9, RF-15 |
| `index.css` | Modificar | Estilos de `tarjeta-vendedor` y `modal-vendedor`: contraste, separación, foco y 320 px. | T4, T5 | RF-11, RF-13 |
| `tests/seller.test.js` | Crear | Pruebas puras de nombre, visibilidad, evaluación, formato, filtro, bloqueo de valoración y comentarios, fallback con usuarios ilegibles, compatibilidad y ausencia de claves nuevas. | T1–T6 | Todos los automatizables |
| `AGENTS.md` | Modificar | Quitar "el inicio muestra todos los productos"; documentar el filtro, el fallback con usuarios ilegibles, el bloqueo de valoración y comentarios, y la evaluación derivada. | T7 | C-2, C-3, D-9, D-10 |
| `MEMORY.md` | Modificar | Estado, decisiones, riesgos y resultados. Máximo ~50 líneas. | T9 | Proceso |

No se modifican `pedidos.js`, `pedidos.html`, `sembrarDatos.html`, `registroProducto.js`, `datosPrueba.js` ni `docs/constitution.md`, salvo que la contradicción B se resuelva en favor de tocar Pedidos.

## 2. Datos leídos (sin escrituras nuevas)

| Origen | Campos usados | Tratamiento si falta o es incorrecto |
|---|---|---|
| `marketplace_productos` | `id`, `vendedorId`, `vendedorNombre`, `nombre`, `cantidad`, `vistas` | Ausente o no array: `[]`. Elementos no objeto o sin `id` texto: se omiten de visibilidad y evaluación. |
| `marketplace_usuarios` | `id`, `nombre` | **Lectura con estado** (ver abajo). Usuarios sin `id` texto: no cuentan. |
| `marketplace_valoraciones` | Solo las **válidas** que devuelve `obtenerValoracionesValidas()` | Ausente o corrupta: sin valoraciones, sin evaluación. Nunca se revalida aquí. |

### 2.1. Lectura de usuarios con estado (D-9, R-2)

`obtenerUsuarios()` devuelve `[]` tanto si la clave falta como si está corrupta, por lo que no sirve para distinguir los dos casos. Se añade una lectura de solo lectura:

- `leerUsuariosLegibles()` devuelve `{ legibles, usuarios }`.
- `legibles` es `true` solo si `marketplace_usuarios` existe, es JSON válido y es un array.
- Si `legibles` es `false`, `usuarios` es `[]` y se escribe **un único aviso** con `console.warn` por carga de página.
- No escribe en `localStorage`.

Con `legibles === false`:
- Todos los productos son visibles (no se oculta ninguno).
- No se muestra nombre de vendedor ni evaluación en tarjeta ni en modal (decisión del usuario, literal; ver contradicción E).
- No se bloquea ninguna valoración ni comentario por vendedor inexistente (D-10).

Con `legibles === true` rigen las reglas normales de las secciones 2.2 y 2.3.

### 2.2. Reglas de nombre (SP-7, RF-9)

- Si `legibles` es `false`: nombre `null` (ver 2.1).
- Si `vendedorNombre` es texto no vacío (tras `trim`), ese es el nombre. Se usa tal cual; se muestra como texto plano.
- Si no, y existe un usuario cuyo `id` coincide con `vendedorId`, se usa su `nombre` si es texto no vacío.
- Si no hay ninguno, el nombre es `null`: se omite solo el nombre y el producto se muestra.

### 2.3. Regla de visibilidad (SP-9, RF-9, R-2)

- Con `legibles === true`: un producto es **visible** solo si existe un usuario con `id === producto.vendedorId`. La existencia es la única condición.
- Con `legibles === false`: todo producto con `id` texto es visible.
- Es la única excepción de visibilidad (RF-15).

## 3. Funciones puras de lógica

Todas reciben datos y devuelven valores nuevos. No leen `localStorage`, no tocan el DOM y no modifican sus argumentos. Las funciones que leen almacenamiento son envoltorios finos y están marcadas. "Lectura" es el objeto `{ legibles, usuarios }`.

| Función | Responsabilidad | RF |
|---|---|---|
| `leerUsuariosLegibles()` | Envoltorio de lectura: devuelve `{ legibles, usuarios }` y avisa una vez si no son legibles. Solo lectura. | RF-9, D-9 |
| `resolverNombreVendedor(producto, lectura)` | Devuelve el nombre según la sección 2.2 o `null`. | RF-1, RF-9 |
| `esProductoVisible(producto, lectura)` | Aplica la sección 2.3. | RF-9, SP-9 |
| `filtrarProductosVisibles(productos, lectura)` | Devuelve un array nuevo con los visibles, en el mismo orden. No muta la entrada. | RF-9, RF-15 |
| `obtenerProductosVisibles()` | Envoltorio: `filtrarProductosVisibles(obtenerProductos(), leerUsuariosLegibles())`. Solo lectura. | RF-9 |
| `obtenerContextoVendedores()` | Envoltorio: devuelve `{ productos, lectura, valoraciones }` leídos una vez. Solo lectura. | RF-10, RF-13 |
| `calcularEvaluacionVendedor(productos, valoraciones, vendedorId)` | Devuelve `{ hay, media, productosValorados }` según la sección 4. `media` es la **media exacta sin redondear**. | RF-2 a RF-7 |
| `formatearEvaluacionVendedor(evaluacion)` | Devuelve `"4,3 de 5 estrellas"` usando `formatearMedia()` de la spec 003, o `null` si `hay` es `false`. | RF-3 |
| `formatearTextoProductosValorados(cantidad)` | `"1 producto valorado"` o `"N productos valorados"`. `null` si no es entero positivo. | RF-11 |
| `construirInfoVendedor(producto, contexto)` | Combina nombre y evaluación y devuelve `{ nombreVisible, evaluacionVisible, textoAccesible }` o `null`. Devuelve `null` si `contexto.lectura.legibles` es `false`. Único lugar que compone los textos; tarjeta y modal solo renderizan. | RF-1, RF-2, RF-6, RF-8, RF-11, RF-12 |
| `puedeValorarVendedorDisponible(producto, lectura)` | `false` solo si `lectura.legibles` es `true` y no existe el vendedor del producto. Usada por la elegibilidad (sección 7.1). | RF-9, D-10 |

Textos (sección 5 detalla la presentación):
- `nombreVisible`: `"Vendedor: [nombre]"`.
- `evaluacionVisible`: `"[X,Y] de 5 estrellas"`, o `null` si no hay productos valorados.
- `textoAccesible`: `"Vendedor: [nombre], evaluación [X,Y] de 5 estrellas ([N] productos valorados)"`. Con un producto, `"(1 producto valorado)"`. Sin evaluación: `"Vendedor: [nombre]"`. Sin nombre pero con evaluación: `"Evaluación del vendedor: [X,Y] de 5 estrellas ([N] productos valorados)"` (D-4; ver contradicción C para el texto visible).

## 4. Algoritmo de evaluación

```text
FUNCIÓN calcularEvaluacionVendedor(productos, valoraciones, vendedorId):
  SI vendedorId no es texto no vacío:
    DEVOLVER { hay: false, media: null, productosValorados: 0 }

  vistos = conjunto vacío
  medias = lista vacía

  PARA CADA producto EN productos:
    SI producto no es objeto o producto.id no es texto no vacío: SALTAR
    SI producto.id ya está en vistos: SALTAR          // cada producto cuenta una vez
    añadir producto.id a vistos
    SI producto.vendedorId !== vendedorId: SALTAR     // solo productos del vendedor
    resumen = calcularResumenValoraciones(valoraciones, producto.id)
    SI resumen.hay: añadir resumen.media a medias     // media exacta, sin redondear

  SI medias está vacía:
    DEVOLVER { hay: false, media: null, productosValorados: 0 }

  media = suma(medias) / longitud(medias)             // sin ponderar (SP-10)
  DEVOLVER { hay: true, media: media, productosValorados: longitud(medias) }
```

Reglas asociadas:
- El redondeo ocurre solo en `formatearEvaluacionVendedor()`, vía `formatearMedia()` (half-up a un decimal, coma española). Medias 4 y 4,5 dan 4,25 → **4,3**. Medias 2,25 y 5 dan 3,625 → **3,6** (C-1, RF-3).
- Productos sin valoraciones válidas: `resumen.hay` es `false` → no entran (RF-5).
- Productos agotados: `cantidad` no se mira → cuentan (SP-3, RF-7).
- Productos eliminados: no están en la lista → no cuentan (SP-4, RF-7). Sin disparador actual (riesgo R-3).
- Otros vendedores: filtrados por `vendedorId` (RF-2).
- Valoraciones inválidas, huérfanas o duplicadas: excluidas por `obtenerValoracionesValidas()`. La función recibe la lista validada y **no** la revalida (RF-4).
- Con `legibles === false`, `obtenerValoracionesValidas()` descarta todas las valoraciones (usa `obtenerUsuarios()`, que devuelve `[]`). El resultado es "sin evaluación", que es lo que pide la decisión R-2. Ver contradicción D.
- La función no consulta `usuarios`: la existencia del vendedor la decide la visibilidad, no la evaluación.

## 5. Presentación en tarjeta y modal

### 5.1. Tarjeta (`crearTarjetaProducto`)

- Nueva firma compatible: `crearTarjetaProducto(producto, alTerminar, contexto)`. Si `contexto` no se pasa, la función lo obtiene con `obtenerContextoVendedores()`.
- `index.js` (`mostrarProductos`) y `busqueda.js` (`mostrarResultados`) leen el contexto **una vez por render** y lo pasan a cada tarjeta.
- Bloque `p.tarjeta-vendedor` debajo del título, antes del bloque de valoración de producto de la spec 003:
  - Línea visible `Vendedor: [nombre]` (`textContent`).
  - Línea visible `[X,Y] de 5 estrellas` si hay evaluación.
  - Un `span.solo-lector` con el `textoAccesible` completo.
  - Las líneas visibles llevan `aria-hidden="true"` para que el lector lea solo el texto completo una vez (R-7).
- Si `construirInfoVendedor()` devuelve `null`, no se crea ningún nodo.
- No aparece ningún texto de sustitución cuando no hay evaluación (RF-6): ni "0", ni "Sin evaluación".
- El orden del catálogo por vistas no cambia.

### 5.2. Modal (`abrirModalProducto`)

- Mismo bloque `div.modal-vendedor` en la zona de datos del producto, junto al título y al precio. No sustituye la media del producto ni su desglose (RF-8).
- Usa `obtenerContextoVendedores()` y `construirInfoVendedor()`. El texto es idéntico al de la tarjeta (RF-1, RF-11).
- Sin formulario ni acciones.

### 5.3. CSS (`index.css`)

- `tarjeta-vendedor` y `modal-vendedor` con tamaño de letra legible, sin texto truncado y sin desbordamiento horizontal desde 320 px.
- Color de texto sobre la superficie `#fffdf6` con tinta `#111c17` (contraste muy por encima de 4,5:1). Si se usa un color de acento, comprobar 4,5:1.
- No depender solo de color: la evaluación lleva el texto "de 5 estrellas".

## 6. Compatibilidad y robustez

- Productos antiguos sin `vendedorNombre`: se usa el nombre actual del usuario vendedor (RF-9), siempre que `legibles` sea `true`.
- `vendedorNombre` vacío, con espacios o no texto: se trata como ausente.
- Nombre con HTML (`<b>Luis</b>`): siempre `textContent`, nunca `innerHTML` (RF-1).
- Producto corrupto (no objeto, sin `id`, `vendedorId` numérico o ausente): se omite en visibilidad y evaluación sin lanzar excepciones.
- Claves ausentes: productos y valoraciones como `[]`; usuarios como lectura con `legibles: false` (sección 2.1). Ninguna lanza.
- JSON corrupto en cualquiera de las tres claves: no lanza. Usuarios corruptos activan el fallback de D-9.
- **Regla de escritura:** `obtenerProductos()` no cambia. Las escrituras (`guardarProductos`, compra, comentarios, `abrirModalProducto` al sumar vistas) siguen usando la lista completa. Si el filtro entrara en `obtenerProductos()`, un guardado borraría productos ocultos.
- Ninguna función nueva escribe en `localStorage`. El único efecto nuevo es `console.warn` con usuarios ilegibles.

## 7. Filtro de productos con vendedor inexistente (SP-9, C-3, R-2)

**Regla explícita:** el filtro de visibilidad se aplica a **inicio, búsqueda, detalle de producto y comentarios**. `obtenerProductos()` no se altera. El filtro solo actúa con `legibles === true`.

| Superficie | Cambio | Comportamiento |
|---|---|---|
| Inicio (`index.js`) | `obtenerProductosVisibles()` en lugar de `obtenerProductos()` | Solo visibles, mismo orden por vistas. |
| Búsqueda (`busqueda.js`) | Igual que el inicio | Solo visibles; filtros y `?q=` sin cambios. |
| Detalle (`abrirModalProducto`) | Buscar entre los visibles | Producto oculto: mismo aviso "Este producto ya no está disponible.", sin incrementar `vistas`, sin guardar. |
| Lectura de comentarios (`getProductComments`) | Producto oculto: `seller_not_found` (D-11) | `obtenerHiloProducto()` y el hilo no muestran nada del producto oculto (C-3). |
| Escritura de comentarios (`addProductComment`, `editProductComment`, `deleteProductComment`) | Producto oculto: `seller_not_found` (D-11) | Rechazo con motivo estable (D-5). Ninguna escritura. |
| Valoraciones | Ver 7.1 | Bloqueo de la valoración en la elegibilidad (D-10). |
| `obtenerProductos()` | **Sin cambio** | Lista completa, para escrituras y lógica interna. |
| Pedidos y Ventas | Sin cambio en código | Ver contradicción B. |

### 7.1. Bloqueo de valoración por vendedor inexistente (R-4, D-10)

- Un pedido en estado **Entregado**, cuyo producto existe pero cuyo vendedor ya no existe en usuarios, **no es valorable**.
- Motivo estable: `seller_not_found` (D-11).
- Implementación prevista: `puedeValorarPedido` y `validarEnvioValoracion` reciben la lectura de usuarios (`{ legibles, usuarios }`). Tras la comprobación de producto, si `puedeValorarVendedorDisponible()` es `false`, devuelven `{ ok: false, reason: "seller_not_found" }`. La comprobación se repite antes de guardar, igual que la de la spec 003 (RF-1).
- Con `legibles === false` no se bloquea (D-10): la elegibilidad no puede decidir sin datos.
- Valoraciones existentes de productos con vendedor inexistente: ya excluidas por `obtenerValoracionesValidas()` (la validez global exige vendedor existente). No cambia.
- Efecto visible en Pedidos: el aviso "no se puede valorar porque el producto ya no está disponible" (decisión del usuario). Requiere un estado nuevo en `obtenerEstadoValoracionPedido()` y su texto. **Contradicción B.**
- **Esta regla cambia la elegibilidad de la spec 003.** Ver contradicción A.

## 8. Estrategia de pruebas con `node --test`

Comandos:

```text
node --test tests/seller.test.js
node --test
```

Arnés: reutilizar el patrón de `tests/ratings.test.js` y `tests/comments.test.js`: `createStorage()` con contadores de lectura y escritura, `loadApp()` con `node:vm`, `document.documentElement.dataset.pagina = "tests"` y semilla de usuarios, productos, pedidos y valoraciones. `console.warn` se sustituye por un contador en las pruebas de fallback. No se añaden dependencias.

Cobertura de `tests/seller.test.js`:

| Área | Casos | RF |
|---|---|---|
| Nombre | `vendedorNombre` válido; vacío; con espacios; no texto; ausente con usuario válido; ausente sin usuario; `<b>` se devuelve tal cual (texto). | RF-1, RF-9 |
| Visibilidad (legible) | Vendedor existente; inexistente; usuario sin `id`; producto sin `id`; orden preservado; entrada no mutada. | RF-9, SP-9 |
| Fallback (usuarios ilegibles, D-9) | Clave `marketplace_usuarios` ausente, JSON corrupto y no array: todos los productos visibles; sin nombre; sin evaluación; `console.warn` llamado una vez; ninguna escritura; claves iguales. | D-9, R-2 |
| Evaluación | Ejemplo 4 y 4,5 → 4,3; medias 2,25 y 5 → 3,6; único 5 → `5,0`; productos sin valoraciones excluidos; otro vendedor excluido; agotado cuenta; eliminado no cuenta; sin valoradas → `hay: false`; sin ponderar (1 valoración frente a 50). | RF-2 a RF-7 |
| Valoraciones de origen | Valoración de 6 estrellas, duplicada del mismo pedido y huérfana: no entran (vía `obtenerValoracionesValidas()`). | RF-4 |
| Bloqueo de valoración (D-10, R-4) | Pedido Entregado con vendedor inexistente y usuarios legibles → `seller_not_found`; la valoración no se guarda; vendedor existente → sigue `ok`; usuarios ilegibles → no se bloquea por vendedor; pedido no Entregado sigue con su motivo actual. | RF-1 spec 003, D-10 |
| Comentarios sobre producto oculto (D-5, D-11) | `getProductComments` → `seller_not_found`; `addProductComment`, `editProductComment`, `deleteProductComment` → `seller_not_found`, sin escritura; con usuarios ilegibles no se rechaza; hilo sin comentarios de oculto. | C-3, D-5 |
| Formato | Coma española; un decimal; `4,24` → `4,2`; `4,25` → `4,3`; singular y plural de productos valorados. | RF-3, RF-11 |
| Textos | `construirInfoVendedor()` con y sin evaluación, con y sin nombre, texto accesible completo, sin correo ni id; con `legibles: false` devuelve `null`. | RF-1, RF-6, RF-11, RF-12 |
| Filtro | Inicio y búsqueda equivalentes (`filtrarProductosVisibles`); modal de oculto no suma vistas ni escribe; `obtenerProductos()` devuelve la lista completa; abrir un producto visible no borra productos ocultos del almacenamiento. | RF-9, RF-15, C-3 |
| Persistencia | Ninguna escritura en las funciones nuevas; claves tras llamadas = las originales. | RF-14, RF-15 |
| Compatibilidad | Claves ausentes, JSON corrupto, productos corruptos, producto antiguo sin `vendedorNombre`. | RF-9, Robustez |

Las pruebas de `index.js` y `busqueda.js` (cableado DOM) no se automatizan: se verifican manualmente en T9.

## 9. Matriz de cobertura de requisitos

| RF | Lógica pura | Datos/estado | Interfaz | Tareas |
|---|---|---|---|---|
| RF-1 | `resolverNombreVendedor`, `construirInfoVendedor` | `leerUsuariosLegibles` | Tarjeta y modal | T1, T4, T5 |
| RF-2 | `calcularEvaluacionVendedor`, `formatearEvaluacionVendedor` | `obtenerValoracionesValidas` | Tarjeta y modal | T2, T4, T5 |
| RF-3 | `calcularEvaluacionVendedor` (medias exactas) + `formatearMedia` | — | Texto "X,Y de 5 estrellas" | T2 |
| RF-4 | Reutiliza validez de la spec 003 | `obtenerValoracionesValidas` | — | T2 |
| RF-5 | `hay: false` por producto | — | — | T2 |
| RF-6 | `construirInfoVendedor` sin evaluación | — | Solo nombre | T4, T5 |
| RF-7 | Agotados cuentan; eliminados fuera de la lista | — | — | T2 |
| RF-8 | Bloque separado de la media del producto | — | Tarjeta y modal | T4, T5 |
| RF-9 | `esProductoVisible`, `filtrarProductosVisibles`, fallback D-9 | Lectura con estado, sin escritura | Inicio, búsqueda, detalle, comentarios | T1, T3, T6 |
| RF-10 | Cálculo en cada carga | Sin persistencia | Recarga | T6, T9 |
| RF-11 | `formatearTextoProductosValorados`, `textoAccesible` | — | `solo-lector` completo | T2, T4, T5, T9 |
| RF-12 | Sin correo ni id en textos | — | Sin datos personales | T4, T5, T6 |
| RF-13 | Visibilidad igual para todos | — | Mismo texto para cualquier sesión | T4, T5, T9 |
| RF-14 | Sin claves nuevas | Solo lectura | `file://` | T6, T8 |
| RF-15 | Filtro solo en visibilidad; bloqueo de valoración y fallback (excepciones nuevas, ver A) | `obtenerProductos()` intacto | Compra y publicación sin cambios | T3, T7, T8 |
| D-4 | `construirInfoVendedor` sin nombre | — | Texto con evaluación | T4 |
| D-5 / D-10 / D-11 | Comentarios y elegibilidad | — | Rechazo con motivo estable | T3 |

## 10. Decisiones técnicas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| D-1. Filtro en `filtrarProductosVisibles` y envoltorio `obtenerProductosVisibles()`; `obtenerProductos()` no cambia. | Las escrituras usan la lista completa; no se pierden productos ocultos al guardar. | Filtrar dentro de `obtenerProductos()`: se descarta por riesgo de borrado silencioso. |
| D-2. Evaluación con medias exactas, redondeo solo al formatear. | Cumple C-1 y el ejemplo 3,625 → 3,6. | Redondear cada media antes: se descarta, la spec lo prohíbe. |
| D-3. Contexto opcional en `crearTarjetaProducto`, leído una vez por render. | Evita leer `localStorage` por tarjeta; los llamadores antiguos siguen funcionando. | Leer en cada tarjeta: más lento y repetitivo. |
| D-4. Sin nombre pero con evaluación: texto "Evaluación del vendedor: ...". **Decidido por el usuario.** | RF-9 exige omitir solo el nombre; el texto accesible necesita un sujeto. El texto visible queda pendiente de la contradicción C. | Omitir la evaluación: contradice RF-9. |
| D-5. Escrituras de comentarios sobre producto oculto rechazadas. **Decidido por el usuario.** | Un comentario escrito en un producto invisible no lo vería nadie. | Permitirlas: genera datos invisibles. |
| D-6. Visibles con `aria-hidden` y `solo-lector` completo. | Evita que el lector lea dos veces el mismo dato. | Ambas leídas: duplicado para el usuario de lector. |
| D-7. No refactorizar el fallback de nombre de `comprarProducto` (línea ~2206). | RF-15: la compra no cambia; el nombre congelado de Pedidos no se toca. | Helper compartido: cambiaría la ruta de compra. Se acepta duplicar la regla (R-6). |
| D-8. Sin página ni filtro por vendedor. | Fuera de alcance (sección 9 de la spec). | — |
| D-9. Usuarios ausentes o corruptos: no se oculta ningún producto; se muestran sin nombre ni evaluación; `console.warn` una vez por carga. **Decidido por el usuario.** | El filtro SP-9 solo puede aplicarse si la lectura de usuarios es válida; si no, se ocultaría todo el catálogo. | Ocultar todo (comportamiento anterior, R-2 original): descartado por el usuario. |
| D-10. Pedido Entregado con vendedor inexistente: no valorable (`seller_not_found`), solo con usuarios legibles. **Decidido por el usuario.** | Evita valoraciones sobre productos que ya no están disponibles. Con usuarios ilegibles no se puede decidir, así que no se bloquea (criterio derivado de D-9; ver contradicción D). | Permitir y ocultar la valoración: descartado por el usuario. |
| D-11. Motivo estable `seller_not_found` para valoraciones y comentarios sobre productos ocultos. **Propuesta del planner; a confirmar.** | Un solo motivo para la misma causa. El usuario dio `product_hidden` o `seller_not_found` como ejemplos. Sustituye al `product_not_found` de D-5 original. | `product_hidden`: también válido; cambiarlo afecta solo a las pruebas. |

## 11. Riesgos y límites

- **R-1. Cambio de catálogo para datos existentes (aceptado por el usuario).** Productos cuyo vendedor no existe, con usuarios legibles, dejan de verse en inicio, búsqueda, detalle y comentarios. Ocultar no es borrar: si el usuario vuelve a existir, reaparecen.
- **R-2. Usuarios ilegibles (cerrado por D-9).** Ya no oculta el catálogo. Queda el efecto de que la evaluación y el nombre desaparecen mientras dure el problema; se documenta en `AGENTS.md` (T7).
- **R-3. Regla de eliminados (aceptada por el usuario).** Un vendedor podría eliminar productos con mala nota para resetear su evaluación. Hoy no hay borrado de productos; el riesgo es latente. Se documenta en `AGENTS.md`/`MEMORY.md` como riesgo aceptado.
- **R-4. Valoraciones sobre productos ocultos (cerrado por D-10).** Pedido Entregado con vendedor inexistente: no valorable. El efecto visible en Pedidos depende de la contradicción B.
- **R-5. Coste de lectura.** Cada producto recalcula medias de sus valoraciones. Con datos locales pequeños es aceptable; el contexto de D-3 evita releer usuarios y valoraciones por tarjeta.
- **R-6. Regla de nombre duplicada.** `comprarProducto` ya tiene su propio fallback de `vendedorNombre`. Son dos implementaciones de la misma regla. Se acepta por RF-15 (D-7).
- **R-7. Lector de pantalla.** Con `aria-hidden` en las líneas visibles, el texto completo se lee una vez. No se ha probado con un lector real. Comprobar en T9.
- **R-8. Nombre congelado.** Para productos antiguos sin `vendedorNombre` se usa el nombre actual del usuario. Si algún día existe edición de perfil, ese nombre cambiará (C-4).
- **R-9. Cabecera de la spec.** Actualizada a "aprobada e incorporada al plan".
- **R-10. Vistas.** Abrir un producto oculto no debe sumar vistas ni escribir. Cubierto por pruebas (T3).
- **R-11. Usuarios ilegibles y spec 003.** Con `marketplace_usuarios` corrupta, `obtenerValoracionesValidas()` descarta todas las valoraciones. Ver contradicción D.

## 12. Compatibilidad con specs anteriores

- Spec 001: sin cambios; la etiqueta "Vendedor" de los comentarios sigue igual. La excepción de ocultar comentarios de productos ocultos (C-3) queda documentada en esta spec y en `AGENTS.md`. Se rechazan escrituras sobre productos ocultos (D-5).
- Spec 002: sin cambios en `marketplace_pedidos`. Pedidos y Ventas: ver contradicción B.
- Spec 003: sin cambios en la validez de medias, el redondeo ni la media del producto. Se reutilizan `obtenerValoracionesValidas`, `calcularResumenValoraciones`, `formatearMedia`, `redondearMediaHalfUp` y `textoAccesibleValoraciones`. **Cambia la elegibilidad de valoración** (7.1): requiere enmienda de la spec 003 (contradicción A).
- `sembrarDatos.html` no cambia.

## 13. Contradicciones abiertas (no resueltas por el planner)

Estas contradicciones quedan para decisión del usuario. Las tareas afectadas indican que están bloqueadas.

- **A. Spec 003 y elegibilidad.** La spec 003 (RF-1 y R-1) no contempla que un vendedor inexistente haga no elegible un pedido. Hay que enmendar la spec 003 y ampliar la excepción de RF-15 de la spec 004. Bloquea T3 (parte de valoración) hasta que se decida.
- **B. Aviso en Pedidos frente a "Pedidos no cambia".** La decisión R-4 pide mostrar un aviso en Pedidos. Eso cambia la vista, pero RF-15 y la sección 1 dicen que Pedidos no cambia y que `pedidos.js` queda fuera de alcance. Bloquea el aviso en T3 hasta que se decida si se toca Pedidos.
- **C. Texto visible de D-4.** D-4 muestra "(N productos valorados)" en la línea visible. SP-6 y RF-11 dicen que el número de productos valorados solo va en el texto accesible. Bloquea el texto visible de T4 y T5 sin nombre.
- **D. Usuarios ilegibles y elegibilidad.** La spec 003 dice que no es elegible un pedido cuyos participantes sean ilegibles. D-9 dice no ocultar nada. D-10 dice bloquear solo con usuarios legibles. Falta decidir si con usuarios ilegibles se puede valorar. El plan asume que no se bloquea (2.1, 7.1). Bloquea T3 en ese caso.
- **E. Nombre con usuarios ilegibles.** La decisión R-2 dice "sin nombre de vendedor", pero SP-7 dice que `vendedorNombre` del producto es la fuente principal. El plan aplica la decisión literal (sin nombre ni con `vendedorNombre`). Confirmar. Afecta a T1 y T4.
- **F. Texto de la spec 004 sin el matiz de usuarios ilegibles.** SP-9, RF-9 y la sección 11 de la spec dicen que se oculta "cualquier" vendedor inexistente, sin el matiz de D-9. Hay que enmendar la spec 004 cuando el usuario lo pida. El planner no la modifica (solo cambió el estado).
- **G. Motivo estable.** D-11 propone `seller_not_found` y sustituye el `product_not_found` de D-5. Confirmar el nombre antes de T3.
