# 03. Refactorizacion de Codigo y Mejoras de Diseno

## 1. Objetivos y criterios de refactorizacion

A medida que el **Marketplace Estudiantil** evoluciono desde un catalogo basico hasta incorporar comentarios jerarquicos (Spec 001), gestion transaccional de pedidos con entrega por codigo y chat (Spec 002), valoraciones verificadas con estrellas (Spec 003) e informacion y evaluacion derivada del vendedor (Spec 004), el archivo nucleo `app.js` y los controladores de vista fueron objeto de refactorizaciones controladas.

Toda refactorizacion en el proyecto se rige por cinco criterios tecnicos estrictos:

1. **Preservacion absoluta del comportamiento observable:** ninguna refactorizacion puede alterar los contratos de retorno (`{ ok, reason, ... }`), los textos visibles en espanol ni el formato de las 6 claves autorizadas en `localStorage`. La suite de **304 pruebas automatizadas** (`node --test`) actua como red de regresion instantanea tras cada cambio.
2. **Separacion estricta entre logica pura de dominio y efectos laterales:** cumplimiento del punto 3 de `docs/constitution.md`, aislando los calculos, validaciones, filtros y ordenaciones en funciones puras que no acceden a `localStorage` ni al DOM.
3. **Minimización de lecturas y parseos redundantes de `localStorage`:** dado que `localStorage.getItem` junto con `JSON.parse` es una operacion sincrona sobre cadenas que pueden incluir imagenes en Base64, las lecturas deben agruparse por ciclo de renderizado en lugar de repetirse por cada tarjeta del listado.
4. **Eliminacion de duplicacion estructural en la construccion del DOM y validaciones:** unificacion de constructores visuales y delegacion de reglas de negocio en una sola funcion autoritativa.
5. **Endurecimiento frente a corrupcion de datos y desconexion de nodos DOM:** tratamiento defensivo de valores nulos, tipos inesperados, JSON corrupto y nodos regenerados tras re-renderizados.

---

## 2. Catalogo de refactorizaciones aplicadas

A continuacion se documentan en detalle las seis refactorizaciones principales aplicadas al codigo del sistema, incluyendo la motivacion tecnica, la comparativa de codigo antes y despues y el impacto en mantenibilidad y rendimiento.

---

### 2.1. Refactorizacion 1: Desacoplamiento entre funciones puras de dominio y envoltorios de almacenamiento (`app.js`)

#### Motivacion
En una implementacion acoplada tradicional, una funcion de filtrado o calculo lee directamente de `localStorage.getItem(...)`. Eso obliga a preparar el almacenamiento completo para cualquier prueba unitaria, multiplica los parseos JSON cuando varias funciones se llaman en cadena y mezcla el manejo de errores de E/S con las reglas de negocio.

#### Solucion aplicada
Se dividio sistematicamente cada subsistema de `app.js` en dos niveles:
1. **Funciones puras de dominio:** reciben todas sus dependencias (`productos`, `pedidos`, `valoraciones`, `usuarios`, `lectura`, `sesion`) por parametro, no mutan sus argumentos de entrada y devuelven estructuras nuevas o resultados tipados `{ ok, value | reason }`.
2. **Envoltorios finos de estado:** leen de `localStorage` una sola vez e invocan a la funcion pura correspondiente.

#### Comparativa Antes / Despues

**Antes (logica acoplada a `localStorage`):**
```javascript
// Acoplado: lee y parsea localStorage directamente dentro del filtro y del calculo
function obtenerProductosVisiblesAcoplado() {
  const productos = obtenerProductos();
  const usuarios = obtenerUsuarios(); // No distingue clave ausente/corrupta de []
  return productos.filter((p) =>
    p && p.id && usuarios.some((u) => u && u.id === p.vendedorId)
  );
}
```

**Despues (separacion en lectura con estado + predicado puro + filtro puro + envoltorio en `app.js`, lineas 89–167):**
```javascript
function esProductoVisible(producto, lectura) {
  if (!producto || typeof producto !== "object" || !isNonEmptyString(producto.id)) {
    return false;
  }

  if (!lectura || !lectura.legibles) {
    return true;
  }

  return buscarUsuarioVendedor(lectura.usuarios, producto.vendedorId) !== null;
}

function filtrarProductosVisibles(productos, lectura) {
  if (!Array.isArray(productos)) {
    return [];
  }

  return productos.filter((producto) => esProductoVisible(producto, lectura));
}

function obtenerProductosVisibles() {
  return filtrarProductosVisibles(obtenerProductos(), leerUsuariosLegibles());
}
```

#### Impacto
- `esProductoVisible` y `filtrarProductosVisibles` pueden probarse directamente en memoria con decenas de combinaciones de entrada sin tocar `localStorage`.
- `obtenerProductos()` permanece intacto (devolviendo la lista completa sin filtrar), lo que evita que operaciones de escritura como incrementar `vistas` en `abrirModalProducto` borren silenciosamente del almacenamiento los productos ocultos por vendedor inexistente (decision `D-1`).

---

### 2.2. Refactorizacion 2: Pre-calculo del contexto de vendedores por ciclo de renderizado (`obtenerContextoVendedores`)

#### Motivacion
Para mostrar el nombre y la evaluacion del vendedor en cada tarjeta del catalogo (`index.js`) y de la busqueda (`busqueda.js`), `construirInfoVendedor` necesita acceder a:
1. La lectura validada de usuarios (`leerUsuariosLegibles()`).
2. La lista completa de productos del catalogo (`obtenerProductos()`, incluidos los agotados, para identificar todos los articulos del vendedor).
3. La lista de valoraciones validas globalmente (`obtenerValoracionesValidas()`, que a su vez cruza valoraciones, pedidos, productos y usuarios).

Si `crearTarjetaProducto(producto, alTerminar)` leyera estos datos internamente por cada tarjeta, renderizar un listado de `N` productos provocaria `O(N)` lecturas y parseos completos de las claves mas pesadas de `localStorage` (incluyendo todas las imagenes Base64 de `marketplace_productos` y `marketplace_pedidos`).

#### Solucion aplicada
Se introdujo `obtenerContextoVendedores()` en `app.js` (lineas 978–986) y se anadio un tercer parametro opcional `contexto` a `crearTarjetaProducto(producto, alTerminar, contexto)` manteniendo compatibilidad hacia atras mediante fallback.

#### Comparativa Antes / Despues

**Antes (lecturas repetidas por cada tarjeta renderizada):**
```javascript
// En cada llamada a crearTarjetaProducto se releian productos, usuarios, pedidos y valoraciones
function crearTarjetaProducto(producto, alTerminar) {
  // ...
  const lectura = leerUsuariosLegibles();
  const productos = obtenerProductos();
  const valoraciones = lectura.legibles ? obtenerValoracionesValidas() : [];
  const info = construirInfoVendedor(producto, { productos, lectura, valoraciones });
  // ...
}
```

**Despues (lectura unica por ciclo de renderizado en `app.js`, `index.js` y `busqueda.js`):**
```javascript
// En app.js (lineas 978-986 y 2827-2879):
function obtenerContextoVendedores() {
  const lectura = leerUsuariosLegibles();

  return {
    productos: obtenerProductos(),
    lectura: lectura,
    valoraciones: lectura.legibles ? obtenerValoracionesValidas() : []
  };
}

function crearTarjetaProducto(producto, alTerminar, contexto) {
  // ...
  const info = construirInfoVendedor(producto, contexto || obtenerContextoVendedores());

  if (info) {
    cuerpo.appendChild(crearBloqueVendedor(info));
  }
  // ...
}

// En index.js (lineas 51-55) y busqueda.js (lineas 101-105):
const contexto = obtenerContextoVendedores();

productos.forEach((producto) => {
  contenedor.appendChild(crearTarjetaProducto(producto, mostrarProductos, contexto));
});
```

#### Impacto
- Reduce la lectura del contexto de vendedores de `N` veces por renderizado a **1 sola vez** por renderizado en `index.js` y `busqueda.js`.
- Cuando `lectura.legibles` es `false` (modo de degradacion `D-9`), cortocircuita inmediatamente `obtenerValoracionesValidas()` devolviendo `valoraciones: []`, ahorrando la lectura de pedidos y valoraciones.
- Mantiene compatibilidad total con cualquier invocacion aislada de `crearTarjetaProducto(producto, alTerminar)` sin tercer argumento.

---

### 2.3. Refactorizacion 3: Generalizacion del componente visual y accesible del vendedor (`construirInfoVendedor` y `crearBloqueVendedor`)

#### Motivacion
Tanto la tarjeta de producto (`crearTarjetaProducto`) como el modal de detalle (`abrirModalProducto`) deben mostrar exactamente la misma informacion del vendedor (Spec 004, `RF-1`, `RF-8`, `RF-11`), con las mismas reglas para tres combinaciones posibles (nombre + evaluacion, solo nombre cuando no hay productos valorados, o solo evaluacion cuando el producto antiguo carece de nombre resoluble) y la misma estructura de accesibilidad (lineas visuales con `aria-hidden="true"` para evitar lectura duplicada y un unico `span.solo-lector` con el texto completo), variando unicamente la etiqueta contenedora y el prefijo de clase CSS (`<p class="tarjeta-vendedor">` en tarjeta frente a `<div class="modal-vendedor">` en modal).

#### Solucion aplicada
Se separo la composicion pura de textos en `construirInfoVendedor(producto, contexto)` (lineas 991–1041) de la construccion parametrizada de nodos DOM en `crearBloqueVendedor(info, etiqueta, clase)` (lineas 2796–2825).

#### Comparativa Antes / Despues

**Antes (construccion DOM duplicada en tarjeta y modal):**
```javascript
// Codigo duplicado en crearTarjetaProducto y en abrirModalProducto:
if (infoVendedor) {
  const bloque = document.createElement("div");
  bloque.className = "modal-vendedor";
  if (infoVendedor.nombreVisible) {
    const s1 = document.createElement("span");
    s1.className = "modal-vendedor-linea";
    s1.setAttribute("aria-hidden", "true");
    s1.textContent = infoVendedor.nombreVisible;
    bloque.appendChild(s1);
  }
  if (infoVendedor.evaluacionVisible) {
    const s2 = document.createElement("span");
    s2.className = "modal-vendedor-linea";
    s2.setAttribute("aria-hidden", "true");
    s2.textContent = infoVendedor.evaluacionVisible;
    bloque.appendChild(s2);
  }
  const sr = document.createElement("span");
  sr.className = "solo-lector";
  sr.textContent = infoVendedor.textoAccesible;
  bloque.appendChild(sr);
  contenido.appendChild(bloque);
}
```

**Despues (componente parametrizado unico en `app.js`, lineas 2796–2825, 2877 y 3198):**
```javascript
function crearBloqueVendedor(info, etiqueta = "p", clase = "tarjeta-vendedor") {
  const bloque = document.createElement(etiqueta);
  bloque.className = clase;

  const elementos = [];

  if (info.nombreVisible) {
    const linea = document.createElement("span");
    linea.className = clase + "-linea";
    linea.setAttribute("aria-hidden", "true");
    linea.textContent = info.nombreVisible;
    elementos.push(linea);
  }

  if (info.evaluacionVisible) {
    const linea = document.createElement("span");
    linea.className = clase + "-linea";
    linea.setAttribute("aria-hidden", "true");
    linea.textContent = info.evaluacionVisible;
    elementos.push(linea);
  }

  const alternativo = document.createElement("span");
  alternativo.className = "solo-lector";
  alternativo.textContent = info.textoAccesible;
  elementos.push(alternativo);

  bloque.append(...elementos);
  return bloque;
}

// Uso en crearTarjetaProducto:
if (info) {
  cuerpo.appendChild(crearBloqueVendedor(info));
}

// Uso en abrirModalProducto:
if (infoVendedor) {
  contenido.appendChild(crearBloqueVendedor(infoVendedor, "div", "modal-vendedor"));
}
```

#### Impacto
- Garantiza por construccion la paridad textual y de accesibilidad entre la tarjeta y el modal de detalle.
- Facilita la verificacion automatizada del DOM de ambos componentes en `tests/seller.test.js`.

---

### 2.4. Refactorizacion 4: Unificacion del recorte y validacion de longitud de comentarios de valoracion (`pedidos.js` y `app.js`)

#### Motivacion
Segun la Spec 003 (`D-4` y `RF-3`), el comentario opcional de una valoracion debe recortar los espacios de inicio y fin (`trim`) **antes** de verificar el limite maximo de 500 puntos de codigo Unicode. En una primera version del controlador de formulario (`pedidos.js`), la interfaz comprobaba la longitud del texto antes de llamar a `enviarValoracion`, duplicando la validacion que ya realizaba `normalizarComentarioValoracion` dentro de `app.js`.

#### Solucion aplicada
Se elimino la validacion prematura de longitud en el manejador `submit` de `createRatingForm` (`pedidos.js`, lineas 910–912), manteniendo en la interfaz unicamente el contador informativo sobre el texto recortado (`Array.from(textarea.value.trim()).length`) y delegando la validacion autoritativa en `enviarValoracion` -> `normalizarComentarioValoracion`.

#### Comparativa Antes / Despues

**Antes (doble validacion en UI y modelo):**
```javascript
// En pedidos.js: validacion redundante en el submit antes de llamar a enviarValoracion
if (Array.from(textarea.value).length > 500) {
  textarea.classList.add("campo-invalido");
  error.textContent = ORDER_RATING_ERRORS.invalid_comment;
  submitButton.disabled = false;
  textarea.focus();
  return;
}
const result = enviarValoracion(order.id, estrellas, textarea.value, session);
```

**Despues (delegacion limpia en `enviarValoracion` en `pedidos.js`, lineas 910–912 y 962–967):**
```javascript
// El recorte y la validacion de 500 caracteres los hace enviarValoracion.
const estrellas = Number(checked.value);
const result = enviarValoracion(order.id, estrellas, textarea.value, session);

// ...
if (result.reason === "invalid_comment") {
  textarea.classList.add("campo-invalido");
  error.textContent = message;
  textarea.focus();
  return;
}
```

#### Impacto
- Un comentario con 500 puntos de codigo validos rodeados de espacios en blanco (`"   " + "a".repeat(500) + "   "`) se acepta consistentemente tanto en la interfaz como en la capa de datos, y el contador visual coincide exactamente con la regla de negocio.

---

### 2.5. Refactorizacion 5: Centralizacion de la visibilidad de pedidos y verificacion de participantes (`obtenerPedidoVisible` y `validarEnvioValoracion`)

#### Motivacion
Tanto la apertura y el repintado del modal de detalle de un pedido (`openOrderDetail` en `pedidos.js`) como la lectura del historial de mensajes de chat (`obtenerMensajesPedido` en `app.js`) necesitan verificar las mismas cuatro condiciones de seguridad e integridad:
1. Que exista una sesion valida con `id` no vacio.
2. Que el pedido exista y supere la validacion estructural completa (`isValidStoredOrder`).
3. Que el usuario de la sesion sea el comprador o el vendedor del pedido (`canViewOrder`).
4. Que tanto el `buyerId` como el `sellerId` del pedido sigan existiendo en `marketplace_usuarios` (omision de pedidos huerfanos tras `sembrarDatos.html`).

Asimismo, en `enviarValoracion`, las comprobaciones de elegibilidad del pedido deben ejecutarse dos veces (al inicio y tras la relectura inmediatamente previa a `guardarValoraciones`).

#### Solucion aplicada
1. Se centralizo la resolucion de visibilidad de un pedido en `obtenerPedidoVisible(orderId, session)` (`app.js`, lineas 1952–1974), reutilizada tanto por `obtenerMensajesPedido` como por `openOrderDetail`.
2. Se extrajo la funcion auxiliar pura `validarEnvioValoracion(pedidoId, sesion, pedidos, productos, lectura, valoracionesCrudas)` (`app.js`, lineas 725–773), invocada dos veces dentro de `enviarValoracion` (en la primera lectura y en la relectura pre-escritura).

#### Codigo resultante (`app.js`, lineas 794–828 y 1952–1974)
```javascript
function obtenerPedidoVisible(orderId, session) {
  if (!session || !isNonEmptyString(session.id) || !isNonEmptyString(orderId)) {
    return null;
  }

  const order = findValidStoredOrder(obtenerPedidos(), orderId);

  if (!order || !canViewOrder(order, session)) {
    return null;
  }

  const userIds = new Set(
    obtenerUsuarios()
      .filter((user) => user && isNonEmptyString(user.id))
      .map((user) => user.id)
  );

  if (!userIds.has(order.buyerId) || !userIds.has(order.sellerId)) {
    return null;
  }

  return order;
}
```

```javascript
// En enviarValoracion: primera validacion y segunda validacion tras relectura
const primeraValidacion = validarEnvioValoracion(
  pedidoId,
  activeSession,
  obtenerPedidosCrudos(),
  obtenerProductos(),
  leerUsuariosLegibles(),
  obtenerValoracionesCrudas()
);

if (!primeraValidacion.ok) {
  return primeraValidacion;
}
// ... relectura fresca de sesion, pedidos, productos, usuarios y valoraciones ...
const segundaValidacion = validarEnvioValoracion(
  pedidoId,
  sesionFinal,
  pedidosFinales,
  productosFinales,
  lecturaFinal,
  crudasFinales
);
```

#### Impacto
- Elimina la duplicacion del bloque de 8 comprobaciones de elegibilidad dentro de `enviarValoracion`.
- Garantiza que ninguna condicion (incluido el bloqueo `seller_not_found` introducido en la Spec 004) pueda omitirse por descuido entre la primera lectura y la relectura previa al guardado.

---

### 2.6. Refactorizacion 6: Gestion determinista del retorno de foco tras re-renderizado de listados (`enfocarTrasCerrarModal`)

#### Motivacion
Cumplir con las pautas de accesibilidad WCAG 2.1 para dialogos modales exige que, al cerrar el modal (con `Escape`, clic en el boton `Cerrar` o tras completar una compra), el foco del teclado regrese al control que lo abrio. Sin embargo, en `abrirModalProducto(idProducto, alTerminar)`, el incremento del contador `vistas` o el descuento de stock hace que el callback `alTerminar` (`mostrarProductos` o `mostrarResultados`) reconstruya todas las tarjetas de `#lista-productos` con `contenedor.innerHTML = ""`. En consecuencia, la referencia original `const elementoOrigen = document.activeElement` deja de pertenecer al documento activo.

#### Solucion aplicada
Se anadio el atributo `data-id-producto` (`botonImagen.dataset.idProducto = producto.id`) al boton de apertura en `crearTarjetaProducto` y se extrajo la funcion `enfocarTrasCerrarModal(idProducto, origen)` (`app.js`, lineas 2955–2975) con una estrategia de degradacion en tres niveles:

```javascript
function enfocarTrasCerrarModal(idProducto, origen) {
  if (origen && origen.isConnected) {
    origen.focus();
    return;
  }

  const botones = Array.from(document.querySelectorAll(".tarjeta-imagen-boton"));
  const boton = botones.find((item) => item.dataset.idProducto === idProducto);

  if (boton) {
    boton.focus();
    return;
  }

  const contenedor = document.getElementById("lista-productos");

  if (contenedor) {
    contenedor.setAttribute("tabindex", "-1");
    contenedor.focus();
  }
}
```

#### Impacto
- Si el listado no se re-renderizo y el nodo original sigue conectado (`origen.isConnected === true`), recupera el foco directamente.
- Si el listado se regenero (reordenando las tarjetas por el nuevo numero de visitas), localiza la nueva instancia de la tarjeta del mismo producto mediante `dataset.idProducto` y situa el foco en su boton `"Ver detalles de [nombre]"`.
- Si el producto dejo de estar en la lista filtrada, traslada el foco de forma segura al contenedor `#lista-productos` sin perder al usuario de teclado en `document.body`.
