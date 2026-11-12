# AGENTS.md

## Proyecto
Marketplace estudiantil estático construido solo con HTML, CSS y JavaScript clásico. Sin gestor de paquetes, framework, paso de compilación, servidor ni suite de pruebas. Debe seguir funcionando al abrir `index.html` directamente con `file://`.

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
- No existen comandos de lint, typecheck ni pruebas. Verifica los cambios manualmente en un navegador y conserva el soporte para `file://`.
- Abre `index.html` sin sesión: debe redirigir a `inicioSesion.html`.
- Borra las claves de localStorage indicadas abajo para volver a un estado limpio.
- Flujo principal: registro -> inicio de sesión -> publicar producto -> abrir detalle -> comprar hasta que el stock llegue a 0 -> buscar/filtrar -> cerrar sesión.
- La app no trae productos de ejemplo. Los datos de prueba opcionales están en `datosPrueba.js`; cárgalos desde `sembrarDatos.html`, que reemplaza usuarios/productos y limpia la sesión. Las credenciales están en `usuariosPrueba.txt`.

## Arquitectura
- `app.js` es el entorno compartido. Se carga en `<head>` sin `defer` ni módulos porque ejecuta `protegerPagina()` de inmediato.
- Los scripts de página (`index.js`, `busqueda.js`, etc.) se cargan al final de `<body>` y usan funciones globales declaradas en `app.js`.
- No convertir a módulos ES: `file://` bloquea las importaciones de módulos.
- `<html data-pagina="...">` selecciona el comportamiento de la página. Las páginas protegidas están listadas en `protegerPagina()`; agrega allí cualquier página protegida nueva.
- `index.css` es la base compartida (nav, formularios, tarjetas, modal, reglas adaptativas). Las demás páginas enlazan `index.css` más su propio CSS.
- `CATEGORIAS` en `app.js` es la única fuente de categorías; las listas desplegables se llenan con `llenarSelectCategorias()`.

## Datos y comportamiento
- Claves de localStorage: `marketplace_usuarios`, `marketplace_sesion`, `marketplace_productos`.
- La sesión guarda `{id, correo, nombre}`. Las contraseñas se guardan en texto plano en `marketplace_usuarios`; es una demo local, no autenticación segura para producción.
- Forma de producto: `id, nombre, categoria, precio, imagen (data URL), cantidad, vistas, vendedorId, vendedorNombre, fecha`.
- Abrir el modal de producto incrementa `vistas`; el inicio muestra todos los productos ordenados por vistas descendentes.
- Comprar decrementa `cantidad` en 1 y deshabilita los controles de compra en 0. No hay carrito ni proceso de pago.
- Las imágenes se redimensionan/comprimen a JPEG con lado máximo de 1000px antes de guardarse; límite de entrada de 10 MB. Cuidado con la cuota de localStorage.
- La búsqueda es del lado del cliente mediante `?q=` y combina categoría con rangos de precio fijos.
- Los precios usan `$` y formato `es-ES`. Los textos de la interfaz y los identificadores del código están en español; mantenlos así.

## Alcance
- Mantén el proyecto sin dependencias y limitado a las páginas estáticas existentes. `sembrarDatos.html`, `datosPrueba.js` y `usuariosPrueba.txt` son ayudas solo para pruebas. No agregues backend, frameworks, herramientas de compilación ni funciones adicionales salvo que se soliciten explícitamente.
