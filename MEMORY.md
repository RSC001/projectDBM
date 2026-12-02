# MEMORY.md - Marketplace estudiantil

## Estado actual
- Marketplace estático (HTML/CSS/JS clásico, `file://`, sin dependencias ni build). Incluye registro/login, publicación, búsqueda, compra con cantidad, comentarios (spec 001), Pedidos y Ventas (spec 002), valoraciones con estrellas (spec 003) e información del vendedor (spec 004).
- Spec 004 (nombre y evaluación del vendedor): implementada (T1–T9 completadas).
- Documentación técnica modular: `README.md` y `docs/01-desarrollo-y-arquitectura.md` a `docs/05-casos-especificos-y-excepciones.md` (compatible con GitHub y exportación Pandoc a PDF/DOCX).
- `node --test`: 304/304 en verde (99 seller, 74 ratings, 79 orders, 49 comments, 3 seed).
- Claves en `localStorage`: solo las 6 autorizadas (`marketplace_usuarios`, `marketplace_sesion`, `marketplace_productos`, `marketplace_pedidos`, `marketplace_mensajes`, `marketplace_valoraciones`). La evaluación del vendedor no se persiste.

## Decisiones clave
- Paleta "tablón del campus": papel `#eef1e6`, superficie `#fffdf6`, tinta `#111c17`, cobalto `#2547e8`, limón `#dcf45f`, coral `#f3654a`; Georgia para titulares.
- Pedidos (spec 002): copia histórica inmutable (`Pendiente`, `Entregado`, `Cancelado`) y marcadores `pending_purchase`/`pending_cancel`.
- Valoraciones (spec 003): solo comprador de pedido `Entregado` con producto y vendedor existentes; inmutables y anónimas en UI; duplicados por `pedidoId` conservan la más antigua; relectura antes de escribir; `sembrarDatos.html` borra `marketplace_valoraciones` primero.
- Spec 004 (D-1 a D-11) y contradicciones A–G:
  - D-1: `filtrarProductosVisibles` / `obtenerProductosVisibles()` filtran sin tocar `obtenerProductos()`, evitando borrar productos ocultos al guardar vistas o compras.
  - D-2: Evaluación del vendedor = media no ponderada de las medias exactas de sus productos con valoraciones válidas (incluye agotados, excluye sin valoraciones o eliminados); redondeo half-up a 1 decimal (coma `es-ES`) solo al formatear.
  - D-3 / D-7: `obtenerContextoVendedores()` se lee una vez por render y se pasa a `crearTarjetaProducto`; `comprarProducto` conserva su propio fallback de nombre sin tocar la ruta de compra.
  - D-4 (C resuelta): Nombre del vendedor = `vendedorNombre` (recortado) con fallback al usuario en `marketplace_usuarios`. Línea de evaluación visible en tarjeta y modal: `Evaluación del vendedor: X,Y de 5 estrellas (N productos valorados)` (o `1 producto valorado`). Sin evaluación, solo se muestra `Vendedor: [nombre]`.
  - D-5 / D-10 / D-11 (A, B, D, G resueltas): Producto con vendedor inexistente (con `marketplace_usuarios` legible) queda oculto en inicio, búsqueda, detalle y comentarios (`seller_not_found`, sin sumar vistas ni permitir lecturas/escrituras de comentarios). Pedido `Entregado` con vendedor inexistente no es valorable (`seller_not_found`) y en Pedidos muestra el aviso `"No se puede valorar porque el producto ya no está disponible."`.
  - D-6: Líneas visibles con `aria-hidden="true"` y `span.solo-lector` con el texto accesible completo para evitar lectura duplicada.
  - D-8: Sin página ni filtro por vendedor.
  - D-9 (E resuelta): Si `marketplace_usuarios` falta, es JSON corrupto o no es array (`legibles: false`), no se oculta ningún producto, se omiten nombre y evaluación en tarjeta y modal, no se bloquea por vendedor y se emite un único `console.warn` por carga. (F: matiz documentado en `AGENTS.md`).

## Riesgos aceptados (R-1 a R-11)
- R-1 / R-2 / R-11: Con usuarios legibles, productos de vendedor inexistente se ocultan sin borrarse; con `marketplace_usuarios` ilegible el catálogo sigue visible sin nombre ni evaluación y `obtenerValoracionesValidas()` descarta valoraciones hasta restaurar usuarios.
- R-3 / R-6 / R-8: Eliminación de productos latente (sin UI); fallback de nombre duplicado respecto a compra por RF-15; productos antiguos sin `vendedorNombre` usan el nombre actual del usuario.
- R-4 / R-5 / R-10: Bloqueo `seller_not_found` en elegibilidad y envío; cálculo en memoria por carga acotado con contexto por render; abrir producto oculto no suma vistas ni escribe.
- R-7: DOM accesible (`aria-hidden` + `.solo-lector`) verificado; pendiente prueba con lector de pantalla real.
- Generales: carreras entre pestañas sin CAS en `localStorage`, cuota llena (`storage_full`), código de entrega sin límite de intentos y contraseñas en texto plano (demo local).

## Verificación T9 (Brave headless vía CDP, perfil temporal, `file://`)
- Sin sesión, `index.html` redirige a `inicioSesion.html`.
- Dos productos del mismo vendedor valorados con 4 y 4,5 muestran `Vendedor: Lucía Martín` y `Evaluación del vendedor: 4,3 de 5 estrellas (2 productos valorados)` en tarjeta y modal (también para tercero y propio vendedor); producto sin valoraciones muestra solo `Vendedor: [nombre]`; recargar tras nueva valoración actualiza la evaluación (a 3,8).
- Vendedor eliminado: productos ocultos en inicio y búsqueda; modal no abre ni suma vistas; comentarios y valoración bloqueados con `seller_not_found` y aviso en Pedidos.
- `marketplace_usuarios` ilegible: todos los productos visibles sin nombre ni evaluación y un único `console.warn`.
- Responsive 320/375/1280 sin scroll horizontal; foco al abrir/cerrar modal con Escape sin tabstops extra; contraste 17,16:1 (≥ 4,5:1); consola sin errores; solo las 6 claves en `localStorage`.
