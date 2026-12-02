# 05. Casos Especificos, Bordes y Manejo de Excepciones

Este documento analiza en profundidad los ocho mecanismos tecnicos disenados en el **Marketplace Estudiantil** para resolver limitaciones intrinsecas del entorno navegador (`localStorage` no transaccional, limites de cuota, arimetica en coma flotante IEEE 754, codificacion UTF-16 frente a puntos de codigo Unicode, condiciones de carrera entre pestanas, corrupcion de almacenamiento, vectores de inyeccion XSS y accesibilidad en lectores de pantalla).

---

## 1. Simulacion de atomicidad en `localStorage` y diario de reconciliacion

### 1.1. El problema tecnico
`localStorage` ofrece unicamente operaciones sincronas por clave individual (`getItem`, `setItem`, `removeItem`). No dispone de transacciones multi-clave ni de primitivas `BEGIN` / `COMMIT` / `ROLLBACK`. Sin embargo, dos operaciones criticas del sistema deben modificar dos claves distintas de manera coherente:
- **Compra (`comprarProducto`):** debe descontar `N` unidades en `marketplace_productos` y registrar el nuevo pedido en `marketplace_pedidos`.
- **Cancelacion con producto disponible (`cancelarPedido`):** debe devolver `N` unidades en `marketplace_productos` y actualizar el estado del pedido a `"Cancelado"` en `marketplace_pedidos`.

Si la primera escritura en `marketplace_productos` tiene exito pero la segunda escritura en `marketplace_pedidos` lanza una excepcion (por ejemplo, al superar la cuota de almacenamiento con la copia historica de la imagen), el sistema quedaria en un estado corrupto: stock descontado sin pedido registrado, o stock devuelto con un pedido que sigue figurando como `Pendiente`.

### 1.2. Protocolo en tres pasos con reversion y marcador de diario
Sin violar la constitucion (que prohibe crear una clave separada para logs), el sistema almacena marcadores internos de reconciliacion (`kind: "pending_purchase"` o `kind: "pending_cancel"`) dentro de la propia clave `marketplace_pedidos` (`app.js`, lineas 2500–2555 y 2686–2752):

```text
Secuencia en comprarProducto(productId, quantity):
---------------------------------------------------------------------------
Paso 1: Escribir marcador { kind: "pending_purchase", id, orderId, productId,
                            previousStock, quantity, createdAt }
        en `marketplace_pedidos`.
        -> Si falla: aborta con `save_failed_sin_cambios` (0 cambios reales).

Paso 2: Escribir stock actualizado (`previousStock - quantity`)
        en `marketplace_productos`.
        -> Si falla: elimina el marcador (`removeReconciliationMarker`)
           y aborta con `save_failed_sin_cambios`.

Paso 3: Reemplazar el marcador por el registro definitivo del Pedido
        en `marketplace_pedidos`.
        -> Si tiene exito: operacion completada (`{ ok: true, order }`).
        -> Si falla:
           Paso 3a (Rollback): Relee `marketplace_productos` y restaura
                   `cantidad: previousStock`.
           - Si el rollback tiene exito: elimina el marcador y devuelve
             `{ ok: false, reason: "order_save_failed" }`.
           - Si el rollback tambien falla: conserva el marcador en
             `marketplace_pedidos` y devuelve
             `{ ok: false, reason: "inconsistent_stock" }`.
```

### 1.3. Reconciliacion no destructiva al recargar (`detectarInconsistencias`)
Cuando `pedidos.html` se carga, invoca `detectarInconsistencias()` (`app.js`, lineas 2258–2364), que inspecciona todos los marcadores residuales en `marketplace_pedidos`, los cruza con el stock actual del producto y el estado del pedido, y clasifica cada hallazgo en cuatro categorias sin borrar ni alterar datos automaticamente:
1. `possible_inconsistency` (`severity: "warning"`): el stock refleja el descuento (`previousStock - quantity`) sin que exista el pedido, o refleja la devolucion (`previousStock + quantity`) mientras el pedido sigue `Pendiente`.
2. `reverted` (`severity: "info"`): el stock coincide con `previousStock`, confirmando que la reversion automatica dejo el inventario intacto pero fallo la limpieza final del marcador.
3. `completed` (`severity: "info"`): el pedido ya figura registrado o cancelado y el marcador es meramente residual.
4. `manual_review` (`severity: "warning"`): el producto ya no existe o su stock fue modificado por operaciones posteriores y no coincide ni con `previousStock` ni con el stock esperado.

El usuario visualiza estos avisos en la region `#orders-alerts` (`aria-live="polite"`) y puede descartar cada marcador bajo confirmacion explicita (`descartarMarcador(markerId)`).

---

## 2. Agotamiento del espacio de codigos de entrega (100.000 combinaciones)

### 2.1. El problema tecnico
Cada pedido requiere un codigo numerico de 5 digitos con ceros iniciales (`00000` a `99999`), unico entre todos los pedidos almacenados (incluidos los ya entregados o cancelados, Spec 002 `RF-3`). Un algoritmo puramente aleatorio (`Math.floor(Math.random() * 100000)`) sufre degradacion severa por la paradoja del cumpleanos cuando la ocupacion se acerca a los 100.000 pedidos, pudiendo entrar en un bucle infinito si los 100.000 codigos estan ocupados.

### 2.2. Algoritmo hibrido aleatorio + barrido circular determinista (`generateOrderCode`)
Implementado en `app.js` (lineas 1574–1619):

```javascript
function generateOrderCode(orders, random) {
  const list = Array.isArray(orders) ? orders : [];
  const max = 100000;
  const used = new Set();

  list.forEach((order) => {
    if (order && isValidOrderCode(order.deliveryCode)) {
      used.add(order.deliveryCode);
    }
  });

  if (used.size >= max) {
    return null;
  }
  // ...
  for (let attempt = 0; attempt < 200; attempt++) {
    const candidate = String(pickIndex()).padStart(5, "0");
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  const start = pickIndex();
  for (let offset = 0; offset < max; offset++) {
    const candidate = String((start + offset) % max).padStart(5, "0");
    if (!used.has(candidate)) {
      return candidate;
    }
  }

  return null;
}
```

1. **Indexacion `O(N)` y corte temprano:** recopila todos los codigos validos en un `Set`. Si `used.size >= 100000`, devuelve `null` en tiempo constante sin iterar.
2. **Fase 1 (200 intentos aleatorios):** en condiciones normales de ocupacion baja o media, encuentra un codigo libre no predecible en `O(1)` (1 o 2 intentos).
3. **Fase 2 (barrido lineal circular acotado):** si tras 200 intentos aleatorios hubo colision (alta saturacion del espacio), elige un indice aleatorio de partida `start` y recorre `(start + offset) % 100000`, garantizando encontrar cualquier hueco libre en un maximo de 100.000 pasos y evitando bucles infinitos.
4. **Revalidacion pre-guardado:** en `comprarProducto`, tras releer `marketplace_pedidos` justo antes de escribir, verifica si otra pestana ocupo el codigo elegido (`codigoOcupado`) y, de ser asi, regenera uno nuevo o aborta limpiamente con `{ ok: false, reason: "codes_exhausted" }`.

---

## 3. Manejo de cuota excedida (`QuotaExceededError`) y compresion de imagenes

### 3.1. Compresion preventiva en cliente (`comprimirImagen`)
Los navegadores imponen un limite de aproximadamente 5 MB por origen en `localStorage`. Guardar fotografias originales de camaras moviles (de 4 a 10 MB cada una) agotaria la cuota en una sola publicacion. Por ello, `registroProducto.js` y `comprimirImagen` (`app.js`, lineas 2171–2218) aplican un pipeline de reduccion en tres etapas:
1. Rechazo temprano de archivos que no sean `image/*` o superen los `10 * 1024 * 1024` bytes (10 MB).
2. Redimensionado proporcional en un `<canvas>` en memoria para que ni el ancho ni el alto superen los **1000 px**, rellenando el fondo con `#ffffff` para preservar la legibilidad de imagenes PNG o WebP con canal alfa.
3. Codificacion a `image/jpeg` con factor de calidad `0.82` (`lienzo.toDataURL("image/jpeg", 0.82)`), reduciendo tipicamente fotografias de varios megabytes a cadenas Data URL de entre 60 KB y 180 KB.

### 3.2. Deteccion multi-navegador de cuota llena (`esErrorDeCuotaLlena`)
Cuando `localStorage.setItem` lanza una excepcion por falta de espacio, distintos motores (Blink/Chromium, Gecko/Firefox, WebKit/Safari) utilizan nombres y codigos `DOMException` diferentes. `app.js` (lineas 654–680) normaliza esta deteccion:

```javascript
function esErrorDeCuotaLlena(error) {
  return Boolean(
    error &&
    (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error.code === 22 ||
      error.code === 1014
    )
  );
}
```

Al guardar una valoracion (`guardarValoraciones`), el sistema distingue entre `"storage_full"` (mostrando al usuario `"No hay espacio para guardar la valoración. Libera espacio e inténtalo de nuevo."`) y `"save_failed"`, manteniendo el formulario habilitado y sin mostrar nunca una confirmacion falsa en la interfaz.

---

## 4. Deduplicacion determinista ante condiciones de carrera entre pestanas

### 4.1. El problema tecnico
Aunque `enviarValoracion` deshabilita el boton de envio desde el primer clic y realiza una doble lectura de `marketplace_valoraciones` antes de llamar a `setItem`, `localStorage` carece de una operacion atomica *Compare-And-Swap* (CAS). Si dos pestanas abiertas con la misma sesion de comprador evaluan la segunda lectura simultaneamente antes de que cualquiera de las dos escriba, o si se inyectan datos manualmente, podrian coexistir en `marketplace_valoraciones` dos registros validos para el mismo `pedidoId`.

### 4.2. Resolucion determinista sin borrado fisico (`seleccionarValoracionesUnicas`)
En cumplimiento de la regla de inmutabilidad (`D-3`, `RF-4` y `RF-11` de la Spec 003), el sistema no borra registros fisicamente durante las lecturas. En su lugar, `seleccionarValoracionesUnicas(valoraciones)` (`app.js`, lineas 473–498) agrupa por `pedidoId` y selecciona un unico ganador determinista:

```javascript
const fechaActual = Date.parse(actual.fecha);
const fechaCandidata = Date.parse(valoracion.fecha);

if (
  fechaCandidata < fechaActual ||
  (fechaCandidata === fechaActual && valoracion.id < actual.id)
) {
  porPedido.set(valoracion.pedidoId, valoracion);
}
```

1. **Criterio primario:** prevalece la valoracion con marca temporal `fecha` **mas antigua** (`fechaCandidata < fechaActual`).
2. **Criterio de desempate:** si ambas tienen exactamente el mismo instante ISO 8601 (`fechaCandidata === fechaActual`), prevalece aquella cuyo `id` sea **lexicograficamente menor** (`valoracion.id < actual.id`).

Esta funcion se aplica en `resolverValoracionesValidas`, `obtenerValoracionDePedido`, `calcularResumenValoraciones` y `construirHiloProducto`, garantizando que todos los espectadores y todas las vistas observen exactamente la misma valoracion, la misma media y el mismo desglose con independencia del orden en que aparezcan los objetos en el array JSON.

---

## 5. Productos huerfanos, vendedor inexistente (`seller_not_found`) y el fallback `D-9`

### 5.1. Ocultacion en lectura frente a preservacion en escritura (`D-1` y `SP-9`)
Cuando el vendedor de un producto (`producto.vendedorId`) ya no existe en `marketplace_usuarios` (por ejemplo, tras una recarga parcial de datos), la Spec 004 (`SP-9`, `RF-9`) exige que el producto quede oculto en el catalogo de inicio, en la busqueda, en el modal de detalle y en el hilo de comentarios, y que cualquier pedido `Entregado` de ese vendedor deje de ser valorable con motivo `"seller_not_found"`.

Un error de diseno comun habria sido aplicar este filtro directamente dentro de `obtenerProductos()`. Sin embargo, `obtenerProductos()` se utiliza como base para **escribir** la lista de productos en `localStorage` cuando se incrementan las `vistas` al abrir un modal o cuando se descuenta stock al comprar otro producto. Si `obtenerProductos()` filtrara los productos huerfanos, abrir el detalle de cualquier producto visible sobrescribiria `marketplace_productos` eliminando permanentemente los productos ocultos.

Por ello (`app.js`, lineas 75–167 y 2977–2994):
- `obtenerProductos()` devuelve siempre la lista integra almacenada en `marketplace_productos`.
- `obtenerProductosVisibles()` aplica `filtrarProductosVisibles(obtenerProductos(), leerUsuariosLegibles())` exclusivamente para las vistas de lectura (`index.js` y `busqueda.js`).
- `abrirModalProducto(idProducto)` comprueba primero que el producto este dentro de `filtrarProductosVisibles(productos, leerUsuariosLegibles())`; si no esta, muestra `"Este producto ya no está disponible."` sin incrementar `vistas` ni escribir en `localStorage`. Si es visible, incrementa `producto.vistas` y persiste la lista `productos` completa.

### 5.2. El fallback `D-9` ante corrupcion o ausencia de `marketplace_usuarios`
Si la clave `marketplace_usuarios` se borra accidentalmente del navegador o su contenido JSON resulta corrupto (por ejemplo, `"{"` o un objeto `{}` en lugar de un array), una comprobacion ingenua interpretaria que existen `0` usuarios y que, por tanto, **todos** los vendedores son inexistentes, vaciando por completo el catalogo del marketplace.

Para evitar ese fallo catastrofico, `leerUsuariosLegibles()` (`app.js`, lineas 89–111) devuelve un objeto de estado `{ legibles, usuarios }`:
- Solo cuando `marketplace_usuarios` existe en `localStorage`, es JSON valido y su raiz es un `Array`, devuelve `legibles: true`.
- En cualquier otro caso, devuelve `{ legibles: false, usuarios: [] }` y emite **un unico aviso** `console.warn` por carga de pagina (controlado por el centinela `avisoUsuariosIlegiblesEmitido`).
- Cuando `legibles === false`:
  - `esProductoVisible` devuelve `true` para todo producto con `id` valido (ningun producto se oculta).
  - `construirInfoVendedor` devuelve `null` (las tarjetas y el modal se muestran limpios, sin nombre ni evaluacion de vendedor).
  - `vendedorInexistente` devuelve `false` (no se bloquean comentarios ni valoraciones por causa del vendedor).

---

## 6. Precision matematica en la evaluacion del vendedor y redondeo `half-up`

### 6.1. Media de medias exactas frente a doble redondeo (`C-1` y `RF-3` de Spec 004)
La evaluacion de un vendedor se define como la media aritmetica no ponderada de las medias de sus productos valorados. Si el sistema promediara las medias ya redondeadas a 1 decimal de cada producto, introduciria un error acumulado de doble redondeo.

Considérese el caso limite verificado en `tests/seller.test.js`:
- **Producto A** del vendedor: 4 valoraciones con notas `1`, `2`, `3` y `3`.
  - Media exacta del Producto A: `(1 + 2 + 3 + 3) / 4 = 2.25`.
  - Media mostrada en la tarjeta del Producto A (redondeo `half-up` a 1 decimal): **`2,3`**.
- **Producto B** del vendedor: 1 valoracion con nota `5`.
  - Media exacta del Producto B: `5.0`.
  - Media mostrada en la tarjeta del Producto B: **`5,0`**.

Si se promediaran las medias redondeadas (`2.3` y `5.0`), se obtendria `(2.3 + 5.0) / 2 = 3.65`, que al redondearse `half-up` a un decimal mostraria **`3,7 de 5 estrellas`** (incorrecto).

En cambio, `calcularEvaluacionVendedor` (`app.js`, lineas 914–953) toma `resumen.media` sin redondear de `calcularResumenValoraciones`:

```text
Media exacta del vendedor = (2.25 + 5.0) / 2 = 3.625
Redondeo half-up final a 1 decimal = 3,6 de 5 estrellas (correcto)
```

### 6.2. Correccion de imprecision binaria IEEE 754 en `redondearMediaHalfUp`
En aritmetica de coma flotante binaria de doble precision (IEEE 754), ciertos numeros decimales terminados en `.X5` se representan con una fraccion ligeramente inferior al valor exacto, lo que haria que `Math.round(media * 10) / 10` redondeara hacia abajo en lugar de aplicar `half-up`. Por ello, `redondearMediaHalfUp` (`app.js`, lineas 884–890) suma `Number.EPSILON` antes de multiplicar por 10:

```javascript
function redondearMediaHalfUp(media) {
  if (typeof media !== "number" || !Number.isFinite(media)) {
    return null;
  }

  return Math.round((media + Number.EPSILON) * 10) / 10;
}
```

De este modo, `4.25` se redondea siempre a `4.3` (`"4,3"`), mientras que `4.24` se redondea a `4.2` (`"4,2"`), y `toFixed(1).replace(".", ",")` garantiza que los enteros exactos conserven siempre su decimal (`5` -> `"5,0"`).

---

## 7. Conteo por puntos de codigo Unicode (`Array.from`) y prevencion de XSS

### 7.1. Puntos de codigo Unicode frente a unidades de codigo UTF-16
En JavaScript, `String.prototype.length` y el atributo HTML `maxlength="500"` cuentan unidades de codigo UTF-16 (de 16 bits). Los caracteres situados fuera del Plano Multilingue Basico (BMP, `U+10000` a `U+10FFFF`), como simbolos matematicos o ideogramas y pictogramas Unicode (representados mediante pares sustitutos `\uD83D\uDE00`), ocupan **2 unidades UTF-16** (`"\u{1F600}".length === 2`), aunque para el usuario constituyen **1 solo caracter**.

Si el limite de 500 caracteres en comentarios de producto, mensajes de chat y comentarios de valoracion se validara con `.length > 500`, una cadena con 500 caracteres fuera del BMP tendria `.length === 1000` y seria rechazada erroneamente a la mitad del limite especificado.

Por ello, todas las funciones de validacion y contadores en vivo del sistema (`validateCommentText` en la linea 197, `normalizarComentarioValoracion` en la linea 415 y los contadores de `pedidos.js` en las lineas 578 y 857) utilizan `Array.from(value).length`, que itera sobre el iterador Unicode de la cadena contando **puntos de codigo reales**:

```javascript
if (Array.from(value).length > 500) {
  return { ok: false, reason: "too_long" };
}
```

### 7.2. Prevencion estructural de Cross-Site Scripting (XSS)
Dado que los nombres de usuario, nombres de producto, comentarios, respuestas, mensajes de chat y comentarios de valoracion provienen de entradas de usuario almacenadas en `localStorage`, cualquier uso de `innerHTML` permitiria inyectar etiquetas `<script>`, `<img onerror=...>` o formato HTML arbitrario (como un vendedor llamado `"<b>Luis</b>"`).

El sistema neutraliza este vector por diseno:
1. Todos los nodos que contienen datos dinamicos se crean exclusivamente con `document.createElement(...)` y se pueblan asignando la propiedad **`elemento.textContent = valor`**.
2. `innerHTML = ""` solo se emplea con cadena literal vacia para limpiar contenedores antes de insertar nodos creados con `createElement` (o `replaceChildren()`).
3. La suite `tests/seller.test.js` y `tests/ratings.test.js` verifican explicitamente que cadenas como `"<b>Luis</b>"` o `"<script>alert(1)</script>"` se conservan y renderizan literalmente como texto plano sin interpretarse como nodos HTML.

---

## 8. Accesibilidad sin duplicacion de lectura en lectores de pantalla

### 8.1. El problema de la lectura fragmentada o duplicada
En las tarjetas y en el modal de producto, la informacion visual se presenta de forma compacta en varias lineas o con simbolos tipograficos:
- En la media del producto: `"4,5 de 5 estrellas · 12 valoraciones"`.
- En el bloque del vendedor: una linea `"Vendedor: Lucía Martín"` y otra linea `"Evaluación del vendedor: 4,3 de 5 estrellas (2 productos valorados)"`.
- En el contador de la barra de navegacion: un circulo con el numero `"3"`.
- En las valoraciones del hilo y del formulario: secuencias de simbolos de estrella rellena y vacia.

Si un lector de pantalla (NVDA, VoiceOver, Orca) leyera directamente los nodos visuales y ademas se anadiera un `aria-label`, o si leyera los glifos decorativos de estrella caracter por caracter, el usuario escucharia anuncios redundantes o confusos.

### 8.2. Patron `aria-hidden="true"` + `.solo-lector`
El sistema aplica de forma uniforme en `agregarTextoValoracionAccesible`, `crearBloqueVendedor`, `actualizarContadorValoraciones`, `buildValoracion` y `createRatingForm` un patron de doble canal desacoplado:

```javascript
// Ejemplo en crearBloqueVendedor (app.js, lineas 2796-2825):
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
```

1. **Canal visual (`aria-hidden="true"`):** las lineas visuales maquetadas para lectura en pantalla y las tiras de estrellas decorativas se marcan con `aria-hidden="true"`, ocultandolas por completo del arbol de accesibilidad.
2. **Canal para tecnologia de asistencia (`.solo-lector`):** un unico `<span>` posicionado fuera del flujo visual mediante recorte CSS (`clip: rect(0 0 0 0); clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden`) expone una frase gramaticalmente completa, puntuada y adaptada a singular o plural:
   - Con un solo producto valorado: `"Vendedor: Lucía Martín, evaluación 4,3 de 5 estrellas (1 producto valorado)"`.
   - Con varios productos valorados: `"Vendedor: Lucía Martín, evaluación 4,3 de 5 estrellas (2 productos valorados)"`.
   - Sin productos valorados: `"Vendedor: Lucía Martín"`.
   - En el contador de navegacion: `"1 pedido pendiente de valorar"` o `"3 pedidos pendientes de valorar"`.
   - En la media del producto: `"Media: 4,5 de 5 estrellas. 12 valoraciones."`.
