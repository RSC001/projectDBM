# Especificación: valoración de productos con estrellas integrada en los comentarios

Estado: implementada

## 1. Contexto y objetivo

El marketplace ya permite publicar productos, comprarlos y cerrar el ciclo de entrega desde **Pedidos y Ventas**. Sin embargo, después de recibir un producto no existe ninguna forma de que el comprador exprese si la experiencia fue buena o mala. Esto deja al resto de estudiantes sin una señal de confianza basada en compras reales.

Esta funcionalidad añade una **valoración del producto con estrellas, de 1 a 5**, que sólo puede realizar el comprador de un pedido **Entregado** cuyo producto siga existiendo. Al valorar, el comprador podrá añadir **opcionalmente un comentario de la propia valoración**; esto no sustituye ni retira el derecho de cualquier usuario autenticado a publicar comentarios de producto según la spec 001. Las valoraciones son **anónimas**: no se muestra el nombre, el correo ni el identificador del comprador; sí se muestra la fecha, y se acepta que el contexto de un pedido o de una conversación pueda permitir correlacionar al autor. La valoración es **inmutable** y se integra en el hilo de comentarios del producto, sin convertirse en un comentario con acciones de respuesta, edición o moderación. El objetivo es dar una señal sencilla y verificable de la calidad del producto, sin convertirlo en un sistema de reseñas complejo, sin pagos, sin reputación de usuarios y sin moderación avanzada.

La funcionalidad se apoya en los pedidos existentes: no se puede valorar sin una compra entregada, sin que el producto actual siga existiendo y sin ser el comprador del pedido. No se puede valorar un pedido ajeno, pendiente o cancelado.

El hilo integrado tiene **dos niveles**: comentarios principales y valoraciones como raíces, y respuestas de un solo nivel dentro de cada comentario principal. Las raíces se ordenan de **más reciente a más antiguo**; las respuestas de un comentario principal conservan el **orden cronológico** (de más antiguo a más reciente) y nunca se invierten. Las valoraciones no admiten respuestas ni se anidan dentro de un comentario.

## 2. Principio rector: validez global frente a visibilidad del espectador

La **validez** de una valoración se determina de forma **global para el pedido y del producto**, no según quién mira. Se compone de: tipos de datos correctos, identificadores presentes y únicos, nota entera de 1 a 5, fecha parseable, comentario opcional válido, coincidencia con un pedido Entregado y su producto existente, y ser el comprador del pedido. Una valoración es válida o inválida para todo el mundo por igual.

La **visibilidad** de la media, el recuento, el desglose 5/4/3/2/1 y el hilo integrado es la misma para cualquier usuario autenticado: todos ven el mismo resultado, calculado exclusivamente con valoraciones válidas. La omisión de una valoración inválida, huérfana o duplicada no depende del espectador.

El **formulario de valoración** y los **recordatorios** ("Sin valorar", aviso en el detalle del pedido, contador en la navegación) son personales del comprador: solo el comprador del pedido Entregado los ve y puede actuar sobre ellos.

## 3. Relación con las specs anteriores

- **Spec 001 (comentarios de producto):** las valoraciones se integran en el mismo hilo de comentarios del producto. Los comentarios conservan sus acciones y su etiqueta de vendedor; las valoraciones se muestran como entradas anónimas sin acciones. Los comentarios principales y las valoraciones pasan a ser las raíces del hilo y se ordenan **de lo más reciente a lo más antiguo**; las respuestas de cada comentario principal mantienen el orden cronológico de la spec 001 y no se invierten. Este cambio de orden de las raíces sustituye el orden de la spec 001 sólo para este hilo y **obliga a actualizar la spec 001 y sus pruebas durante la implementación**; la spec 001 no se modifica en esta tarea.
- **Spec 002 (Pedidos y Ventas):** esta spec añade el paso posterior a la entrega que la spec 002 dejó fuera de alcance como "puntuaciones, reseñas o reputación tras la entrega". Sólo se sustituye ese punto en lo relativo a la valoración del producto; el resto de la spec 002 sigue vigente. Se reutilizan su formato de fechas y su navegación autenticada.
- **Spec 002, "comentarios, valoraciones o mensajes públicos sobre el pedido":** esta funcionalidad no añade una valoración del pedido ni del vendedor; sólo del producto comprado. Los comentarios públicos de producto de la spec 001 siguen permitidos a cualquier usuario autenticado y son independientes de la valoración.

## 4. Decisiones de producto aprobadas

Las siguientes decisiones sustituyen a las antiguas etiquetas S-1 a S-14 y son firmes para esta spec.

- **D-1. Persistencia.** Las valoraciones se guardan en una clave nueva de `localStorage` llamada `marketplace_valoraciones`. Es una sexta clave autorizada para la fase de implementación. La **aprobación de esta spec incluye autorizar la enmienda** de `docs/constitution.md` (punto 5) y de `AGENTS.md` para admitir esa clave y los identificadores en español; la enmienda se ejecuta al implementar y **la clave no se crea hasta que la enmienda esté hecha**. Las cinco claves existentes no cambian.
- **D-2. Unicidad.** Sólo puede existir **una valoración válida por pedido Entregado**. Si el comprador vuelve a comprar el mismo producto en otro pedido, podrá valorarlo de nuevo en el nuevo pedido.
- **D-3. Inmutabilidad.** Una valoración enviada **no se puede editar ni eliminar** por el comprador. Tampoco puede editarla ni eliminarla el vendedor ni un tercero. Las únicas desapariciones físicas permitidas son el vaciado de datos de prueba de `sembrarDatos.html` y, de forma **latente y sin disparador actual**, la eliminación en cascada si algún día se habilita una vía de eliminación de productos. El descarte de duplicados o huérfanas es **lógico**: no se borran registros automáticamente.
- **D-4. Comentario de la valoración.** El comentario es **opcional**; se puede valorar sólo con estrellas. Si se escribe, se recortan los espacios del inicio y del final. Un comentario compuesto sólo por espacios equivale a no escribir comentario. El máximo es de **500 puntos de código**: 500 se acepta y 501 se rechaza. Este comentario pertenece a la valoración y **no sustituye** los comentarios de producto de la spec 001.
- **D-5. Visibilidad y formato de la media.** La media con **un decimal**, redondeo **half-up** y **coma española** y el número de valoraciones se muestran en la tarjeta del producto y en el modal o detalle del producto a cualquier usuario autenticado. El **desglose 5/4/3/2/1 se muestra sólo en el detalle**, nunca en la tarjeta. Las valoraciones son **anónimas**. El vendedor **no ve las valoraciones en el detalle de sus ventas**.
- **D-6. Retroactividad.** Se pueden valorar todos los pedidos ya Entregados, **sin límite de tiempo**, incluidos los entregados antes de que exista esta funcionalidad, siempre que se cumplan las demás condiciones.
- **D-7. Producto eliminado (cascada latente).** Si en el futuro se habilita una vía de eliminación de productos, al eliminar un producto deberán eliminarse todas sus valoraciones en la misma operación. **Esta spec no añade ni habilita ninguna interfaz ni función de eliminación de productos**, por lo que hoy la cascada es un requisito latente sin disparador. **No existe un disparador de la cascada en esta entrega.** **Agotarse no es eliminarse**: el producto agotado y sus valoraciones se conservan.
- **D-8. Producto inexistente.** No se puede valorar un pedido Entregado cuyo producto ya no exista. Si el producto desaparece antes de guardar, la valoración se rechaza.
- **D-9. Integración en comentarios.** Las valoraciones se integran en el hilo de comentarios del producto. La media se muestra en el detalle del producto **sobre la imagen, en la esquina inferior derecha**, con contraste y legibilidad garantizados.
- **D-10. Desglose.** Además de la media, se muestra un **desglose 5/4/3/2/1 fuera de la imagen**, dentro de la sección de comentarios, **después del título del hilo y justo antes de la primera entrada del hilo**. La tarjeta no muestra desglose.
- **D-11. Orden del hilo.** El hilo tiene dos niveles. Las **raíces** (comentarios principales y valoraciones) se ordenan **de lo más reciente a lo más antiguo**; las **respuestas** de cada comentario principal se mantienen dentro de su hilo en **orden cronológico** (de más antiguo a más reciente) y no se invierten. El desempate es determinista: fecha descendente en las raíces, fecha ascendente en las respuestas y, a igual fecha, identificador ascendente comparado como texto. Este orden sustituye el de la spec 001 para el hilo integrado; la spec 001 y sus pruebas se actualizarán en la implementación, no en esta tarea.
- **D-12. Respuesta del vendedor.** El vendedor **no puede responder públicamente a una valoración**.
- **D-13. Recordatorios.** Se muestran los tres recordatorios a la vez, sólo para el comprador: distintivo **"Sin valorar"** en cada pedido Entregado no calificado, aviso en el detalle del pedido y un **contador visible en el enlace "Pedidos y Ventas"** de la navegación. El contador aparece en todas las páginas con navegación autenticada, tiene texto accesible como "3 pedidos pendientes de valorar" y cuenta sólo compras entregadas no valoradas.
- **D-14. Datos de prueba.** `sembrarDatos.html` borra **todas** las valoraciones, igual que reemplaza productos y usuarios. El borrado de valoraciones se realiza primero y, si falla, no se reemplazan productos ni usuarios ni se muestra éxito, para no dejar un estado mixto.
- **D-15. Producto sin valoraciones.** Si un producto no tiene valoraciones válidas, se oculta la media y **no se muestra ningún texto de media**. Tampoco se muestra "0 valoraciones" ni un sustituto equivalente. El desglose también se omite. El recuento sólo se muestra cuando existe al menos una valoración válida ("1 valoración" o "N valoraciones").
- **D-16. Anonimato.** Las valoraciones son anónimas. **Nunca** se muestra el nombre, el correo ni el identificador del comprador. Internamente se guarda su identificador para permisos e integridad, pero no se expone en la interfaz. **La fecha sí es visible** y se acepta que, por el contexto (por ejemplo, un pedido o una conversación), un observador pueda correlacionar una valoración con su autor; esta spec no promete anonimato frente a esa correlación contextual.
- **D-17. Idioma de los identificadores.** Los identificadores nuevos del código se escriben en **español**, para ser coherentes con `AGENTS.md` y con el código actual. Esta decisión prevalece sobre el punto 6 de la constitución ("Código en inglés"); la aprobación de esta spec autoriza armonizar la constitución y `AGENTS.md` durante la implementación.
- **D-18. Validez global frente a visibilidad.** La validez de una valoración se determina de forma global para el pedido y el producto, no según quién mira. La media, el recuento y el hilo se calculan y muestran igual a cualquier usuario autenticado; la omisión de una valoración inválida no puede depender del espectador.

## 5. Reglas adicionales de obligado cumplimiento

- **R-1. Elegibilidad estricta.** Sólo el comprador del pedido, con el pedido en estado **Entregado** y el producto existente, puede valorar. Nunca el vendedor, terceros ni pedidos **Pendiente** o **Cancelado**. La elegibilidad es una propiedad global del pedido y del producto, no del espectador.
- **R-2. Envío único y fallos.** Una sola valoración válida por pedido. El sistema relee antes de guardar; desde la misma pestaña no se crea un segundo registro. Si una carrera externa deja duplicados, se elige de forma determinista una valoración válida y las demás se omiten lógicamente. Un fallo de guardado no debe mostrar éxito ni actualizar la media; el formulario debe seguir disponible.
- **R-3. Datos mínimos.** La valoración se asocia a `id`, `pedidoId`, `productoId`, `compradorId`, fecha y nota entera de 1 a 5, con un comentario opcional. Los tipos y la coincidencia con el pedido y el producto deben validarse. Véase la sección "Validez completa de una valoración" para la definición exhaustiva.
- **R-4. Cálculo robusto.** La media, el recuento y el desglose se calculan sólo con valoraciones válidas del producto, con independencia de quién mire. Las valoraciones huérfanas, duplicadas o corruptas se omiten sin borrarse físicamente y sin romper la vista.
- **R-5. Borrado en cascada latente.** No se añade ninguna interfaz ni función de eliminación de productos en esta spec. Si en el futuro existiera una vía de eliminación, debería borrar las valoraciones asociadas en la misma operación y no confirmar éxito si falla la persistencia. Hoy el único borrado verificable de valoraciones es el de `sembrarDatos.html`.
- **R-6. Hilo integrado.** El hilo integra comentarios principales, respuestas y valoraciones en dos niveles. Las raíces (comentarios principales y valoraciones) se ordenan de más reciente a más antiguo; las respuestas se mantienen en orden cronológico dentro de su comentario principal. Cada valoración anónima se representa con estrellas, comentario opcional y fecha, sin nombre, correo, identificador ni acciones.
- **R-7. Accesibilidad y `file://`.** Debe funcionar con `file://`, con teclado y foco visible, con etiquetas accesibles, con estrellas que no dependan sólo del color, con contraste mínimo **4.5:1** para texto normal y con fechas formateadas con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.
- **R-8. Compatibilidad.** No se deben romper las cinco claves actuales ni los flujos de comentarios y pedidos. La nueva clave se suma sólo después de la enmienda aprobada. La spec 001 y sus pruebas deberán actualizarse en la implementación para el nuevo orden de raíces, sin modificar ahora la spec 001.

## 6. Validez completa de una valoración

Una valoración es **válida** sólo si cumple todas las condiciones siguientes. Sólo las valoraciones válidas cuentan para la media, el recuento, el desglose y el hilo, y sólo una valoración válida por pedido bloquea el formulario de valoración.

| Campo | Tipo | Obligatorio | Regla de validez |
|---|---|---|---|
| `id` | Texto único | Sí | Identificador único de la valoración; no se repite |
| `pedidoId` | Texto | Sí | Identificador del pedido; único entre las valoraciones válidas (D-2) |
| `productoId` | Texto | Sí | Identificador del producto tomado de la copia del pedido; el producto debe existir al valorar (D-8) |
| `compradorId` | Texto | Sí | Debe coincidir con el comprador del pedido; se usa para permisos e integridad y no se muestra |
| `estrellas` | Entero | Sí | Sólo 1, 2, 3, 4 o 5 |
| `comentario` | Texto o ausente | No | Máximo 500 puntos de código; recortado de extremos; sólo espacios equivale a ausente (D-4) |
| `fecha` | Fecha ISO 8601 | Sí | Fecha y hora del envío; debe ser parseable |

Además, la valoración debe cumplir:

- **Coincidencia con el pedido:** `pedidoId` debe corresponder a un pedido existente en `marketplace_pedidos`.
- **Coincidencia con el producto:** `productoId` debe corresponder a un producto existente en `marketplace_productos` en el momento de mostrar el formulario y en el momento de guardar.
- **Elegibilidad:** el pedido debe estar en estado **Entregado**, el usuario de la sesión debe ser el `compradorId` del pedido, y no debe existir ya una valoración válida para ese `pedidoId`.
- **Fecha parseable:** `fecha` debe ser una cadena ISO 8601 que se pueda interpretar como fecha y hora.

Una valoración que no cumpla cualquiera de estas condiciones es **inválida** y se omite lógicamente de todas las vistas, la media, el recuento y el desglose. No se borra físicamente.

## 7. Glosario

- **Calificación:** valor entero de 1 a 5 estrellas que el comprador asigna al producto de un pedido entregado.
- **Valoración:** calificación, comentario opcional, fecha y asociación interna al pedido, al producto y al comprador.
- **Valoración válida:** registro que cumple todos los tipos y campos obligatorios, tiene nota entera de 1 a 5, fecha parseable, comentario opcional válido y coincide con un pedido Entregado y su producto existente. Sólo las válidas cuentan para la media, el recuento, el desglose y el bloqueo del formulario.
- **Media:** media aritmética de las calificaciones válidas de un producto, redondeada half-up a un decimal y presentada con coma española.
- **Pedido Entregado:** pedido cuyo estado es **Entregado** según la spec 002.
- **Copia histórica:** datos del producto congelados en el pedido en el momento de la compra; se usa para tomar el `productoId` histórico asociado a la valoración.
- **Valoración huérfana:** valoración que no puede validarse globalmente porque su pedido, comprador o producto ya no existe, no es legible, no coincide con el pedido o el producto, o ya no cumple las condiciones de elegibilidad. Se omite lógicamente; no se borra automáticamente.
- **Valoración duplicada:** segunda o posterior valoración válida para el mismo `pedidoId`. Se conserva lógicamente una sola de forma determinista y las demás se omiten; no se borran físicamente.
- **Raíz del hilo:** comentario principal o valoración sin padre. Se ordena de más reciente a más antiguo.
- **Respuesta:** comentario de un solo nivel asociado a un comentario principal. Se ordena dentro de su principal de más antiguo a más reciente; nunca se invierte. Una valoración no es una raíz respondible.
- **Hilo integrado:** estructura de dos niveles con raíces (comentarios principales y valoraciones) ordenadas de más reciente a más antiguo y respuestas cronológicas dentro de cada principal.
- **Título del hilo:** encabezado de la sección de comentarios. Si sólo hay valoraciones se muestra "Valoraciones"; si sólo hay comentarios, "Comentarios"; si hay ambos, "Comentarios y valoraciones"; si no hay ninguno, el título es "Comentarios y valoraciones" junto al estado vacío.
- **Anonimato:** la valoración se muestra sin nombre, correo ni identificador de comprador; la fecha sí es visible. Se acepta la posible correlación contextual.
- **Descartado lógicamente:** valoración omitida de vistas, media, recuento y desglose sin borrado físico del registro.

## 8. Usuarios

- **Comprador:** usuario autenticado que compró un producto. Es el único que puede valorar ese pedido, y sólo si está Entregado y el producto existe. Además, como cualquier usuario autenticado, puede publicar comentarios de producto según la spec 001 y puede añadir el comentario opcional de su propia valoración.
- **Vendedor:** usuario autenticado que publicó el producto. No puede valorar su propio producto ni valorar en nombre de un comprador. No ve la valoración ni el formulario en el detalle de sus ventas. Puede ver la media y el hilo público del producto como cualquier usuario autenticado, siempre sin nombre, correo ni identificador del comprador, y no puede responder a una valoración. Puede seguir publicando comentarios de producto según la spec 001.
- **Tercero autenticado:** cualquier otro usuario. Puede ver la media, el recuento, el desglose y el hilo público; puede publicar comentarios de producto según la spec 001, pero no puede valorar ni responder a una valoración.
- **Visitante no autenticado:** no accede a las páginas protegidas del marketplace; si llegara a una vista con valoraciones, no debe poder valorar ni enviar comentarios.

## 9. Historias de usuario

- Como comprador, quiero valorar con estrellas el producto que he recibido, para expresar mi satisfacción con la compra.
- Como comprador, quiero añadir un comentario opcional a mi valoración, para explicar el motivo de mi puntuación.
- Como comprador, quiero ver si ya he valorado un pedido y recibir recordatorios de los que me faltan, para no repetir la acción por error y no olvidar valorar.
- Como estudiante interesado, quiero ver la media, el número de valoraciones y el desglose por estrellas, para decidir con más información antes de comprar.
- Como estudiante interesado, quiero leer las valoraciones y los comentarios en un mismo hilo, para conocer la experiencia de otros compradores.
- Como vendedor, quiero que las valoraciones sean anónimas y no aparezcan en el detalle de mis ventas, para no acceder a información que no me corresponde.
- Como usuario, quiero que nadie pueda valorar en mi nombre ni valorar pedidos ajenos, pendientes o cancelados, para que las valoraciones sean fiables.

## 10. Reglas de permisos y estados

| Situación | Ve media y recuento (tarjeta y detalle) | Ve desglose (sólo detalle) | Ve hilo integrado | Puede valorar | Ve recordatorio "Sin valorar" |
| --- | --- | --- | --- | --- | --- |
| Visitante no autenticado | No en las vistas protegidas | No | No | No | No |
| Comprador de un pedido Entregado, producto existente y sin valoración | Sí | Sí | Sí | Sí, una vez por pedido | Sí |
| Comprador de un pedido Entregado, producto existente y ya valorado | Sí | Sí | Sí | No; ve su valoración en modo lectura | No |
| Comprador de un pedido Pendiente | Sí, si hay valoraciones válidas | Sí, si hay valoraciones válidas | Sí | No | No |
| Comprador de un pedido Cancelado | Sí, si hay valoraciones válidas | Sí, si hay valoraciones válidas | Sí | No | No |
| Usuario autenticado no comprador del pedido (tercero, vendedor u otro comprador) | Sí, si hay valoraciones válidas | Sí, si hay valoraciones válidas | Sí | No | No |
| Vendedor del producto | Sí | Sí | Sí | No, ni sobre su propio producto ni sobre pedidos ajenos | No |
| Pedido con comprador o vendedor inexistente, o valoración corrupta | No se muestra esa valoración; la media y el hilo se calculan con las demás válidas | Igual | Igual | No | No |
| Sesión perdida durante el envío | No se aplica el cambio | No se aplica el cambio | No se aplica el cambio | No | No |

La media, el recuento, el desglose y el hilo son **globales para el producto**: cualquier usuario autenticado ve el mismo resultado, calculado sólo con las valoraciones válidas. La omisión de una valoración inválida no depende del espectador. El formulario y los recordatorios sí son personales del comprador.

Estados de la valoración (conceptuales, no almacenados como campo independiente):

- **Sin valorar:** el pedido está Entregado, el producto existe y no existe una valoración válida asociada.
- **Valorada:** existe una valoración válida asociada al pedido. Es inmutable y no se ofrece de nuevo el formulario.
- **No valorable:** el pedido está Pendiente o Cancelado, el usuario no es su comprador, el producto ya no existe o los datos del pedido son ilegibles.
- **Válida globalmente:** la valoración supera las comprobaciones de tipos, coincidencia con pedido y producto, y elegibilidad; cuenta igual para todos los espectadores.

## 11. Requisitos funcionales

### RF-1. Elegibilidad para valorar

- El sistema debe permitir valorar únicamente al **comprador** del pedido.
- El sistema debe permitir valorar únicamente pedidos en estado **Entregado**.
- El sistema debe permitir valorar únicamente si el producto asociado al pedido **sigue existiendo** en el catálogo en el momento de mostrar el formulario y en el momento de guardar.
- **Enmienda (spec 004, contradicción A):** tampoco es valorable un pedido Entregado cuyo producto existe pero cuyo vendedor ya no existe en `marketplace_usuarios`, con motivo `seller_not_found`. Solo se aplica si `marketplace_usuarios` es legible; con usuarios ilegibles no se bloquea por vendedor (spec 004, D-10). En el detalle del pedido se muestra el mismo aviso que para producto eliminado; la lista de Pedidos no cambia.
- El sistema no debe permitir valorar pedidos en estado **Pendiente** o **Cancelado**, aunque el comprador abra el detalle o fuerce la acción.
- El sistema no debe permitir que el vendedor valore su propio producto ni que valore en un pedido en el que no es comprador.
- El sistema no debe permitir que un tercero valore un pedido ajeno, aunque conozca su identificador.
- El sistema debe permitir valorar pedidos ya Entregados con anterioridad a esta funcionalidad, sin límite de tiempo (D-6).
- El sistema debe permitir valorar un pedido Entregado cuyo producto esté **agotado**, porque agotarse no es eliminar (D-7).
- El sistema debe comprobar la elegibilidad al mostrar el formulario y de nuevo antes de guardar, releyendo el pedido, el producto y la sesión.
- El sistema no debe considerar elegible un pedido cuyos datos sean ilegibles, cuyos participantes ya no existan o cuyo producto ya no exista.
- La elegibilidad debe determinarse de forma **global para el pedido y el producto**, no según quién mira. La visibilidad de la media y del hilo no puede depender de que el espectador sea o no comprador.
- El sistema debe separar la **validez global** de la valoración (tipos, coincidencia con pedido y producto, elegibilidad) de la **visibilidad para un espectador** (media e hilo visibles a cualquier usuario autenticado).

**Criterios de aceptación**

- El comprador de un pedido Entregado con producto existente ve el formulario de valoración en el detalle de su pedido.
- El comprador de un pedido Pendiente o Cancelado no ve el formulario y, si intenta forzar el envío, no se guarda ninguna valoración.
- El vendedor no ve el formulario en Ventas ni puede valorar su producto.
- Un tercero autenticado no ve el formulario ni puede valorar un pedido ajeno.
- Un pedido entregado antes de esta funcionalidad se puede valorar si su producto sigue existiendo.
- Un pedido Entregado cuyo producto fue eliminado no ofrece el formulario y rechaza cualquier envío forzado.
- Un pedido Entregado con producto agotado sí ofrece el formulario.
- Si el pedido deja de estar Entregado o cambia de participante entre abrir el detalle y guardar, el envío se rechaza.
- Un pedido con datos ilegibles o participantes inexistentes no ofrece el formulario.

### RF-2. Selección de estrellas

- El sistema debe ofrecer una selección de **1 a 5 estrellas**, con valores enteros.
- El sistema no debe aceptar 0, valores negativos, decimales, texto, valores superiores a 5 ni una selección vacía.
- El sistema debe exigir una selección antes de permitir el envío.
- El sistema no debe preseleccionar una calificación por defecto; el comprador debe elegirla de forma explícita.
- El sistema debe mostrar de forma textual el valor seleccionado, por ejemplo "4 de 5 estrellas", y no sólo mediante color o iconos.
- El sistema debe permitir cambiar la selección antes de enviar.

**Criterios de aceptación**

- Sin selección, el envío se rechaza con un mensaje claro y no se guarda nada.
- Seleccionar 1, 2, 3, 4 o 5 estrellas y enviar guarda exactamente ese valor entero.
- Un intento de enviar 0, 6, 4,5, una cadena vacía o un valor no numérico se rechaza sin guardar.
- El valor seleccionado se anuncia como texto ("4 de 5 estrellas") además de la representación visual.
- La selección se puede cambiar antes de enviar y se guarda el último valor elegido.

### RF-3. Comentario opcional

- El comentario debe ser **opcional**; el sistema debe permitir enviar una valoración sólo con estrellas (D-4).
- Si el comprador escribe un comentario, el sistema debe recortar los espacios de los extremos antes de validar y guardar.
- Un comentario compuesto sólo por espacios debe tratarse como ausencia de comentario.
- El comentario debe admitir como máximo **500 puntos de código**; uno de 500 se acepta y uno de 501 se rechaza.
- El sistema debe mostrar el comentario como texto plano y no debe interpretarlo como contenido ejecutable.
- El sistema debe conservar el comentario junto a la calificación y mostrarlo en la entrada de valoración del hilo integrado (RF-8).
- El comentario de una valoración no debe convertirse en un comentario principal ni en una respuesta; no admite respuestas, edición, eliminación ni moderación.
- El comentario de la valoración es el **comentario opcional de la propia valoración**. No sustituye ni restringe los comentarios de producto de la spec 001, que cualquier usuario autenticado sigue pudiendo publicar y responder con sus reglas.
- El sistema no debe mostrar el nombre, correo ni identificador del comprador junto al comentario (D-16).

**Criterios de aceptación**

- Enviar sólo estrellas, sin comentario, se acepta y se guarda la valoración.
- Un comentario de 500 puntos de código se acepta; uno de 501 se rechaza con un mensaje claro.
- Los espacios de los extremos se recortan antes de guardar y mostrar.
- Un comentario de sólo espacios se guarda como ausencia de comentario.
- El comentario se muestra como texto plano, sin interpretar HTML ni scripts.
- El comentario aparece dentro de la entrada de valoración del hilo integrado, sin nombre de comprador y sin acciones de comentario.

### RF-4. Envío, unicidad e idempotencia

- El sistema debe permitir **una única valoración válida por pedido** (D-2).
- Si el comprador compra el mismo producto en pedidos distintos, cada pedido Entregado debe poder valorarse por separado (D-2).
- El sistema no debe crear una segunda valoración para un pedido ya valorado.
- El sistema debe deshabilitar el control de envío desde la primera activación y mantenerlo deshabilitado hasta que la operación termine, con éxito o con error.
- Un doble clic o un doble envío de la misma valoración no debe producir dos registros.
- Dos envíos intencionados y separados sobre pedidos distintos sí deben producir dos valoraciones.
- Antes de guardar, el sistema debe releer el pedido, el producto y la sesión, y comprobar que el pedido sigue Entregado, que el usuario sigue siendo su comprador, que el producto existe y que no existe ya una valoración válida.
- **Misma pestaña:** tras un guardado exitoso, el formulario se sustituye por la valoración en modo lectura y no se crea un segundo registro; los intentos posteriores se rechazan.
- **Carrera externa:** si otra pestaña u otro contexto guarda a la vez y quedan duplicados, el resultado observable es determinista: se considera válida **una sola** valoración por pedido (la de `fecha` más antigua y, en empate, la de `id` menor comparado como texto); las demás se **omiten lógicamente** de la media, el recuento, el desglose y el formulario. No se borran físicamente de forma automática.
- Si al releer ya existe una valoración válida, el envío se rechaza como duplicado sin sobrescribir la existente.
- Si el guardado falla, el sistema no debe mostrar éxito ni actualizar la media, y debe mantener el formulario disponible para reintentar.

**Criterios de aceptación**

- Un pedido Entregado sin valoración y con producto existente muestra el formulario; tras enviar una valoración válida, muestra el resultado y no vuelve a ofrecer el formulario.
- Un segundo intento sobre el mismo pedido se rechaza y no crea una segunda valoración.
- Un doble clic en el botón de envío produce una sola valoración.
- Comprar el mismo producto en dos pedidos y valorar ambos produce dos valoraciones independientes.
- Si el pedido ya tiene valoración al releer antes de guardar, el envío se rechaza sin sobrescribir la existente.
- Desde la misma pestaña, tras valorar no se puede crear un segundo registro para el pedido.
- Si una carrera externa deja dos registros del mismo pedido, sólo uno cuenta y se elige de forma determinista; el otro se omite lógicamente y no se borra físicamente.
- Si el guardado falla, no se muestra la valoración como enviada, la media no cambia y se permite reintentar.
- El botón permanece deshabilitado mientras se guarda y se vuelve a habilitar sólo si la operación falla.

### RF-5. Inmutabilidad y respuesta del vendedor

- Una valoración enviada **no se debe poder editar ni eliminar** por el comprador (D-3).
- El comprador no debe ver acciones de edición ni de eliminación sobre su valoración.
- El vendedor no debe poder editar ni eliminar la valoración de un comprador.
- Ningún tercero debe poder editar ni eliminar valoraciones.
- El vendedor no debe poder responder públicamente a una valoración (D-12); la entrada de valoración no debe ofrecer la acción "Responder".
- El vendedor puede seguir usando las acciones de comentario sobre los comentarios existentes, pero no sobre las valoraciones.
- El vaciado de `sembrarDatos.html` es la única desaparición física ejecutable hoy. La eliminación en cascada al eliminar un producto queda como **requisito latente sin disparador actual**, porque esta spec no añade interfaz ni función de eliminación de productos.
- El descarte de duplicados o huérfanas es **lógico**: no borra registros ni modifica datos automáticamente.

**Criterios de aceptación**

- Tras enviar una valoración, no existe ninguna acción visible para editarla o eliminarla.
- Un intento forzado de modificar o borrar una valoración existente se rechaza.
- La media y el número de valoraciones no cambian por intentos de edición o borrado no autorizados.
- El vendedor no ve la acción "Responder" en una valoración y no puede crear una respuesta pública a ella.
- La moderación de comentarios del vendedor no elimina ni modifica valoraciones.

### RF-6. Retroactividad, producto agotado y producto eliminado

- El sistema debe permitir valorar pedidos Entregados con anterioridad a la funcionalidad, sin límite de tiempo, si el comprador y el vendedor siguen existiendo, el pedido es legible y el producto existe (D-6).
- El sistema no debe exigir que el pedido se haya entregado después de una fecha concreta.
- El sistema no debe exigir que el producto tenga stock; un producto agotado sigue siendo valorable (D-7).
- El sistema no debe permitir valorar un pedido Entregado cuyo producto ya no exista (D-8).
- Si en el futuro se habilita una vía de eliminación de productos, sus valoraciones deberán eliminarse en cascada en la misma operación (D-7); hoy la cascada es latente y **esta spec no añade ni habilita esa vía**. El pedido histórico seguiría visible con su copia, pero sin valoración.
- Si el producto deja de existir entre abrir el formulario y guardar, el sistema debe rechazar la valoración y no debe mostrar éxito.
- Si se publica un producto nuevo con el mismo nombre pero distinto identificador, no debe heredar las valoraciones del anterior.
- Los pedidos Entregados antes de la funcionalidad no deben mostrar el formulario a usuarios que no sean su comprador.

**Criterios de aceptación**

- Un pedido Entregado creado antes de la funcionalidad ofrece el formulario a su comprador si el producto existe.
- Un pedido Entregado creado antes de la funcionalidad no ofrece el formulario al vendedor ni a terceros.
- Valorar retroactivamente un pedido actualiza la media y el número de valoraciones del producto existente.
- Un producto agotado conserva sus valoraciones y sigue siendo valorable por compradores de pedidos entregados.
- No se añade ninguna interfaz ni función de eliminación de productos; no existe un disparador de la cascada en esta entrega.
- `sembrarDatos.html` borra todas las valoraciones y no borra pedidos ni mensajes.
- Un producto nuevo con el mismo nombre que otro no muestra las valoraciones del anterior.

### RF-7. Visualización: media, recuento y desglose

- El sistema debe calcular la media con las calificaciones válidas de cada producto (D-5).
- El sistema debe mostrar la media y el número de valoraciones en la tarjeta del producto y en el modal o detalle del producto, a cualquier usuario autenticado, cuando exista al menos una valoración válida.
- La media debe mostrarse con **un decimal**, redondeo **half-up** y **coma española**, en el formato exacto "X,Y de 5 estrellas" (por ejemplo, "4,5 de 5 estrellas"). El redondeo de `4,25` es `4,3`; el de `4,24` es `4,2`.
- El recuento debe mostrarse como "1 valoración" cuando haya una y "N valoraciones" cuando haya más de una, con N entero. El recuento solo se muestra cuando existe al menos una valoración válida; si no hay ninguna, no se muestra "0 valoraciones" ni un sustituto equivalente (D-15).
- En la tarjeta, el texto visible combinado es "X,Y de 5 estrellas · N valoraciones" (o "1 valoración"). La tarjeta **no muestra desglose**.
- En el detalle del producto, la media debe mostrarse **sobre la imagen, en la esquina inferior derecha**, con contraste mínimo **4.5:1** para texto normal y legibilidad garantizados (D-9).
- El sistema debe mostrar un **desglose 5/4/3/2/1 sólo en el detalle**, fuera de la imagen, dentro de la sección de comentarios, **después del título del hilo y justo antes de la primera entrada del hilo** (D-10). El desglose debe indicar el número de valoraciones de cada nota.
- La media, el recuento, el desglose y el hilo deben ser iguales para todos los usuarios autenticados y calcularse sólo con valoraciones válidas; la omisión no puede depender del espectador.
- El sistema no debe mostrar paginación, filtros ni búsqueda dentro de las valoraciones.
- El sistema no debe reordenar el catálogo por media ni por número de valoraciones.
- Si el producto no tiene valoraciones válidas, el sistema debe ocultar la media, no mostrar ningún texto de media y no mostrar "0 valoraciones"; el desglose también se omite (D-15).
- El sistema debe mostrar en el detalle del pedido del comprador la valoración enviada en modo lectura, o el formulario si aún no existe y el pedido es valorable.
- El sistema no debe mostrar la valoración ni el formulario en el detalle de la venta del vendedor (D-5).
- El sistema no debe mostrar el formulario de valoración en la tarjeta, en el hilo del producto ni en la pestaña Ventas.

**Criterios de aceptación**

- Con una valoración de 5 y otra de 4, el producto muestra "4,5 de 5 estrellas" y "2 valoraciones".
- Con una sola valoración de 3, muestra "3,0 de 5 estrellas" y "1 valoración".
- Con valores que den media `4,25`, se muestra `4,3`; con `4,24`, se muestra `4,2`; siempre con coma y un decimal.
- La tarjeta muestra la media y el recuento, y no muestra el desglose.
- El desglose sólo aparece en el detalle, fuera de la imagen, después del título del hilo y antes de la primera entrada.
- El desglose muestra cuántas valoraciones hay de 5, 4, 3, 2 y 1 estrellas.
- Un producto sin valoraciones no muestra media, ni "0 valoraciones", ni desglose.
- La tarjeta y el detalle muestran la misma media y el mismo recuento para el mismo producto.
- Un tercero autenticado ve la misma media, recuento, desglose e hilo que el comprador, sin cambios por ser espectador.
- En el detalle, la media aparece sobre la imagen en la esquina inferior derecha y es legible con contraste mínimo 4.5:1.
- El detalle del vendedor en Ventas no muestra la valoración ni el formulario.
- El formulario no aparece en la tarjeta, en el hilo del producto ni en Ventas.

### RF-8. Hilo integrado de comentarios y valoraciones

- El sistema debe integrar las valoraciones en el hilo de comentarios del producto (D-9).
- El hilo tiene **dos niveles**: raíces y respuestas. Son raíces los comentarios principales (sin `parentId`) y las valoraciones. Son respuestas los comentarios cuyo `parentId` apunta a un comentario principal. No se permite anidar respuestas dentro de respuestas ni valoraciones dentro de comentarios.
- Las **raíces** (comentarios principales y valoraciones) se ordenan **de más reciente a más antiguo** por fecha de publicación. A igual fecha, el desempate es determinista por `id` ascendente comparado como texto, también al mezclar comentarios y valoraciones.
- Las **respuestas** de cada comentario principal se ordenan dentro de su principal **de más antiguo a más reciente** por fecha y, a igual fecha, por `id` ascendente. Las respuestas **no se invierten**.
- Cada valoración debe mostrarse como una entrada raíz con una etiqueta de valoración anónima, las estrellas de forma visual y textual, el comentario si existe y la fecha.
- La entrada de valoración no debe mostrar el nombre, correo ni identificador del comprador, ni acciones de responder, editar, eliminar o moderar.
- Los comentarios existentes deben conservar su autor, su etiqueta de vendedor cuando corresponda, su fecha, su texto, sus respuestas y sus acciones de comentario.
- El formulario de valoración no debe formar parte del hilo del producto; vive en el detalle del pedido del comprador.
- El hilo debe funcionar con sólo comentarios, con sólo valoraciones, con ambos o con ninguno.
- El título del hilo debe adaptarse: "Valoraciones" si sólo hay valoraciones; "Comentarios" si sólo hay comentarios; "Comentarios y valoraciones" si hay ambos o si está vacío junto al estado vacío.
- El sistema no debe mostrar paginación, filtros ni búsqueda dentro del hilo.
- El sistema debe mostrar un estado vacío claro cuando el producto no tenga ni comentarios ni valoraciones, sin romper la vista.
- La implementación deberá **actualizar la spec 001 y sus pruebas** para el nuevo orden de raíces y para la integración de valoraciones. Esta tarea no modifica la spec 001.

**Criterios de aceptación**

- Una valoración enviada aparece en el hilo del producto como entrada raíz anónima con estrellas, comentario opcional y fecha.
- La valoración no muestra el nombre, correo ni identificador del comprador ni las acciones "Responder", "Editar" o "Eliminar".
- Los comentarios existentes siguen mostrando su autor, su etiqueta de vendedor, su fecha, su texto y sus acciones.
- Las raíces muestran primero la entrada más reciente y después las anteriores, mezclando comentarios principales y valoraciones por fecha.
- Las respuestas de un comentario principal se muestran de la más antigua a la más reciente y no se invierten.
- Si dos raíces o dos respuestas tienen la misma fecha, el orden es estable por `id` ascendente.
- Una valoración es una raíz y nunca una respuesta; no se puede responder a ella ni anidarla dentro de un comentario.
- El título es "Valoraciones", "Comentarios" o "Comentarios y valoraciones" según el contenido.
- Publicar una valoración no crea un comentario principal ni una respuesta.
- Eliminar un comentario no elimina la valoración del pedido.
- El hilo se muestra correctamente con sólo comentarios, con sólo valoraciones, con ambos o vacío.
- El formulario de valoración no aparece en el hilo del producto.

### RF-9. Recordatorios para valorar

- El sistema debe mostrar el distintivo **"Sin valorar"** en cada pedido Entregado no calificado del comprador, en la pestaña Pedidos (D-13).
- El sistema debe mostrar un aviso en el detalle del pedido Entregado no calificado del comprador, invitando a valorar (D-13).
- El distintivo del listado y el aviso del detalle deben mostrarse **ambos** para el mismo pedido, no como alternativas.
- El sistema debe mostrar un **contador visible** en el enlace **"Pedidos y Ventas"** de la navegación de **todas las páginas con navegación autenticada** (inicio, búsqueda, publicación, la propia página de Pedidos y Ventas y cualquier página futura que incluya esa navegación) (D-13).
- El contador representa el número de **compras entregadas no valoradas** del comprador. Una compra cuyo producto ya no existe no es valorable y no cuenta (D-8).
- El contador debe tener **texto accesible** completo, por ejemplo "3 pedidos pendientes de valorar" o "1 pedido pendiente de valorar", además de cualquier representación visual numérica. No puede depender sólo de un número o de un color.
- El contador debe ocultarse cuando el número sea cero y actualizarse al cargar cada página y después de valorar.
- Los recordatorios deben ser visibles sólo para el comprador; no deben mostrarse al vendedor ni a terceros.
- Los pedidos Pendientes o Cancelados no deben mostrar el distintivo ni el aviso ni contar.
- Un pedido Entregado cuyo producto ya no existe no debe mostrar el distintivo ni contar en el contador, porque no es valorable (D-8).
- El sistema no debe enviar correos, notificaciones externas ni avisos fuera de la aplicación.

**Criterios de aceptación**

- Un pedido Entregado sin valoración y con producto existente muestra "Sin valorar" en la lista de Pedidos y un aviso en su detalle.
- El mismo pedido muestra ambos recordatorios a la vez.
- El enlace "Pedidos y Ventas" muestra un contador visible en inicio, búsqueda, publicación y Pedidos y Ventas cuando hay compras entregadas no valoradas.
- El contador tiene texto accesible "3 pedidos pendientes de valorar" (o el número que corresponda) y "1 pedido pendiente de valorar" en singular.
- Tras valorar un pedido, desaparecen su distintivo y su aviso, y el contador disminuye en todas las páginas al cargarlas.
- Con cero pedidos pendientes de valorar, el contador no se muestra.
- El vendedor y los terceros no ven estos recordatorios ni el contador personal.
- Un pedido Pendiente o Cancelado no muestra "Sin valorar" ni cuenta.
- Un pedido Entregado con producto eliminado no muestra "Sin valorar" ni cuenta en el contador.

### RF-10. Persistencia con `marketplace_valoraciones`

- Las valoraciones deben persistir al recargar la página y en visitas posteriores, al abrir la aplicación con `file://` (D-1).
- La funcionalidad no debe añadir dependencias, frameworks, módulos ES, build ni servidor.
- Las valoraciones deben guardarse en la clave nueva `marketplace_valoraciones`, autorizada para la fase de implementación (D-1).
- La funcionalidad no debe crear ninguna otra clave nueva ni cambiar el formato de las cinco claves existentes.
- La enmienda de `docs/constitution.md` (punto 5) y de `AGENTS.md` debe realizarse al implementar, antes de crear la clave y antes de dar la funcionalidad por terminada. **La aprobación de esta spec incluye autorizar esa enmienda**; esta tarea de especificación no modifica esos documentos y **la clave no se crea hasta que la enmienda esté hecha**.
- Si `marketplace_valoraciones` no existe, no es un array o no se puede leer, el sistema debe tratarlo como vacío y no romper las vistas.
- Los pedidos antiguos sin valoración deben seguir siendo válidos y legibles.
- La ausencia de valoración no debe interpretarse como un pedido corrupto.
- Una valoración almacenada incompleta o ilegible debe omitirse sin romper el pedido, la vista ni la media.
- Si no se puede guardar la valoración, el sistema debe mostrar un error, no confirmar el envío como exitoso y mantener el formulario disponible.
- Si se alcanza la cuota de `localStorage`, el sistema debe informar del problema y no dejar una valoración a medias.
- No debe existir sincronización en tiempo real entre pestañas; los cambios se verán al recargar.
- Si dos pestañas intentan valorar el mismo pedido, el sistema debe releer antes de guardar y, si la carrera deja duplicados, se aplica el resultado determinista de RF-4/RF-11: sólo una valoración cuenta y las demás se omiten lógicamente, sin borrado físico automático.
- `sembrarDatos.html` debe borrar **todas** las valoraciones al reemplazar productos y usuarios (D-14); no debe borrar pedidos ni mensajes por esta funcionalidad.
- El borrado de valoraciones en `sembrarDatos.html` se ejecutará **primero**. Si falla, no se reemplazan productos ni usuarios, no se limpia la sesión y se muestra un error; así se evita un estado mixto no especificado.

**Criterios de aceptación**

- Una valoración enviada sigue visible tras recargar y tras cerrar y volver a iniciar sesión.
- Abrir la aplicación con `file://` permite valorar y ver la media.
- Un pedido antiguo sin valoración sigue mostrándose y sigue siendo valorable si está Entregado y su producto existe.
- Un fallo de guardado no muestra la valoración como enviada y permite reintentar.
- Con la cuota llena, no se confirma la valoración y se informa del error.
- Un registro de valoración corrupto se omite sin romper el pedido ni la media.
- Tras `sembrarDatos.html`, no queda ninguna valoración anterior y la aplicación sigue funcionando.
- Si `sembrarDatos.html` no puede borrar las valoraciones, no reemplaza productos ni usuarios, no limpia la sesión y muestra un error.
- Los cambios hechos en otra pestaña se ven al recargar; no se exige actualización en vivo.
- Las cinco claves existentes conservan su formato; la única clave nueva es `marketplace_valoraciones`, y sólo después de la enmienda documental.

### RF-11. Integridad, fallos, datos huérfanos y borrado de producto

- El sistema debe revalidar sesión, pedido, estado, comprador, existencia del producto y unicidad antes de guardar una valoración.
- El sistema no debe permitir valorar un pedido propio como vendedor ni un pedido ajeno.
- El sistema no debe confirmar una valoración si el guardado falla.
- El sistema no debe dejar una valoración asociada a un pedido que no está Entregado.
- Si el pedido cambia de estado entre abrir el detalle y guardar, el envío se rechaza.
- Si el comprador o el vendedor desaparecen entre abrir el detalle y guardar, el envío se rechaza.
- Si el producto desaparece entre abrir el detalle y guardar, el envío se rechaza (D-8).
- Una valoración cuyo pedido no exista, no sea visible para el usuario, sea ilegible o haya perdido su producto debe omitirse de todas las vistas y de la media.
- Una valoración cuyo comprador o vendedor no exista debe omitirse de todas las vistas y de la media.
- Una valoración duplicada de un mismo pedido debe descartarse; debe conservarse una sola de forma determinista (la de fecha más antigua y, en empate, la de identificador menor).
- El sistema no debe borrar automáticamente valoraciones huérfanas ni datos relacionados sin confirmación, salvo el borrado en cascada al eliminar el producto y el vaciado de `sembrarDatos.html`. El borrado en cascada es **latente y sin disparador actual**: no existe interfaz ni función de eliminación de productos en esta spec.
- Si una valoración tiene estrellas fuera de 1 a 5, un comentario de más de 500 puntos de código o campos obligatorios ausentes, debe omitirse.
- El sistema debe aplicar las mismas reglas de robustez que la spec 002: datos corruptos, claves ausentes y valores no legibles no deben romper la interfaz.

**Criterios de aceptación**

- Un envío sin sesión se rechaza y no crea valoración.
- Un envío de un pedido ajeno se rechaza y no crea valoración.
- Un envío de un pedido Pendiente o Cancelado se rechaza y no crea valoración.
- Un envío duplicado se rechaza y conserva una sola valoración.
- Un fallo de guardado no muestra éxito falso y permite reintentar.
- Si el pedido cambia de estado antes de guardar, no se crea la valoración.
- Si el producto se elimina antes de guardar, no se crea la valoración y se informa del error.
- Una valoración con pedido inexistente, participante inexistente, producto inexistente o datos corruptos no aparece en ninguna vista.
- Una valoración con 0, 6 o estrellas no enteras se omite.
- Una valoración con comentario de 501 puntos de código se omite.
- Las valoraciones huérfanas no rompen el catálogo, el detalle del producto, el detalle del pedido ni la media.
- Al eliminar un producto (vía futura no disponible en esta spec), sus valoraciones deben eliminarse en la misma operación; si el borrado de valoraciones falla, no se confirma la eliminación del producto como exitosa. Hoy no existe esta vía.

### RF-12. Sesión, anonimato y privacidad

- El sistema debe comprobar la sesión al mostrar el formulario y antes de guardar la valoración.
- Si la sesión no está activa, el sistema no debe permitir valorar y debe solicitar inicio de sesión.
- Si la sesión se pierde durante el envío, el sistema no debe aplicar la valoración como exitosa.
- El sistema debe identificar al comprador por su sesión y no por datos introducidos manualmente.
- El sistema no debe mostrar el nombre del comprador en ninguna valoración (D-16).
- El sistema no debe mostrar correos, contraseñas ni otros datos privados en las valoraciones.
- El sistema puede guardar internamente el identificador del comprador para permisos e integridad, pero no debe mostrarlo en la interfaz.
- El sistema no debe mostrar la valoración ni el formulario en el detalle de la venta del vendedor (D-5).
- El vendedor puede ver la media y el hilo público del producto como cualquier usuario autenticado, siempre sin nombre del comprador y sin acciones de respuesta sobre la valoración.
- Las garantías de privacidad son de interfaz, no de confidencialidad frente a la inspección de `localStorage` ni frente a la ejecución de código en la consola del navegador.
- El sistema no debe enviar valoraciones, comentarios ni datos de pedidos a servicios externos.

**Criterios de aceptación**

- Sin sesión, el formulario no permite enviar y se solicita inicio de sesión.
- Si la sesión se elimina con el detalle abierto, el siguiente envío se rechaza y no crea valoración.
- No se muestran nombres de compradores, correos ni contraseñas en las valoraciones.
- El identificador interno del comprador no aparece en la interfaz.
- El detalle de la venta del vendedor no muestra la valoración ni el formulario.
- La valoración no se envía a ningún servicio externo.
- La spec no promete que los datos sean ilegibles para quien inspeccione `localStorage`.

### RF-13. Accesibilidad y adaptabilidad

- El selector de estrellas debe ser un grupo de controles accesible con teclado y lector de pantalla.
- El selector debe usar un grupo de botones de radio nativos dentro de un `fieldset` con `legend` "Tu calificación", con cinco opciones etiquetadas "1 estrella", "2 estrellas", "3 estrellas", "4 estrellas" y "5 estrellas".
- El grupo debe poder recorrerse con Tab y cambiarse con las flechas y con Espacio, según el comportamiento nativo de los botones de radio.
- Las estrellas visuales deben ser decorativas y ocultarse a la tecnología de asistencia; el nombre accesible debe provenir de la etiqueta textual.
- El valor seleccionado debe anunciarse de forma textual, por ejemplo "4 de 5 estrellas".
- Los errores de validación deben anunciarse mediante una región `role="alert"` o `aria-live="assertive"`, y el campo debe quedar asociado al error con `aria-describedby`.
- La confirmación de envío debe anunciarse mediante una región `aria-live="polite"`.
- La media debe mostrarse con una alternativa textual completa, por ejemplo "Media: 4,5 de 5 estrellas. 12 valoraciones."; las estrellas decorativas no deben ser la única fuente de información.
- La media sobre la imagen debe tener contraste suficiente y no depender sólo del color; debe existir una alternativa textual completa.
- El desglose 5/4/3/2/1 debe ser legible por tecnología de asistencia, por ejemplo "5 estrellas: 5 valoraciones", y no debe depender sólo de barras o colores.
- Las valoraciones y los comentarios deben mostrarse como una lista de artículos con encabezados o etiquetas comprensibles; la fecha debe usar el elemento `time` con valor ISO.
- La etiqueta de una valoración anónima debe ser comprensible sin nombre de autor.
- Al enviar, el foco debe moverse al mensaje de confirmación o al resumen de la valoración; al cerrar el detalle, debe volver al control que lo abrió.
- El formulario y el hilo deben funcionar sin desbordamiento horizontal desde 320 px.
- Los controles deben tener un área de interacción y un contraste suficientes, y un contorno de foco visible.
- El idioma de los textos debe ser español y las fechas deben mostrarse con el formato local español usando `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.

**Criterios de aceptación**

- El grupo de estrellas se puede usar sólo con teclado y anuncia cada opción y el valor seleccionado.
- El lector de pantalla no anuncia iconos decorativos como información duplicada.
- Un error de envío se anuncia y se asocia al campo correspondiente.
- La confirmación de envío se anuncia sin mover el foco de forma inesperada.
- La media tiene una alternativa textual que no depende sólo del color ni de los iconos.
- La media sobre la imagen es legible con contraste suficiente.
- El desglose tiene una representación textual con el número de valoraciones por nota.
- La fecha de cada entrada se muestra en español y tiene un valor ISO asociado.
- El formulario y el hilo no producen scroll horizontal a 320 px.
- El foco vuelve al control de origen al cerrar el detalle.

### RF-14. Compatibilidad con el flujo actual

- La compra, la entrega por código, la cancelación, el chat y los comentarios existentes deben seguir funcionando igual, salvo la integración de las valoraciones en el hilo y el nuevo orden de más reciente a más antiguo.
- La valoración no debe alterar el stock, el precio, el estado del pedido ni el código de entrega.
- La valoración no debe crear pedidos, mensajes ni comentarios.
- La navegación, la búsqueda, los filtros y la publicación de productos deben seguir funcionando.
- La página **Pedidos y Ventas** debe seguir mostrando sus dos pestañas y su detalle modal.
- Los productos agotados deben seguir visibles y conservar sus funciones sociales y sus valoraciones.
- La aplicación debe seguir funcionando al abrirse con `file://`, sin dependencias, frameworks, módulos ES, build ni servidor.
- Las cinco claves de `localStorage` existentes deben conservar su formato; la única clave nueva es `marketplace_valoraciones`.
- El orden de más reciente a más antiguo del hilo integrado sustituye el orden de la spec 001 para ese hilo; los comentarios conservan sus acciones y su contenido.

**Criterios de aceptación**

- Comprar, entregar, cancelar y chatear siguen funcionando como antes.
- Valorar no modifica el stock ni el estado del pedido.
- Valorar no crea pedidos, mensajes ni comentarios.
- La búsqueda, los filtros, la publicación y el cierre de sesión siguen funcionando.
- Pedidos y Ventas conserva sus pestañas, su modal y su comportamiento.
- Un producto agotado conserva sus valoraciones y su detalle.
- El hilo integrado muestra comentarios y valoraciones de más reciente a más antiguo.
- Los comentarios conservan sus acciones; las valoraciones no las tienen.
- Abrir la aplicación con `file://` sigue funcionando.
- No aparece ningún error en consola durante el flujo principal.

## 12. Modelo de datos conceptual

La valoración se guarda como un registro independiente en `marketplace_valoraciones`. Los nombres de campos son conceptuales y usan identificadores en español (D-17).

| Campo conceptual | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `id` | Texto único | Sí | No se repite |
| `pedidoId` | Texto | Sí | Único entre las valoraciones válidas (D-2); equivale al identificador del pedido |
| `productoId` | Texto | Sí | Identificador histórico del producto tomado de la copia del pedido; el producto actual debe existir al valorar (D-8) |
| `compradorId` | Texto | Sí | Debe coincidir con el comprador del pedido; se usa para permisos e integridad y no se muestra |
| `estrellas` | Entero | Sí | Sólo 1, 2, 3, 4 o 5 |
| `comentario` | Texto o ausente | No | Máximo 500 puntos de código; recortado; sólo espacios equivale a ausente (D-4) |
| `fecha` | Fecha ISO 8601 | Sí | Fecha y hora del envío |

No se guarda el nombre del comprador ni ningún dato visible de autoría (D-16). El estado del pedido no se almacena en la valoración: se deriva del pedido al leer.

Datos derivados:

- **Media del producto:** media aritmética de las estrellas de las valoraciones válidas cuyo `productoId` coincide.
- **Número de valoraciones:** recuento de esas valoraciones válidas.
- **Desglose:** recuento de valoraciones válidas por cada nota de 5 a 1.
- **Valoración de un pedido:** la única valoración válida asociada a ese `pedidoId`.

Reglas de integridad del modelo:

- No debe existir más de una valoración válida por pedido (D-2).
- Una valoración sin pedido visible, sin comprador existente, sin producto existente o con un pedido no Entregado es huérfana y se omite.
- Una valoración con estrellas fuera de rango, comentario demasiado largo o campos obligatorios ausentes es inválida y se omite.
- La media, el recuento y el desglose se calculan sólo con valoraciones válidas.
- La valoración no modifica la copia histórica del producto ni los datos económicos del pedido.
- La valoración se muestra en el hilo del producto como entrada anónima, no como comentario con acciones.
- Al eliminar un producto se eliminan sus valoraciones; al agotarse, no.

## 13. UI esperada

### Tarjeta de producto

- Si el producto tiene al menos una valoración válida, debe mostrar la media y el número de valoraciones, por ejemplo "4,5 de 5 estrellas · 12 valoraciones".
- Si no tiene valoraciones, no debe mostrar media, ni "0 valoraciones", ni "Sin valoraciones" (D-15).
- La media debe tener una alternativa textual accesible.
- No debe mostrar el formulario de valoración.

### Modal o detalle del producto

- Debe mostrar la media sobre la imagen, en la esquina inferior derecha, con contraste y legibilidad garantizados (D-9).
- Debe mostrar el desglose 5/4/3/2/1 fuera de la imagen, dentro de la sección de comentarios, después del título del hilo y justo antes de la primera entrada del hilo (D-10).
- Debe mostrar el hilo integrado de comentarios y valoraciones, ordenado de más reciente a más antiguo (D-11).
- Cada valoración debe mostrar la etiqueta de valoración anónima, las estrellas, el comentario si existe y la fecha, sin nombre de comprador ni acciones.
- Los comentarios existentes deben conservar su autor, su etiqueta de vendedor, su fecha, su texto y sus acciones.
- Si no hay valoraciones, debe ocultarse la media y el desglose; el hilo puede mostrar sólo comentarios o el estado vacío.
- No debe incluir el formulario de valoración; el formulario vive en el detalle del pedido.
- Debe seguir funcionando aunque el producto esté agotado.

### Detalle del pedido, pestaña Pedidos, comprador

- Si el pedido está **Pendiente**, debe explicar que se podrá valorar cuando se entregue, sin mostrar el formulario.
- Si el pedido está **Cancelado**, debe explicar que no se puede valorar, sin mostrar el formulario.
- Si el pedido está **Entregado**, el producto existe y no tiene valoración, debe mostrar el aviso de "Sin valorar" y el formulario con estrellas, comentario opcional y botón de envío.
- Si el pedido está **Entregado** y ya tiene valoración, debe mostrar la valoración en modo lectura y no ofrecer el formulario.
- Si el pedido está **Entregado** pero el producto ya no existe, debe explicar que no se puede valorar porque el producto fue eliminado, sin formulario.
- Debe mostrar un mensaje de error claro si el envío falla.

### Detalle del pedido, pestaña Ventas, vendedor

- No debe mostrar el formulario de valoración.
- No debe mostrar la valoración ni información sobre si el comprador valoró (D-5).
- Puede mostrar el estado del pedido y el resto de datos de la venta como hasta ahora.
- El vendedor puede ver la media y el hilo público en el detalle del producto como cualquier usuario, sin nombre del comprador y sin poder responder a la valoración.

### Listados y navegación

- La pestaña Pedidos debe mostrar el distintivo "Sin valorar" en cada pedido Entregado no calificado y valorable (D-13).
- El enlace "Pedidos y Ventas" de la navegación debe mostrar un contador con el número de pedidos Entregados no calificados y valorables del comprador; se oculta cuando es cero (D-13).
- No se añaden filtros, orden por valoración ni paginación.
- El orden actual de productos por vistas no cambia.

## 14. Persistencia compatible con `file://`

### Decisión y enmienda

La persistencia aprobada es una **clave nueva** llamada `marketplace_valoraciones` (D-1). Esta decisión:

1. Está autorizada por el usuario para la fase de implementación.
2. Exige enmendar `docs/constitution.md` (punto 5) y actualizar `AGENTS.md` antes de implementar.
3. No cambia el formato de `marketplace_usuarios`, `marketplace_sesion`, `marketplace_productos`, `marketplace_pedidos` ni `marketplace_mensajes`.
4. No autoriza ninguna otra clave nueva.
5. **La clave no se crea hasta que la enmienda esté hecha.**

### Formato y reglas

- `marketplace_valoraciones` debe contener una lista de registros de valoración con los campos del modelo conceptual.
- Si la clave no existe, no es una lista o no se puede leer, el sistema debe tratarla como vacía.
- La valoración debe sobrevivir a recargas y a cierres de sesión.
- La ausencia de valoración es un estado válido.
- Una valoración inválida se omite; no se corrige automáticamente.
- Si el guardado falla, no se muestra éxito, no se actualiza la media y se conserva el formulario.
- Si la cuota está llena, se informa y no se deja una valoración a medias.
- No hay sincronización en vivo entre pestañas.
- No se guardan credenciales ni datos personales innecesarios; no se guarda el nombre del comprador.
- El contenido del comentario se muestra como texto plano.
- `sembrarDatos.html` debe vaciar `marketplace_valoraciones` al reemplazar productos y usuarios (D-14).
- El borrado de valoraciones en `sembrarDatos.html` se ejecuta primero. Si falla, no se reemplazan productos ni usuarios, no se limpia la sesión y se muestra un error.
- Al eliminar un producto, deben eliminarse sus valoraciones en la misma operación; si falla la persistencia, no se confirma la eliminación del producto como exitosa (R-5). Esta cascada es latente y sin disparador actual.

### Alternativas descartadas

| Alternativa | Motivo del descarte |
|---|---|
| Guardar la valoración dentro del registro del pedido en `marketplace_pedidos` | Mezcla dominios, obliga a modificar el formato de un pedido que la spec 002 trata como histórico e inmutable y complica el borrado en cascada al eliminar el producto. |
| Guardar registros de valoración mezclados con pedidos o marcadores internos | Mantiene el acoplamiento con `marketplace_pedidos`, dificulta la lectura independiente y hace menos claro el borrado de valoraciones. |
| Guardar la valoración dentro de `marketplace_productos` | Se pierde al eliminar o reemplazar el producto, no conserva el vínculo con el pedido y no permite un historial independiente. |
| Guardar la valoración dentro de `marketplace_mensajes` | Mezcla valoraciones con el chat, semánticamente incorrecto, y complica permisos, datos huérfanos y borrado. |

## 15. Accesibilidad

- **Grupo de estrellas:** `fieldset` con `legend` "Tu calificación" y cinco botones de radio nativos, cada uno con etiqueta textual "1 estrella" a "5 estrellas".
- **Teclado:** Tab entra en el grupo; las flechas izquierda y derecha (o arriba y abajo) cambian la opción; Espacio selecciona; el grupo no debe quedar atrapado sin salida.
- **Anuncio del valor:** el valor seleccionado debe estar disponible como texto, no sólo como iconos o color. Ejemplo: "4 de 5 estrellas".
- **Estrellas no dependientes del color:** deben usar forma, relleno o texto además del color; el nombre accesible proviene de la etiqueta.
- **Errores:** región `role="alert"` o `aria-live="assertive"`; el mensaje debe explicar si falta la calificación, si el pedido ya no es valorable o si el producto ya no existe.
- **Confirmación:** región `aria-live="polite"` con un texto como "Valoración enviada: 4 de 5 estrellas".
- **Media:** texto completo como "Media: 4,5 de 5 estrellas. 12 valoraciones."; los iconos deben ser decorativos y no duplicar la información.
- **Media sobre la imagen:** debe tener contraste suficiente y una alternativa textual; no debe depender sólo del color ni de un icono.
- **Desglose:** cada línea debe ser legible como "5 estrellas: N valoraciones"; no debe depender sólo de barras o colores.
- **Hilo:** cada entrada debe ser un artículo o una entrada de lista con un encabezado comprensible; la fecha debe usar `time` con `datetime` en ISO.
- **Valoración anónima:** la etiqueta debe indicar que es una valoración anónima; no debe anunciar un nombre de comprador inexistente.
- **Foco:** al enviar, el foco debe ir al mensaje de confirmación o al resumen de la valoración; al cerrar el detalle, debe volver al control que lo abrió.
- **Contraste y tamaño:** controles con área de interacción y contraste suficientes; contorno de foco visible de al menos 2 px.
- **Responsive:** sin desbordamiento horizontal desde 320 px; el formulario y el hilo deben adaptarse al ancho.
- **Idioma:** textos en español; fechas con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.

## 16. Pruebas

### Pruebas automatizadas con `node --test`

Sin dependencias externas, deben cubrir al menos:

- Validación de estrellas: acepta 1, 2, 3, 4 y 5; rechaza 0, 6, negativos, decimales, cadenas, `null`, `NaN` y selección vacía.
- Comentario opcional: ausencia válida; 500 puntos de código aceptados; 501 rechazados; recorte de espacios; sólo espacios equivale a ausente.
- Comentario como texto plano: no se interpreta como HTML ni como código.
- Elegibilidad: sólo comprador; sólo pedido Entregado; rechazo de Pendiente, Cancelado, vendedor, tercero y pedido ajeno.
- Producto existente: rechazo si el producto fue eliminado; aceptación si el producto está agotado pero existe.
- Autovaloración: el vendedor no puede valorar su propio producto.
- Unicidad: una valoración por pedido; segundo envío rechazado; doble clic produce una sola.
- Compras repetidas: dos pedidos del mismo producto permiten dos valoraciones independientes.
- Retroactividad: un pedido Entregado antiguo es valorable si el producto existe.
- Producto eliminado: no se puede valorar; las valoraciones asociadas se eliminan en cascada (vía futura, latente); el pedido histórico sigue visible.
- Producto agotado: conserva sus valoraciones y sigue siendo valorable.
- Producto nuevo: no hereda valoraciones de otro producto con el mismo nombre.
- Media y recuento: media correcta con una y varias valoraciones; formato con un decimal; se ignoran valoraciones inválidas.
- Desglose: recuento correcto por cada nota de 5 a 1.
- Producto sin valoraciones: se oculta la media, no se muestra "0 valoraciones" y se omite el desglose.
- Orden del hilo: comentarios y valoraciones de más reciente a más antiguo, con desempate por identificador.
- Anonimato: la valoración no expone el nombre del comprador y el identificador interno no se renderiza.
- Recordatorios: "Sin valorar" en el listado y aviso en el detalle para pedidos Entregados sin valorar; contador de navegación; no se muestran si el producto no existe o el pedido no es valorable.
- Permisos de lectura: la media y el hilo son visibles; el formulario sólo para el comprador.
- Persistencia: la valoración se lee tras guardar; la ausencia de valoración no invalida el pedido; los datos corruptos se omiten.
- Clave nueva: `marketplace_valoraciones` ausente o no array se trata como vacía; `sembrarDatos.html` vacía las valoraciones.
- Fallos: el guardado fallido no devuelve éxito; no se deja una valoración a medias; la cuota llena se informa; la media no se actualiza.
- Sesión: sin sesión o con sesión perdida no se guarda.
- Datos huérfanos: pedido inexistente, comprador o vendedor inexistente, producto inexistente y valoración ilegible se omiten sin romper la media.
- Duplicados: si existen dos registros para el mismo pedido, sólo uno se considera válido de forma determinista.
- Compatibilidad: las pruebas existentes de comentarios y pedidos siguen pasando.

### Pruebas manuales en navegador con `file://`

- Registro, inicio de sesión, compra y entrega de un pedido.
- El comprador ve el formulario sólo en el detalle de un pedido Entregado con producto existente.
- Calificar con 1, 2, 3, 4 y 5 estrellas; comprobar el valor guardado.
- Valorar sin comentario y con comentario; comprobar el recorte y el límite de 500.
- Comprobar que un pedido Pendiente y uno Cancelado no ofrecen el formulario.
- Comprobar que el vendedor y un tercero no pueden valorar.
- Comprobar que un segundo envío no duplica la valoración.
- Comprobar la media, el recuento y el desglose en la tarjeta y en el detalle.
- Comprobar que la media aparece sobre la imagen en la esquina inferior derecha, con contraste suficiente.
- Comprobar que el desglose aparece fuera de la imagen, justo antes del hilo.
- Comprobar que las valoraciones aparecen en el hilo integrado, de más reciente a más antiguo, sin nombre de comprador y sin acciones.
- Comprobar que los comentarios conservan sus acciones y su etiqueta de vendedor.
- Comprobar los tres recordatorios: "Sin valorar" en el listado, aviso en el detalle y contador en la navegación.
- Comprobar que los recordatorios desaparecen al valorar y que el contador disminuye.
- Comprobar la persistencia tras recargar y tras cerrar y volver a iniciar sesión.
- Comprobar, por la vía de eliminación admitida que exista, que al eliminar un producto desaparecen sus valoraciones y que el pedido histórico ya no se puede valorar.
- Comprobar que un producto agotado conserva sus valoraciones.
- Ejecutar `sembrarDatos.html` y comprobar que no queda ninguna valoración anterior y que las vistas siguen funcionando.
- Llenar la cuota de `localStorage` y comprobar que el fallo se informa sin éxito falso.
- Probar con teclado y lector de pantalla: grupo de estrellas, error, confirmación, media, desglose, hilo y foco.
- Probar a 320 px, 375 px y escritorio; comprobar que no hay scroll horizontal.
- Comprobar que no hay errores en consola y que el resto del marketplace sigue funcionando.
- Comprobar que las cinco claves existentes conservan su formato y que la única clave nueva es `marketplace_valoraciones`.

## 17. Casos límite

- Sin selección de estrellas, el envío se rechaza.
- Con 1 o 5 estrellas, el envío se acepta; con 0 o 6, se rechaza.
- Con 4,5 estrellas, el envío se rechaza por no ser entero.
- Valorar sin comentario se acepta.
- Un comentario de 500 puntos de código se acepta; uno de 501 se rechaza.
- Un comentario de sólo espacios equivale a ausente.
- Un pedido Pendiente no se puede valorar.
- Un pedido Cancelado no se puede valorar.
- Un pedido ajeno no se puede valorar.
- El vendedor no puede valorar su propio producto.
- Un tercero no puede valorar.
- Un pedido ya valorado no admite una segunda valoración.
- Un doble clic no duplica la valoración.
- Comprar el mismo producto dos veces permite dos valoraciones, una por pedido.
- Un pedido entregado antes de la funcionalidad se puede valorar si su producto existe.
- Un pedido con producto eliminado no se puede valorar y no crea valoración.
- Si el producto se elimina entre abrir y guardar, el envío se rechaza.
- Un producto agotado se puede valorar y conserva sus valoraciones.
- Un producto nuevo no hereda las valoraciones de otro producto.
- Un producto sin valoraciones no muestra media, ni "0 valoraciones", ni desglose.
- Una valoración corrupta no rompe la media ni el pedido.
- Una valoración huérfana no se muestra.
- Un fallo de guardado no se presenta como éxito y no actualiza la media.
- La cuota llena no deja una valoración a medias.
- Sin sesión no se guarda la valoración.
- Si la sesión se pierde durante el envío, no se guarda.
- Dos pestañas no se sincronizan en vivo; los cambios se ven al recargar.
- El vendedor no ve la valoración ni el formulario en el detalle de la venta.
- El vendedor no puede responder públicamente a una valoración.
- La valoración se muestra sin nombre de comprador.
- El hilo integrado se ordena de más reciente a más antiguo, con desempate por identificador.
- El detalle del pedido sigue funcionando si el producto ya no existe, pero no ofrece valoración.
- `sembrarDatos.html` borra todas las valoraciones y no rompe las vistas.
- La inspección directa de `localStorage` queda fuera de las garantías de privacidad de la interfaz.

## 18. Fuera de alcance

- Reseñas de texto obligatorias o independientes de una compra.
- Valorar sin un pedido Entregado.
- Valorar pedidos Pendientes o Cancelados.
- Valorar un pedido cuyo producto ya no existe.
- Valorar al vendedor, al comprador o al pedido como entidad separada.
- Reputación de usuarios, niveles, insignias o rankings.
- Respuestas públicas del vendedor a las valoraciones.
- Me gusta, votos útiles, reportes o denuncias de valoraciones.
- Moderación, edición o eliminación de valoraciones por parte del vendedor, del comprador o de un administrador.
- Una sección "Valoraciones" separada del hilo de comentarios.
- Desglose gráfico, histogramas, filtros, búsqueda o paginación de valoraciones; el desglose 5/4/3/2/1 textual sí está en alcance.
- Ordenar el catálogo por media o por número de valoraciones.
- Notificaciones externas, correos, avisos push o recordatorios fuera de la aplicación; los recordatorios internos de Pedidos sí están en alcance.
- Adjuntar imágenes, archivos o enlaces enriquecidos a la valoración.
- Multi-idioma.
- Backend, servidor, base de datos remota, sincronización entre dispositivos o tiempo real.
- Sincronización automática entre pestañas.
- Cifrado de `localStorage` o confidencialidad frente a la inspección del navegador.
- Crear claves de `localStorage` distintas de `marketplace_valoraciones`.
- Cambiar el formato de las cinco claves existentes.
- Añadir una interfaz de eliminación de productos; esta spec sólo define qué ocurre con las valoraciones cuando un producto se elimina por una vía ya admitida.

## 19. Criterios de finalización

- Todos los requisitos funcionales y sus criterios de aceptación se cumplen.
- Sólo el comprador de un pedido Entregado, con producto existente, puede valorar; Pendiente, Cancelado, vendedor, terceros y pedidos con producto eliminado quedan bloqueados tanto en la interfaz como en la lógica.
- La calificación admite únicamente 1, 2, 3, 4 o 5 estrellas enteras.
- El comentario es opcional, se recorta, admite hasta 500 puntos de código y se muestra como texto plano.
- Una valoración por pedido; no hay doble envío ni doble clic que duplique; el mismo producto en pedidos distintos permite valoraciones independientes.
- La valoración es inmutable; no se ofrece edición ni eliminación, salvo el borrado en cascada al eliminar el producto y el vaciado de `sembrarDatos.html`.
- La media con un decimal, el número de valoraciones y el desglose 5/4/3/2/1 se muestran correctamente en la tarjeta y en el detalle.
- La media del detalle aparece sobre la imagen en la esquina inferior derecha, con contraste y legibilidad suficientes.
- Las valoraciones se integran en el hilo de comentarios, de más reciente a más antiguo, sin nombre de comprador y sin acciones de comentario.
- Los comentarios existentes conservan su autor, su etiqueta de vendedor y sus acciones.
- El vendedor no ve la valoración ni el formulario en el detalle de sus ventas y no puede responder públicamente a una valoración.
- Los tres recordatorios están presentes: "Sin valorar" en el listado, aviso en el detalle y contador o aviso en la navegación de Pedidos.
- Un producto agotado conserva sus valoraciones; al eliminar un producto se eliminan sus valoraciones (cascada latente, sin disparador actual).
- Los pedidos antiguos sin valoración siguen funcionando; los pedidos entregados antiguos se pueden valorar si su producto existe.
- La persistencia funciona con `file://`, usa `marketplace_valoraciones` y sobrevive a recargas y cambios de sesión.
- La enmienda de `docs/constitution.md` y `AGENTS.md` está hecha al implementar; las cinco claves existentes conservan su formato.
- Un fallo de guardado o de cuota no se presenta como éxito, no actualiza la media y no deja datos a medias.
- Las valoraciones huérfanas o corruptas se omiten sin romper la interfaz ni la media.
- No hay sincronización en vivo entre pestañas; los cambios se ven al recargar.
- La interfaz es accesible con teclado y lector de pantalla, y no tiene desbordamiento horizontal desde 320 px.
- Las pruebas automatizadas con `node --test`, sin dependencias, cubren validación, permisos, unicidad, producto existente, media, desglose, hilo, recordatorios, persistencia, fallos y datos huérfanos.
- Las pruebas existentes de comentarios y pedidos siguen pasando.
- El resto del marketplace sigue funcionando igual y no aparecen errores en consola.

## 20. Conflictos documentales y armonización pendiente

- **Constitución, punto 5, frente a la clave nueva.** La constitución autoriza sólo las claves existentes y las excepciones `marketplace_pedidos` y `marketplace_mensajes`. La decisión D-1 autoriza `marketplace_valoraciones` para la implementación, pero exige enmendar `docs/constitution.md` (punto 5) y `AGENTS.md`. Esta tarea no modifica esos documentos.
- **Constitución, punto 6, frente a los identificadores en español.** La constitución pide "Código en inglés"; `AGENTS.md` y el código existente usan español. La decisión D-17 establece que los identificadores nuevos se escriben en español y prevalece sobre el punto 6. Al implementar, debe armonizarse la constitución y `AGENTS.md`.
- **Spec 001, orden del hilo.** La spec 001 ordena los comentarios de más antiguo a más reciente. Esta spec establece que el hilo integrado se ordena de más reciente a más antiguo (D-11). Es un cambio deliberado que debe reflejarse en la spec 001 o quedar registrado como sustitución para este hilo. La spec 001 y sus pruebas se actualizarán en la implementación, no en esta tarea.
- **Spec 002, alcance.** La spec 002 declaró fuera de alcance "puntuaciones, reseñas o reputación tras la entrega". Esta spec sustituye ese punto únicamente para la valoración del producto comprado; no añade reputación de usuarios ni valoración del pedido.
- **Producto eliminado.** La spec 002 permite que un pedido histórico sobreviva sin producto. Esta spec añade que ese pedido no se puede valorar y que las valoraciones del producto se eliminan en cascada. No se añade una interfaz de eliminación de productos; sólo se define el efecto cuando la eliminación ocurra por una vía admitida, que hoy es latente y sin disparador.
- **Privacidad.** La constitución y la spec 002 recuerdan que `localStorage` es visible. Las garantías de esta spec son de interfaz, no de confidencialidad frente a la inspección del navegador.
- **Pruebas.** `AGENTS.md` afirma que no hay comandos de lint ni typecheck y que la lógica se verifica con `node --test`; la constitución exige pruebas sin dependencias. No hay conflicto en este punto: se usará `node --test`.
