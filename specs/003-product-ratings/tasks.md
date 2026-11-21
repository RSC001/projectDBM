# Tareas: valoración de productos con estrellas integrada en los comentarios

Orden de ejecución: T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8 → T9 → T10.
T1 es obligatoria y previa a crear o usar `marketplace_valoraciones`. T10 es sólo verificación y memoria; no mezcla implementación nueva.

> Nota (spec 004, T3 parte B): la elegibilidad de RF-1 incluye ahora el vendedor. Un pedido Entregado cuyo vendedor ya no existe (con `marketplace_usuarios` legible) se rechaza con `seller_not_found`; con usuarios ilegibles no se bloquea. Ver enmienda en `spec.md`, RF-1.

## T1. Enmienda documental previa

- [x] En `docs/constitution.md`, punto 5, autorizar `marketplace_valoraciones` como única excepción nueva y sexta clave; mantener la prohibición de cualquier otra clave y el formato de las cinco existentes.
- [x] En `docs/constitution.md`, punto 6, armonizar “Código en inglés” con la decisión D-17: los identificadores nuevos se escriben en español, coherentes con `AGENTS.md`, la interfaz y la documentación.
- [x] En `AGENTS.md`, actualizar la lista de claves a seis y documentar: valoraciones en `marketplace_valoraciones`, sólo comprador de pedido `Entregado` con producto existente, inmutables, anónimas en la interfaz, `sembrarDatos.html` las borra primero y verificación con `node --test` más flujo manual con `file://`.
- [x] No crear todavía la clave, no modificar código, HTML, CSS, pruebas ni la spec 001.
- Archivos: `docs/constitution.md`, `AGENTS.md`.
- RF: RF-10, RF-12 (D-1, D-17) y proceso de la spec.
- Hecho cuando: la constitución y `AGENTS.md` autorizan la sexta clave y los identificadores en español; no existe todavía ninguna referencia a `marketplace_valoraciones` en el código; las 112 pruebas actuales siguen pasando.
- Verificación: `node --test`.

## T2. Modelo puro, validación, elegibilidad y unicidad

- [x] Añadir en `app.js` las funciones puras `validarEstrellas`, `normalizarComentarioValoracion`, `crearValoracion`, `esValoracionAlmacenadaValida`, `seleccionarValoracionesUnicas`, `resolverValoracionesValidas`, `puedeValorarPedido` y `obtenerEstadoValoracionPedido`.
- [x] Validar estrellas enteras 1–5 y rechazar 0, 6, negativos, decimales, cadenas, `null`, `NaN`, objetos y selección vacía.
- [x] Validar comentario opcional: ausencia, recorte, sólo espacios como ausente, 500/501 puntos de código y texto plano.
- [x] Implementar la validez global: pedido existente y `Entregado`, producto histórico coincidente, comprador coincidente, participantes existentes y producto actual existente.
- [x] Implementar el descarte determinista de duplicados por `pedidoId`: fecha más antigua y, en empate, `id` menor como texto.
- [x] Crear `tests/ratings.test.js` con el arnés `node:vm`/`localStorage` simulado, sin dependencias.
- [x] Cubrir aceptación/rechazo de estrellas, comentario, contrato, permisos, estados, producto agotado/eliminado, pedido ajeno, vendedor, tercero, sesión y duplicados.
- Archivos: `app.js`, `tests/ratings.test.js`.
- RF: RF-1, RF-2, RF-3, RF-4, RF-6, RF-11, RF-12.
- Hecho cuando: las funciones puras no leen `localStorage` ni el DOM, las reglas devuelven motivos estables y las pruebas de modelo/permisos/unicidad pasan.
- Verificación: `node --test tests/ratings.test.js`.

## T3. Persistencia, envío atómico y robustez

- [x] Añadir `CLAVES.valoraciones = "marketplace_valoraciones"` sólo después de completar T1.
- [x] Implementar `obtenerValoracionesCrudas`, `guardarValoraciones`, `obtenerValoracionesValidas` y `obtenerValoracionDePedido`.
- [x] Tratar clave ausente, valor que no es array, lectura fallida y registros corruptos como vacío/omitido, sin borrar datos.
- [x] Implementar `enviarValoracion(pedidoId, estrellas, comentario, sesion, opciones)` con relectura de sesión, pedido, producto, usuarios y valoraciones; doble comprobación de duplicado; una única escritura de la lista fresca.
- [x] Devolver motivos estables (`no_session`, `order_not_found`, `invalid_order`, `forbidden`, `invalid_state`, `product_not_found`, `already_rated`, `invalid_stars`, `invalid_comment`, `save_failed`, `storage_full`) y no confirmar éxito si falla el guardado.
- [x] Distinguir cuota llena mediante `setItem` protegido; no dejar valoración a medias ni actualizar la media.
- [x] Probar clave ausente/no array, recarga, huérfanos de pedido/comprador/vendedor/producto, duplicados, carrera simulada, fallo de escritura, cuota, sesión perdida y ausencia de claves adicionales.
- [x] Cubrir doble envío y doble clic: un solo registro; dos pedidos distintos del mismo producto: dos valoraciones.
- Archivos: `app.js`, `tests/ratings.test.js`.
- RF: RF-1, RF-3, RF-4, RF-5, RF-6, RF-10, RF-11, RF-12.
- Hecho cuando: la valoración persiste, los huérfanos/corruptos se omiten sin romper, un fallo no devuelve éxito y sólo se crea `marketplace_valoraciones` como clave nueva.
- Verificación: `node --test tests/ratings.test.js`.

## T4. Agregados, media, recuento, desglose y formato español

- [x] Implementar `calcularResumenValoraciones`, `redondearMediaHalfUp`, `formatearMedia`, `formatearRecuentoValoraciones`, `formatearResumenValoraciones`, `textoAccesibleValoraciones`, `formatearDesgloseValoraciones` y `formatearEtiquetaEstrellas`.
- [x] Calcular sólo con valoraciones válidas del producto; sin valoraciones, `hay: false` y sin media, sin “0 valoraciones” y sin desglose.
- [x] Aplicar half-up a un decimal: 4,25 → 4,3; 4,24 → 4,2; coma española y un decimal siempre (`5,0`).
- [x] Formatear recuento singular/plural y desglose 5/4/3/2/1 con textos accesibles.
- [x] Añadir pruebas de una y varias valoraciones, medias exactas, redondeo, coma, recuento y desglose.
- Archivos: `app.js`, `tests/ratings.test.js`.
- RF: RF-7, RF-13.
- Hecho cuando: los agregados coinciden para todos los espectadores, el formato es exacto y las pruebas de media/recuento/desglose pasan.
- Verificación: `node --test tests/ratings.test.js`.

## T5. Formulario de valoración en el detalle del pedido

- [x] En `pedidos.js`, añadir una sección de valoración sólo para el comprador del pedido; no mostrarla al vendedor ni a terceros.
- [x] Cubrir estados: `Pendiente` (aviso, sin formulario), `Cancelado` (aviso, sin formulario), `Entregado` con producto eliminado (aviso, sin formulario), `Entregado` sin valoración (formulario) y `Entregado` con valoración (modo lectura).
- [x] Implementar el formulario con `fieldset` y `legend` “Tu calificación”, cinco radios nativos 1–5 con etiquetas “1 estrella” a “5 estrellas”, sin preselección.
- [x] Añadir estrellas visuales decorativas (`aria-hidden`), texto “N de 5 estrellas”, `textarea` opcional de 500 puntos de código, ayuda y error en `role="alert"`/`aria-live="assertive"` asociado con `aria-describedby`.
- [x] Deshabilitar el botón desde la primera activación; si falla el guardado, rehabilitarlo y mostrar el error sin confirmar éxito.
- [x] En éxito: anunciar “Valoración enviada: N de 5 estrellas” con `aria-live="polite"`, sustituir el formulario por la valoración en modo lectura, repintar la lista y mover el foco al resumen/confirmación.
- [x] No mostrar nombre, correo ni identificador del comprador en la valoración; no ofrecer editar, eliminar ni responder.
- [x] Añadir estilos en `pedidos.css` para formulario, estrellas, lectura, errores, foco y 320 px.
- Archivos: `pedidos.js`, `pedidos.html` (sólo si hace falta un contenedor), `pedidos.css`.
- RF: RF-1, RF-2, RF-3, RF-4, RF-5, RF-7, RF-12, RF-13.
- Hecho cuando: el comprador valora una vez desde un pedido `Entregado`, el vendedor/terceros no ven formulario, los estados no valorables se explican y el foco/errores/confirmación funcionan con teclado.
- Verificación: `node --test tests/ratings.test.js` y comprobación manual con `file://`.

## T6. Visualización en tarjeta y modal del producto

- [x] En `crearTarjetaProducto()`, mostrar `"X,Y de 5 estrellas · N valoraciones"` sólo si hay al menos una valoración válida; sin media, sin “0 valoraciones” y sin desglose en la tarjeta.
- [x] Añadir alternativa textual accesible a la media de la tarjeta.
- [x] En el modal de producto, envolver la imagen en un contenedor con posición relativa y mostrar la media sobre la imagen en la esquina inferior derecha cuando exista.
- [x] Garantizar texto visible suficiente, contraste mínimo 4.5:1, borde/fondo sólido y alternativa textual completa; no depender sólo de icono o color.
- [x] Ocultar media y distintivo si no hay valoraciones; no mostrar el formulario de valoración en tarjeta ni modal.
- [x] Añadir estilos en `index.css` y comprobar que no hay desbordes a 320 px.
- Archivos: `app.js`, `index.css`.
- RF: RF-7, RF-13.
- Hecho cuando: tarjeta y modal muestran la misma media/recuento, el modal la coloca abajo a la derecha con contraste y un producto sin valoraciones no muestra ningún sustituto.
- Verificación: `node --test tests/ratings.test.js` y comprobación manual con `file://`.

## T7. Recordatorios: distintivo, aviso y contador de navegación

- [x] Añadir `contarPendientesValoracion`, `esPedidoPendienteDeValorar` y `actualizarContadorValoraciones` en `app.js`.
- [x] Mostrar el distintivo “Sin valorar” en la tarjeta del listado de Pedidos sólo para el comprador, pedido `Entregado`, producto existente y sin valoración válida.
- [x] Mostrar el aviso “Sin valorar” en el detalle del mismo pedido, además del distintivo; ambos coexisten.
- [x] Mostrar el contador visible en el enlace “Pedidos y Ventas” de la navegación autenticada (inicio, búsqueda, publicación y Pedidos y Ventas) con número y texto accesible completo `"3 pedidos pendientes de valorar"` / `"1 pedido pendiente de valorar"`.
- [x] Ocultar el contador en cero; actualizarlo al cargar cada página y después de valorar.
- [x] Excluir vendedor, terceros, Pendiente, Cancelado, producto eliminado y pedidos ya valorados.
- [x] Añadir estilos en `index.css`/`pedidos.css` y comprobar que el contador no desborda la navegación a 320 px.
- Archivos: `app.js`, `pedidos.js`, `index.css`, `pedidos.css`.
- RF: RF-9, RF-13.
- Hecho cuando: el comprador ve los tres recordatorios a la vez, desaparecen al valorar, el contador baja y no se muestran a vendedor ni terceros.
- Verificación: `node --test tests/ratings.test.js` y comprobación manual con `file://`.

## T8. Borrado previo de valoraciones en `sembrarDatos.html`

- [x] Modificar el script inline de `sembrarDatos.html` para ejecutar `localStorage.removeItem("marketplace_valoraciones")` **antes** de escribir usuarios/productos y antes de eliminar la sesión.
- [x] Si el borrado de valoraciones falla: mostrar error, no escribir usuarios ni productos, no eliminar la sesión, no mostrar acciones de éxito y no confirmar la carga.
- [x] Mantener el reemplazo de usuarios/productos, la limpieza de sesión y la no modificación de pedidos y mensajes.
- [x] Crear `tests/seed.test.js` con `node:vm` y DOM/localStorage simulados para verificar el orden de operaciones y el fallo del borrado.
- Archivos: `sembrarDatos.html`, `tests/seed.test.js`.
- RF: RF-10, RF-14.
- Hecho cuando: el test confirma que las valoraciones se borran primero; si falla, no se reemplazan datos ni se limpia sesión; pedidos y mensajes no se tocan.
- Verificación: `node --test tests/seed.test.js`.

## T9. Integración en el hilo, orden nuevo y actualización de la spec 001

- [x] Implementar `obtenerTituloHilo`, `construirHiloProducto` y `obtenerHiloProducto` en `app.js`.
- [x] Ordenar raíces (comentarios principales y valoraciones) de más reciente a más antiguo por fecha y, en empate, `id` ascendente; mantener respuestas de cada comentario principal de más antiguo a más reciente.
- [x] Integrar `comments-ui.js` con `obtenerHiloProducto`: título dinámico “Valoraciones”/“Comentarios”/“Comentarios y valoraciones”, desglose 5/4/3/2/1 justo antes de la lista y entradas de valoración anónimas sin acciones.
- [x] Conservar en los comentarios autor, etiqueta “Vendedor”, fecha, texto, respuestas y acciones de responder/editar/eliminar.
- [x] No mostrar el formulario de valoración en el hilo; el formulario sigue en el detalle del pedido.
- [x] Actualizar `specs/001-comments-section-for-product/spec.md` para registrar que el hilo integrado ordena raíces de más reciente a más antiguo y respuestas cronológicas, sin cambiar el resto de comentarios.
- [x] Añadir/ajustar pruebas en `tests/comments.test.js` para el hilo integrado y el orden; mantener las pruebas existentes de comentarios.
- [x] Añadir pruebas de títulos, mezcla de comentarios/valoraciones, empate por id, respuestas no invertidas, valoración no respondible y acciones de comentarios.
- Archivos: `app.js`, `comments-ui.js`, `index.css`, `specs/001-comments-section-for-product/spec.md`, `tests/comments.test.js`, `tests/ratings.test.js`.
- RF: RF-7, RF-8, RF-13, RF-14.
- Hecho cuando: el hilo mezcla comentarios y valoraciones con el orden exigido, las valoraciones son anónimas y sin acciones, los comentarios conservan las suyas y las pruebas de comentarios siguen pasando.
- Verificación: `node --test tests/comments.test.js && node --test tests/ratings.test.js`.

## T10. Verificación final y memoria

- [ ] Ejecutar `node --test` y comprobar que pasan las pruebas nuevas y las 112 existentes de comentarios y pedidos.
- [ ] Verificar manualmente con `file://`: registro, login, compra, entrega, valoración con 1–5 estrellas, sin/con comentario, 500/501, doble envío, permisos, producto agotado/eliminado, media/recuento/desglose, media sobre imagen, hilo, recordatorios, contador, persistencia y recarga.
- [ ] Ejecutar `sembrarDatos.html` y comprobar que no queda ninguna valoración anterior y que pedidos, mensajes y vistas siguen funcionando.
- [x] Probar fallo de cuota, datos corruptos/huérfanos, teclado, lector de pantalla, foco, contraste, consola sin errores y responsive a 320/375/escritorio.
  - Nota: prueba manual reportada por la usuaria en Brave Browser, sin fallos; lector de pantalla no especificado.
- [ ] Confirmar que sólo se añadió `marketplace_valoraciones` y que las cinco claves existentes conservan su formato.
- [ ] Actualizar `MEMORY.md` con estado, decisiones, riesgos aceptados, resultados de pruebas y verificación manual.
- Archivos: `MEMORY.md` y revisión del resto.
- RF: RF-1 a RF-14.
- Hecho cuando: `node --test` pasa completo, el flujo manual con `file://` funciona sin errores de consola ni scroll horizontal, no hay regresiones y `MEMORY.md` refleja el estado final.
- Verificación: `node --test` y checklist manual de la sección 11.5 del plan.
