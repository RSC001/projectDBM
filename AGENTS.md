# AGENTS.md

## Proyecto
Marketplace estudiantil estático construido solo con HTML, CSS y JavaScript clásico. Sin gestor de paquetes, framework, paso de compilación ni servidor; la lógica se prueba con `node --test` sin dependencias. Debe seguir funcionando al abrir `index.html` directamente con `file://`.

## Forma de trabajar
- Haz sólo lo que se pide: no añadas funcionalidades por tu cuenta.
- Cambios pequeños y enfocados; no reescribas lo que ya funciona.
- Al terminar, resume qué has cambiado y cualquier decisión que deba revisar.

## Memoria
- Al empezar, lee 'MEMORY.md'  para conocer el estado del proyecto y las decisiones tomadas.
- Al terminar una tarea, actualízalo: estado actual, decisiones importantes (con su porqué) y errores a evitar.
- Mantenlo breve (máximo ~50 líneas): resume o elimina lo que ya no aporte.
- Si algo se convierte en una regla permanente, propón moverlo a 'AGENTS.md' en lugar de dejarlo en la memoria.
- No guardes nunca datos sensibles (claves, tokens, datos personales).

## Límites
- Siempre: mantener los textos en español.
- Siempre: actualizar 'MEMORY.md' al terminar cada tarea.
- Pregunta antes: crear archivos nuevos, cambiar el formato de los datos guardados.
- Nunca: añadir dependencias, frameworks o un paso de build.

## Verificación
- La lógica se verifica con `node --test` (sin dependencias). No hay comandos de lint ni typecheck; verifica la interfaz manualmente en un navegador y conserva el soporte para `file://`.
- Abre `index.html` sin sesión: debe redirigir a `inicioSesion.html`.
- Borra las claves de localStorage indicadas abajo para volver a un estado limpio.
- Flujo principal: registro -> inicio de sesión -> publicar producto -> abrir detalle -> comprar con cantidad -> revisar Pedidos y Ventas -> buscar/filtrar -> cerrar sesión. Para valoraciones, añade entregar un pedido -> valorar con 1–5 estrellas -> comprobar media, recuento, desglose e hilo.
- `sembrarDatos.html` borra primero `marketplace_valoraciones` y, si ese borrado falla, no reemplaza usuarios/productos ni limpia la sesión.
- La app no trae productos de ejemplo. Los datos de prueba opcionales están en `datosPrueba.js`; cárgalos desde `sembrarDatos.html`, que reemplaza usuarios/productos y limpia la sesión. Las credenciales están en `usuariosPrueba.txt`.

## Arquitectura
- `app.js` es el entorno compartido. Se carga en `<head>` sin `defer` ni módulos porque ejecuta `protegerPagina()` de inmediato.
- Los scripts de página (`index.js`, `busqueda.js`, etc.) se cargan al final de `<body>` y usan funciones globales declaradas en `app.js`.
- No convertir a módulos ES: `file://` bloquea las importaciones de módulos.
- `<html data-pagina="...">` selecciona el comportamiento de la página. Las páginas protegidas están listadas en `protegerPagina()`; agrega allí cualquier página protegida nueva.
- `index.css` es la base compartida (nav, formularios, tarjetas, modal, reglas adaptativas). Las demás páginas enlazan `index.css` más su propio CSS.
- `CATEGORIAS` en `app.js` es la única fuente de categorías; las listas desplegables se llenan con `llenarSelectCategorias()`.

## Datos y comportamiento
- Claves de localStorage: `marketplace_usuarios`, `marketplace_sesion`, `marketplace_productos`, `marketplace_pedidos`, `marketplace_mensajes` y `marketplace_valoraciones`. No se permiten claves adicionales.
- `marketplace_pedidos` guarda pedidos y marcadores internos de reconciliación; `marketplace_mensajes`, los mensajes de cada pedido; `marketplace_valoraciones`, las valoraciones de producto.
- Sólo el comprador de un pedido `Entregado` con producto existente puede valorar; las valoraciones son inmutables, anónimas en la interfaz (sin nombre, correo ni identificador del comprador) y no se editan ni eliminan.
- La sesión guarda `{id, correo, nombre}`. Las contraseñas se guardan en texto plano en `marketplace_usuarios`; es una demo local, no autenticación segura para producción.
- Forma de producto: `id, nombre, categoria, precio, imagen (data URL), cantidad, vistas, vendedorId, vendedorNombre, fecha`.
- Abrir el modal de producto incrementa `vistas`; el inicio y la búsqueda muestran solo los productos cuyo vendedor existe en `marketplace_usuarios` (en inicio, ordenados por vistas descendentes), salvo que `marketplace_usuarios` no sea legible, en cuyo caso no se oculta ningún producto.
- Los productos con vendedor inexistente (con `marketplace_usuarios` legible) quedan ocultos en inicio, búsqueda, detalle y comentarios sin borrarse de `marketplace_productos`; sus comentarios no se muestran ni se escriben (`seller_not_found`), y un pedido `Entregado` cuyo vendedor no existe tampoco es valorable (`seller_not_found`).
- Cada producto muestra el nombre del vendedor (`vendedorNombre` con fallback al usuario en `marketplace_usuarios`) y la evaluación del vendedor (media de las medias exactas de sus productos valorados, calculada al cargar y sin guardarse en `localStorage`; si `marketplace_usuarios` no es legible, no se muestran nombre ni evaluación).
- Comprar desde el modal descuenta la cantidad elegida y crea un pedido Pendiente con código de entrega. No hay carrito ni proceso de pago.
- Pedidos y Ventas vive en `pedidos.html` con dos pestañas y detalle modal; el chat se cierra al entregar o cancelar el pedido.
- Las imágenes se redimensionan/comprimen a JPEG con lado máximo de 1000px antes de guardarse; límite de entrada de 10 MB. Cuidado con la cuota de localStorage.
- La búsqueda es del lado del cliente mediante `?q=` y combina categoría con rangos de precio fijos.
- Los precios usan `$` y formato `es-ES`. Los textos de la interfaz y los identificadores del código están en español; mantenlos así.

## Alcance
- Mantén el proyecto sin dependencias y limitado a las páginas estáticas existentes. `sembrarDatos.html`, `datosPrueba.js` y `usuariosPrueba.txt` son ayudas solo para pruebas. No agregues backend, frameworks, herramientas de compilación ni funciones adicionales salvo que se soliciten explícitamente.
