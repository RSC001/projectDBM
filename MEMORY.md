# MEMORY.md - Marketplace estudiantil

## Estado actual
- Marketplace estático (HTML/CSS/JS clásico, `file://`, sin dependencias ni build). Incluye registro/login, publicación, búsqueda, compra con cantidad, comentarios, Pedidos y Ventas (spec 002) y valoraciones con estrellas (spec 003).
- Spec 003 (valoraciones): implementada. Revisión QA con una vuelta de correcciones completada.
- Prueba manual en Brave reportada por la usuaria sin fallos; lector de pantalla no especificado.
- `node --test`: 205/205 (74 valoraciones, 49 comentarios, 79 pedidos, 3 seed).
- Única clave nueva: `marketplace_valoraciones` (sexta clave). Las cinco existentes conservan su formato.

## Decisiones
- Paleta "tablón del campus": papel `#eef1e6`, superficie `#fffdf6`, tinta `#111c17`, cobalto `#2547e8`, limón `#dcf45f`, coral `#f3654a`; Georgia para titulares.
- Pedidos: copia histórica inmutable; estados en español (`Pendiente`, `Entregado`, `Cancelado`). `marketplace_pedidos` guarda marcadores `pending_purchase`/`pending_cancel` para reconciliación.
- Valoración: sólo comprador de pedido `Entregado` con producto existente; inmutable; sin nombre, correo ni id del comprador en la interfaz (el registro guarda `compradorId`, no se muestra).
- Corrección revisión spec 003: hilo vacío = título "Comentarios y valoraciones"; al cerrar el modal el foco vuelve a su tarjeta (`enfocarTrasCerrarModal`); los 500 caracteres se validan tras recortar (sólo en `enviarValoracion`).
- Duplicados por `pedidoId`: se conserva la más antigua (empate: `id` menor). Dos pedidos del mismo producto = dos valoraciones.
- Envío de valoración: relectura de sesión, pedido, producto y valoraciones antes de escribir; una única escritura; un fallo nunca confirma éxito.
- Hilo integrado (sólo en `comments-ui.js`): raíces de más reciente a más antiguo; respuestas cronológicas; valoraciones sin acciones.
- `sembrarDatos.html` borra `marketplace_valoraciones` primero; si falla, no escribe usuarios/productos ni cierra la sesión.
- Producto eliminado: cascada latente, sin UI de borrado (decisión de la spec).

## Riesgos aceptados
- Carreras entre pestañas: `localStorage` no tiene compare-and-swap; la relectura reduce la ventana, no la elimina.
- Cuota llena: se informa `storage_full` y no se confirma; no hay compactación automática.
- Código de entrega con intentos ilimitados y contraseñas en texto plano: demo local, no producción.
- Listados, hilo y chat se renderizan completos, sin paginación.
- Un `marketplace_usuarios` corrupto puede ocultar valoraciones válidas (igual que pedidos).

## Verificación T10 (Brave headless vía CDP, perfil temporal, `file://`)
- Registro de usuario nuevo e inicio de sesión; sin sesión, `index.html` redirige.
- Compra de 2+1+1 unidades, entrega por el vendedor (código leído del detalle del comprador), tercero sin acceso.
- Valoración: sin estrellas (error), 4 estrellas sin comentario, 501 puntos (error), 500 puntos con doble clic (un registro), doble envío por API (`already_rated`).
- Permisos: sin formulario para vendedor, tercero ni estados Pendiente/Cancelado; producto eliminado simulado sin formulario y sin contador.
- Media 4,3 (4 valoraciones: 5,3,5,4) en tarjeta y modal; insignia inferior derecha, contraste 17,2:1; producto agotado conserva valoraciones.
- Hilo: valoración anónima sin acciones, orden descendente, comentario con Responder/Editar/Eliminar; con comentario nuevo y valoraciones mezcladas.
- Recordatorios: distintivo en listado, aviso en detalle, contador (oculto en 0, texto accesible "N pedidos pendientes de valorar"). Desaparecen al valorar.
- Cuota simulada: no confirma, conserva formulario, sin registro a medias; tras restaurar, guarda.
- Corruptos/huérfanos: omitidos sin borrar; JSON roto no impide cargar inicio ni pedidos.
- Teclado: flechas en radios con anuncio `polite`, Tab dentro del formulario, Enter envía una vez; tras éxito el foco va al resumen.
- Responsive 320/375/1280: sin scroll horizontal en inicio, modal, pedidos, detalle, búsqueda y publicar; formulario completo a 320 px.
- `sembrarDatos.html`: sin valoraciones tras cargar; pedidos y mensajes intactos; vistas funcionan; chat funciona tras sembrar.
- Consola: sin errores en 7 páginas principales ni excepciones durante los flujos.
- Lector de pantalla: no especificado en la prueba manual de la usuaria; sólo se revisó el DOM (`aria-live`, `role`, `fieldset`/`legend`).

## Próximos pasos
- Opcionales pendientes del reviewer: test de `enviarValoracion` con espacios alrededor en 500/501; corregir comentario de `app.js` (`enfocarTrasCerrarModal`) que dice "botón Ver detalles" cuando el selector busca `.tarjeta-imagen-boton`.
- T10 sin marcar en `tasks.md` (líneas 128–130, 132–133): no confirmadas por la usuaria.
- Spec 001: T7 sigue sin marcar por no formar parte de esta spec.
- Cualquier cambio nuevo debe respetar las seis claves y `file://`.
