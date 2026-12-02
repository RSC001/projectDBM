# Marketplace Estudiantil

## 1. Descripcion ejecutiva

**Marketplace Estudiantil** es una aplicacion web estatica de compraventa de articulos academicos y personales entre estudiantes universitarios, construida exclusivamente con **HTML5**, **CSS3** y **JavaScript clasico (ES6+)** sin dependencias externas, frameworks, gestores de paquetes, pasos de compilacion ni servidor backend.

El sistema esta disenado bajo una restriccion arquitectonica fundamental: **compatibilidad directa con el protocolo local `file://`**. Puede ejecutarse abriendo directamente `index.html` desde el sistema de archivos en cualquier navegador moderno, persistiendo el estado completo de la aplicacion en el almacenamiento local del navegador (`localStorage`) bajo un contrato estricto de seis claves autorizadas.

Toda la logica de dominio, validacion, integridad referencial, permisos, concurrencia optimista, reconciliacion transaccional y agregacion matematica se encuentra desacoplada de la interfaz grafica y verificada mediante una suite automatizada de **304 pruebas unitarias y de integracion** ejecutadas con el corredor nativo de Node.js (`node --test`) y aislamiento de contexto mediante `node:vm`.

---

## 2. Caracteristicas principales del sistema

1. **Autenticacion y gestion de sesiones local:**
   - Registro de cuentas estudiantiles con validacion de formato de correo institucional (`esCorreoValido`) y prevencion de duplicados.
   - Inicio y cierre de sesion con proteccion sincrona de rutas (`protegerPagina`) ejecutada en la cabecera del documento antes del renderizado del cuerpo.

2. **Publicacion y catalogo de productos:**
   - Publicacion de articulos clasificados en siete categorias (`Libros`, `Apuntes`, `Tecnología`, `Ropa`, `Hogar`, `Deportes`, `Otros`).
   - Procesamiento y compresion automatica de imagenes en el cliente (`comprimirImagen`) mediante `FileReader` y `HTMLCanvasElement`, redimensionando al lado maximo de 1000 px y codificando en formato JPEG (calidad `0.82`) con limite de entrada de 10 MB.
   - Catalogo principal ordenado por popularidad (numero de visitas descendente y desempate cronologico) y motor de busqueda del lado del cliente (`busqueda.html?q=`) combinable con filtros por categoria y rangos fijos de precio.

3. **Hilo integrado de comentarios y valoraciones (Specs 001 y 003):**
   - Conversacion publica en la ficha modal de cada producto con dos niveles de jerarquia: raices (comentarios principales y valoraciones verificadas) ordenadas de mas reciente a mas antigua, y respuestas de un solo nivel dentro de cada comentario principal ordenadas cronologicamente.
   - Edicion inline exclusiva para el autor, eliminacion con confirmacion y borrado en cascada de respuestas, y moderacion por parte del vendedor del producto (identificado con la etiqueta `Vendedor`).

4. **Gestion transaccional de Pedidos y Ventas, entrega por codigo y chat (Spec 002):**
   - Compra directa desde el modal de detalle con selector de cantidad validada frente al stock disponible (`validatePurchaseQuantity`) y bloqueo de autocompra (`self_purchase`).
   - Maquina de estados determinista (`Pendiente`, `Entregado`, `Cancelado`) con copia historica inmutable del producto y nombres congelados (`buyerName`, `sellerName`).
   - Generacion de codigo numerico unico de 5 digitos con ceros iniciales (`generateOrderCode`, espacio de 100.000 combinaciones `00000` a `99999`), visible exclusivamente para el comprador en el detalle de su pedido y requerido al vendedor para confirmar la entrega presencial (`entregarPedido`).
   - Cancelacion con devolucion atomica de stock (`cancelarPedido`) y diario interno de reconciliacion (`pending_purchase`, `pending_cancel`) con deteccion de inconsistencias al recargar (`detectarInconsistencias`).
   - Canal de chat persistente por pedido (`marketplace_mensajes`), activo en estado `Pendiente` y conservado en modo de solo lectura cuando el pedido pasa a `Entregado` o `Cancelado`.

5. **Valoraciones verificadas con estrellas y recordatorios (Spec 003):**
   - Calificacion inmutable y anonima de 1 a 5 estrellas con comentario opcional de hasta 500 puntos de codigo Unicode (`enviarValoracion`), restringida exclusivamente al comprador de un pedido `Entregado` cuyo producto y vendedor sigan existiendo.
   - Calculo de nota media con redondeo `half-up` a un decimal y formato espanol (`formatearMedia`), visible en tarjetas y sobre la imagen del modal, mas desglose detallado de 5 a 1 estrellas en la seccion de comentarios.
   - Sistema triple de recordatorios personales para el comprador: distintivo `Sin valorar` en el listado de pedidos, aviso en el modal del pedido y contador accesible en la barra de navegacion (`actualizarContadorValoraciones`).

6. **Informacion y evaluacion del vendedor y filtrado de productos huerfanos (Spec 004):**
   - Visualizacion del nombre del vendedor (`resolverNombreVendedor`, con prioridad a `vendedorNombre` congelado y fallback al usuario en `marketplace_usuarios`) y de su evaluacion global (`calcularEvaluacionVendedor`), calculada en memoria como la media aritmetica no ponderada de las medias exactas de sus productos valorados.
   - Ocultacion logica de productos cuyo vendedor ya no existe en `marketplace_usuarios` (`filtrarProductosVisibles`), bloqueando su apertura, comentarios y valoracion con motivo `seller_not_found` sin eliminar registros del almacenamiento, e incorporando un modo de degradacion elegante (`D-9`) si la clave de usuarios resulta ilegible.

---

## 3. Indice de documentacion del proyecto

La documentacion tecnica del proyecto esta estructurada en modulos tematicos independientes dentro del directorio `docs/`, complementados por las especificaciones formales en `specs/`:

### 3.1. Documentacion tecnica principal (`docs/`)

1. **[01 - Procedimiento de Desarrollo, Estructura y Arquitectura](docs/01-desarrollo-y-arquitectura.md)**
   - Metodologia Spec-Driven Development (SDD) en 7 fases y roles de agentes (`coordinator`, `planner`, `implementer`, `reviewer`).
   - Estructura completa y jerarquia de archivos del repositorio.
   - Arquitectura general, restriccion `file://`, separacion en capas, modelo de datos de las 6 claves de `localStorage` y flujos transaccionales.
2. **[02 - Estrategia, Catalogo y Entornos de Testing](docs/02-estrategia-y-entornos-de-testing.md)**
   - Estrategia TDD sin dependencias con `node:test`, `node:assert/strict` y `node:vm`.
   - Catalogo detallado de las **304 pruebas automatizadas** repartidas en 5 suites.
   - Descripcion de los 3 entornos de verificacion (Node VM, navegador headless via CDP y produccion estatica `file://`).
   - Matriz de comportamiento esperado frente a comportamiento observado por perfil de usuario.
3. **[03 - Refactorizacion de Codigo y Mejoras de Diseno](docs/03-refactorizacion-de-codigo.md)**
   - Principios de refactorizacion preservando invariantes verificados por la suite de regresion.
   - Analisis tecnico con comparativas antes/despues de las 6 refactorizaciones principales aplicadas al nucleo y a la interfaz.
4. **[04 - Analisis Evolutivo entre Versiones](docs/04-analisis-entre-versiones.md)**
   - Linea evolutiva desde la Version Base (v1.0) hasta la Version 1.4 (Specs 001 a 004).
   - Procedimiento de gobernanza, auditorias previas y enmiendas constitucionales.
   - Matriz comparativa completa de metricas, claves, pruebas y capacidades entre versiones.
5. **[05 - Casos Especificos, Bordes y Manejo de Excepciones](docs/05-casos-especificos-y-excepciones.md)**
   - Simulacion de atomicidad y diario de reconciliacion en `localStorage`.
   - Agotamiento del espacio de 100.000 codigos de entrega (`generateOrderCode`).
   - Tratamiento de `QuotaExceededError`, deduplicacion determinista en carreras entre pestanas, fallback `D-9`, precision en coma flotante (`Number.EPSILON`), puntos de codigo Unicode, prevencion de XSS y accesibilidad para lectores de pantalla.

### 3.2. Gobernanza y especificaciones funcionales (`docs/` y `specs/`)

- **[Constitucion del Marketplace Estudiantil](docs/constitution.md)**: principios inmutables de stack, separacion de capas, pruebas, privacidad de datos e idioma.
- **[Guia operativa de agentes (AGENTS.md)](AGENTS.md)** y **[Memoria tecnica del proyecto (MEMORY.md)](MEMORY.md)**.
- **[Spec 001 - Seccion de comentarios por producto](specs/001-comments-section-for-product/spec.md)** ([Plan](specs/001-comments-section-for-product/plan.md) | [Tareas](specs/001-comments-section-for-product/tasks.md)).
- **[Spec 002 - Pedidos y Ventas con entrega por codigo, chat y cancelacion](specs/002-orders-and-sales/spec.md)** ([Plan](specs/002-orders-and-sales/plan.md) | [Tareas](specs/002-orders-and-sales/tasks.md)).
- **[Spec 003 - Valoracion de productos con estrellas integrada en comentarios](specs/003-product-ratings/spec.md)** ([Plan](specs/003-product-ratings/plan.md) | [Tareas](specs/003-product-ratings/tasks.md)).
- **[Spec 004 - Informacion y evaluacion del vendedor en productos](specs/004-seller-info/spec.md)** ([Plan](specs/004-seller-info/plan.md) | [Tareas](specs/004-seller-info/tasks.md)).

---

## 4. Guia rapida de ejecucion y verificacion

### 4.1. Ejecucion directa en navegador (`file://`)

La aplicacion no requiere instalacion ni servidor local:

1. Abrir el archivo `index.html` directamente en un navegador web moderno mediante el protocolo `file://`.
2. Si no existe sesion activa en `localStorage`, `protegerPagina()` redirigira de inmediato a `inicioSesion.html`.
3. Desde `inicioSesion.html` se puede acceder a `registroUsuario.html` para crear una cuenta nueva o cargar el conjunto de datos de prueba.

### 4.2. Carga de datos de prueba (`sembrarDatos.html`)

Para poblar el navegador con un conjunto controlado de **10 usuarios** y **15 productos** de prueba:

1. Abrir `sembrarDatos.html` en el mismo navegador.
2. Pulsar el boton **Cargar datos de prueba**.
3. El cargador elimina primero `marketplace_valoraciones`, reemplaza `marketplace_usuarios` y `marketplace_productos` con los datos definidos en `datosPrueba.js`, y limpia `marketplace_sesion`.
4. Consultar las credenciales de acceso en el archivo `usuariosPrueba.txt` (por ejemplo, `maria.mendoza@universidad.edu` / `Prueba3671G` o `alvaro.navarro@universidad.edu` / `Prueba1895S`).

Para restablecer el navegador a un estado completamente limpio desde la consola de desarrollo:

```javascript
[
  "marketplace_usuarios",
  "marketplace_sesion",
  "marketplace_productos",
  "marketplace_pedidos",
  "marketplace_mensajes",
  "marketplace_valoraciones"
].forEach((clave) => localStorage.removeItem(clave));
```

### 4.3. Ejecucion de la suite de pruebas automatizadas

Requisitos: disponer de **Node.js** (version 18 o superior con soporte nativo para `node:test`). No se requiere `npm install`.

Ejecutar todas las suites (304 pruebas):

```bash
node --test
```

Ejecutar una suite especifica:

```bash
node --test tests/comments.test.js
node --test tests/orders.test.js
node --test tests/ratings.test.js
node --test tests/seed.test.js
node --test tests/seller.test.js
```

---

## 5. Exportacion de la documentacion a PDF y DOCX

Todos los documentos de este repositorio han sido redactados siguiendo un estandar estricto de Markdown compatible con **Pandoc** (jerarquia limpia de encabezados, tablas Markdown estandar, bloques de codigo tipados con `text`, `javascript` y `bash`, sin HTML incrustado, sin emojis y sin diagramas externos que requieran renderizadores propietarios).

### 5.1. Exportar a DOCX (Microsoft Word / LibreOffice)

Para generar un documento `.docx` unificado con tabla de contenidos automatica:

```bash
pandoc README.md \
  docs/01-desarrollo-y-arquitectura.md \
  docs/02-estrategia-y-entornos-de-testing.md \
  docs/03-refactorizacion-de-codigo.md \
  docs/04-analisis-entre-versiones.md \
  docs/05-casos-especificos-y-excepciones.md \
  --toc --toc-depth=3 \
  -o documentacion-marketplace-estudiantil.docx
```

### 5.2. Exportar a PDF

Para generar un archivo `.pdf` unificado (utilizando `xelatex` o `pdflatex`):

```bash
pandoc README.md \
  docs/01-desarrollo-y-arquitectura.md \
  docs/02-estrategia-y-entornos-de-testing.md \
  docs/03-refactorizacion-de-codigo.md \
  docs/04-analisis-entre-versiones.md \
  docs/05-casos-especificos-y-excepciones.md \
  --toc --toc-depth=3 \
  --pdf-engine=xelatex \
  -V lang=es \
  -V geometry:margin=2.5cm \
  -o documentacion-marketplace-estudiantil.pdf
```
