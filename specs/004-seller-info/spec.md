# Especificación: información del vendedor en los productos (nombre y evaluación)

Estado: aprobada e incorporada al plan

## 1. Contexto y objetivo

Hoy cada producto muestra su media y sus valoraciones (spec 003), pero el comprador no sabe quién lo vende ni qué experiencia ofrece ese vendedor en conjunto. El nombre del vendedor existe en los datos del producto, pero no se muestra en la tarjeta ni en el detalle.

Esta funcionalidad muestra en cada producto el **nombre del vendedor** y su **evaluación de vendedor**. La evaluación no es una valoración nueva: se deriva de las valoraciones de producto ya existentes (spec 003). Se calcula como la **media de las medias por producto** de los productos del vendedor que tienen al menos una valoración válida. Así, un vendedor con un producto muy valorado y otro con pocas valoraciones obtiene una nota que resume el conjunto de sus productos valorados.

El objetivo es dar una señal de confianza sobre el vendedor sin crear un perfil, una página de vendedor, un sistema de reputación ni nuevos datos personales.

## 2. Principios rectores

- **Derivado, no almacenado.** La evaluación del vendedor se calcula a partir de datos existentes. No se guarda ninguna nota ni contador nuevo.
- **Validez global de las valoraciones.** Las valoraciones que cuentan son las válidas según la spec 003 (validez global, una valoración válida por pedido, sin duplicados, huérfanas y corruptas omitidas). Esa validez no depende de quién mira.
- **Visibilidad igual para todos los autenticados.** El nombre y la evaluación del vendedor se muestran igual a cualquier usuario con sesión, como la media del producto (spec 003, D-5 y D-18).
- **Sin datos personales del vendedor.** Solo se muestra el nombre visible. Nunca correo, contraseña ni identificador en la interfaz.
- **Consistencia de formato.** La evaluación usa el mismo redondeo y formato que la media del producto (spec 003, RF-7).

## 3. Relación con las specs anteriores

- **Spec 001 (comentarios):** no se modifica. La etiqueta de vendedor de los comentarios sigue igual. **Excepción:** los comentarios de un producto oculto por vendedor inexistente (SP-9) se ocultan junto con él (C-3, RF-9).
- **Spec 002 (Pedidos y Ventas):** no cambia. Los pedidos conservan su nombre de vendedor congelado (`sellerName`) y la copia histórica del producto. Esta spec no altera esos datos. La regla de la spec 002 que omite pedidos con comprador o vendedor inexistente no cambia.
- **Spec 003 (valoraciones):** se reutiliza su definición de valoración válida, su redondeo half-up a un decimal, su coma española y su texto "X,Y de 5 estrellas". Las medias por producto que se promedian se calculan con las mismas valoraciones válidas que la spec 003 usa para la media del producto, pero se promedian sin redondear (RF-3).
- **Esta spec añade un filtro de productos con vendedor inexistente** (SP-9, RF-9). Ese filtro afecta a **catálogo, búsqueda y detalle de producto**, y modifica la lógica de listado de productos. Es la única excepción a la compatibilidad total con el flujo actual (RF-15).

## 4. Decisiones aprobadas por el usuario

Estado de esta sección: **decidido por el usuario**.

- **A-1. Fórmula.** La evaluación del vendedor es la **media aritmética de las medias por producto** de sus productos que tengan **al menos una valoración válida**. Ejemplo del usuario: si un producto tiene media 4 y otro media 4,5, la evaluación es (4 + 4,5) / 2 = 4,25.
- **A-2. Base de cálculo.** Usa las valoraciones válidas de la spec 003: validez global, una por pedido, sin duplicados.
- **A-3. Redondeo y formato.** Igual que la spec 003: un decimal, half-up y coma española. El 4,25 del ejemplo se muestra como **4,3**.
- **A-4. Visibilidad.** El nombre y la evaluación del vendedor se muestran en la tarjeta y en el detalle del producto a cualquier usuario autenticado, incluidos terceros, igual que la media del producto.
- **A-5. Privacidad.** No se muestran datos personales del vendedor: ni correo, ni contraseña, ni identificador en la interfaz.

## 5. Decisiones firmes sobre los puntos de la spec

Estado de esta sección: **decidido por el usuario**. Sustituye los supuestos pendientes anteriores (SP-1 a SP-10). Ya no hay supuestos pendientes en esta spec.

- **SP-1. Productos sin valoraciones válidas.** Estado: **decidido por el usuario**. Los productos sin valoraciones válidas se **excluyen** de la media de medias. No cuentan como 0.
- **SP-2. Vendedor sin productos valorados.** Estado: **decidido por el usuario**. Si el vendedor no tiene ningún producto con valoraciones válidas, se muestra **solo el nombre**, sin ningún texto de evaluación.
- **SP-3. Productos agotados.** Estado: **decidido por el usuario**. Los productos agotados cuentan mientras tengan valoraciones válidas.
- **SP-4. Productos eliminados.** Estado: **decidido por el usuario**. Los productos eliminados dejan de contar para la evaluación del vendedor. Coincide con la cascada de la spec 003 (D-7). **Riesgo aceptado por el usuario:** un vendedor podría eliminar productos con mala nota para resetear su evaluación. Queda registrado como riesgo aceptado hasta que exista una vía de eliminación de productos. Regla vigente, de momento, como estaba acordado.
- **SP-5. Ubicación.** Estado: **decidido por el usuario**. El nombre y la evaluación aparecen en la **tarjeta** y en el **modal de detalle** del producto. No aparecen en Pedidos ni en Ventas.
- **SP-6. Datos visibles.** Estado: **decidido por el usuario**. En la interfaz se muestra **solo la nota**. El texto accesible incluye el número de productos valorados que la componen. No se muestra el número total de valoraciones del vendedor.
- **SP-7. Fuente del nombre.** Estado: **decidido por el usuario**. El nombre sale de `vendedorNombre` del producto. Si falta, se usa el nombre actual del usuario vendedor. No existe edición de perfil.
- **SP-8. Momento del cálculo.** Estado: **decidido por el usuario**. La evaluación se calcula al cargar cada página, igual que las medias de la spec 003. Los cambios hechos en otra pestaña se ven al recargar. No se guarda ningún resultado derivado.
- **SP-9. Vendedor inexistente (cambio de comportamiento).** Estado: **decidido por el usuario** (decisión 11 bis). Esta decisión **reemplaza** la propuesta anterior, que mostraba estos productos con su media. Los productos cuyo vendedor (`vendedorId`) no existe en los usuarios se **ocultan** del catálogo, de la búsqueda y del detalle, junto con sus comentarios (C-3). La regla se aplica a **cualquier producto huérfano por vendedor inexistente**.
  - Este cambio **modifica la lógica de listado de productos**. Obliga a actualizar `AGENTS.md` (C-2).
  - **No debe cambiar nada para productos con vendedor válido.** Su orden, su tarjeta, su detalle y su búsqueda siguen igual.
- **SP-10. Ponderación.** Estado: **decidido por el usuario**. Sin ponderar. Cada producto valorado pesa igual, con independencia de su número de valoraciones.

## 6. Historias de usuario

- Como comprador, quiero ver quién vende cada producto desde la tarjeta, para saber a quién compro antes de abrir el detalle.
- Como comprador, quiero ver la evaluación del vendedor junto a su nombre, para valorar su trayectoria además de la de un solo producto.
- Como vendedor, quiero que mi nombre y mi evaluación se vean igual que los de cualquier otro vendedor, para que el resultado no dependa de quién mira.
- Como estudiante con sesión, quiero que no se muestren datos personales del vendedor, para que la información pública se limite al nombre visible y a la nota.

## 7. Requisitos funcionales

### RF-1. Nombre del vendedor

- El sistema debe mostrar el nombre del vendedor en la tarjeta del producto y en su modal de detalle.
- El texto visible debe ser "Vendedor: [nombre]".
- El nombre debe ser el de `vendedorNombre` del producto. Si falta, se usa el nombre actual del usuario vendedor (SP-7, RF-9).
- El nombre debe mostrarse como texto plano, sin interpretar contenido.

**Criterios de aceptación**

- Un producto publicado por "Ana Pérez" muestra "Vendedor: Ana Pérez" en la tarjeta y en el modal.
- El nombre aparece en ambos sitios para el mismo producto con el mismo texto.
- Un nombre con caracteres especiales, como "<b>Luis</b>", se muestra como texto y no como formato.

### RF-2. Cálculo de la evaluación del vendedor

- La evaluación de un vendedor es la media aritmética de las medias por producto de sus productos que tengan al menos una valoración válida (A-1).
- Cada producto valorado cuenta una sola vez, con su media, sin ponderar por número de valoraciones (SP-10).
- Solo cuentan los productos cuyo vendedor (`vendedorId`) sea el vendedor evaluado.
- Los productos sin valoraciones válidas no cuentan (RF-5). Los productos eliminados no cuentan (RF-7).
- El cálculo usa únicamente valoraciones válidas según la spec 003 (A-2).

**Criterios de aceptación**

- Ejemplo del usuario: un vendedor con dos productos valorados, uno con media 4 y otro con media 4,5. La evaluación es (4 + 4,5) / 2 = 4,25 y se muestra como **4,3 de 5 estrellas** (ver RF-3).
- Un vendedor con un único producto valorado con media 5 muestra **5,0 de 5 estrellas**.
- Un producto de otro vendedor no entra en la evaluación de este vendedor, aunque tenga valoraciones.

### RF-3. Redondeo, formato y texto de la evaluación

- La evaluación debe calcularse con las medias por producto sin redondear. El redondeo se aplica solo al mostrar el resultado final (A-3).
- La evaluación debe mostrarse con **un decimal**, redondeo **half-up** y **coma española**, en el formato "X,Y de 5 estrellas".
- Las medias por producto que se promedian se calculan con las mismas valoraciones válidas que la media del producto (spec 003, RF-7), pero se promedian sin redondear. No deben redondearse antes de promediar.

**Criterios de aceptación**

- Medias de 4 y 4,5 producen "4,3 de 5 estrellas" (4,25 redondeado half-up).
- Un producto con 4 valoraciones de 1, 2, 3 y 3 (media 2,25) y otro con una valoración de 5 producen una evaluación exacta de 3,625, que se muestra como **3,6 de 5 estrellas**. Redondear primero la media de 2,25 a 2,3 daría 3,65 y se mostraría 3,7, lo cual no está permitido.
- La coma española es obligatoria: nunca se muestra un punto decimal.

### RF-4. Base de valoraciones válidas

- Para la evaluación, cada media por producto debe calcularse con las valoraciones válidas según la spec 003 (validez global, coincidencia con pedido y producto, elegibilidad).
- Una sola valoración válida por pedido: si hay duplicados del mismo pedido, cuenta solo la que la spec 003 determina.
- Las valoraciones inválidas (estrellas fuera de 1 a 5, comentario de más de 500 puntos de código, pedido o producto inexistente, comprador ajeno) no cuentan.

**Criterios de aceptación**

- Un producto con una valoración de 6 estrellas (inválida) y ninguna otra no tiene media válida y no entra en la evaluación.
- Un producto con dos valoraciones del mismo pedido, una de 5 y otra de 1, cuenta solo la que la spec 003 conserva. La evaluación no cambia al volver a cargar.
- Una valoración huérfana (su pedido ya no existe) no afecta a la evaluación.

### RF-5. Productos sin valoraciones válidas (SP-1)

- Los productos sin valoraciones válidas se **excluyen** de la media de medias. No se cuentan como 0.

**Criterios de aceptación**

- Un vendedor con un producto de media 4 y otro sin valoraciones muestra **4,0 de 5 estrellas** y no 2,0.
- Un producto sin valoraciones no cambia la evaluación del vendedor.

### RF-6. Vendedor sin productos valorados (SP-2)

- El nombre del vendedor se muestra siempre que sea válido (RF-1), aunque no tenga productos valorados.
- Si el vendedor no tiene ningún producto con valoraciones válidas, se muestra **solo el nombre**. No se muestra ningún texto de evaluación: ni "0 estrellas", ni "0 valoraciones", ni "Sin evaluación", ni ningún sustituto equivalente.

**Criterios de aceptación**

- Un vendedor con productos sin valoraciones muestra "Vendedor: [nombre]" y no muestra ninguna evaluación.
- No aparece la cadena "0" ni la cadena "Sin evaluación" en el lugar de la evaluación.
- El texto accesible de este caso es solo "Vendedor: [nombre]".

### RF-7. Productos agotados y eliminados (SP-3 y SP-4)

- Un producto agotado cuenta en la evaluación del vendedor mientras tenga valoraciones válidas, porque agotarse no equivale a eliminarse (SP-3, spec 003 D-7).
- Un producto eliminado deja de contar para la evaluación del vendedor (SP-4). Esto coincide con la cascada de la spec 003 (D-7): sus valoraciones dejan de existir cuando se elimina el producto.
- Hoy no existe ninguna vía para eliminar productos, por lo que este caso es latente. La regla queda como requisito para el futuro.
- **Riesgo aceptado por el usuario:** un vendedor podría eliminar productos con mala nota para resetear su evaluación. Queda registrado como riesgo aceptado hasta que exista una vía de eliminación de productos. Regla vigente, de momento, como estaba acordado.

**Criterios de aceptación**

- Un producto agotado con media 4 y otro con media 5 del mismo vendedor producen una evaluación de 4,5.
- Si un producto deja de existir, su media no cuenta para la evaluación del vendedor.

### RF-8. Ubicación de la información (SP-5)

- El nombre y la evaluación del vendedor deben aparecer en la **tarjeta** del producto y en el **modal de detalle** del producto.
- No aparecen en Pedidos ni en Ventas. Esas vistas no cambian por esta funcionalidad.
- La evaluación del vendedor debe mostrarse junto al nombre, en la misma zona de la tarjeta y del modal.
- La evaluación no debe reemplazar ni alterar la media del producto ni su desglose (spec 003).

**Criterios de aceptación**

- La tarjeta muestra el nombre del vendedor y su evaluación, si existe.
- El modal muestra el nombre del vendedor y su evaluación, si existe.
- Pedidos y Ventas no cambian por esta funcionalidad.

### RF-9. Fuente del nombre, compatibilidad de datos y vendedor inexistente (SP-7 y SP-9)

- El nombre visible es el de `vendedorNombre` del producto (SP-7).
- Ese nombre queda **congelado** al publicar el producto (C-4): un cambio posterior del nombre del usuario no lo altera. Igual que `buyerName` y `sellerName` en la spec 002. No existe edición de perfil; si se añade, se decidirá entonces.
- Si el producto no tiene `vendedorNombre` válido, se usa el nombre actual del usuario cuyo identificador coincide con `vendedorId` del producto. Si tampoco existe un nombre válido, se omite solo el nombre; el producto se sigue mostrando.
- El sistema debe funcionar con productos antiguos que no tengan `vendedorNombre`.
- **Vendedor inexistente (SP-9, cambio de comportamiento):** los productos cuyo `vendedorId` no existe en los usuarios se **ocultan** del catálogo, de la búsqueda y del detalle. La regla se aplica a **cualquier producto huérfano por vendedor inexistente**.
  - Un producto oculto no aparece como tarjeta, no se puede abrir su modal de detalle desde la interfaz, no cuenta para ninguna evaluación y sus comentarios tampoco se muestran (C-3).
  - Este cambio modifica la lógica de listado de productos. **No debe cambiar nada para productos con vendedor válido.**
- Un producto con datos corruptos (campos ausentes o de tipo incorrecto) se omite de la evaluación del vendedor sin romper la vista. Esta spec no cambia su visibilidad en el catálogo más allá de lo que ya hace hoy.

**Criterios de aceptación**

- Un producto antiguo sin `vendedorNombre` muestra el nombre actual del usuario vendedor, si existe.
- Un producto cuyo vendedor no existe no aparece en el inicio, en la búsqueda ni en el detalle de producto.
- Un producto de un vendedor válido aparece en el inicio, en la búsqueda y en el detalle exactamente igual que antes de esta spec.
- El orden del catálogo por vistas no cambia para los productos visibles.
- Un producto corrupto no impide mostrar el catálogo ni los demás productos.

### RF-10. Actualización (SP-8)

- La evaluación se calcula cada vez que se carga una página que muestra productos, igual que las medias de la spec 003. No se actualiza en vivo.
- No se guarda ningún resultado derivado.
- Los cambios hechos en otra pestaña se reflejan al recargar.

**Criterios de aceptación**

- Tras valorar un producto en una pestaña y recargar otra, la evaluación del vendedor refleja la nueva valoración.
- Sin recargar, la evaluación mostrada puede no reflejar cambios de otras pestañas.

### RF-11. Accesibilidad

- El nombre y la evaluación deben tener un texto accesible completo: "Vendedor: [nombre], evaluación [X,Y] de 5 estrellas ([N] productos valorados)".
- Con un único producto valorado, el texto usa el singular: "(1 producto valorado)".
- Con varios productos valorados, el texto usa el plural: "([N] productos valorados)".
- En la interfaz visible solo se muestra la nota (SP-6). El número de productos valorados aparece en el texto accesible, no como texto visible. No se muestra el número total de valoraciones del vendedor.
- La evaluación no debe depender sólo del color ni de iconos.
- El contraste del texto debe ser de al menos **4,5:1** para texto normal.
- Debe poder recorrerse con teclado y tener foco visible, si el elemento es interactivo.

**Criterios de aceptación**

- Un lector de pantalla anuncia el nombre y la evaluación con el texto completo, incluido el número de productos valorados.
- La evaluación se lee como texto ("4,3 de 5 estrellas"), además de cualquier representación visual.
- Con un solo producto valorado, el texto accesible dice "1 producto valorado".
- El texto tiene contraste mínimo 4,5:1.

### RF-12. Privacidad y datos personales

- El sistema no debe mostrar el correo, la contraseña ni el identificador del vendedor en ninguna vista de esta funcionalidad (A-5).
- Solo se muestra el nombre visible y la evaluación.
- El sistema no debe mostrar el nombre del vendedor de forma distinta a los demás usuarios.

**Criterios de aceptación**

- Ningún texto visible de la tarjeta o del modal contiene un correo, una contraseña ni un identificador.
- El texto accesible no contiene identificadores ni correos.

### RF-13. Visibilidad para todos los autenticados

- El nombre y la evaluación del vendedor deben verse igual para el vendedor, para cualquier tercero y para otro comprador (A-4).
- La evaluación no depende del espectador. El vendedor no tiene vistas distintas para su propio producto en cuanto a esta información.
- Un visitante sin sesión no accede a las páginas protegidas del marketplace, por lo que no ve la información.

**Criterios de aceptación**

- Dos usuarios distintos autenticados ven la misma evaluación para el mismo vendedor.
- El vendedor ve la misma evaluación que un tercero para sus propios productos.

### RF-14. Persistencia y claves de datos

- Esta funcionalidad no crea ninguna clave nueva de `localStorage`.
- Solo lee `marketplace_productos`, `marketplace_usuarios` y `marketplace_valoraciones`.
- No cambia el formato de ninguna clave existente. No guarda ninguna evaluación de vendedor.
- Los datos se leen y calculan en cada carga; no se persiste ningún resultado derivado.
- La funcionalidad debe funcionar con `file://`, sin dependencias, sin módulos ES y sin servidor.

**Criterios de aceptación**

- Tras usar la funcionalidad, las claves de `localStorage` son las mismas que antes.
- No aparece ninguna clave nueva.
- La aplicación sigue funcionando al abrir `index.html` con `file://`.

### RF-15. Compatibilidad con el flujo actual

- No deben cambiar la compra, la publicación, la búsqueda, los filtros, las valoraciones de la spec 003, los comentarios de la spec 001 ni Pedidos y Ventas (spec 002).
- **Única excepción:** el filtro de productos con vendedor inexistente (SP-9, RF-9). Afecta al catálogo, a la búsqueda y al detalle de producto. No afecta a ningún producto con vendedor válido.
- La media del producto y su recuento deben mantenerse igual que en la spec 003.
- El nombre congelado en los pedidos (`buyerName`, `sellerName`) no cambia.

**Criterios de aceptación**

- La compra, la publicación y los filtros funcionan como antes.
- La búsqueda funciona como antes, salvo que no muestra productos con vendedor inexistente.
- Las medias y los recuentos de producto de productos con vendedor válido son los mismos que antes de esta funcionalidad.
- Pedidos y Ventas muestra los mismos datos que antes.

## 8. Casos límite

- Vendedor con un único producto valorado: la evaluación es la media de ese producto.
- Vendedor con varios productos, algunos sin valoraciones válidas: solo cuentan los valorados (SP-1).
- Vendedor con productos todos sin valoraciones válidas: se muestra solo el nombre (SP-2).
- Dos productos con la misma media: la evaluación es esa misma media.
- Producto con valoraciones inválidas y válidas: solo cuentan las válidas.
- Dos valoraciones del mismo pedido: cuenta una según la spec 003.
- Producto agotado con valoraciones válidas: cuenta (SP-3).
- Producto eliminado: no cuenta (SP-4).
- Vendedor cuyo `vendedorId` no existe en usuarios: el producto se oculta del catálogo, la búsqueda y el detalle (SP-9).
- Producto sin `vendedorNombre`: se usa el nombre actual del usuario vendedor (SP-7).
- Producto con campos corruptos: se omite de la evaluación sin romper la vista.
- Nombre con caracteres HTML: se muestra como texto plano.
- Un producto con media exacta de 4,25 en la evaluación se muestra 4,3; con 4,24, 4,2.
- Evaluación con un solo decimal exacto (5,0): se muestra "5,0", nunca "5".
- Ponderación: un producto con 1 valoración pesa igual que uno con 50 (SP-10).

## 9. Fuera de alcance

- Página de perfil o de tienda del vendedor.
- Página o filtro de productos por vendedor desde su nombre.
- Filtros, búsqueda u ordenación de productos por vendedor o por evaluación del vendedor.
- Edición del nombre del vendedor o de su perfil.
- Reputación, insignias, niveles o historial de la evaluación del vendedor.
- Desglose 5/4/3/2/1 de la evaluación del vendedor.
- Número total de valoraciones del vendedor (SP-6).
- Ponderación de la evaluación por número de valoraciones (SP-10).
- Valoraciones o respuestas dirigidas al vendedor.
- Notificaciones o avisos sobre cambios de la evaluación.
- Cualquier cambio en la forma de valorar productos (spec 003) o en la forma de comprar (spec 002).
- Datos personales del vendedor, como correo, teléfono o dirección.
- Cualquier cambio de visibilidad de productos distinto del filtro de vendedor inexistente (SP-9).

## 10. Requisitos no funcionales

- **Usabilidad:** los textos deben estar en español y ser claros: "Vendedor: [nombre]" y "[X,Y] de 5 estrellas".
- **Accesibilidad:** según RF-11.
- **Privacidad:** según RF-12. Las garantías son de interfaz, no de seguridad frente a la inspección de `localStorage`, igual que en las specs anteriores.
- **Robustez:** datos corruptos, claves ausentes o vendedores inexistentes no deben romper la tarjeta, el modal ni el catálogo.
- **Formato:** precios con `$` y formato `es-ES`; media con coma española y un decimal.
- **Adaptabilidad:** la información debe mostrarse sin desbordamientos horizontales desde 320 px, igual que el resto del marketplace.
- **Pruebas:** las reglas de cálculo (medias de medias, redondeo, exclusiones de productos sin valoraciones y de eliminados, agotados, validez, filtro de vendedor inexistente y casos límite) deben poder verificarse con `node --test` sin dependencias, además de la comprobación manual en navegador con `file://`.

## 11. Criterios de finalización

- Todos los RF y sus criterios de aceptación se cumplen.
- El ejemplo del usuario produce **4,3 de 5 estrellas** para medias de 4 y 4,5.
- El nombre del vendedor aparece en la tarjeta y en el modal.
- La evaluación del vendedor se muestra igual para todos los usuarios autenticados.
- Los productos con vendedor inexistente no aparecen en el catálogo, la búsqueda ni el detalle; los productos con vendedor válido no cambian.
- No se añade ninguna clave nueva ni cambia el formato de las claves existentes.
- Las decisiones de la sección 5 se implementan tal como están aprobadas.
- `AGENTS.md` refleja que el inicio y la búsqueda ocultan los productos con vendedor inexistente (C-2). La frase "el inicio muestra todos los productos" deja de ser válida.
- Los comentarios de productos ocultos no se muestran (C-3).

## 12. Decisiones tomadas

Estado de esta sección: **decidido por el usuario**. Las 12 preguntas de la versión anterior quedan resueltas. Cada decisión está detallada en la sección 5.

| Pregunta anterior | Decisión | Detalle |
|---|---|---|
| 1. Productos sin valoraciones | Se excluyen de la media. No cuentan como 0. | SP-1, RF-5 |
| 2. Vendedor sin productos valorados | Solo el nombre, sin texto de evaluación. | SP-2, RF-6 |
| 3. Productos agotados | Cuentan mientras tengan valoraciones válidas. | SP-3, RF-7 |
| 4. Productos eliminados | No cuentan. Riesgo aceptado hasta que exista una vía de eliminación. | SP-4, RF-7 |
| 5. Ubicación | Tarjeta y modal de detalle. No Pedidos ni Ventas. | SP-5, RF-8 |
| 6. Datos adicionales | Solo la nota en la interfaz; el texto accesible incluye el número de productos valorados. Sin número total de valoraciones. | SP-6, RF-11 |
| 7. Fuente del nombre | `vendedorNombre` del producto; si falta, nombre actual del usuario vendedor. | SP-7, RF-1, RF-9 |
| 8. Página o filtro por vendedor | Fuera de alcance. | Sección 9 |
| 9. Momento del cálculo | Al cargar cada página; sin guardar resultados derivados. | SP-8, RF-10 |
| 10. Texto accesible | "Vendedor: [nombre], evaluación [X,Y] de 5 estrellas ([N] productos valorados)"; con uno, "(1 producto valorado)". | RF-11 |
| 11 y 11 bis. Vendedor inexistente | Los productos con vendedor inexistente se ocultan del catálogo, la búsqueda y el detalle. Cambia la lógica de listado de productos; no cambia nada para productos con vendedor válido. | SP-9, RF-9, RF-15 |
| 12. Ponderación | Sin ponderar. Cada producto valorado pesa igual. | SP-10, RF-2 |

## 13. Confirmación de claves y formatos

- Esta funcionalidad no necesita ninguna clave nueva de `localStorage`. Lee `marketplace_productos`, `marketplace_usuarios` y `marketplace_valoraciones`, y no cambia el formato de ninguna clave existente.
- No guarda la evaluación del vendedor. Se calcula en cada carga, por lo que no hace falta migración.
- Sí requiere actualizar `AGENTS.md` y documentar la excepción sobre comentarios (C-2 y C-3). No requiere cambios en `docs/constitution.md`.

## 14. Contradicciones resueltas

Estado de esta sección: **decidido por el usuario**. Resuelve las contradicciones entre esta spec y las decisiones posteriores. Prevalece sobre cualquier redacción anterior.

- **C-1. Redondeo.** La evaluación se calcula con las medias exactas de cada producto y solo se redondea al mostrarla (un decimal, half-up, coma española). Ejemplo: medias 2,25 y 5 dan 3,625 y se muestran **3,6**. Ver RF-2 y RF-3. No cambia el comportamiento descrito; queda explícito.
- **C-2. AGENTS.md.** El usuario autoriza actualizar `AGENTS.md` durante la implementación para reflejar que el inicio y la búsqueda ocultan los productos cuyo vendedor no existe. La frase actual "el inicio muestra todos los productos ordenados por vistas descendentes" queda obsoleta. Solo se corrige ese punto de documentación.
- **C-3. Comentarios de productos ocultos (excepción a la spec 001).** Los comentarios de un producto oculto por vendedor inexistente (SP-9) se ocultan junto con el producto. La spec 001 no se modifica; esta spec 004 documenta la excepción. Ocultar no es borrar.
- **C-4. Nombre congelado.** El nombre visible de los productos publicados queda congelado en `vendedorNombre`, igual que `buyerName` y `sellerName` de los pedidos (spec 002). Si algún día se añade edición de perfil, se decidirá entonces. El fallback de RF-9 solo aplica a productos antiguos sin `vendedorNombre`.

**Supuestos pendientes:** ninguno. SP-1 a SP-10 están decididos en la sección 5 y C-1 a C-4 resuelven las contradicciones. No queda ninguna pregunta abierta.
