# Especificación: sección de comentarios en el detalle del producto

## Contexto y objetivo

El marketplace permite publicar y comprar productos entre estudiantes. Hoy no existe un espacio para resolver dudas sobre un producto antes de comprarlo. Esta funcionalidad añade un hilo de comentarios visible en el detalle de cada producto, con respuestas de un solo nivel, para que los estudiantes interesados puedan consultar al vendedor y entre ellos.

El objetivo es mejorar la confianza y reducir las dudas sin respuesta, manteniendo una interacción sencilla y acotada.

## Usuarios

- **Estudiante interesado:** usuario autenticado que consulta el detalle de un producto y quiere preguntar, responder o editar sus propios comentarios.
- **Vendedor:** usuario autenticado que publicó el producto. Participa como un usuario más y además puede eliminar cualquier comentario del hilo.
- **Visitante no autenticado:** no puede ver ni participar en los comentarios; debe iniciar sesión.

## Historia de usuario

- Como estudiante interesado, quiero comentar y responder en el detalle de un producto para resolver mis dudas antes de comprar.
- Como vendedor, quiero responder consultas y eliminar comentarios inapropiados para mantener el hilo útil y actualizado.

## Requisitos funcionales

### RF-1. Acceso y aislamiento por producto

- Cuando un usuario autenticado abre el detalle de un producto, el sistema debe mostrar la sección de comentarios correspondiente a ese producto.
- Si un visitante no autenticado intenta acceder al detalle, el sistema debe impedir la participación y solicitar inicio de sesión.
- El sistema debe mantener los hilos separados: un comentario publicado en un producto no debe aparecer en otro.

### RF-2. Participación

- Cualquier usuario autenticado debe poder publicar comentarios principales y respuestas, sin exigir una compra previa.
- El vendedor debe poder publicar comentarios y respuestas como un usuario más.
- El sistema debe identificar al vendedor con la etiqueta "Vendedor" en todos sus comentarios dentro de su producto.

### RF-3. Comentarios principales

- Cuando un autor envía un comentario principal con texto no vacío y de hasta 500 caracteres, el sistema debe publicarlo al final de los comentarios principales.
- Si el texto está vacío o contiene solo espacios, el sistema debe rechazarlo y mostrar un mensaje claro.
- Si el texto supera los 500 caracteres, el sistema debe rechazarlo e indicar el límite permitido.
- El sistema debe mostrar en cada comentario el nombre visible del autor, la etiqueta de vendedor cuando corresponda, la fecha y hora de publicación y el texto.
- El sistema no debe mostrar el correo ni otros datos privados del autor.

### RF-4. Respuestas

- Cuando un usuario autenticado responde a un comentario principal con texto válido, el sistema debe publicar la respuesta debajo de ese comentario y al final de sus respuestas.
- El sistema debe aplicar a las respuestas las mismas reglas de longitud, validación y visualización que a los comentarios principales.
- El sistema no debe permitir responder a una respuesta ni ofrecer esa acción en las respuestas.

### RF-5. Orden, visualización y estado vacío

- El sistema debe mostrar los comentarios principales del más antiguo al más reciente.
- El sistema debe mostrar las respuestas de cada comentario principal del más antiguo al más reciente.
- Cuando se publica un comentario o una respuesta, debe aparecer al final de su nivel.
- Excepción registrada por la spec 003 (hilo integrado con valoraciones): los comentarios principales y las valoraciones se muestran del más reciente al más antiguo, con empate de fecha resuelto por `id` ascendente como texto; en ese hilo, un comentario principal publicado aparece al inicio de las raíces. Las respuestas de cada comentario principal siguen del más antiguo al más reciente, sin invertirlas.
- El sistema debe mostrar todos los comentarios y respuestas del producto sin paginación.
- Cuando un producto no tiene comentarios, el sistema debe mostrar un estado vacío que invite a escribir el primero y mantener disponible el formulario.

### RF-6. Edición

- Cuando el autor guarda una edición de su comentario con texto válido, el sistema debe actualizar el texto y conservar autor, posición y relación de anidación.
- Si el texto editado está vacío, contiene solo espacios o supera los 500 caracteres, el sistema debe rechazar la edición y conservar el texto anterior.
- El autor debe poder editar tanto comentarios principales como respuestas propias.
- El vendedor no debe poder editar comentarios de otros usuarios.

### RF-7. Eliminación por el autor

- Cuando un autor solicita eliminar un comentario propio y confirma la acción, el sistema debe eliminarlo.
- Si el comentario eliminado es principal, el sistema debe eliminar también todas sus respuestas.
- Si el comentario eliminado es una respuesta, el sistema debe eliminar solo esa respuesta.
- Antes de eliminar un comentario principal con respuestas, el sistema debe advertir que también se eliminarán sus respuestas.
- El sistema debe solicitar confirmación antes de eliminar cualquier comentario.

### RF-8. Moderación del vendedor

- Cuando el vendedor solicita eliminar un comentario de otro usuario y confirma la acción, el sistema debe eliminarlo.
- Si el comentario eliminado es principal, el sistema debe eliminar también todas sus respuestas.
- El vendedor no debe poder editar comentarios de otros usuarios.
- Ningún usuario distinto del autor o del vendedor debe poder eliminar un comentario.

### RF-9. Persistencia e integridad

- Cuando se publica, edita o elimina un comentario, el cambio debe conservarse al recargar la página y en visitas posteriores.
- Si el sistema no puede guardar un cambio, debe mostrar un error, no confirmar la acción como exitosa y mantener visible el estado anterior.
- Si el sistema no puede recuperar los comentarios, debe mostrar un aviso y no impedir el uso del resto del detalle del producto.
- Si un comentario almacenado está incompleto o es ilegible, el sistema debe omitirlo y mostrar los demás sin romper la vista.

### RF-10. Sesión

- Si la sesión no está activa cuando un usuario intenta publicar, editar o eliminar, el sistema debe impedir la acción y solicitar inicio de sesión.
- Si la sesión se pierde durante una acción, el sistema no debe aplicar el cambio como exitoso.

### RF-11. Acciones disponibles

- El sistema debe mostrar la acción "Responder" solo en comentarios principales.
- El sistema debe mostrar la acción "Editar" solo al autor del comentario.
- El sistema debe mostrar la acción "Eliminar" al autor del comentario y al vendedor del producto.

## Requisitos no funcionales

- **Usabilidad:** los textos y mensajes deben estar en español y explicar de forma clara qué ocurrió al publicar, editar o eliminar.
- **Accesibilidad:** la sección debe poder usarse con teclado y lector de pantalla; los campos deben tener etiquetas y los errores deben anunciarse.
- **Seguridad:** el texto de los comentarios debe mostrarse como texto plano y no debe interpretarse como contenido ejecutable.
- **Privacidad:** solo se debe mostrar el nombre visible del autor; no se deben mostrar correos ni datos personales, ni enviar comentarios a servicios externos.
- **Adaptabilidad:** la sección debe funcionar sin desbordamientos horizontales desde 320 px y en las mismas condiciones de uso que el resto del marketplace.
- **Idioma y formato:** las fechas deben mostrarse en español con el formato local habitual; el vocabulario debe ser consistente con el resto de la interfaz.
- **Pruebas:** las reglas de validación, permisos, edición y eliminación en cascada deben poder verificarse con pruebas automatizadas sin dependencias externas, además de la comprobación manual en navegador.
- **Compatibilidad:** la funcionalidad no debe alterar el comportamiento existente de publicación, búsqueda, compra ni cierre de sesión.

## Casos límite

- Un comentario de exactamente 500 caracteres se acepta; uno de 501 se rechaza.
- Un comentario con solo espacios se rechaza igual que uno vacío.
- Una edición inválida no reemplaza el texto válido anterior.
- Eliminar un comentario principal con respuestas elimina también todas sus respuestas.
- Eliminar una respuesta no altera el comentario principal ni las demás respuestas.
- El vendedor puede eliminar sus propios comentarios y los de otros usuarios, con la misma regla de eliminación en cascada.
- Un usuario que no es autor ni vendedor no ve la acción de eliminar y no puede borrar el comentario.
- Un usuario que no es autor no ve la acción de editar y no puede modificar el comentario.
- Si se pierde la sesión antes de enviar una acción, no se modifica el hilo.
- Si falla el guardado, el cambio no se muestra como exitoso y se informa del error.
- Un producto sin comentarios muestra el estado vacío y el formulario disponible.
- Varios productos distintos mantienen hilos independientes.
- Un producto agotado conserva visible su hilo existente.
- Un comentario con datos incompletos o ilegibles se omite sin impedir la visualización del resto.

## Fuera de alcance

- Mensajes privados.
- Respuestas a respuestas o anidación de más de un nivel.
- Notificaciones, correos o avisos al vendedor o a los autores.
- Me gusta, reacciones, menciones, reportes o denuncias.
- Adjuntar imágenes, archivos o enlaces enriquecidos.
- Edición de comentarios ajenos por parte del vendedor.
- Verificación de compra para poder comentar.
- Comentarios anónimos.
- Búsqueda, filtrado o paginación dentro de los comentarios.
- Historial de ediciones o papelera de comentarios.
- Moderación de usuarios o bloqueo de participantes.
- Sincronización en tiempo real entre pestañas o dispositivos.
- Mostrar el número de comentarios en las tarjetas del listado.
- Eliminar o conservar comentarios al eliminar un producto, porque la eliminación de productos no forma parte de esta versión.

## Criterios de finalización

- Todos los requisitos funcionales y sus criterios de aceptación se cumplen.
- Las pruebas automatizadas de la lógica, sin dependencias externas, cubren creación, validación, edición, permisos, aislamiento por producto y eliminación en cascada.
- La prueba manual en navegador cubre: comentar, responder, mostrar la etiqueta de vendedor, editar, eliminar, cascada, límite de 500 caracteres, estado vacío y persistencia tras recargar.
- La prueba manual confirma que no se muestran correos ni datos privados.
- La sección funciona con teclado y sin desbordamiento horizontal desde 320 px.
- No aparecen errores en consola durante el flujo principal.
- El resto de funcionalidades del marketplace sigue funcionando igual.

## Dudas abiertas

- [NECESIDAD DE ACLARACIÓN] ¿Se debe mostrar una marca de "editado" y la fecha de la última edición?
- [NECESIDAD DE ACLARACIÓN] ¿Debe mostrarse un contador de caracteres mientras se escribe?
- [NECESIDAD DE ACLARACIÓN] ¿Se permite publicar nuevos comentarios y respuestas cuando el producto está agotado?
