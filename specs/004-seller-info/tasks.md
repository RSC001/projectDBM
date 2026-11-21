# Tareas: información del vendedor en los productos (nombre y evaluación)

Orden de ejecución: T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9.

Reglas generales:
- Ninguna tarea añade claves de `localStorage` ni guarda la evaluación.
- Cada tarea mantiene las 205 pruebas previas en verde.
- T1–T6 son implementación o pruebas de la implementación. T7 es documentación. T8 y T9 son solo verificación y memoria: no cambian código.
- `obtenerProductos()` no se modifica en ninguna tarea.
- Las partes marcadas **[BLOQUEADO]** no se implementan hasta que el usuario resuelva la contradicción indicada en `plan.md`, sección 13.

Comando base de verificación, que se repite en cada tarea: `node --test`. Cuando una tarea toque `app.js`, también se ejecuta `node --test tests/seller.test.js`.

## T1. Lectura de usuarios con estado, nombre y visibilidad (funciones puras)

- [x] Crear `tests/seller.test.js` con el arnés de `node:vm`, `localStorage` simulado y `console.warn` sustituido por un contador.
- [x] En `app.js`, añadir `leerUsuariosLegibles()` (devuelve `{ legibles, usuarios }`, avisa una vez con `console.warn` si no son legibles, no escribe).
- [x] Añadir `resolverNombreVendedor(producto, lectura)`, `esProductoVisible(producto, lectura)`, `filtrarProductosVisibles(productos, lectura)` y el envoltorio `obtenerProductosVisibles()`.
- [x] No modificar `obtenerProductos()`, `obtenerUsuarios()` ni `guardarProductos()`.
- [x] Cubrir con usuarios legibles: `vendedorNombre` válido; vacío, con espacios o no texto (se usa el usuario); sin usuario (`null`); visibilidad por existencia de `vendedorId`; producto u usuario sin `id`; orden preservado; entrada no mutada; `<b>Luis</b>` se devuelve como texto.
- [x] Cubrir el fallback D-9: con `marketplace_usuarios` ausente, JSON corrupto o no array: todos los productos con `id` son visibles; el nombre es `null`; `console.warn` se llama una vez; no hay escrituras.
- Archivos: `app.js`, `tests/seller.test.js` (nuevo).
- RF: RF-1, RF-9, RF-15, D-9.
- Hecho cuando: las funciones son puras (salvo el aviso y la lectura); `filtrarProductosVisibles` conserva el orden y no muta; con usuarios ilegibles no se oculta ningún producto; `obtenerProductos()` no cambia.
- Verificación: `node --test tests/seller.test.js && node --test`.

## T2. Evaluación del vendedor: cálculo y formato

- [x] En `app.js`, añadir `calcularEvaluacionVendedor(productos, valoraciones, vendedorId)`, `formatearEvaluacionVendedor(evaluacion)` y `formatearTextoProductosValorados(cantidad)`.
- [x] La evaluación usa `calcularResumenValoraciones()` por producto, promedia las **medias exactas** sin redondear, sin ponderar y sin repetir productos por `id`.
- [x] Excluir productos sin valoraciones válidas, de otros vendedores y entradas corruptas. Incluir agotados. Un producto eliminado no está en la lista y no cuenta.
- [x] El formato usa `formatearMedia()` de la spec 003 (half-up, un decimal, coma).
- [x] Cubrir: 4 y 4,5 → `4,3 de 5 estrellas`; 2,25 y 5 → `3,6`; único 5 → `5,0`; productos sin valoraciones excluidos (no cuentan como 0); otro vendedor excluido; agotado cuenta; eliminado no cuenta; sin valoradas → `hay: false`; sin ponderar (1 valoración frente a 50); `4,24` → `4,2`; `4,25` → `4,3`; singular y plural de productos valorados.
- [x] Cubrir la base de valoraciones con `obtenerValoracionesValidas()`: 6 estrellas, duplicado del mismo pedido y huérfana no entran.
- [x] Cubrir R-2 en la evaluación: con usuarios ilegibles, no hay evaluación (`hay: false` desde la lista validada).
- Archivos: `app.js`, `tests/seller.test.js`.
- RF: RF-2, RF-3, RF-4, RF-5, RF-7, RF-11 (textos).
- Hecho cuando: todos los ejemplos de la spec producen el valor exacto; el redondeo solo ocurre al formatear; el caso de usuarios ilegibles devuelve sin evaluación.
- Verificación: `node --test tests/seller.test.js && node --test`.

## T3. Filtro en inicio, búsqueda, detalle y comentarios; bloqueo de valoración

Parte A. Filtro (no bloqueada):
- [x] `index.js` (`mostrarProductos`) y `busqueda.js` (`mostrarResultados`) usan `obtenerProductosVisibles()`. Mismo orden por vistas.
- [x] `abrirModalProducto` busca solo entre los visibles. Producto oculto: mismo aviso ("Este producto ya no está disponible."), sin sumar vistas y sin guardar.
- [x] Al sumar vistas de un producto visible, `guardarProductos` recibe la **lista completa** (sin filtrar).
- [x] `getProductComments` devuelve `seller_not_found` para un producto oculto (D-11). `obtenerHiloProducto` no muestra nada del producto (C-3).
- [x] `addProductComment`, `editProductComment` y `deleteProductComment` rechazan con `seller_not_found` si el producto está oculto (D-5, D-11), sin escribir.
- [x] Con usuarios ilegibles, ningún producto se oculta ni se rechaza ningún comentario (D-9).

Parte B. Bloqueo de valoración (desbloqueada: contradicciones A, B, D y G resueltas por el usuario; enmienda de la spec 003, RF-1):
- [x] `puedeValorarPedido` y `validarEnvioValoracion` reciben la lectura de usuarios. Pedido Entregado con producto existente y vendedor inexistente (usuarios legibles) → `{ ok: false, reason: "seller_not_found" }`; no se guarda.
- [x] Con usuarios ilegibles, no se bloquea por vendedor (D-10).
- [x] La comprobación se repite antes de guardar.
- [x] Aviso en Pedidos "no se puede valorar porque el producto ya no está disponible": (contradicción B resuelta: mismo aviso que producto eliminado; la lista no cambia).

Pruebas en `tests/seller.test.js`:
- filtro equivalente en inicio y búsqueda (`filtrarProductosVisibles`);
- modal de oculto no suma vistas ni escribe;
- `getProductComments`, add, edit y delete sobre oculto → `seller_not_found`, sin escrituras;
- con usuarios ilegibles, comentarios y modal funcionan como antes;
- abrir un producto visible no borra productos ocultos del almacenamiento;
- (parte B) bloqueo de valoración con `seller_not_found`, vendedor existente sigue `ok`, pedido no Entregado conserva su motivo.

- Archivos: `index.js`, `busqueda.js`, `app.js`, `tests/seller.test.js`.
- RF: RF-9, RF-15, C-3, SP-9, D-5, D-9, D-10, D-11.
- Hecho cuando: la parte A pasa sus pruebas; un producto con vendedor inexistente no aparece en inicio, búsqueda ni detalle, y sus comentarios no se leen ni se escriben; los productos con vendedor válido no cambian; no se pierde ningún producto al guardar. La parte B: un pedido Entregado con vendedor inexistente (usuarios legibles) no es valorable y muestra el aviso de producto eliminado; con usuarios ilegibles no se bloquea.
- Verificación: `node --test tests/seller.test.js && node --test tests/comments.test.js && node --test tests/ratings.test.js && node --test`. Cableado de `index.js` y `busqueda.js`: manual en T9.

## T4. Información del vendedor en la tarjeta

- [x] En `app.js`, añadir `construirInfoVendedor(producto, contexto)` (devuelve `{ nombreVisible, evaluacionVisible, textoAccesible }` o `null`) y `obtenerContextoVendedores()`. Con `legibles: false`, devuelve `null`.
- [x] `crearTarjetaProducto(producto, alTerminar, contexto)`: si no se pasa `contexto`, lo obtiene con `obtenerContextoVendedores()`. Añadir `p.tarjeta-vendedor` con las líneas visibles (`aria-hidden="true"`) y un `span.solo-lector` con el texto accesible completo.
- [x] `index.js` y `busqueda.js` leen el contexto una vez por render y lo pasan a cada tarjeta.
- [x] Sin evaluación: solo `Vendedor: [nombre]`, sin "0", "Sin evaluación" ni sustitutos.
- [x] Sin nombre pero con evaluación: texto de D-4 con la línea visible "Evaluación del vendedor: X,Y de 5 estrellas (N productos valorados)" (contradicción C resuelta por el usuario).
- [x] Nombre con HTML se muestra como texto (`textContent`).
- [x] Con usuarios ilegibles, la tarjeta no muestra nombre ni evaluación (D-9; contradicción E aplicada en su lectura literal).
- [x] Estilos `tarjeta-vendedor` en `index.css`: sin desbordamiento desde 320 px; contraste de texto mínimo 4,5:1 (comprobado por cálculo en pruebas; visual en T9).
- [x] Cubrir en `tests/seller.test.js`: `construirInfoVendedor` con y sin evaluación, con y sin nombre, texto accesible completo, singular y plural, ausencia de correo e identificador, y `null` con usuarios ilegibles.
- Archivos: `app.js`, `index.js`, `busqueda.js`, `index.css`, `tests/seller.test.js`.
- RF: RF-1, RF-2, RF-6, RF-8, RF-11, RF-12, RF-13, D-4.
- Hecho cuando: la tarjeta muestra nombre y evaluación con el texto de la spec; sin evaluación no aparece ningún sustituto; las pruebas de textos pasan; no se leen datos personales.
- Verificación: `node --test tests/seller.test.js && node --test`. Visual en `index.html` y `busqueda.html` a 320 px, 375 px y escritorio: manual en T9.

## T5. Información del vendedor en el modal de detalle

- [x] `abrirModalProducto` añade `div.modal-vendedor` en la zona de datos del producto, con el mismo texto que la tarjeta (usa `construirInfoVendedor` y el contexto).
- [x] El bloque no sustituye la media del producto, su desglose ni el hilo (RF-8). No se añade formulario ni acciones.
- [x] Mismo tratamiento que T4 para la línea visible sin nombre (contradicción C resuelta por el usuario) y para usuarios ilegibles (contradicción E).
- [x] Estilos `modal-vendedor` en `index.css`: sin desbordamiento desde 320 px; foco y contraste sin cambios respecto al resto del modal.
- Archivos: `app.js`, `index.css`.
- RF: RF-1, RF-2, RF-8, RF-11, RF-12, RF-13.
- Hecho cuando: el modal muestra el mismo nombre y evaluación que la tarjeta para el mismo producto; media y desglose del producto no cambian; el modal de un producto oculto no se abre (T3).
- Verificación: `node --test tests/seller.test.js && node --test`. Visual en `index.html` y `busqueda.html`: manual en T9.

## T6. Compatibilidad, robustez y fallback de datos (pruebas)

- [x] En `tests/seller.test.js`, cubrir:
  - producto antiguo sin `vendedorNombre` (usa el nombre actual, con usuarios legibles);
  - `vendedorNombre` vacío, con espacios o no texto;
  - producto corrupto (`null`, sin `id`, `vendedorId` numérico o ausente) omitido sin excepción;
  - claves ausentes (`marketplace_productos`, `marketplace_usuarios`, `marketplace_valoraciones`) sin excepción;
  - JSON corrupto en cada clave;
  - fallback D-9 de punta a punta: con `marketplace_usuarios` ausente o corrupta, inicio, búsqueda y detalle muestran todos los productos sin nombre ni evaluación, y no lanzan excepciones;
  - funciones nuevas sin escrituras: `setItem` no se llama y las claves son las mismas tras cada llamada;
  - datos de otro vendedor no se mezclan.
- [x] Si una prueba revela un fallo, corregir con el ajuste mínimo en `app.js` y documentarlo en la memoria.
- Archivos: `tests/seller.test.js`, `app.js` (solo ajuste mínimo si hace falta).
- RF: RF-9, RF-12, RF-14, RF-15, D-9, Robustez y SP-8.
- Hecho cuando: todas las pruebas de robustez y de fallback pasan; ninguna función nueva escribe en `localStorage`.
- Verificación: `node --test tests/seller.test.js && node --test`.

## T7. Actualización de AGENTS.md

- [x] En `AGENTS.md`, sustituir la frase "el inicio muestra todos los productos ordenados por vistas descendentes" por una frase que indique que inicio y búsqueda muestran solo productos cuyo vendedor existe en `marketplace_usuarios`, ordenados por vistas descendentes, **salvo que `marketplace_usuarios` no sea legible**: en ese caso se muestran todos.
- [x] Documentar que los productos con vendedor inexistente quedan ocultos en inicio, búsqueda, detalle y comentarios, y que sus comentarios no se muestran ni se escriben (C-3, D-5). Ocultar no es borrar.
- [x] Documentar que un pedido Entregado con vendedor inexistente no es valorable (`seller_not_found`), con usuarios legibles (D-10).
- [x] Documentar que el nombre del vendedor es `vendedorNombre` con fallback al usuario, y que la evaluación del vendedor se calcula al cargar y no se guarda.
- [x] No tocar `docs/constitution.md` ni otras reglas de `AGENTS.md`. Mantener el texto en español. Mantener `AGENTS.md` breve.
- Archivos: `AGENTS.md`.
- RF: C-2, C-3, D-5, D-9, D-10, RF-14, RF-15.
- Hecho cuando: la frase obsoleta ya no aparece; el filtro, el fallback y el bloqueo (si está desbloqueado) están documentados; no hay claves nuevas en la lista.
- Verificación: `grep -n "muestra todos los productos" AGENTS.md` (sin resultados) y `node --test`.

## T8. Verificación automatizada completa (sin cambios de código)

- [x] Ejecutar `node --test`: deben pasar las 205 pruebas previas y las nuevas de `tests/seller.test.js`.
- [x] Comprobar que no se han modificado pruebas existentes salvo lo previsto.
- [x] Revisar que las claves de `localStorage` en `app.js` son solo las seis existentes: `grep -n "setItem\|CLAVES" app.js`.
- [x] Comprobar que `obtenerProductos()` no cambia: `git diff -U0 app.js | grep -n "obtenerProductos()"` no muestra cambios en su cuerpo.
- [x] Revisar que solo cambian los archivos de la tabla del plan: `git status` y `git diff --stat`.
- [x] Si algo falla, corregir en la tarea que corresponda y repetir T8. No añadir código nuevo aquí.
- Archivos: ninguno (solo lectura).
- RF: RF-14, RF-15.
- Hecho cuando: `node --test` pasa completo; `git status` solo muestra archivos previstos; no hay claves nuevas; `obtenerProductos()` no cambia.
- Verificación: `node --test`.

## T9. Verificación manual con file:// y memoria

- [x] Abrir `index.html` sin sesión: debe redirigir a `inicioSesion.html`.
- [x] Con datos ficticios: dos productos del mismo vendedor, valorados por compradores con 4 y 4,5. La evaluación debe mostrar **4,3 de 5 estrellas** en tarjeta y modal, con el nombre "Vendedor: [nombre]".
- [x] Un tercero autenticado ve el mismo nombre y la misma evaluación; el vendedor también.
- [x] Vendedor eliminado en un entorno de prueba: sus productos no aparecen en inicio ni en búsqueda; el detalle no se abre; sus comentarios no se muestran ni se pueden escribir.
- [x] Pedido Entregado de ese vendedor: no se puede valorar (`seller_not_found`) y muestra el aviso en Pedidos ("No se puede valorar porque el producto ya no está disponible.").
- [x] Usuarios ilegibles (borrar `marketplace_usuarios` o dejar JSON corrupto en un entorno de prueba, no en datos reales): todos los productos siguen visibles, sin nombre ni evaluación, y aparece un único aviso en consola.
- [x] Un producto de vendedor válido sin valoraciones muestra solo el nombre.
- [x] Recargar tras valorar en otra pestaña: la evaluación se actualiza.
- [x] Responsive: 320 px, 375 px y escritorio sin scroll horizontal en inicio, búsqueda y modal.
- [x] Teclado: el foco llega al modal y vuelve a su origen; el texto de vendedor no añade foco extra.
- [x] Lector de pantalla (si está disponible): el texto completo se anuncia una sola vez (R-7; verificado el DOM `aria-hidden="true"` + `.solo-lector`, pendiente de lector real).
- [x] Contraste del texto de vendedor y de la evaluación ≥ 4,5:1.
- [x] Consola sin errores durante el flujo principal con datos legibles. El aviso de D-9 solo aparece con usuarios ilegibles.
- [x] `localStorage`: solo existen las seis claves de siempre.
- [x] Actualizar `MEMORY.md` (máximo ~50 líneas): estado, decisiones D-1 a D-11, riesgos R-1 a R-11, contradicciones A a G abiertas, resultados de `node --test` y verificación manual. Eliminar lo que ya no aporte.
- Archivos: `MEMORY.md` (solo escritura de memoria).
- RF: RF-1 a RF-15.
- Hecho cuando: la checklist manual está completa sin fallos en lo desbloqueado; `node --test` pasa; `MEMORY.md` refleja el estado final y las contradicciones abiertas (A a G).
- Verificación: `node --test` y checklist manual de esta tarea.
