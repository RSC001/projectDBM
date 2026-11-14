# Plan técnico: sección de comentarios por producto

## 0. Supuestos y límites

- La especificación de referencia es `specs/001-comments-section-for-product/spec.md`.
- La ruta solicitada `specs/-comments-section-for-product/plan.md` se interpreta como error de tipeo: el plan vive junto a su spec, en `specs/001-comments-section-for-product/plan.md`.
- Se interpreta el “mapa” como la estructura que agrupa cada comentario principal con sus respuestas de un solo nivel.
- No se instalan dependencias, frameworks, módulos ES, herramientas de build ni servidores.
- Los scripts nuevos son JavaScript clásico, cargados con etiquetas `<script>` y compatibles con `file://`.
- La lógica de datos, validación y estado permanece en `app.js`; la interfaz y el manejo de eventos viven en `comments-ui.js`.
- Los identificadores nuevos de código se escriben en inglés; la interfaz y la documentación siguen en español. No se renombran identificadores existentes para evitar regresiones.
- Los comentarios se guardan dentro de cada producto, usando la clave existente `marketplace_productos`. No se crea una clave nueva.
- Los datos de prueba y ejemplos serán ficticios; no se usarán correos, contraseñas ni datos personales reales, y no se enviarán comentarios a servicios externos.
- Añadir el campo `comments` al producto modifica el formato de datos guardado. Según `AGENTS.md`, esto requiere aprobación explícita antes de implementar.
- Las dudas abiertas de la spec no bloquean el resto del plan: no se añade marca de “editado” ni contador de caracteres, y se permite comentar en productos agotados porque RF-2 no exige stock ni compra previa.
- No se implementa sincronización entre pestañas ni resolución de conflictos; la spec lo deja fuera de alcance.

## 1. Archivos que se crean o modifican

| Archivo | Acción | Responsabilidad | RF principal |
|---|---|---|---|
| `app.js` | Modificar | Modelo de comentarios, funciones puras, acceso a datos, validación, permisos, persistencia y montaje de la sección dentro del modal. | RF-1 a RF-11 |
| `comments-ui.js` | Crear | Renderizar el hilo, formularios, acciones, estados vacíos y mensajes; conectar eventos de interfaz. | RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11 |
| `index.html` | Modificar | Cargar `comments-ui.js` antes de `index.js`, porque el modal se abre desde inicio. | RF-1, RF-5 |
| `busqueda.html` | Modificar | Cargar `comments-ui.js` antes de `busqueda.js`, porque el modal también se abre desde búsqueda. | RF-1, RF-5 |
| `index.css` | Modificar | Estilos del hilo, formularios, respuestas, insignia de vendedor y adaptación móvil; estilos compartidos de `textarea`. | RF-2 a RF-9, RF-11 |
| `tests/comments.test.js` | Crear | Pruebas de lógica pura y de las operaciones de datos con almacenamiento simulado, usando `node --test`. | RF-1, RF-2, RF-3, RF-4, RF-5, RF-6, RF-7, RF-8, RF-9, RF-10, RF-11 |
| `MEMORY.md` | Modificar al terminar | Registrar decisiones, estado y resultados de verificación. | Proceso |

No se modifican `datosPrueba.js`, `sembrarDatos.html` ni `usuariosPrueba.txt`: los productos existentes sin campo `comments` se interpretan como productos sin comentarios.

## 2. Contrato de datos

Cada producto existente puede incorporar un campo opcional `comments`, que es una lista. Cada comentario tiene estos campos:

- `id`: identificador único del comentario.
- `parentId`: `null` para comentarios principales; identificador de un comentario principal para las respuestas.
- `authorId`: identificador del usuario que escribió el comentario.
- `authorName`: nombre visible del autor en el momento de publicar.
- `text`: texto ya normalizado y validado.
- `createdAt`: fecha y hora ISO de publicación.

Reglas del contrato:

- Solo existen dos niveles: comentario principal y respuestas directas.
- `parentId` nunca apunta a una respuesta.
- No se guarda correo, contraseña ni rol de vendedor.
- El rol de vendedor se deduce comparando `authorId` con `vendedorId` del producto.
- No se guarda una marca de edición ni una fecha de edición mientras la duda abierta siga sin aclararse.
- Los productos antiguos sin `comments` se tratan como si tuvieran una lista vacía.
- No se crea una clave nueva de almacenamiento.
- La estructura es aditiva y compatible con los productos existentes, pero cambia el formato guardado; requiere aprobación antes de implementar.

## 3. Funciones puras de lógica

Todas reciben datos y devuelven valores nuevos. No leen localStorage, no consultan el DOM, no muestran mensajes y no dependen de la hora actual salvo que la fecha se pase como argumento.

| Función | Responsabilidad | RF |
|---|---|---|
| `validateCommentText(text)` | Convertir a texto, recortar extremos, rechazar vacío o solo espacios y rechazar más de 500 caracteres contados por puntos de código. Devuelve el texto normalizado o un error. | RF-3, RF-4, RF-6 |
| `isValidStoredComment(comment)` | Verificar que un comentario almacenado tenga identificador, autor, nombre, texto válido y fecha válida; que `parentId` sea nulo o texto; y que no contenga datos prohibidos. | RF-9 |
| `buildCommentMap(comments)` | Construir el mapa ordenado de comentarios principales y respuestas, descartando inválidos y huérfanos. | RF-1, RF-4, RF-5, RF-9 |
| `sortComments(comments)` | Ordenar por `createdAt` ascendente y, si hay empate, por `id` ascendente. | RF-5 |
| `isSeller(product, session)` | Determinar si la sesión corresponde al vendedor del producto. | RF-2, RF-8, RF-11 |
| `canEditComment(comment, session)` | Permitir la edición solo al autor del comentario. | RF-6, RF-11 |
| `canDeleteComment(comment, product, session)` | Permitir la eliminación al autor o al vendedor del producto; denegar al resto. | RF-7, RF-8, RF-11 |
| `createComment(fields)` | Crear un comentario nuevo con `id`, `parentId`, autor, nombre, texto y fecha ya recibidos. | RF-3, RF-4 |
| `addCommentToProduct(product, comment)` | Devolver una copia del producto con el comentario añadido; validar que una respuesta apunte a un comentario principal existente y que no se responda a una respuesta. | RF-3, RF-4, RF-9 |
| `editCommentInProduct(product, commentId, session, text)` | Validar texto y permisos, y devolver una copia del producto con el texto actualizado, conservando autor, fecha, posición y relación. | RF-6, RF-9 |
| `deleteCommentInProduct(product, commentId, session)` | Validar permisos y devolver una copia del producto sin el comentario; si es principal, eliminar también sus respuestas. | RF-7, RF-8, RF-9 |

## 4. Funciones de datos y estado

Estas funciones viven en `app.js`, usan las funciones puras y son las únicas que acceden al almacenamiento.

| Función | Responsabilidad | RF |
|---|---|---|
| `getProductComments(productId)` | Buscar el producto y devolver un resultado con la lista `comments`; si el campo no existe, devolver lista vacía, y si no es una lista válida, devolver un error controlado. | RF-1, RF-9 |
| `addProductComment(productId, text, parentId, session)` | Validar sesión, producto y texto; crear el comentario; guardar la lista completa de productos; devolver éxito o error sin actualizar la interfaz si falla el guardado. | RF-3, RF-4, RF-9, RF-10 |
| `editProductComment(productId, commentId, text, session)` | Validar sesión, permisos y texto; guardar la edición; devolver éxito o error. | RF-6, RF-9, RF-10 |
| `deleteProductComment(productId, commentId, session)` | Validar sesión y permisos; aplicar la eliminación en cascada; guardar; devolver éxito o error. | RF-7, RF-8, RF-9, RF-10 |

Las operaciones reutilizan `obtenerSesion()`, `obtenerProductos()`, `guardarProductos()` y `crearId()` existentes. Si la sesión no existe, devuelven un error de sesión; la interfaz redirige a `inicioSesion.html`. Si el guardado falla, no se vuelve a pintar el hilo como si la acción hubiera funcionado.

## 5. Algoritmo del mapa en pseudocódigo

```text
FUNCIÓN buildCommentMap(comments):
  validComments = lista vacía
  rootsById = mapa vacío
  orderedRoots = lista vacía

  PARA CADA comment EN comments:
    SI isValidStoredComment(comment) ES verdadero:
      agregar comment a validComments

  PARA CADA comment EN validComments:
    SI comment.parentId ES nulo:
      SI rootsById NO contiene comment.id:
        rootsById[comment.id] = { comment: comment, replies: lista vacía }

  PARA CADA comment EN validComments:
    SI comment.parentId NO ES nulo:
      root = rootsById[comment.parentId]
      SI root EXISTE:
        agregar comment a root.replies
      EN OTRO CASO:
        descartar comment

  PARA CADA root EN rootsById:
    root.replies = sortComments(root.replies)
    agregar root a orderedRoots

  ordenar orderedRoots por root.comment.createdAt ascendente
  SI hay empate:
    ordenar por root.comment.id ascendente

  DEVOLVER orderedRoots
```

Propiedades del algoritmo:

- Descarta comentarios inválidos antes de construir el mapa.
- Descarta respuestas cuyo principal no existe o que apuntan a otra respuesta.
- No usa recursión porque la anidación es de un solo nivel.
- Ordena principales y respuestas de forma determinista.
- La complejidad es lineal en la cantidad de comentarios más el costo de ordenar.
- No conoce ni mezcla comentarios de otros productos: recibe únicamente la lista del producto abierto.

## 6. Cómo se pinta en la interfaz

1. El acceso sigue protegido por `protegerPagina()`; la sección solo se monta en las páginas autenticadas que abren el modal.
2. `abrirModalProducto` conserva el modal actual y añade, después de `.modal-contenido`, una sección de comentarios a ancho completo dentro de `.modal-producto`.
3. La sección se monta llamando a `renderCommentsSection(container, productId, onChanged)` de `comments-ui.js`. El modal no se reescribe completo al publicar, editar o eliminar.
4. `renderCommentsSection` obtiene los comentarios frescos con `getProductComments`, construye el mapa con `buildCommentMap` y pinta:
   - Título “Comentarios”.
   - Formulario principal con etiqueta, `textarea`, ayuda de límite y mensaje de error.
   - Estado vacío si no hay comentarios principales, manteniendo el formulario disponible.
   - Lista de comentarios principales.
   - Si `getProductComments` devuelve un error controlado, un aviso dentro de la sección; el resto del modal sigue funcionando.
5. Cada comentario principal muestra:
   - Nombre visible del autor.
   - Insignia “Vendedor” si `authorId` coincide con `vendedorId`.
   - Fecha y hora formateadas con `Intl.DateTimeFormat("es-ES")`.
   - Texto renderizado con `textContent`, nunca con HTML interpretado.
   - Acciones “Responder” siempre para usuarios autenticados; “Editar” solo si `canEditComment`; “Eliminar” solo si `canDeleteComment`.
6. Cada comentario principal puede tener un contenedor de respuestas. Las respuestas muestran autor, insignia si corresponde, fecha, texto y acciones de editar/eliminar, pero nunca “Responder”.
7. “Responder” abre un formulario inline debajo del principal, con “Publicar respuesta” y “Cancelar”. “Editar” reemplaza el texto por un formulario inline con “Guardar” y “Cancelar”.
8. “Eliminar” usa `window.confirm`. Si el comentario es principal y tiene respuestas, el mensaje advierte que también se eliminarán. Si se cancela, no se llama a la capa de datos.
9. Tras una acción exitosa, se vuelve a pintar solo la sección y se mueve el foco al comentario nuevo, al texto editado o al formulario principal tras eliminar. La vista no se reconstruye si el guardado falla.
10. Los errores de validación se muestran junto al formulario con `role="alert"`; los errores de almacenamiento y los avisos de éxito usan los mensajes existentes del marketplace.
11. La sección completa el modal con scroll natural, sin paginación y sin un segundo scroll interno. En móvil, las respuestas se indentan con un borde lateral y acciones que se envuelven; a 320 px no debe aparecer scroll horizontal.
12. No se muestra correo, contraseña ni datos privados. Tampoco se añaden marca de “editado” ni contador de caracteres hasta que se resuelvan las dudas abiertas.
13. El formulario permanece disponible aunque el producto esté agotado, de acuerdo con RF-2 y a la espera de la aclaración correspondiente.

## 7. Decisiones técnicas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| Guardar los comentarios dentro del producto, en la clave `marketplace_productos`. | Respeta la constitución: no crear claves nuevas y usar las existentes. | Crear `marketplace_comments`; se descarta por violar la restricción de claves. |
| Añadir `comments` como campo opcional del producto. | Es aditivo y los productos antiguos siguen funcionando con lista vacía. | Crear una estructura separada o migrar todos los productos; se descarta por complejidad y por la restricción de claves. |
| Mantener lógica pura y datos en `app.js`; renderizar en `comments-ui.js`. | Respeta la separación entre lógica e interfaz de la constitución. | Poner todo en `app.js`; se descarta porque mezcla más lógica y DOM. Crear un módulo de lógica aparte; se descarta porque la constitución indica `app.js`. |
| Usar JavaScript clásico y `<script>` sin módulos. | Es obligatorio para `file://` y para el stack mínimo. | Módulos ES o bundler; se descartan por bloqueo en `file://` y por dependencias. |
| Probar cargando `app.js` en un contexto de `node:vm` con `document`, `window` y `localStorage` simulados. | Permite `node --test` sin exportar módulos ni modificar el código de producción. | Añadir `module.exports` a `app.js`; se descarta por introducir código solo para tests. Usar un framework de test; se descarta por dependencias. |
| Renderizar texto con `textContent`. | Evita interpretar HTML o scripts escritos por usuarios. | `innerHTML`; se descarta por riesgo de inyección. |
| Usar `window.confirm` para confirmar borrados. | Es nativo, accesible y no añade estado ni estilos nuevos. | Modal de confirmación propio; se descarta por complejidad de foco, teclado y accesibilidad para una versión inicial. |
| Contar 500 caracteres con puntos de código y sin `maxlength`. | Evita rechazar emojis antes de tiempo y mantiene una sola regla de validación. | `maxlength="500"`; se descarta porque el navegador cuenta unidades UTF-16 y no coincide con la validación. |
| Ordenar por `createdAt` ISO y desempatar por `id`. | El orden es estable y no depende de la zona horaria del navegador. | Ordenar por fecha local o por orden de inserción; se descarta por ambigüedad e inestabilidad. |
| Usar `Map` para agrupar principales y respuestas. | La operación es directa, sin recursión y con búsqueda por identificador. | Árbol recursivo; se descarta porque la spec limita a un nivel y no lo necesita. |
| Mostrar la sección de comentarios a ancho completo debajo del producto. | Evita una columna estrecha y mejora la lectura en móvil. | Incluirla dentro de `.modal-contenido`; se descarta por espacio y desbordes. |
| Guardar `authorName` como copia del nombre visible. | Evita consultar usuarios en cada pintado y conserva el nombre histórico del comentario. | Resolver el nombre desde `marketplace_usuarios`; se descarta por acoplamiento adicional. |
| Reutilizar `crearId()` y `guardarProductos()`. | Conserva las funciones existentes y evita duplicar infraestructura. | Crear nuevas utilidades equivalentes; se descarta por duplicación. |
| Cargar `comments-ui.js` en inicio y búsqueda. | Ambos listados abren el mismo modal. | Duplicar el render en cada script de página; se descarta por mantenimiento. |

## 8. Estrategia de tests con `node --test`

Comando previsto:

```text
node --test tests/comments.test.js
```

El archivo de pruebas usa solo módulos integrados de Node: `node:test`, `node:assert/strict`, `node:fs` y `node:vm`. No requiere `package.json`, instalación ni red.

Carga de `app.js` en las pruebas:

1. Leer el archivo `app.js` como texto.
2. Crear un contexto de `node:vm` con `document`, `window`, `localStorage` y temporizadores simulados.
3. Configurar `document.documentElement.dataset.pagina` con un valor no protegido para evitar redirecciones.
4. Ejecutar el código en el contexto y acceder a las funciones globales declaradas.
5. Reiniciar el almacenamiento simulado entre pruebas para evitar estado compartido.

Cobertura automatizada:

| Área | Casos | RF |
|---|---|---|
| Validación | Vacío, solo espacios, texto de 500, texto de 501, recorte de extremos, saltos de línea, emojis y puntos de código. | RF-3, RF-4, RF-6 |
| Mapa | Orden de principales, orden de respuestas, empate de fechas, comentario inválido, respuesta huérfana, respuesta a respuesta y principal inválido con respuestas. | RF-1, RF-4, RF-5, RF-9 |
| Permisos | Autor edita, autor elimina, vendedor elimina cualquier comentario, vendedor no edita ajenos, tercero no edita ni elimina y sesión ausente. | RF-6, RF-7, RF-8, RF-10, RF-11 |
| Creación | Comentario principal, respuesta a principal, rechazo de respuesta a respuesta, principal inexistente y producto inexistente. | RF-3, RF-4, RF-9 |
| Edición | Edición propia, rechazo de texto inválido, rechazo de edición ajena, conservación de autor, fecha, posición y relación. | RF-6, RF-9 |
| Eliminación | Eliminación de respuesta, eliminación de principal con cascada, eliminación por vendedor, rechazo por tercero y comentario inexistente. | RF-7, RF-8, RF-9 |
| Persistencia | Guardado correcto, fallo de `setItem`, estado anterior conservado, campo `comments` inválido y ausencia de claves nuevas. | RF-9, RF-10 |
| Aislamiento | Comentarios de dos productos distintos no se mezclan. | RF-1 |
| Privacidad | El comentario guardado no incluye correo ni contraseña. | RF-2, RF-9 |

La interfaz no se prueba en `node --test`; se verifica manualmente en navegador con `file://`.

Prueba manual mínima:

1. Abrir `index.html` sin sesión y comprobar la redirección.
2. Iniciar sesión como estudiante y publicar un comentario principal.
3. Publicar una respuesta a ese comentario y comprobar que no existe acción “Responder” en la respuesta.
4. Verificar la insignia “Vendedor” al comentar con la cuenta vendedora.
5. Editar un comentario propio y comprobar que conserva su posición.
6. Intentar editar un comentario ajeno y comprobar que la acción no aparece.
7. Eliminar una respuesta y después un principal con respuestas; comprobar la confirmación y la cascada.
8. Comprobar el límite de 500 caracteres, el rechazo de vacío y el estado vacío.
9. Simular un fallo de guardado y comprobar que el hilo no muestra la acción como exitosa.
10. Recargar y confirmar la persistencia; repetir en búsqueda y en un producto agotado.
11. Probar 320, 375 y escritorio; comprobar foco, teclado, etiquetas, ausencia de scroll horizontal y consola sin errores.

## 9. Matriz de cobertura de requisitos

| RF | Lógica pura | Datos/estado | Interfaz | Verificación |
|---|---|---|---|---|
| RF-1 | `buildCommentMap` | `getProductComments` | Sección dentro del detalle; carga en inicio y búsqueda | Tests de aislamiento y prueba manual |
| RF-2 | `isSeller` | Sesión autenticada | Formularios y etiqueta “Vendedor” | Tests de permisos y prueba manual |
| RF-3 | `validateCommentText`, `createComment`, `addCommentToProduct` | `addProductComment` | Formulario principal, errores y texto visible | Tests de validación/creación y prueba manual |
| RF-4 | `addCommentToProduct` | `addProductComment` | Respuestas bajo el principal, sin responder a respuestas | Tests de creación y prueba manual |
| RF-5 | `buildCommentMap`, `sortComments` | Lista completa sin paginación | Orden, estado vacío y scroll natural | Tests de orden y prueba manual |
| RF-6 | `validateCommentText`, `canEditComment`, `editCommentInProduct` | `editProductComment` | Formulario de edición inline y acciones condicionadas | Tests de edición y prueba manual |
| RF-7 | `canDeleteComment`, `deleteCommentInProduct` | `deleteProductComment` | Confirmación, aviso de cascada y acciones | Tests de eliminación y prueba manual |
| RF-8 | `isSeller`, `canDeleteComment` | `deleteProductComment` | Eliminar visible para el vendedor | Tests de permisos y prueba manual |
| RF-9 | `isValidStoredComment`, mutaciones puras | `getProductComments`, operaciones con `guardarProductos` | Errores de guardado y datos omitidos | Tests de persistencia/integridad y prueba manual |
| RF-10 | Comprobaciones de sesión en datos y permisos | `obtenerSesion` en cada operación | Redirección y mensajes | Tests de sesión y prueba manual |
| RF-11 | `canEditComment`, `canDeleteComment`, `isSeller` | Datos del autor y vendedor | Visibilidad de “Responder”, “Editar” y “Eliminar” | Tests de permisos y prueba manual |

## 10. Riesgos y pendientes

- El campo `comments` cambia el formato de los productos guardados; no debe implementarse sin aprobación explícita.
- Guardar comentarios dentro de `marketplace_productos` reescribe toda la lista de productos y puede acercarse a la cuota de localStorage; el error de guardado debe ser visible.
- La aplicación existente usa identificadores en español; las funciones nuevas en inglés convivirán con ellos. No se propone renombrar lo existente.
- La spec está en `specs/`, mientras que la constitución menciona `docs/` para las specs. Es una desviación conocida y solicitada por la estructura del proyecto.
- Quedan abiertas las dudas sobre marca de edición, contador de caracteres y comentarios en productos agotados.
- No hay sincronización entre pestañas; una acción sobre un comentario eliminado en otra pestaña se resolverá como comentario inexistente, sin conflicto automático.
- La sección puede crecer sin paginación; el modal debe seguir siendo usable con hilos largos.
- La recuperación de comentarios se contiene dentro de la sección. Si falla la lectura completa de productos, el detalle ya no puede abrirse; esa limitación viene de compartir la clave existente y debe revisarse si se prioriza RF-9 por encima de esa restricción.
