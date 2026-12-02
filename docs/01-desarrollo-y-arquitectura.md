# 01. Procedimiento de Desarrollo, Estructura y Arquitectura

## 1. Procedimiento de desarrollo (Metodologia SDD - Spec-Driven Development)

El proyecto **Marketplace Estudiantil** se ha desarrollado y evolucionado bajo la metodologia **Spec-Driven Development (SDD)** gobernada por la constitucion del proyecto (`docs/constitution.md`) y las directrices operativas de `AGENTS.md`. Ninguna funcionalidad se codifica sin contar previamente con una especificacion formal auditada, un plan tecnico aprobado y una descomposicion en tareas atomicas verificables mediante pruebas automatizadas.

### 1.1. Roles del sistema de agentes

El flujo de ingenieria se divide en cuatro roles especializados con permisos estrictamente acotados en `.opencode/agents/`:

| Rol | Agente | Permisos de edicion y ejecucion | Responsabilidad principal |
|---|---|---|---|
| Coordinador | `@coordinator` | Sin edicion de archivos ni acceso a shell. Invoca a los tres subagentes. | Dirige las 7 fases del flujo SDD, gestiona las aprobaciones del usuario y transmite el contexto completo entre subagentes. |
| Planificador | `@planner` | Edicion restringida exclusivamente a `specs/**`. Sin acceso a shell. | Analiza requisitos, formula preguntas de clarificacion (maximo 5), redacta `spec.md` en notacion EARS y elabora `plan.md` y `tasks.md`. |
| Implementador | `@implementer` | Edicion de codigo, pruebas y memoria; ejecucion de `node --test` y verificacion visual. | Ejecuta una unica tarea aprobada por turno aplicando TDD (primero pruebas en rojo, luego implementacion hasta verde). |
| Revisor QA | `@reviewer` | Solo lectura (prohibido editar archivos). Ejecuta `node --test`, `git diff` y `git status`. | Audita especificaciones en la fase de clarificacion y valida la implementacion requisito por requisito (`RF`) emitiendo veredicto formal. |

Para cambios menores que no requieren una especificacion completa en `specs/`, existe el comando `/feature` (`.opencode/commands/feature.md`), que exige igualmente presentar un plan de archivos, casos limite y decisiones al usuario antes de modificar cualquier archivo.

### 1.2. Las siete fases del ciclo de vida SDD

Cada evolucion funcional del sistema (`001-comments-section-for-product`, `002-orders-and-sales`, `003-product-ratings`, `004-seller-info`) atraviesa secuencialmente las siguientes siete fases:

#### Fase 1. Redaccion de la especificacion (`Spec`)
1. El usuario plantea una necesidad funcional a `@coordinator`.
2. `@coordinator` delega en `@planner` la lectura de `docs/constitution.md`, `AGENTS.md`, `MEMORY.md` y el codigo existente.
3. Si existen ambiguedades en las reglas de negocio, `@planner` no asume decisiones: devuelve una lista numerada de preguntas que `@coordinator` traslada al usuario de una en una.
4. Con las respuestas del usuario, `@planner` redacta `specs/NNN-nombre/spec.md` definiendo el **que** y el **por que** (contexto, perfiles de usuario, historias, requisitos funcionales `RF-1..RF-n` en formato EARS con criterios de aceptacion, requisitos no funcionales, casos limite y exclusiones de alcance), sin prescribir detalles de implementacion.

#### Fase 2. Clarificacion y auditoria QA documental (`Clarificacion`)
1. `@coordinator` solicita a `@reviewer` una auditoria de calidad sobre `spec.md`.
2. `@reviewer` inspecciona el documento buscando cuatro categorias de defectos:
   - Ambiguedades terminologicas o funcionales.
   - Contradicciones internas o con especificaciones previas (`001..003`).
   - Casos limite no cubiertos (fallos de persistencia, datos corruptos, concurrencia, perdida de sesion).
   - Conflictos con `docs/constitution.md` (por ejemplo, creacion de claves nuevas en `localStorage` o convencion de idioma).
3. Si se detectan hallazgos, se presentan al usuario, `@planner` incorpora las decisiones firmes en `spec.md` y el flujo se detiene hasta obtener la aprobacion explicita del usuario.

#### Fase 3. Planificacion tecnica y particion en tareas (`Plan y tareas`)
1. Una vez aprobada la especificacion, `@planner` genera dos artefactos en `specs/NNN-nombre/`:
   - `plan.md`: define los archivos que se crearan o modificaran, el contrato exacto de datos, el catalogo de funciones puras y funciones con acceso a estado, los algoritmos en pseudocodigo, las decisiones tecnicas con la alternativa descartada, la estrategia de pruebas con `node --test` y la matriz de trazabilidad `RF -> Funciones -> Tareas`.
   - `tasks.md`: descompone el plan en una secuencia ordenada de hasta 10 tareas (`T1..Tn`), especificando para cada una los archivos afectados, los requisitos funcionales cubiertos, el comando de verificacion y la condicion exacta de finalizacion (`Hecho cuando:`).
2. Si existe alguna enmienda constitucional aprobada (como la autorizacion de una nueva clave en `localStorage`), se programa siempre como `T1` previa a cualquier cambio de codigo.
3. El flujo vuelve a detenerse hasta que el usuario aprueba el plan y las tareas.

#### Fase 4. Implementacion incremental guiada por pruebas (`Implementacion`)
1. `@coordinator` invoca a `@implementer` **una sola vez por tarea** (`T1`, luego `T2`, etc.), respetando el orden estricto de dependencias.
2. En cada tarea de logica, `@implementer` escribe primero las pruebas automatizadas en `tests/*.test.js` verificando su fallo inicial (rojo) y a continuacion implementa las funciones en `app.js` o en los controladores de vista hasta lograr que toda la suite pase en verde.
3. Si la tarea incluye cambios visuales o de interaccion DOM, `@implementer` verifica la interfaz en navegador (incluidas vistas moviles de 320 px y 375 px y escritorio de 1280 px).
4. Tras comprobar que `node --test` esta integramente en verde, marca la tarea `[x]` en `tasks.md` y detiene su ejecucion para que `@coordinator` valide el paso a la siguiente tarea.

#### Fase 5. Validacion QA requisito por requisito (`Validacion`)
1. Completadas todas las tareas de implementacion, `@coordinator` convoca a `@reviewer`.
2. `@reviewer` inspecciona `git diff` y `git status`, ejecuta `node --test` y recorre `spec.md` verificando cada requisito funcional (`RF-1..RF-n`), criterio de aceptacion, requisito no funcional y principio constitucional.
3. Para los requisitos de interfaz, verifica el comportamiento real en navegador (redireccion sin sesion, flujos de teclado, atributos ARIA, contraste visual y ausencia de errores en consola).
4. Emite un informe encabezado obligatoriamente por `VEREDICTO: APROBADO` o `VEREDICTO: CAMBIOS NECESARIOS`.

#### Fase 6. Ciclo acotado de correcciones (`Correcciones`)
1. Si el veredicto es `VEREDICTO: CAMBIOS NECESARIOS`, `@reviewer` entrega una lista numerada con `archivo:linea`, el requisito o principio incumplido y el comportamiento esperado.
2. `@coordinator` traslada esa lista exacta a `@implementer` para su correccion focalizada y solicita una nueva validacion a `@reviewer`.
3. Este ciclo admite un maximo de 2 iteraciones; si persistiera algun bloqueo, el flujo se detiene y se escala al usuario.

#### Fase 7. Cierre y actualizacion de memoria (`Cierre`)
1. Obtenido el `VEREDICTO: APROBADO`, se actualiza `MEMORY.md` (manteniendo un limite maximo de alrededor de 50 lineas) con el estado del proyecto, las decisiones arquitectonicas (`D-1..D-n`), los riesgos aceptados (`R-1..R-n`) y las metricas de verificacion.
2. Si una decision modifica una regla permanente del sistema, se actualiza `AGENTS.md` (y, cuando ha sido expresamente autorizado por el usuario, `docs/constitution.md`).

```text
+-----------------------------------------------------------------------+
|                    FLUJO SPEC-DRIVEN DEVELOPMENT                      |
+-----------------------------------------------------------------------+
|                                                                       |
|  [Fase 1: Spec]          @planner redacta spec.md (formato EARS)      |
|        |                 Resuelve dudas con el usuario (max. 5)       |
|        v                                                              |
|  [Fase 2: Clarificacion] @reviewer audita ambiguedades y bordes       |
|        |                 Aprobacion explicita del usuario             |
|        v                                                              |
|  [Fase 3: Plan y Tareas] @planner genera plan.md y tasks.md (T1..Tn)  |
|        |                 Aprobacion explicita del usuario             |
|        v                                                              |
|  [Fase 4: Implementacion] @implementer ejecuta 1 tarea por turno      |
|        |                  TDD: Test (rojo) -> Codigo -> node --test   |
|        v                                                              |
|  [Fase 5: Validacion QA] @reviewer valida RF por RF + UI + git diff   |
|        |                                                              |
|        +---> CAMBIOS NECESARIOS ---> [Fase 6: Correcciones (max. 2)]  |
|        |                                      |                       |
|        v (APROBADO) <-------------------------+                       |
|  [Fase 7: Cierre]        Actualizacion de MEMORY.md y AGENTS.md       |
|                                                                       |
+-----------------------------------------------------------------------+
```

---

## 2. Estructura y jerarquia del proyecto

### 2.1. Arbol de directorios y archivos

```text
/home/lev/pruebasOP/
|-- AGENTS.md
|-- MEMORY.md
|-- README.md
|-- app.js
|-- index.html
|-- index.css
|-- index.js
|-- inicioSesion.html
|-- inicioSesion.css
|-- inicioSesion.js
|-- registroUsuario.html
|-- registroUsuario.css
|-- registroUsuario.js
|-- registroProducto.html
|-- registroProducto.css
|-- registroProducto.js
|-- busqueda.html
|-- busqueda.css
|-- busqueda.js
|-- pedidos.html
|-- pedidos.css
|-- pedidos.js
|-- comments-ui.js
|-- sembrarDatos.html
|-- datosPrueba.js
|-- usuariosPrueba.txt
|-- docs/
|   |-- constitution.md
|   |-- 01-desarrollo-y-arquitectura.md
|   |-- 02-estrategia-y-entornos-de-testing.md
|   |-- 03-refactorizacion-de-codigo.md
|   |-- 04-analisis-entre-versiones.md
|   `-- 05-casos-especificos-y-excepciones.md
|-- specs/
|   |-- 001-comments-section-for-product/
|   |   |-- spec.md
|   |   |-- plan.md
|   |   `-- tasks.md
|   |-- 002-orders-and-sales/
|   |   |-- spec.md
|   |   |-- plan.md
|   |   `-- tasks.md
|   |-- 003-product-ratings/
|   |   |-- spec.md
|   |   |-- plan.md
|   |   `-- tasks.md
|   `-- 004-seller-info/
|       |-- spec.md
|       |-- plan.md
|       `-- tasks.md
|-- tests/
|   |-- comments.test.js
|   |-- orders.test.js
|   |-- ratings.test.js
|   |-- seed.test.js
|   `-- seller.test.js
`-- .opencode/
    |-- agents/
    |   |-- coordinator.md
    |   |-- planner.md
    |   |-- implementer.md
    |   `-- reviewer.md
    `-- commands/
        `-- feature.md
```

### 2.2. Descripcion detallada de cada archivo

| Archivo | Categoria | Funcion y responsabilidad tecnica |
|---|---|---|
| `app.js` | Nucleo compartido | Define las 6 claves de `localStorage` (`CLAVES`), la fuente unica de categorias (`CATEGORIAS`), la lectura/escritura segura (`leer`, `guardar`), la proteccion sincrona de paginas (`protegerPagina`), toda la logica pura de dominio (comentarios, pedidos, codigos, chat, valoraciones, visibilidad y evaluacion de vendedores), las operaciones transaccionales con reconciliacion (`comprarProducto`, `entregarPedido`, `cancelarPedido`, `enviarMensaje`, `enviarValoracion`), la compresion de imagenes (`comprimirImagen`) y los componentes compartidos de tarjeta (`crearTarjetaProducto`), modal (`abrirModalProducto`) y navegacion (`inicializarNavegacion`). |
| `index.html` | Vista principal | Pagina de inicio (`data-pagina="index"`). Incluye barra de navegacion autenticada, portada con buscador rapido y rejilla de productos mas vistos (`#lista-productos`) con estado vacio (`#estado-vacio`). |
| `index.css` | Sistema de diseno base | Hoja de estilos compartida por todas las paginas. Define tokens CSS (paleta "tablon del campus"), tipografia, barra de navegacion, contador de valoraciones, tarjetas de producto, bloque de vendedor, modal de detalle, distintivo de media sobre imagen, desglose e hilo de comentarios/valoraciones, avisos flotantes y reglas adaptativas desde 320 px. |
| `index.js` | Controlador de vista | Conecta el formulario de busqueda de la portada (redirigiendo a `busqueda.html?q=`) y renderiza los productos visibles (`obtenerProductosVisibles`) ordenados por `vistas` descendentes y `fecha` descendente, precalculando `obtenerContextoVendedores()` una sola vez por render. |
| `busqueda.html` | Vista de busqueda | Pagina protegida (`data-pagina="busqueda"`) con buscador compacto, panel lateral de filtros (`#filtro-categoria` y `#filtro-precio` con rangos `0-25`, `25-50`, `50-100`, `100-`) y region `aria-live="polite"` de resultados. |
| `busqueda.css` | Estilos de vista | Diseno en dos columnas para el panel de filtros y la rejilla de resultados, con colapso adaptativo a una columna en pantallas pequenas. |
| `busqueda.js` | Controlador de vista | Lee el parametro `?q=` mediante `URLSearchParams`, puebla las categorias con `llenarSelectCategorias`, filtra `obtenerProductosVisibles()` combinando texto en nombre/categoria, categoria exacta y rango de precio (`coincideBusqueda`, `coincidePrecio`), y renderiza las tarjetas con contexto de vendedor compartido. |
| `registroProducto.html` | Vista de publicacion | Pagina protegida (`data-pagina="registroProducto"`) con formulario para publicar un articulo (nombre, categoria, precio, archivo de imagen con vista previa y cantidad). |
| `registroProducto.css` | Estilos de vista | Disposicion centrada de la tarjeta de formulario, fila doble para categoria/precio, contenedor de carga de imagen y miniatura `#vista-previa`. |
| `registroProducto.js` | Controlador de vista | Gestiona la vista previa con `URL.createObjectURL` y su liberacion con `URL.revokeObjectURL`, valida campos obligatorios, tipo MIME `image/*` y tamano maximo de 10 MB, comprime la imagen con `comprimirImagen(archivo)` y persiste el nuevo producto con `vistas: 0`, `vendedorId` y `vendedorNombre` congelado. |
| `pedidos.html` | Vista de Pedidos y Ventas | Pagina protegida (`data-pagina="pedidos"`) con region de alertas de reconciliacion (`#orders-alerts`), lista de pestanas accesible (`role="tablist"`) para **Pedidos** y **Ventas**, paneles `role="tabpanel"` y contenedor `#order-modal`. |
| `pedidos.css` | Estilos de vista | Estilos para alertas de reconciliacion, pestanas, tarjetas de pedido, insignias de estado (`Pendiente`, `Entregado`, `Cancelado`) y `Sin valorar`, dialogo modal de detalle, formulario de codigo de 5 digitos, panel de chat y formulario de valoracion por estrellas. |
| `pedidos.js` | Controlador de vista | Gestiona la navegacion por teclado en pestanas (`ArrowLeft`, `ArrowRight`, `Home`, `End`), renderiza listados de compras y ventas, muestra alertas de `detectarInconsistencias()`, controla el modal de detalle con trampa de foco (`Tab` / `Shift+Tab`), entrega por codigo, cancelacion, chat y envio de valoraciones. |
| `comments-ui.js` | Controlador de componente | Monta y actualiza la seccion de comentarios y valoraciones (`renderCommentsSection`) dentro del modal de producto: encabezado dinamico (`obtenerTituloHilo`), desglose 5..1, formulario principal, formularios inline de respuesta y edicion, confirmacion de borrado con aviso de cascada y renderizado de valoraciones anonimas. |
| `inicioSesion.html` | Vista publica | Pagina de acceso (`data-pagina="inicioSesion"`) con formulario de correo institucional y contrasena, y enlace a `registroUsuario.html`. |
| `inicioSesion.css` | Estilos de vista | Maquetacion de doble panel para autenticacion (panel lateral informativo y tarjeta de formulario). |
| `inicioSesion.js` | Controlador de vista | Muestra mensaje de exito cuando recibe `?registrado=1`, valida credenciales frente a `obtenerUsuarios()`, guarda la sesion con `guardarSesion(usuario)` y redirige a `index.html`. |
| `registroUsuario.html` | Vista publica | Pagina de alta de usuario (`data-pagina="registroUsuario"`) con campos de correo institucional, nombre y contrasena. |
| `registroUsuario.css` | Estilos de vista | Estilos especificos de la vista de creacion de cuenta, complementando `index.css`. |
| `registroUsuario.js` | Controlador de vista | Valida presencia de campos, formato de correo (`esCorreoValido`) y unicidad del correo en `marketplace_usuarios`; crea el usuario con `crearId()` y redirige a `inicioSesion.html?registrado=1`. |
| `sembrarDatos.html` | Utilidad de pruebas | Cargador interactivo que elimina primero `marketplace_valoraciones`, escribe los 10 usuarios y 15 productos de `window.DATOS_PRUEBA` y elimina `marketplace_sesion`. Si falla el borrado inicial de valoraciones, aborta toda la operacion sin alterar datos. |
| `datosPrueba.js` | Datos de semilla | Define `window.DATOS_PRUEBA` con 10 cuentas de usuario y 15 productos con imagenes vectoriales/data URLs listas para pruebas locales. |
| `usuariosPrueba.txt` | Documentacion de semilla | Tabla de referencia con los 10 correos, nombres y contrasenas en texto plano correspondientes a `datosPrueba.js`. |
| `docs/constitution.md` | Gobernanza | Ley fundamental del proyecto: 6 articulos sobre stack minimo, specs primero, separacion logica/UI, tests sin dependencias, las 6 claves autorizadas en `localStorage` e idioma espanol. |
| `AGENTS.md` | Gobernanza | Manual operativo para agentes: arquitectura, flujo de verificacion, reglas de datos, visibilidad de productos y limites del proyecto. |
| `MEMORY.md` | Memoria de estado | Registro conciso (maximo ~50 lineas) del estado actual, decisiones clave, riesgos aceptados y resultados de verificacion. |
| `specs/001..004/*` | Especificaciones SDD | Documentos `spec.md`, `plan.md` y `tasks.md` de las cuatro ampliaciones funcionales del sistema. |
| `tests/*.test.js` | Suites de pruebas | 5 archivos de pruebas automatizadas (`comments`, `orders`, `ratings`, `seed`, `seller`) que suman 304 casos de prueba ejecutados con `node --test`. |

---

## 3. Arquitectura general y diseno modular

### 3.1. La restriccion arquitectonica `file://` y el ciclo de carga de scripts

Los navegadores modernos aplican politicas de seguridad de origen cruzado (CORS) que bloquean los modulos ECMAScript (`<script type="module">`, `import` / `export`) y las peticiones `fetch` o `XMLHttpRequest` cuando un documento HTML se abre directamente desde el sistema de archivos local mediante el esquema `file://` (donde el origen es `null`).

Para garantizar que la aplicacion funcione con `file://` sin servidor HTTP ni paso de transpilacion:

1. **Scripts clasicos en ambito global compartido:** Todos los archivos `.js` se cargan como scripts clasicos estandar. `app.js` declara las constantes y funciones de dominio en el ambito global de la ventana, quedando disponibles para los scripts especificos de cada pagina.
2. **Ejecucion sincrona en `<head>` para proteccion de rutas:** En todas las paginas de la aplicacion (`index.html`, `busqueda.html`, `registroProducto.html`, `pedidos.html`, `inicioSesion.html`, `registroUsuario.html`), `<script src="app.js"></script>` se incluye dentro de `<head>` **sin** los atributos `defer` ni `async`.
3. **Identificacion declarativa mediante `data-pagina`:** La etiqueta raiz `<html lang="es" data-pagina="...">` declara el identificador de la vista actual. Al final de `app.js` (linea 3260), se invoca inmediatamente `protegerPagina()`:

```javascript
function protegerPagina() {
  const pagina = document.documentElement.dataset.pagina;
  const paginasProtegidas = ["index", "busqueda", "registroProducto", "pedidos"];

  if (paginasProtegidas.includes(pagina) && !obtenerSesion()) {
    window.location.replace("inicioSesion.html");
  }
}
```

Al ejecutarse antes de que el navegador procese `<body>`, si un usuario sin sesion intenta abrir una pagina protegida, `window.location.replace("inicioSesion.html")` redirige de inmediato sin producir parpadeo visual (FOUC de contenido protegido) ni dejar la pagina anterior en el historial de navegacion.

4. **Montaje diferido al final de `<body>`:** Los controladores de interfaz (`comments-ui.js`, `index.js`, `busqueda.js`, `registroProducto.js`, `pedidos.js`, `inicioSesion.js`, `registroUsuario.js`) se cargan justo antes de `</body>` y registran sus inicializadores en el evento `DOMContentLoaded`, momento en el que `inicializarNavegacion()` en `app.js` tambien inyecta el saludo `"Hola, " + sesion.nombre`, conecta `#boton-salir` y calcula el contador de valoraciones pendientes (`actualizarContadorValoraciones()`).

### 3.2. Separacion en cuatro capas

El sistema aplica el principio 3 de `docs/constitution.md` (*Logica e interfaz separadas*) dividiendo la arquitectura en cuatro capas bien delimitadas:

```text
+---------------------------------------------------------------------------+
| CAPA 4: SISTEMA DE DISENO CSS (index.css + hojas especificas por vista)   |
| - Variables CSS ("tablon del campus"), rejillas adaptativas desde 320 px, |
|   utilidad .solo-lector, estados de foco :focus-visible (3px coral).      |
+---------------------------------------------------------------------------+
                                     ^
                                     | Clases y estructura semantica
+---------------------------------------------------------------------------+
| CAPA 3: PRESENTACION Y CONTROLADORES DE VISTA                             |
| (index.js, busqueda.js, pedidos.js, comments-ui.js, registroProducto.js,  |
|  inicioSesion.js, registroUsuario.js + constructores DOM en app.js)       |
| - Construccion imperativa del DOM con createElement y textContent.        |
| - Gestion de foco, trampa de teclado en modales, atributos ARIA.          |
+---------------------------------------------------------------------------+
                                     |
                                     v Invoca operaciones y recibe {ok, ...}
+---------------------------------------------------------------------------+
| CAPA 2: ESTADO, SERVICIOS TRANSACCIONALES Y ACCESO A DATOS (app.js)       |
| - Lectura con estado (leerUsuariosLegibles), envoltorios de persistencia. |
| - Operaciones atomicas con relectura y diario de reconciliacion:          |
|   comprarProducto, entregarPedido, cancelarPedido, enviarMensaje,         |
|   enviarValoracion, addProductComment, editProductComment, etc.           |
+---------------------------------------------------------------------------+
                                     |
                                     v Pasa estructuras en memoria
+---------------------------------------------------------------------------+
| CAPA 1: NUCLEO DE DOMINIO PURO (app.js)                                   |
| - Funciones puras deterministas sin acceso a localStorage ni al DOM:      |
|   validateCommentText, buildCommentMap, validatePurchaseQuantity,         |
|   generateOrderCode, isValidStoredOrder, validarEstrellas,                |
|   seleccionarValoracionesUnicas, resolverValoracionesValidas,             |
|   calcularResumenValoraciones, calcularEvaluacionVendedor,                |
|   filtrarProductosVisibles, construirHiloProducto, etc.                   |
+---------------------------------------------------------------------------+
```

#### Sistema de diseno CSS (estetica "tablon del campus")
Definido en `:root` dentro de `index.css`, utiliza una paleta de alto contraste inspirada en carteleria universitaria impresa sobre papel:
- **Superficies y fondos:** papel `--fondo: #eef1e6` con trama de puntos radiales (`radial-gradient`), tarjeta `--superficie: #fffdf6` y superficie alterna `#f5f7eb`.
- **Tinta y bordes:** `--texto: #111c17` y `--borde: #111c17` (proporcionando una relacion de contraste de `17,16:1` sobre `--superficie`, muy superior al minimo `4,5:1` de WCAG AA), texto secundario `--texto-suave: #59645c`.
- **Acentos semanticos:** azul cobalto `--primario: #2547e8`, amarillo limon `--limon: #dcf45f` (para estados activos y seleccion), coral `--coral: #f3654a` (para contornos de foco `:focus-visible` de 3 px e insignias de aviso), verde `--exito: #1f6b46` y rojo `--error: #b22b1d`.
- **Tipografia y sombras:** titulares en fuente serif editorial (`Georgia, "Iowan Old Style", "Palatino Linotype", serif`) y cuerpo en sans-serif de sistema (`"Segoe UI", system-ui, sans-serif`), con bordes solidos de 2 px y sombras desplazadas sin desenfoque (`--sombra-suave: 3px 3px 0 var(--borde)`, `--sombra-fuerte: 8px 8px 0 var(--borde)`).

---

## 4. Modelo de datos en `localStorage`

De acuerdo con el punto 5 de `docs/constitution.md`, el sistema utiliza **unica y exclusivamente seis claves** en `localStorage`, declaradas en el objeto `CLAVES` de `app.js`:

| Clave en `localStorage` | Propiedad en `CLAVES` | Tipo de raiz JSON | Introducida en | Proposito |
|---|---|---|---|---|
| `marketplace_usuarios` | `CLAVES.usuarios` | `Array<Usuario>` | Version Base | Cuentas de estudiantes registrados. |
| `marketplace_sesion` | `CLAVES.sesion` | `Sesion \| null` | Version Base | Usuario autenticado actualmente en el navegador. |
| `marketplace_productos` | `CLAVES.productos` | `Array<Producto>` | Version Base + Spec 001 | Catalogo de productos y sus comentarios embebidos (`comments`). |
| `marketplace_pedidos` | `CLAVES.pedidos` | `Array<Pedido \| Marcador>` | Spec 002 | Pedidos realizados y marcadores internos de reconciliacion. |
| `marketplace_mensajes` | `CLAVES.mensajes` | `Array<Mensaje>` | Spec 002 | Mensajes del chat asociado a cada pedido. |
| `marketplace_valoraciones` | `CLAVES.valoraciones` | `Array<Valoracion>` | Spec 003 | Valoraciones verificadas de 1 a 5 estrellas por pedido entregado. |

> **Nota arquitectonica (Spec 004):** La evaluacion del vendedor **no se persiste** en ninguna clave de `localStorage`; se deriva en memoria al cargar cada pagina a partir de `marketplace_productos`, `marketplace_usuarios` y `marketplace_valoraciones`.

### 4.1. Estructura exacta de cada registro

#### 1. Registro de Usuario (`marketplace_usuarios`)
```javascript
{
  "id": "m3k9x2a8f1b4",
  "correo": "maria.mendoza@universidad.edu",
  "nombre": "María Mendoza",
  "contrasena": "Prueba3671G"
}
```

#### 2. Registro de Sesion (`marketplace_sesion`)
Contiene unicamente los datos publicos de identificacion; excluye la contrasena:
```javascript
{
  "id": "m3k9x2a8f1b4",
  "correo": "maria.mendoza@universidad.edu",
  "nombre": "María Mendoza"
}
```

#### 3. Registro de Producto y Comentarios (`marketplace_productos`)
```javascript
{
  "id": "prod_01",
  "nombre": "Calculadora científica Casio FX-991",
  "categoria": "Tecnología",
  "precio": 22.5,
  "imagen": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
  "cantidad": 3,
  "vistas": 14,
  "vendedorId": "m3k9x2a8f1b4",
  "vendedorNombre": "María Mendoza",
  "fecha": "2026-11-01T10:30:00.000Z",
  "comments": [
    {
      "id": "com_01",
      "parentId": null,
      "authorId": "u_comprador_02",
      "authorName": "Álvaro Navarro",
      "text": "¿Incluye la tapa rígida original?",
      "createdAt": "2026-11-02T11:15:00.000Z"
    },
    {
      "id": "com_02",
      "parentId": "com_01",
      "authorId": "m3k9x2a8f1b4",
      "authorName": "María Mendoza",
      "text": "Sí, incluye la tapa y pila nueva.",
      "createdAt": "2026-11-02T11:20:00.000Z"
    }
  ]
}
```

#### 4. Registro de Pedido y Marcador de Reconciliacion (`marketplace_pedidos`)
Un pedido valido (`isValidStoredOrder`) conserva una copia historica congelada del producto (`product`) y los nombres congelados de comprador y vendedor:
```javascript
{
  "id": "ped_01",
  "buyerId": "u_comprador_02",
  "buyerName": "Álvaro Navarro",
  "sellerId": "m3k9x2a8f1b4",
  "sellerName": "María Mendoza",
  "product": {
    "id": "prod_01",
    "name": "Calculadora científica Casio FX-991",
    "category": "Tecnología",
    "unitPrice": 22.5,
    "image": "data:image/jpeg;base64,/9j/4AAQSkZJRg...",
    "quantity": 2
  },
  "total": 45,
  "createdAt": "2026-11-03T15:00:00.000Z",
  "status": "Entregado",
  "deliveryCode": "04829",
  "deliveredAt": "2026-11-04T09:30:00.000Z",
  "cancelledAt": null,
  "cancelledBy": null,
  "stockReturned": null
}
```
Durante una compra o cancelacion en curso, `marketplace_pedidos` aloja temporalmente un marcador interno de reconciliacion (`esMarcadorDeReconciliacion`), que se distingue de un pedido por poseer la propiedad `kind`:
```javascript
{
  "kind": "pending_purchase",
  "id": "marc_01",
  "orderId": "ped_01",
  "productId": "prod_01",
  "previousStock": 5,
  "quantity": 2,
  "createdAt": "2026-11-03T15:00:00.000Z"
}
```

#### 5. Registro de Mensaje de Chat (`marketplace_mensajes`)
```javascript
{
  "id": "msg_01",
  "orderId": "ped_01",
  "authorId": "u_comprador_02",
  "authorRole": "buyer",
  "authorName": "Álvaro Navarro",
  "text": "Podemos quedar frente a la biblioteca central a las 9:30.",
  "createdAt": "2026-11-03T16:10:00.000Z"
}
```

#### 6. Registro de Valoracion (`marketplace_valoraciones`)
No almacena nunca `compradorNombre`, `correo` ni `contrasena` (de hecho, `esValoracionAlmacenadaValida` rechaza cualquier registro que contenga claves privadas):
```javascript
{
  "id": "val_01",
  "pedidoId": "ped_01",
  "productoId": "prod_01",
  "compradorId": "u_comprador_02",
  "estrellas": 5,
  "comentario": "En perfecto estado, tal como se describía.",
  "fecha": "2026-11-04T12:00:00.000Z"
}
```

---

## 5. Flujos criticos e interaccion entre modulos

### 5.1. Flujo de publicacion y compresion de imagen
1. En `registroProducto.js`, el usuario selecciona un archivo y completa el formulario.
2. El controlador verifica que todos los campos esten presentes, que `precio > 0`, que `cantidad` sea un entero `>= 1`, que `archivo.type.startsWith("image/")` y que `archivo.size <= 10 * 1024 * 1024` (10 MB).
3. Se revalida la sesion activa con `obtenerSesion()`.
4. Se invoca `await comprimirImagen(archivo)` en `app.js`:
   - `FileReader.readAsDataURL(archivo)` lee los bytes locales.
   - Se carga en un objeto `Image()`. Si `ancho > 1000` o `alto > 1000`, se calcula el factor `escala = Math.min(1000 / ancho, 1000 / alto)` manteniendo la relacion de aspecto.
   - Se crea un `<canvas>` con las dimensiones escaladas, se pinta un fondo blanco (`#ffffff`) para evitar fondos negros al convertir transparencias PNG a JPEG y se dibuja la imagen con `contexto.drawImage`.
   - `lienzo.toDataURL("image/jpeg", 0.82)` genera la cadena Base64 comprimida.
5. Se construye el objeto de producto con `vendedorId: sesion.id` y `vendedorNombre: sesion.nombre` y se persiste con `guardarProductos()`.

### 5.2. Flujo de compra atomica con diario de reconciliacion
```text
Usuario (Modal Producto)         app.js (comprarProducto)              localStorage
       |                                    |                               |
       |-- Pulsa "Comprar ahora" (N uds) -->|                               |
       |   (Boton se deshabilita)           |-- 1. Valida sesion y cantidad |
       |                                    |-- 2. Lee productos y pedidos->|
       |                                    |-- 3. Verifica vendedor != yo  |
       |                                    |      y stock >= N             |
       |                                    |-- 4. Genera codigo 5 digitos  |
       |                                    |-- 5. Relee productos/pedidos->|
       |                                    |-- 6. Escribe marcador ------->| (marketplace_pedidos)
       |                                    |      kind: "pending_purchase" |
       |                                    |-- 7. Descuenta stock -------->| (marketplace_productos)
       |                                    |-- 8. Sustituye marcador ----->| (marketplace_pedidos)
       |                                    |      por el Pedido Pendiente  |
       |                                    |   (Si falla paso 8, revierte  |
       |                                    |    el stock del paso 7)       |
       |<-- Cierra modal + mostrarAviso ----|                               |
```

### 5.3. Flujo de entrega por codigo, chat y valoracion
1. **Coordinacion por chat (`pedidos.js` -> `enviarMensaje`):**
   - Mientras `order.status === "Pendiente"`, comprador y vendedor pueden desplegar el panel `#order-chat-panel` y enviar mensajes de hasta 500 puntos de codigo.
   - `enviarMensaje` revalida la sesion (`getActiveOperationSession`), comprueba que el pedido sigue `Pendiente` y que el autor es participante, y guarda el mensaje con el nombre congelado del pedido (`order.buyerName` u `order.sellerName`).
2. **Entrega presencial por codigo (`pedidos.js` -> `entregarPedido`):**
   - El comprador consulta su `deliveryCode` de 5 digitos en el detalle de la pestana **Pedidos**.
   - El vendedor abre el detalle en la pestana **Ventas** (donde el codigo nunca se muestra) e introduce el codigo proporcionado por el comprador.
   - `entregarPedido` verifica que la sesion sea el vendedor, que el formato sea `/^\d{5}$/`, que el pedido siga `Pendiente` y que `order.deliveryCode === code`.
   - Si coincide, actualiza el estado a `"Entregado"` con `deliveredAt`. El chat pasa automaticamente a modo de solo lectura y se habilitan los recordatorios de valoracion para el comprador.
3. **Valoracion del producto (`pedidos.js` -> `enviarValoracion`):**
   - En el detalle del pedido `Entregado`, el comprador selecciona de 1 a 5 estrellas y escribe un comentario opcional.
   - `enviarValoracion` realiza una doble lectura y validacion (`validarEnvioValoracion`) comprobando que el pedido exista y sea `Entregado`, que el usuario sea `buyerId`, que el producto siga existiendo con el mismo `vendedorId`, que el vendedor exista en `marketplace_usuarios` (cuando es legible) y que no exista ya una valoracion previa para ese `pedidoId`.
   - Al guardarse en `marketplace_valoraciones`, se actualiza el contador de navegacion (`actualizarContadorValoraciones`), desaparece la insignia `Sin valorar` y la valoracion pasa a formar parte de la media del producto, del desglose 5..1, del hilo integrado de comentarios y de la evaluacion global del vendedor.

### 5.4. Flujo de visibilidad y evaluacion del vendedor
1. Al cargar `index.html` o `busqueda.html`, el controlador llama a `obtenerProductosVisibles()`, que invoca `leerUsuariosLegibles()`:
   - Si `marketplace_usuarios` es un array JSON valido (`legibles: true`), solo se conservan los productos cuyo `vendedorId` existe en `usuarios`.
   - Si `marketplace_usuarios` falta, esta corrupto o no es un array (`legibles: false`), se emite un unico `console.warn` por carga y no se oculta ningun producto (`D-9`).
2. Antes de iterar sobre los productos para crear las tarjetas, el controlador ejecuta una sola vez `obtenerContextoVendedores()`, que empaqueta `{ productos, lectura, valoraciones }`.
3. Cada tarjeta (`crearTarjetaProducto`) y el modal (`abrirModalProducto`) llaman a `construirInfoVendedor(producto, contexto)`:
   - Resuelve el nombre del vendedor (`resolverNombreVendedor`).
   - Calcula la evaluacion (`calcularEvaluacionVendedor`) promediando las medias exactas sin redondear de todos los productos de ese vendedor que tengan al menos una valoracion valida.
   - Renderiza el bloque visual mediante `crearBloqueVendedor` con lineas visuales `aria-hidden="true"` y un nodo `.solo-lector` con el texto accesible completo (`"Vendedor: [nombre], evaluación [X,Y] de 5 estrellas ([N] productos valorados)"`).
