# MEMORY.md - Marketplace estudiantil

## Estado actual
- v1 funcional: registro/login, publicar producto, buscar/filtrar, comprar hasta agotar y cerrar sesión. Datos en localStorage.
- Rediseño "tablón del campus" aplicado en inicio, auth, búsqueda, publicación y cargador de datos.
- Responsive verificado en 1440, 768 y 390 px. Flujo completo probado en Chromium con `file://`, sin errores de consola.
- Datos de prueba opcionales: 10 usuarios y 15 productos desde `sembrarDatos.html`.

## Decisiones
- Paleta: papel `#eef1e6`, superficie `#fffdf6`, tinta `#111c17`, cobalto `#2547e8`, limón `#dcf45f`, coral `#f3654a`.
- Tipografía: Georgia para titulares y Segoe UI/system para interfaz; sin fuentes ni dependencias externas.
- Hero de inicio en cobalto con ticket de búsqueda inclinado; tarjetas con borde de tinta, sombra dura y etiquetas de categoría en limón.
- Auth con panel lateral cobalto; el panel se oculta a ≤860 px. La nav se compacta a ≤400 px.
- `nav-enlaces-simple` evita la segunda fila en las páginas con un solo enlace de navegación.
- Se conservaron clases, variables y contratos de datos previos. Nuevas variables: `--limon`, `--coral`, `--fuente-display`, `--fuente-texto`.

## Próximos pasos
- No hay pendientes funcionales conocidos. Revisar copys si se pide.
- Si se añaden páginas, enlazar `index.css` y respetar el sistema visual.
- Evitar volver a gradientes índigo/morado, sombras suaves genéricas o tipografías externas.
