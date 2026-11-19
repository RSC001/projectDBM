# Especificación: Pedidos y Ventas con entrega por código, chat y cancelación

Estado: implementada (revisión QA incorporada)

## Contexto y objetivo

El marketplace permite publicar productos y comprarlos entre estudiantes. Hoy cada compra descuenta una unidad del stock y no deja ningún registro consultable: ni el comprador puede ver qué compró, ni el vendedor sabe a quién vendió, ni existe un canal para coordinar la entrega. Además, al ser un servicio limitado al campus universitario, las entregas son presenciales.

Esta funcionalidad añade una página única de **Pedidos y Ventas**, con dos pestañas, que registra cada compra y permite cerrar el ciclo de entrega de forma segura. Cada pedido tendrá uno de tres estados: **Pendiente**, **Entregado** o **Cancelado**. Al crearse, el pedido será **Pendiente** y generará un código numérico de 5 dígitos que sólo conocerá el comprador. El vendedor marcará el pedido como **Entregado** cuando el comprador le entregue ese código en persona. Mientras el pedido esté **Pendiente**, comprador y vendedor dispondrán de una conversación por pedido para coordinar la entrega y podrán cancelar el pedido. Al pasar a **Entregado** o a **Cancelado**, el chat se cerrará y quedará visible en sólo lectura.

La compra deja de ejecutarse directamente desde la tarjeta: el botón **Comprar** de la tarjeta abre el modal de detalle del producto, y la compra se confirma dentro de ese modal con **Comprar ahora**. El selector de cantidad vive únicamente en ese modal. El comprador podrá elegir cuántas unidades del mismo producto comprar en una sola operación; esas unidades se agruparán en un único pedido con un único código. Un usuario no puede comprar un producto propio. El detalle de cada pedido se abre como modal dentro de la misma página de pestañas, sin crear otra página ni navegar a otra URL. El objetivo es dar trazabilidad a las compras, evitar entregas erróneas, permitir cancelar antes de la entrega y ofrecer un canal de coordinación acotado al pedido, sin convertir el marketplace en un sistema de pagos, envíos o mensajería general.

### Excepción aprobada a la constitución (almacenamiento)

La constitución vigente (punto 5) exige usar **sólo las claves existentes** de `localStorage`, y `AGENTS.md` pide preguntar antes de cambiar el formato de los datos guardados o crear archivos nuevos. Ninguna de las claves actuales representa pedidos ni mensajes. El usuario ha **autorizado expresamente** dos claves nuevas de `localStorage`, con estos nombres exactos:

- `marketplace_pedidos`, para los pedidos.
- `marketplace_mensajes`, para los mensajes del chat.

Esta es una **excepción aprobada** a la constitución actual, limitada a esas dos claves; el resto de claves y formatos existentes no cambia. **Al implementar, debe enmendarse `docs/constitution.md` (punto 5)** para dejar constancia de las dos claves autorizadas. No se autoriza ninguna tercera clave nueva. `sembrarDatos.html` no limpia estas dos claves; por eso RF-11 define qué se muestra y qué se omite cuando quedan datos huérfanos.

### Divergencia documental sobre pruebas

`AGENTS.md` afirma que no existen comandos de pruebas; `docs/constitution.md` (punto 4) exige pruebas con `node --test` sin dependencias. Para esta funcionalidad **prevalece la constitución**: la lógica se verifica con `node --test` y, además, con verificación manual en navegador con `file://`. No se añaden frameworks ni herramientas de test para la aplicación.

### Alcance real de privacidad

`localStorage` es visible y editable desde el navegador. Las garantías de esta spec son **de interfaz y de comportamiento**: un usuario no ve datos ajenos en las vistas de la aplicación, pero la inspección directa de `localStorage` o la ejecución de código en la consola del navegador quedan fuera del alcance. No se promete cifrado ni confidencialidad frente a quien controle el navegador. No se deben guardar credenciales reales ni datos personales innecesarios; esta funcionalidad no añade credenciales nuevas.

## Decisiones de clarificación

1. Se autorizan dos claves nuevas de `localStorage`, `marketplace_pedidos` y `marketplace_mensajes`, como excepción aprobada a la constitución; la constitución debe enmendarse al implementar.
2. El selector de cantidad existe sólo en el modal de detalle del producto. El botón **Comprar** de las tarjetas abre ese modal; **Comprar ahora** usa la cantidad elegida, por defecto 1 y como máximo el stock disponible.
3. Un usuario autenticado **no puede comprar un producto propio**. En la tarjeta, el botón de compra aparece deshabilitado como **Tu producto**; en el modal, el bloque de compra se sustituye por un aviso. Aunque se fuerce la operación, no se crea pedido ni se modifica el stock.
4. **Pedidos y Ventas** es una sola página nueva con dos pestañas. El detalle del pedido se abre como **modal dentro de esa misma página**; no se crea otra página ni se cambia la URL.
5. Todo pedido nuevo nace **Pendiente**. **Entregado** y **Cancelado** son terminales.
6. El chat persiste y queda visible en sólo lectura cuando el pedido termina. No se abre automáticamente: se despliega con un botón en el detalle. **El chat está abierto si y sólo si el pedido está Pendiente**; el estado cerrado se deduce del pedido y no se guarda un campo duplicado.
7. El código es numérico, de 5 dígitos, admite ceros iniciales, es único entre todos los pedidos, admite intentos ilimitados y no se regenera. El comprador lo ve **sólo en el detalle de su pedido**, no en los listados; el vendedor nunca lo ve.
8. El pedido conserva una copia histórica congelada del producto y los nombres visibles de comprador y vendedor congelados en el momento de la compra.
9. Comprador y vendedor sólo ven el nombre visible de la otra parte; no se muestran correos ni otros datos personales. El código no se muestra al vendedor.
10. El pedido puede cancelarse por el comprador o por el vendedor sólo mientras esté **Pendiente**. Al cancelar se devuelve el stock si el producto sigue existiendo; si el producto ya no existe, la cancelación se permite sin devolver stock y se explica en la interfaz.
11. La compra y la cancelación son atómicas a nivel de aplicación. Antes de guardar se releen productos y pedidos; se guarda primero el producto y después el pedido; si falla el segundo guardado, se revierte el primero; si la reversión falla, se muestra un error y se avisa al recargar. El control de la operación se deshabilita desde el primer clic. No hay sincronización entre pestañas.
12. Los pedidos se ordenan por fecha descendente, con desempate estable por identificador de pedido. No hay filtros ni paginación.
13. Las fechas se guardan en ISO 8601 y se muestran con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.
14. El chat usa un máximo de 500 caracteres contados por puntos de código, recorta los espacios de los extremos, no permite editar ni eliminar mensajes y muestra el nombre congelado del autor en el pedido.
15. Las garantías de privacidad son de interfaz, no de seguridad frente a la inspección de `localStorage`.

## Usuarios

- **Comprador:** estudiante autenticado que compra uno o varios productos de otros usuarios. Consulta sus pedidos, ve el código de entrega en el detalle, usa el chat con el vendedor y puede cancelar mientras el pedido está pendiente.
- **Vendedor:** estudiante autenticado que publicó el producto. Consulta los pedidos recibidos en sus productos, valida el código de entrega, usa el chat con el comprador y puede cancelar mientras el pedido está pendiente. No puede comprar sus propios productos.
- **Tercero autenticado:** cualquier otro estudiante. No puede ver pedidos, ventas, códigos ni conversaciones que no le pertenecen a través de la interfaz.
- **Visitante no autenticado:** no puede acceder a Pedidos, Ventas, detalle ni chat; debe iniciar sesión.

Un mismo usuario puede actuar como comprador en unos pedidos y como vendedor en otros. Comprador y vendedor sólo conocen el nombre visible de la otra parte.

## Historias de usuario

- Como comprador, quiero abrir el detalle desde la tarjeta y elegir cuántas unidades comprar, para adquirir varias de una vez sin repetir la operación.
- Como comprador, quiero ver todos los productos que he comprado y su estado, para saber qué me falta recibir.
- Como comprador, quiero recibir un código numérico de 5 dígitos al comprar y poder consultarlo en el detalle de mi pedido, para acreditar la entrega en persona sin que lo vea nadie más.
- Como comprador, quiero chatear con el vendedor mientras el pedido está pendiente, para acordar dónde y cuándo recogerlo.
- Como comprador o vendedor, quiero poder cancelar un pedido pendiente y recuperar el stock, para deshacer una compra que ya no va a ocurrir.
- Como vendedor, quiero ver los pedidos que han hecho a mis productos, para preparar y entregar cada uno.
- Como vendedor, quiero introducir el código que me da el comprador para marcar el pedido como entregado, para cerrar la venta con seguridad.
- Como vendedor, quiero que no se me ofrezca comprar mis propios productos, para no comprarme a mí mismo por error.
- Como comprador y como vendedor, quiero que el chat se cierre al terminar el pedido pero siga visible en sólo lectura, para conservar el historial sin permitir más mensajes.
- Como usuario, quiero que la interfaz no muestre mis pedidos, mis ventas, mis códigos ni mis conversaciones a otras cuentas, para mantener la privacidad dentro de la aplicación.

## Requisitos funcionales

### RF-1. Compra desde el detalle, cantidad y prohibición de autocompra

- Cuando un usuario autenticado que no es el vendedor pulsa **Comprar** en una tarjeta con stock, el sistema debe abrir el modal de detalle del producto y no debe comprar en ese momento.
- El selector de cantidad debe existir únicamente en el modal de detalle. Las tarjetas no deben mostrar selector de cantidad.
- El modal debe mostrar el selector con valor por defecto 1 y con valores enteros entre 1 y el stock disponible.
- Cuando el comprador pulsa **Comprar ahora**, el sistema debe usar la cantidad seleccionada y descontar exactamente esa cantidad del stock.
- Cuando la operación incluye varias unidades del mismo producto, el sistema debe registrar un único pedido con esa cantidad, un único código de entrega y un único importe total.
- El pedido debe guardar la cantidad comprada, el precio unitario pagado y el importe total.
- Cuando el usuario autenticado es el vendedor del producto, la tarjeta debe mostrar el botón de compra deshabilitado con el texto **Tu producto**, y el modal debe mostrar un aviso en lugar del selector y de **Comprar ahora**. El sistema no debe crear pedido ni modificar el stock, aunque la operación se intente forzar.
- Si el producto no existe, está agotado o su stock es menor que la cantidad confirmada en el momento de guardar, el sistema no debe crear ningún pedido ni modificar el stock.
- Si el producto está agotado, el bloque de compra debe estar deshabilitado; el detalle y las funciones sociales existentes deben seguir disponibles según RF-12.
- Si no hay sesión activa, el sistema no debe completar la compra ni crear el pedido; debe solicitar inicio de sesión.
- Si el pedido no se puede guardar, el sistema no debe confirmar la compra como exitosa y debe revertir el descuento de stock según RF-11.
- Un doble clic o un doble envío de la misma confirmación no debe generar dos pedidos. Dos confirmaciones intencionadas y separadas, realizadas después de terminar la primera operación, sí deben generar dos pedidos.

**Criterios de aceptación**

- Pulsar **Comprar** en una tarjeta con stock abre el modal y no descuenta stock por sí solo.
- El selector de cantidad sólo aparece en el modal, muestra 1 por defecto y no permite valores menores que 1, decimales ni valores mayores que el stock disponible.
- Comprar 3 unidades con **Comprar ahora** genera un solo pedido con cantidad 3, un solo código, el stock reducido en 3 y un total igual a 3 veces el precio unitario.
- Comprar todo el stock disponible genera un solo pedido y deja el producto agotado.
- Comprar el mismo producto en dos operaciones distintas genera dos pedidos, no uno agrupado.
- Con la sesión del vendedor, la tarjeta muestra **Tu producto** deshabilitado, el modal no muestra selector ni **Comprar ahora**, y no se crea pedido ni cambia el stock.
- Un intento forzado de comprar el producto propio se rechaza sin crear pedido ni modificar stock.
- Un intento con cantidad superior al stock, con cantidad 0, con cantidad decimal, con producto agotado, con producto eliminado o sin sesión no crea pedido ni deja el stock inconsistente.
- Un doble clic o doble envío de la misma compra produce un único pedido; dos compras intencionadas separadas producen dos pedidos.

### RF-2. Estados y transiciones

- El sistema debe admitir únicamente los estados **Pendiente**, **Entregado** y **Cancelado**.
- Todo pedido recién creado debe estar en estado **Pendiente**.
- Cuando el vendedor introduce el código correcto de un pedido **Pendiente**, el sistema debe cambiar el estado a **Entregado** y registrar el momento de la entrega.
- Cuando el comprador o el vendedor cancela un pedido **Pendiente**, el sistema debe cambiar el estado a **Cancelado** y registrar quién lo canceló, cuándo y si se devolvió stock.
- **Entregado** y **Cancelado** deben ser estados terminales: no deben permitir volver a **Pendiente** ni pasar al otro estado.
- Un pedido **Entregado** no debe poder cancelarse; un pedido **Cancelado** no debe poder entregarse.
- El comprador no debe poder cambiar el estado a **Entregado**.
- El vendedor no debe poder marcar un pedido como entregado sin introducir el código correcto.
- Ningún tercero debe poder cambiar el estado de un pedido.

**Criterios de aceptación**

- Un pedido nuevo muestra **Pendiente** en Pedidos y en Ventas.
- Un código incorrecto mantiene el pedido en **Pendiente** y no cierra el chat.
- Un código correcto cambia el pedido a **Entregado** en las vistas del comprador y del vendedor.
- Una cancelación de un pedido pendiente lo deja en **Cancelado** en las vistas de ambos.
- Tras la entrega, no se ofrece la validación del código; tras la cancelación, tampoco.
- Ni **Entregado** ni **Cancelado** ofrecen acciones para cambiar de estado.
- Ningún usuario distinto del vendedor puede provocar la entrega; ningún usuario distinto de comprador o vendedor puede provocar la cancelación.

### RF-3. Código numérico de 5 dígitos

- Al crear un pedido, el sistema debe generar un código formado por exactamente 5 dígitos numéricos.
- El código debe admitir ceros iniciales y conservarlos al mostrarlo y al validarlo.
- El código debe ser único entre todos los pedidos almacenados, incluidos los ya entregados o cancelados.
- El sistema debe buscar un código libre en el espacio de 00000 a 99999; si no queda ningún código disponible, no debe crear el pedido y debe mostrar un error claro.
- El sistema debe permitir intentos de validación ilimitados, sin bloqueo por fallos repetidos. Se asume como riesgo aceptado que no hay límite de intentos.
- El sistema no debe regenerar el código de un pedido existente ni ofrecer al comprador o al vendedor una acción para cambiarlo.
- El sistema debe mostrar el código únicamente al comprador del pedido y únicamente en el detalle del pedido. No debe mostrarlo en las listas de Pedidos ni de Ventas, en el chat ni en datos visibles para terceros.
- El comprador debe poder consultar el código en el detalle del pedido, también después de recargar o de volver a iniciar sesión.
- El sistema no debe mostrar el código al vendedor en Ventas, en el detalle de la venta ni en el chat.
- El vendedor debe poder validar el código sin que el sistema se lo revele.

**Criterios de aceptación**

- Cada pedido nuevo tiene un código de exactamente 5 dígitos numéricos, que puede incluir ceros iniciales.
- Dos pedidos nunca comparten código, ni siquiera si uno está entregado o cancelado.
- El comprador ve el código sólo dentro del detalle de su pedido; no aparece en el listado de Pedidos.
- El vendedor y los terceros no ven el código en ninguna vista.
- El comprador puede volver a consultar el mismo código en el detalle tras recargar o cerrar y abrir sesión.
- Escribir el código correcto en Ventas permite la entrega sin que el vendedor lo haya visto antes.
- Repetir un código incorrecto no bloquea la validación.
- No existe ninguna acción visible para regenerar el código.
- Si los 100.000 códigos posibles están ocupados, la compra no se completa, se muestra un error y no se dejan datos a medias.

### RF-4. Página Pedidos y Ventas

- El sistema debe ofrecer una única página nueva **Pedidos y Ventas** con dos pestañas: **Pedidos** y **Ventas**.
- La página debe ser accesible desde la navegación principal cuando hay sesión iniciada y debe estar protegida cuando no la hay.
- La pestaña **Pedidos** debe mostrar únicamente los pedidos en los que el usuario es el comprador.
- La pestaña **Ventas** debe mostrar únicamente los pedidos recibidos sobre productos publicados por ese usuario.
- Un usuario que actúe como comprador y como vendedor debe poder usar ambas pestañas sin mezclar sus contenidos.
- Cada pedido listado debe mostrar, como mínimo: producto comprado, fecha de compra, cantidad, importe total, estado, nombre visible de la otra parte y acceso a su detalle.
- El código de entrega no debe mostrarse en ninguna de las dos listas; sólo en el detalle del comprador.
- Los pedidos deben ordenarse por fecha descendente. Si dos pedidos tienen la misma fecha, el desempate debe ser estable por identificador de pedido ascendente.
- Las fechas deben mostrarse con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.
- El detalle del pedido debe abrirse como modal dentro de la misma página, sin navegar a otra página ni cambiar la URL. Al cerrarlo, debe conservarse la pestaña activa.
- Cuando una pestaña no tiene pedidos, el sistema debe mostrar un estado vacío claro.
- Los pedidos **Entregados** y **Cancelados** deben seguir apareciendo en la lista con su estado.
- Cada pestaña no debe mostrar los pedidos de otros compradores ni las ventas de otros vendedores.
- La página no debe ofrecer filtros, búsqueda ni paginación.
- Las pestañas deben poder usarse con teclado: flechas izquierda y derecha cambian de pestaña, Home va a la primera, End va a la última y el panel visible corresponde siempre a la pestaña seleccionada.

**Criterios de aceptación**

- Con sesión, la navegación permite abrir Pedidos y Ventas; sin sesión, redirige a inicio de sesión.
- Un comprador sólo ve sus propios pedidos en Pedidos.
- Un vendedor sólo ve pedidos de sus propios productos en Ventas.
- Un usuario con ambos roles ve cada pedido únicamente en la pestaña que le corresponde.
- Cada pedido muestra estado, cantidad, importe total y acceso a detalle.
- El código no aparece en el listado de Pedidos ni en Ventas; sólo en el detalle del comprador.
- Los pedidos aparecen del más reciente al más antiguo y, con la misma fecha, en orden estable por identificador ascendente.
- Las fechas se muestran con el formato exacto indicado.
- El detalle se abre en un modal de la misma página, no en otra página, y al cerrarlo se mantiene la pestaña activa.
- Sin pedidos o sin ventas, se muestra el estado vacío y no una lista rota.
- No existen filtros, búsqueda ni paginación en la página.
- Las flechas izquierda y derecha y las teclas Home y End cambian la pestaña activa y el panel mostrado.

### RF-5. Detalle del pedido como modal

- El comprador y el vendedor del pedido deben poder abrir su detalle.
- Cualquier otro usuario debe quedar fuera del detalle, aunque conozca su identificador.
- El detalle debe abrirse como modal dentro de la página Pedidos y Ventas, sin crear una página nueva y sin cambiar la URL.
- El detalle debe mostrar la copia histórica congelada del producto, la cantidad, el precio unitario, el importe total, la fecha de compra y el estado actual.
- El comprador debe ver el código de entrega en el detalle.
- El vendedor no debe ver el código y, cuando el pedido esté **Pendiente**, debe disponer del campo para introducirlo.
- Cuando el pedido esté **Pendiente**, el detalle debe ofrecer al comprador y al vendedor la acción de cancelar, con confirmación previa.
- Cuando el pedido esté **Entregado**, el detalle debe mostrar el estado y la fecha de entrega, y no debe ofrecer la validación del código ni la cancelación.
- Cuando el pedido esté **Cancelado**, el detalle debe mostrar el estado, la fecha de cancelación y una leyenda que indique si lo canceló el comprador o el vendedor, y no debe ofrecer la validación del código ni una nueva cancelación. Si el producto ya no existía al cancelar, debe mostrarse además que no se devolvió stock.
- Si el producto ya no existe, el detalle debe seguir mostrando la copia histórica.
- El sistema no debe abrir el chat automáticamente al entrar al detalle; debe ofrecer un botón para desplegarlo.
- Cuando el pedido esté terminado, el chat desplegado debe mostrarse en sólo lectura.
- Al abrir el modal, el foco debe moverse al título del modal o al primer control focusable; al cerrarlo, debe volver al elemento que lo abrió.

**Criterios de aceptación**

- El comprador ve su código en el detalle.
- El vendedor no ve el código, pero puede introducirlo mientras el pedido esté pendiente.
- Un tercero no puede abrir el detalle ni el chat.
- El detalle de un pedido entregado muestra **Entregado**, la fecha de entrega y no permite una nueva entrega ni cancelar.
- El detalle de un pedido cancelado muestra **Cancelado**, quién lo canceló y no permite entregar ni cancelar de nuevo.
- El detalle de un pedido pendiente cuyo producto fue eliminado sigue mostrando la copia histórica y permite cancelar sin devolver stock.
- Entrar al detalle no abre el chat; el chat se despliega con el botón correspondiente.
- En un pedido terminado, el chat desplegado no permite enviar mensajes.
- El detalle se abre y se cierra sin cambiar de página ni de URL, y el foco vuelve al control que lo abrió.

### RF-6. Chat entre comprador y vendedor

- Debe existir una conversación por pedido entre su comprador y su vendedor.
- La conversación debe persistir al recargar y en visitas posteriores.
- Mientras el pedido esté **Pendiente**, ambos participantes deben poder leer y enviar mensajes.
- Cuando el pedido pase a **Entregado** o **Cancelado**, el chat debe quedar cerrado y visible en sólo lectura, con un aviso claro del motivo. El estado cerrado debe deducirse del estado del pedido; no debe guardarse un campo duplicado de chat cerrado.
- El chat no debe abrirse automáticamente; debe desplegarse mediante un botón en el detalle del pedido.
- Cada mensaje debe mostrar el nombre visible de su autor, el texto y la fecha y hora de envío.
- El nombre mostrado del autor debe ser el nombre congelado en el pedido: `buyerName` para el comprador y `sellerName` para el vendedor. No debe usarse el nombre actual del usuario si cambió después de la compra.
- Los mensajes deben mostrarse en orden cronológico; si dos mensajes tienen la misma fecha, el desempate debe ser estable por identificador de mensaje ascendente.
- Las fechas de los mensajes deben mostrarse con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`.
- Los mensajes deben quedar asociados al pedido y no deben mezclarse con los de otro pedido.
- Cada mensaje debe admitir hasta 500 caracteres contados por puntos de código. Antes de validar y guardar, el sistema debe recortar los espacios de los extremos. Un mensaje vacío, compuesto sólo por espacios o de más de 500 puntos de código no debe enviarse.
- El sistema no debe permitir editar, eliminar ni moderar mensajes.
- Ningún otro usuario debe poder leer ni escribir en la conversación.
- El contenido del chat debe mostrarse como texto plano y no debe interpretarse como contenido ejecutable.
- Si el pedido no existe, no es visible para el usuario o sus datos son ilegibles, sus mensajes no deben mostrarse.

**Criterios de aceptación**

- Comprador y vendedor ven la misma conversación del pedido.
- Un tercero no ve la conversación ni puede enviar mensajes.
- Los mensajes de pedidos distintos no se mezclan.
- Un mensaje válido aparece para ambos participantes con autor, texto y fecha.
- Un mensaje vacío, de sólo espacios o de 501 puntos de código se rechaza con un mensaje claro; uno de 500 se acepta.
- Los espacios de los extremos se recortan antes de guardar y mostrar.
- No existen acciones para editar, eliminar ni moderar mensajes.
- Tras la entrega o la cancelación, el campo de envío desaparece o queda deshabilitado y el historial sigue visible; no existe un campo almacenado de chat cerrado.
- Un intento de enviar un mensaje a un chat cerrado se rechaza sin crear el mensaje.
- Si el usuario cambia su nombre después de la compra, los mensajes siguen mostrando el nombre congelado del pedido.
- El historial se conserva al recargar.

### RF-7. Entrega por código

- El vendedor debe poder introducir el código en el detalle del pedido desde la pestaña Ventas.
- El sistema debe comparar el código introducido con el código del pedido sin mostrarlo.
- Cuando el código coincida y el pedido esté **Pendiente**, el sistema debe cambiar el pedido a **Entregado**, registrar la fecha de entrega y dejar el chat en sólo lectura como consecuencia del nuevo estado.
- Cuando el código no coincida, el pedido debe permanecer **Pendiente**, mostrarse un error claro y permitirse un nuevo intento, sin límite.
- Si el pedido ya está **Entregado** o **Cancelado**, el sistema no debe aceptar una validación.
- Si el pedido no pertenece al vendedor, el sistema no debe permitir la validación.
- El comprador no debe poder usar la validación del código para marcar el pedido como entregado.
- Antes de guardar la entrega, el sistema debe releer el pedido y comprobar que sigue **Pendiente**.

**Criterios de aceptación**

- Código correcto: pedido **Entregado**, fecha de entrega registrada y chat en sólo lectura.
- Código incorrecto: error visible, pedido **Pendiente** y chat operativo.
- Repetir códigos incorrectos no bloquea ni limita los intentos.
- Pedido ya entregado o cancelado: no se ofrece ni se acepta la validación.
- Vendedor ajeno: la validación se rechaza.
- El vendedor nunca ve el código antes de la validación.
- Si el pedido dejó de estar Pendiente entre la apertura del detalle y la validación, la entrega se rechaza sin cambiar el estado.

### RF-8. Cancelación del pedido

- Mientras el pedido esté **Pendiente**, el comprador y el vendedor deben poder cancelarlo, con confirmación previa.
- Cuando se cancele un pedido y el producto siga existiendo, el sistema debe devolver al producto exactamente la cantidad comprada y cambiar el estado a **Cancelado** en la misma operación.
- Cuando el producto ya no exista o no se pueda leer, el sistema debe permitir la cancelación sin devolver stock, registrar que no se devolvió stock y explicarlo en la interfaz.
- El sistema debe registrar quién canceló el pedido, cuándo y si se devolvió stock.
- El sistema debe mostrar en el listado y en el detalle una leyenda que indique si lo canceló el comprador o el vendedor. Si no se devolvió stock, debe explicarse que el producto ya no estaba disponible.
- Cuando el pedido pase a **Cancelado**, el chat debe quedar cerrado y visible en sólo lectura como consecuencia del estado.
- Un pedido **Entregado** no debe poder cancelarse y un pedido **Cancelado** no debe poder cancelarse de nuevo.
- Una cancelación no debe eliminar el pedido, su copia histórica ni los mensajes del chat.
- Ningún tercero debe poder cancelar un pedido.
- Antes de guardar la cancelación, el sistema debe releer productos y pedidos y comprobar que el pedido sigue **Pendiente**.

**Criterios de aceptación**

- El comprador puede cancelar su pedido pendiente y el vendedor puede cancelar un pedido recibido pendiente.
- Al cancelar con el producto existente, el stock aumenta exactamente en la cantidad comprada.
- El pedido queda en **Cancelado** con la leyenda "Cancelado por el comprador" o "Cancelado por el vendedor" y la fecha.
- Si el producto fue eliminado, el pedido queda en **Cancelado**, no se crea ni modifica ningún producto y se muestra que no se devolvió stock.
- Un segundo intento de cancelar el mismo pedido no vuelve a devolver stock ni cambia la leyenda.
- Un pedido entregado no ofrece cancelación y una cancelación forzada se rechaza.
- Tras cancelar, la validación del código se rechaza y el chat no admite mensajes nuevos.
- El historial del chat y la copia histórica del producto siguen visibles.
- Un tercero no ve la acción de cancelar ni puede ejecutarla.

### RF-9. Copia histórica y datos del pedido

- Al crear el pedido, el sistema debe guardar los identificadores y nombres visibles de las partes: `buyerId`, `buyerName`, `sellerId` y `sellerName`.
- `buyerName` y `sellerName` deben congelarse en el momento de la compra; los cambios posteriores del nombre visible no deben alterar el pedido.
- El pedido debe guardar una copia histórica congelada del producto con, como mínimo: identificador del producto, nombre, categoría, precio unitario, imagen y cantidad comprada.
- El pedido debe guardar además la fecha de compra en ISO 8601, el importe total, el estado, el código de entrega y los datos de cancelación (quién canceló, cuándo y si se devolvió stock). Si hubo entrega, debe guardar la fecha de entrega.
- La copia debe ser inmutable: los cambios posteriores del producto no deben alterar lo que muestra el pedido.
- El pedido debe conservar el precio unitario pagado y el importe total de la operación aunque el producto cambie de precio.
- La copia debe mostrarse en la pestaña Pedidos, en la pestaña Ventas y en el detalle del pedido.
- La copia del producto no debe incluir datos personales distintos de los nombres visibles de comprador y vendedor.
- La imagen histórica se guarda como copia del dato de imagen del producto; el aumento de uso de `localStorage` por esa copia es un riesgo aceptado y su fallo se rige por RF-11.

**Criterios de aceptación**

- Si el producto cambia de nombre, categoría, precio o imagen después de la compra, el pedido sigue mostrando los valores del momento de la compra.
- El importe total del pedido sigue siendo el de la compra aunque el precio actual del producto sea distinto.
- Si el vendedor o el comprador cambian su nombre visible, el pedido sigue mostrando los nombres congelados.
- Si el producto se agota o deja de estar disponible, el pedido conserva su copia y puede entregarse o cancelarse.
- Si el producto es eliminado, el pedido conserva todos los datos de su copia histórica.
- La imagen histórica se muestra aunque el producto actual ya no tenga la misma imagen.
- El pedido guarda todos los campos indicados y no guarda correos, contraseñas ni otros datos privados.

### RF-10. Permisos y privacidad

- Sólo el comprador y el vendedor de un pedido deben poder acceder a su detalle y a su chat a través de la interfaz.
- El comprador sólo debe ver sus propios pedidos; el vendedor sólo debe ver los pedidos recibidos en sus productos.
- El código de entrega sólo debe mostrarse al comprador y sólo en el detalle del pedido.
- Comprador y vendedor sólo deben ver el nombre visible de la otra parte.
- El sistema no debe mostrar correos, contraseñas ni otros datos privados en Pedidos, Ventas, detalle ni chat.
- El sistema no debe enviar pedidos, códigos ni mensajes a servicios externos.
- El contenido del chat debe mostrarse como texto plano y no debe interpretarse como contenido ejecutable.
- Las garantías de privacidad son de interfaz: no se promete confidencialidad frente a la inspección de `localStorage` ni frente a la ejecución de código en la consola del navegador.

**Criterios de aceptación**

- Un tercero autenticado no ve pedidos, ventas, códigos ni chats ajenos en la interfaz.
- Un visitante no autenticado es redirigido a iniciar sesión.
- El vendedor no ve el código en ninguna vista.
- El comprador ve el código sólo en el detalle de su pedido.
- No se muestran correos ni contraseñas en ninguna vista de pedidos, ventas, detalle o chat.
- El chat no permite inyectar contenido ejecutable.
- La spec no promete que los datos sean ilegibles para quien inspeccione `localStorage` desde el navegador.

### RF-11. Persistencia, atomicidad, fallos y datos huérfanos

- Los pedidos, sus estados, sus códigos, sus copias históricas y los mensajes deben persistir al recargar y en visitas posteriores.
- Los cambios de estado y los mensajes deben conservarse tras cerrar y volver a iniciar sesión.
- Se autorizan exclusivamente las claves nuevas `marketplace_pedidos` y `marketplace_mensajes`, como excepción aprobada a la constitución; las claves y formatos existentes de usuarios, sesión y productos no cambian.
- Antes de guardar una compra, una entrega, una cancelación o un mensaje, el sistema debe releer de `localStorage` los productos y pedidos implicados y validar de nuevo la sesión, la propiedad del pedido, el estado y el stock o la cantidad.
- En la compra, el sistema debe guardar primero el producto con el stock descontado y después el pedido. Si falla el guardado del producto, no debe crear el pedido. Si falla el guardado del pedido, debe revertir el producto al valor exacto anterior.
- En la cancelación con producto existente, el sistema debe guardar primero el producto con el stock devuelto y después el pedido cancelado. Si falla el guardado del pedido, debe revertir el producto al valor exacto anterior. Si el producto no existe, debe guardar directamente el pedido cancelado sin devolver stock.
- En la entrega, el sistema debe guardar únicamente el estado del pedido; el chat se deduce del estado y no se guarda un campo de cierre.
- Si la reversión del producto también falla, el sistema debe mostrar un error explícito, no presentar la operación como exitosa y dejar constancia suficiente para que, al recargar, se compruebe la coherencia y se avise de una posible inconsistencia (stock descontado sin pedido o stock devuelto sin cancelación). No debe corregir ni borrar datos automáticamente sin confirmación.
- El control que inicia una compra, entrega, cancelación o envío de mensaje debe deshabilitarse desde la primera activación y permanecer deshabilitado hasta que la operación termine, con éxito o con error. Un doble clic o doble envío no debe producir dos operaciones; dos operaciones intencionadas y separadas sí deben producir dos resultados.
- La entrega debe ser atómica: si no se puede guardar el estado **Entregado**, no debe mostrarse como entregado y el chat debe seguir operativo porque el pedido sigue **Pendiente**.
- La cancelación debe ser atómica: si no se puede guardar el estado **Cancelado** o la devolución de stock, no debe confirmarse la cancelación ni quedar el stock y el estado incoherentes.
- Si el sistema no puede guardar un mensaje, debe mostrar un error y no mostrarlo como enviado.
- Si se alcanza la cuota de `localStorage`, el sistema debe informar del problema y no dejar el flujo a medias. En la compra, no debe confirmar el pedido ni dejar el stock descontado.
- Si un pedido o un mensaje almacenado está incompleto o es ilegible, el sistema debe omitirlo y mostrar el resto sin romper la vista.
- Si `marketplace_pedidos` o `marketplace_mensajes` no existe, no es un array o no se puede leer, el sistema debe tratarlo como vacío y no romper la página.
- Un pedido cuyos `buyerId` o `sellerId` no correspondan a ningún usuario existente debe omitirse de todas las vistas y no debe mostrarse a nadie. No debe borrarse automáticamente.
- Un pedido con participantes existentes pero con el producto eliminado debe seguir visible usando su copia histórica; su cancelación se rige por RF-8.
- Un mensaje cuyo pedido no exista, no sea visible para el usuario o sea ilegible debe omitirse y no mostrarse de forma aislada.
- Tras ejecutar `sembrarDatos.html`, los pedidos y mensajes antiguos que hayan quedado huérfanos deben omitirse según las reglas anteriores, sin romper las listas, el detalle ni el chat.
- No debe existir sincronización en tiempo real entre pestañas; los cambios realizados en otra pestaña se reflejan al recargar.

**Criterios de aceptación**

- Recargar la página conserva pedidos, estados, códigos, copias históricas y mensajes.
- Un pedido entregado sigue entregado y un cancelado sigue cancelado tras recargar.
- Un fallo de guardado no muestra la acción como exitosa y mantiene el estado anterior.
- Un fallo al guardar el pedido revierte el descuento de stock; un fallo al guardar el producto no crea pedido.
- Un fallo al guardar la cancelación revierte la devolución de stock; si la reversión también falla, se muestra un error y al recargar se avisa de la posible inconsistencia.
- Un registro corrupto, una clave ausente o un valor que no sea array no impide ver los demás pedidos ni los demás mensajes.
- Un pedido con comprador o vendedor inexistente no se muestra en ninguna pestaña ni en ningún detalle.
- Un pedido con participantes existentes y producto eliminado se muestra con su copia histórica y puede cancelarse sin devolver stock.
- Un mensaje sin pedido visible no se muestra.
- Tras ejecutar `sembrarDatos.html`, la página carga, no muestra pedidos de participantes inexistentes y no muestra mensajes huérfanos.
- El botón de la operación se deshabilita durante el guardado; un doble clic no duplica pedidos, entregas, cancelaciones ni mensajes.
- Con la cuota llena, la compra no se confirma, se informa del error y el stock no queda descontado.
- Los cambios hechos en otra pestaña se ven al recargar; no se exige actualización en vivo.
- Al cerrar sesión, otra cuenta no ve los pedidos ni los chats de la anterior.

### RF-12. Compatibilidad con el flujo actual

- La compra debe seguir descontando stock y deshabilitando la compra cuando el stock llega a 0.
- La compra de una sola unidad, con el valor por defecto del selector, debe conservar el comportamiento actual en cuanto a descuento y confirmación.
- La compra sin sesión debe seguir redirigiendo a iniciar sesión.
- La búsqueda, los filtros, la publicación de productos, los comentarios y el cierre de sesión deben seguir funcionando igual.
- No debe introducirse carrito, pago ni cambio en el modelo de compra directa; el selector de cantidad sólo aplica a un producto y a una operación.
- Los usuarios autenticados deben poder llegar a Pedidos y Ventas desde la navegación principal.
- Los productos agotados deben seguir visibles, conservar su detalle y mantener disponibles sus funciones sociales existentes, incluidos los comentarios. Su bloque de compra debe estar deshabilitado.
- La aplicación debe seguir funcionando al abrirse con `file://`, sin dependencias, frameworks, módulos ES, build ni servidor.

**Criterios de aceptación**

- El flujo de compra actual sigue funcionando, ahora abriendo el detalle y confirmando con **Comprar ahora** y selector de cantidad.
- Comprar una unidad genera un pedido Pendiente y no altera el resto del flujo.
- Ninguna página existente pierde funcionalidad ni muestra errores.
- La navegación permite acceder a Pedidos y Ventas con sesión iniciada.
- Sin sesión, la página de Pedidos y Ventas queda protegida.
- Un producto agotado muestra el bloque de compra deshabilitado, pero su detalle y sus comentarios siguen disponibles.
- Abrir la aplicación con `file://` sigue funcionando.

### RF-13. Sesión y control de acceso

- Si no hay sesión activa al abrir Pedidos y Ventas, el sistema debe impedir el acceso y solicitar inicio de sesión.
- El sistema debe comprobar la sesión al abrir la página y antes de cada compra, entrega, cancelación, envío de mensaje y apertura de detalle o chat.
- Si la sesión se pierde durante una compra, una entrega, una cancelación o el envío de un mensaje, el sistema no debe aplicar el cambio como exitoso.
- Al cerrar sesión, los datos de pedidos, ventas, códigos y chats de ese usuario no deben quedar visibles para el siguiente usuario del mismo navegador.
- El sistema debe identificar al usuario por su sesión y no por datos introducidos manualmente en la interfaz.

**Criterios de aceptación**

- Acceder sin sesión redirige a inicio de sesión.
- Si la sesión se elimina con la página abierta, la siguiente compra, entrega, cancelación, mensaje, detalle o chat se rechaza y solicita iniciar sesión.
- Perder la sesión antes de confirmar una acción no modifica pedidos, stock, estados ni mensajes.
- Tras cerrar sesión, otra cuenta no ve los pedidos ni los chats de la anterior.

## Requisitos no funcionales

- **Usabilidad:** todos los textos y mensajes deben estar en español y explicar con claridad qué ocurrió al comprar, consultar, cancelar, entregar o enviar un mensaje. Los avisos de autocompra, producto eliminado, chat cerrado y fallo de guardado deben ser explícitos.
- **Accesibilidad:**
  - Las pestañas deben usar los roles `tablist`, `tab` y `tabpanel`, con `aria-selected` y `aria-controls`; sólo la pestaña activa debe ser alcanzable con Tab y el panel visible debe corresponder a la pestaña activa.
  - Las flechas izquierda y derecha deben cambiar de pestaña, y Home y End deben ir a la primera y a la última.
  - El modal de detalle debe usar `role="dialog"` y `aria-modal="true"`, mover el foco al título del modal o al primer control focusable al abrirse, mantener el foco dentro mientras esté abierto, cerrarse con Escape y devolver el foco al control que lo abrió.
  - Los campos deben tener etiquetas; los errores, el cierre del chat y la cancelación deben anunciarse mediante una región `aria-live`.
  - Debe existir un contorno de foco de al menos 2 px, visible y distinguible del estado seleccionado.
- **Privacidad:** debe aplicarse minimización de datos; el código, los pedidos y los mensajes no deben exponerse a terceros en la interfaz ni enviarse a servicios externos; sólo se muestra el nombre visible de la otra parte. Las garantías son de interfaz, no de seguridad frente a la inspección de `localStorage`.
- **Seguridad:** el código y el contenido del chat deben mostrarse como texto plano; no se deben almacenar credenciales reales ni datos personales innecesarios.
- **Persistencia y robustez:** los datos deben sobrevivir a recargas y a cierres de sesión; los fallos de guardado, la falta de atomicidad, los registros corruptos y los datos huérfanos deben gestionarse sin romper la interfaz.
- **Adaptabilidad:** las nuevas pestañas, el detalle y el chat deben funcionar sin desbordamientos horizontales desde 320 px y en las mismas condiciones que el resto del marketplace.
- **Compatibilidad:** la funcionalidad debe mantener el soporte para `file://`, el stack sin dependencias y el comportamiento existente de compra, búsqueda, publicación, comentarios y sesión.
- **Idioma y formato:** las fechas deben guardarse en ISO 8601 y mostrarse con `Intl.DateTimeFormat("es-ES", { dateStyle: "medium", timeStyle: "short" })`; los precios deben usar `$` y formato `es-ES`; el vocabulario debe ser consistente con el resto de la interfaz.
- **Rendimiento:** la lista de pedidos y el chat no deben usar paginación ni esperas artificiales; se renderizan completos con los datos almacenados y no deben bloquear la interfaz con diálogos de espera.
- **Pruebas:** las reglas de compra con cantidad, autocompra, agrupación, estados, generación y validación del código, cancelación, permisos, privacidad, atomicidad, datos huérfanos y cierre del chat deben poder verificarse con `node --test` sin dependencias externas, además de la comprobación manual en navegador. Esta exigencia prevalece sobre la afirmación de `AGENTS.md` de que no existen pruebas.

## Casos límite

- El selector de cantidad sólo está en el modal, parte de 1 y no permite 0, negativos, decimales ni valores superiores al stock.
- Pulsar **Comprar** en una tarjeta no compra por sí solo: abre el modal.
- Comprar varias unidades en una sola operación genera un único pedido; comprar el mismo producto en operaciones distintas genera pedidos separados.
- Comprar la última unidad o todo el stock disponible genera un pedido y deja el producto agotado.
- Intentar comprar un producto agotado, eliminado o una cantidad superior al stock no crea pedido ni modifica el stock.
- Intentar comprar sin sesión no crea pedido y redirige a iniciar sesión.
- Un usuario no puede comprar un producto propio: la tarjeta muestra **Tu producto** deshabilitado, el modal muestra un aviso y cualquier intento forzado se rechaza sin pedido ni cambio de stock.
- Un doble clic o un doble envío de la compra no debe generar dos pedidos; dos compras intencionadas y separadas sí generan dos.
- Si el producto cambia de stock entre abrir el modal y confirmar, se relee y, si no alcanza, se rechaza sin pedido.
- Un código con ceros iniciales se muestra y se valida conservando esos ceros.
- Un código incorrecto se puede reintentar sin límite y no cierra el chat.
- Un código de otro pedido, aunque exista, no debe validar el pedido actual.
- Si los 100.000 códigos posibles están ocupados, no se crea el pedido y se muestra un error.
- Un tercero que conoce el identificador de un pedido no debe poder abrirlo, leer el chat ni ver el código a través de la interfaz.
- Un vendedor no debe poder validar pedidos de productos que no publicó.
- Un comprador no debe poder marcar un pedido como entregado.
- Un pedido entregado no puede volver a Pendiente ni cancelarse.
- Un pedido cancelado no puede entregarse ni cancelarse de nuevo.
- Cancelar dos veces el mismo pedido no devuelve el stock dos veces.
- Cancelar un pedido cuyo producto fue eliminado se permite sin devolver stock y se explica en la interfaz.
- Un intento de enviar un mensaje tras la entrega o la cancelación se rechaza y no crea el mensaje.
- Un mensaje de exactamente 500 puntos de código se acepta; uno de 501 se rechaza.
- Un mensaje vacío o con sólo espacios se rechaza; los espacios de los extremos se recortan.
- Si cambia el nombre, la categoría, el precio, la imagen o la disponibilidad del producto después de la compra, el pedido conserva la copia histórica y el importe pagado.
- Si el vendedor o el comprador cambian su nombre visible después de la compra, el pedido y los mensajes muestran los nombres congelados.
- Si el producto se agota después de la compra, el pedido sigue existiendo y puede entregarse o cancelarse.
- Si el producto es eliminado, el pedido sigue visible con su copia y puede entregarse o cancelarse sin devolución de stock.
- Si falla el guardado de la compra, no debe quedar un pedido sin descuento de stock ni un descuento sin pedido.
- Si falla la reversión del stock, se muestra un error y al recargar se avisa de la posible inconsistencia.
- Si falla el guardado de la cancelación, no debe quedar stock devuelto con pedido pendiente ni pedido cancelado sin stock devuelto.
- Si falla el guardado de un mensaje, el mensaje no debe mostrarse como enviado.
- Si falla el guardado de la entrega, el pedido no debe mostrarse como entregado y el chat debe seguir operativo.
- Si se alcanza la cuota de almacenamiento, se debe informar y no dejar datos a medias.
- Si hay datos incompletos o ilegibles, se omiten sin romper la lista ni el detalle.
- Si `marketplace_pedidos` o `marketplace_mensajes` no existe o no es un array, se trata como vacío.
- Tras `sembrarDatos.html`, los pedidos con comprador o vendedor inexistente y los mensajes de pedidos no visibles se omiten sin romper la página.
- Si se pierde la sesión durante el chat, la compra, la entrega o la cancelación, la acción no se aplica.
- Dos pestañas abiertas con la misma sesión no se sincronizan en vivo; los cambios se ven al recargar y no deben producir estados persistidos contradictorios.
- La inspección directa de `localStorage` queda fuera de las garantías de privacidad de la interfaz.

## Fuera de alcance

- Backend, servidor, base de datos remota, sincronización entre dispositivos o tiempo real.
- Sincronización automática entre pestañas abiertas.
- Notificaciones, correos, avisos push o recordatorios de entrega.
- Pagos, cobros, reembolsos, comisiones o pasarela de pago.
- Envíos, direcciones, seguimiento logístico o cálculo de plazos.
- Carrito de compra; el selector de cantidad aplica a un solo producto y una sola operación.
- Compra de productos propios por parte del vendedor.
- Una página independiente para el detalle del pedido.
- Un campo almacenado de chat cerrado; el cierre se deduce del estado del pedido.
- Estados de pedido distintos de **Pendiente**, **Entregado** y **Cancelado**.
- Devoluciones, disputas o reembolsos tras una cancelación.
- Reapertura de pedidos entregados o cancelados.
- Edición, eliminación o moderación de mensajes del chat, adjuntos, imágenes, audios o enlaces enriquecidos.
- Chat general entre usuarios que no tengan un pedido en común.
- Bloqueo, reporte o moderación de usuarios.
- Búsqueda, filtros avanzados, contadores o paginación dentro de Pedidos, Ventas o del chat.
- Historial de auditoría de cambios de estado más allá de la fecha de entrega, la fecha de cancelación, quién canceló y si se devolvió stock.
- Puntuaciones, reseñas o reputación tras la entrega.
- Generación manual o regeneración del código por parte del comprador o del vendedor.
- Marcar un pedido como entregado sin introducir el código.
- Comentarios, valoraciones o mensajes públicos sobre el pedido.
- Cifrado de los datos de `localStorage` o garantías de confidencialidad frente a la inspección del navegador.
- Multi-idioma.

## Criterios de finalización

- Todos los requisitos funcionales y sus criterios de aceptación se cumplen.
- El botón **Comprar** de la tarjeta abre el modal y no compra por sí solo; **Comprar ahora** usa la cantidad elegida, por defecto 1 y como máximo el stock.
- Comprar con cantidad crea un único pedido Pendiente con esa cantidad, un código numérico de 5 dígitos y el descuento de stock correspondiente.
- Un usuario no puede comprar un producto propio ni desde la interfaz ni forzando la operación.
- Pedidos y Ventas son una sola página con dos pestañas y muestran únicamente los datos que corresponden al usuario autenticado; el detalle se abre como modal en esa misma página.
- Los pedidos se ordenan por fecha descendente, con desempate estable por identificador, sin filtros ni paginación.
- El comprador ve el código sólo en el detalle de su pedido; el vendedor no lo ve en ninguna vista.
- La validación del código correcto marca el pedido como Entregado y deja el chat en sólo lectura; la incorrecta mantiene Pendiente y permite reintentar.
- La cancelación sólo está disponible en Pendiente, devuelve el stock si el producto existe, deja el pedido en Cancelado y muestra quién lo canceló; si el producto no existe, cancela sin devolver stock y lo explica.
- Entregado y Cancelado son terminales y no permiten nuevas transiciones.
- El chat persiste, se despliega con un botón, se deduce cerrado del estado del pedido y no admite mensajes nuevos tras la entrega o la cancelación.
- Los pedidos conservan la copia histórica del producto, los nombres congelados de las partes y el importe pagado aunque el producto o los usuarios cambien.
- Sólo se muestra el nombre visible de la otra parte; no se muestran correos, contraseñas ni otros datos privados.
- Los datos persisten tras recargar y tras cerrar y volver a iniciar sesión.
- Un fallo de guardado no se presenta como éxito y no deja datos incoherentes; si la reversión falla, se avisa al recargar.
- No hay sincronización en vivo entre pestañas; los cambios se reflejan al recargar.
- Los datos huérfanos posteriores a `sembrarDatos.html` se omiten sin romper las vistas.
- El resto del marketplace (registro, inicio de sesión, publicación, búsqueda, comentarios, compra y cierre de sesión) sigue funcionando igual.
- La funcionalidad se verifica manualmente con `file://` y sin errores en consola.
- Las pruebas automatizadas con `node --test`, sin dependencias, cubren cantidad, agrupación, autocompra, estados, código, cancelación, permisos, privacidad, atomicidad, datos huérfanos y cierre del chat.
- Las nuevas vistas funcionan con teclado, las pestañas siguen el patrón de accesibilidad indicado, el modal gestiona el foco y no hay desbordamiento horizontal desde 320 px.

## Dudas abiertas

No quedan dudas bloqueantes ni no bloqueantes. Las dos dudas de la revisión anterior se resuelven así:

1. **Nombre visible del comprador en Ventas:** se congela en el pedido como `buyerName`, igual que `sellerName`; los mensajes del chat también usan esos nombres congelados.
2. **Código en pedidos terminados:** el comprador sigue viéndolo únicamente en el detalle de su pedido, también si está Entregado o Cancelado; no se muestra en listados ni en Ventas.
