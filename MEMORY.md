# MEMORY.md - Marketplace estudiantil

## Estado actual
- v1 funcional: registro/login, publicar producto, buscar/filtrar, comprar hasta agotar y cerrar sesión. Datos en localStorage.
- Rediseño "tablón del campus" aplicado en inicio, auth, búsqueda, publicación y cargador de datos.
- Responsive verificado en 1440, 768, 375, 360 y 320 px. Flujo completo probado en Chromium y Brave con `file://`, sin errores de consola.
- Prueba final en Brave: 3 productos nuevos, login, búsqueda, filtros y compra hasta agotar. Captura móvil en `captura-movil-375.png`.
- Datos de prueba opcionales: 10 usuarios y 15 productos desde `sembrarDatos.html`.

## Decisiones
- Paleta: papel `#eef1e6`, superficie `#fffdf6`, tinta `#111c17`, cobalto `#2547e8`, limón `#dcf45f`, coral `#f3654a`.
- Tipografía: Georgia para titulares y Segoe UI/system para interfaz; sin fuentes ni dependencias externas.
- Hero de inicio en cobalto con ticket de búsqueda inclinado; tarjetas con borde de tinta, sombra dura y etiquetas de categoría en limón.
- Auth con panel lateral cobalto; el panel se oculta a ≤860 px. La nav se compacta a ≤400 px.
- `nav-enlaces-simple` evita la segunda fila en las páginas con un solo enlace de navegación.
- Se conservaron clases, variables y contratos de datos previos. Nuevas variables: `--limon`, `--coral`, `--fuente-display`, `--fuente-texto`.
- `docs/constitution.md` fija seis principios: stack mínimo, specs primero, separación lógica/UI, tests con `node --test` sin dependencias, datos ficticios y código en inglés/interfaz y docs en español.
- Spec `001-comments-section-for-product` redactada: hilo por producto, un nivel de respuestas, edición propia y moderación del vendedor.
- Plan técnico creado: comentarios anidados en `marketplace_productos`, lógica pura en `app.js`, render en `comments-ui.js` y tests con `node --test`.
- T1-T6 implementadas: lógica pura y persistencia en `app.js`, UI en `comments-ui.js`, scripts en inicio/búsqueda y estilos en `index.css`; 33 pruebas, todas correctas.
- Bug corregido en acciones de comentarios: los botones llevaban `data-comment-id` y `closest` devolvía el botón, no el artículo; ahora se usa `closest("article.comentario")`.

## Próximos pasos
- T7: verificar manualmente en navegador con `file://`, incluido responder, editar, eliminar en cascada, persistencia y responsive.
- No hay pendientes funcionales conocidos fuera de esa verificación. Revisar copys si se pide.
- Si se añaden páginas, enlazar `index.css` y respetar el sistema visual.
- Evitar volver a gradientes índigo/morado, sombras suaves genéricas o tipografías externas.
