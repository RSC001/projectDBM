const CLAVES = {
  usuarios: "marketplace_usuarios",
  sesion: "marketplace_sesion",
  productos: "marketplace_productos",
  pedidos: "marketplace_pedidos",
  mensajes: "marketplace_mensajes",
  valoraciones: "marketplace_valoraciones"
};

const CATEGORIAS = [
  "Libros",
  "Apuntes",
  "Tecnología",
  "Ropa",
  "Hogar",
  "Deportes",
  "Otros"
];

function leer(clave, valorPorDefecto) {
  try {
    const valor = localStorage.getItem(clave);
    return valor ? JSON.parse(valor) : valorPorDefecto;
  } catch (error) {
    return valorPorDefecto;
  }
}

function guardar(clave, valor) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
    return true;
  } catch (error) {
    return false;
  }
}

function obtenerUsuarios() {
  const usuarios = leer(CLAVES.usuarios, []);
  return Array.isArray(usuarios) ? usuarios : [];
}

function guardarUsuarios(usuarios) {
  return guardar(CLAVES.usuarios, usuarios);
}

function obtenerSesion() {
  const sesion = leer(CLAVES.sesion, null);

  if (!sesion || !sesion.id || !sesion.correo || !sesion.nombre) {
    return null;
  }

  return sesion;
}

function guardarSesion(usuario) {
  return guardar(CLAVES.sesion, {
    id: usuario.id,
    correo: usuario.correo,
    nombre: usuario.nombre
  });
}

function cerrarSesion() {
  try {
    localStorage.removeItem(CLAVES.sesion);
  } catch (error) {
    return;
  }

  window.location.href = "inicioSesion.html";
}

function obtenerProductos() {
  const productos = leer(CLAVES.productos, []);
  return Array.isArray(productos) ? productos : [];
}

function guardarProductos(productos) {
  return guardar(CLAVES.productos, productos);
}

// Visibilidad de productos (spec 004, D-9). Solo lectura: no escribe.
let avisoUsuariosIlegiblesEmitido = false;

// Devuelve { legibles, usuarios }. legibles es true solo si
// marketplace_usuarios existe, es JSON válido y es un array.
function leerUsuariosLegibles() {
  let valor = null;

  try {
    valor = JSON.parse(localStorage.getItem(CLAVES.usuarios));
  } catch (error) {
    valor = null;
  }

  if (Array.isArray(valor)) {
    return {
      legibles: true,
      usuarios: valor.filter((usuario) => usuario && typeof usuario === "object")
    };
  }

  if (!avisoUsuariosIlegiblesEmitido) {
    avisoUsuariosIlegiblesEmitido = true;
    console.warn("Marketplace: no se pueden leer los usuarios; los productos se muestran sin nombre de vendedor ni evaluación.");
  }

  return { legibles: false, usuarios: [] };
}

function buscarUsuarioVendedor(usuarios, vendedorId) {
  if (!isNonEmptyString(vendedorId) || !Array.isArray(usuarios)) {
    return null;
  }

  return usuarios.find((usuario) => (
    usuario &&
    typeof usuario === "object" &&
    isNonEmptyString(usuario.id) &&
    usuario.id === vendedorId
  )) || null;
}

// Nombre según la spec 004 (SP-7): vendedorNombre válido, si no el nombre
// actual del usuario, si no null. Con usuarios ilegibles, siempre null.
function resolverNombreVendedor(producto, lectura) {
  if (!lectura || !lectura.legibles || !producto || typeof producto !== "object") {
    return null;
  }

  if (isNonEmptyString(producto.vendedorNombre)) {
    return producto.vendedorNombre;
  }

  const usuario = buscarUsuarioVendedor(lectura.usuarios, producto.vendedorId);

  return usuario && isNonEmptyString(usuario.nombre) ? usuario.nombre : null;
}

// Con usuarios legibles, un producto es visible si su vendedor existe.
// Con usuarios ilegibles, todo producto con id es visible (D-9).
function esProductoVisible(producto, lectura) {
  if (!producto || typeof producto !== "object" || !isNonEmptyString(producto.id)) {
    return false;
  }

  if (!lectura || !lectura.legibles) {
    return true;
  }

  return buscarUsuarioVendedor(lectura.usuarios, producto.vendedorId) !== null;
}

// Devuelve un array nuevo con los visibles, en el mismo orden. No muta la entrada.
function filtrarProductosVisibles(productos, lectura) {
  if (!Array.isArray(productos)) {
    return [];
  }

  return productos.filter((producto) => esProductoVisible(producto, lectura));
}

function obtenerProductosVisibles() {
  return filtrarProductosVisibles(obtenerProductos(), leerUsuariosLegibles());
}

function protegerPagina() {
  const pagina = document.documentElement.dataset.pagina;
  const paginasProtegidas = ["index", "busqueda", "registroProducto", "pedidos"];

  if (paginasProtegidas.includes(pagina) && !obtenerSesion()) {
    window.location.replace("inicioSesion.html");
  }
}

function esCorreoValido(correo) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
}

function crearId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim() !== "";
}

function validateCommentText(text) {
  const value = String(text == null ? "" : text).trim();

  if (!value) {
    return { ok: false, reason: "empty" };
  }

  if (Array.from(value).length > 500) {
    return { ok: false, reason: "too_long" };
  }

  return { ok: true, value: value };
}

function isValidStoredComment(comment) {
  if (!comment || typeof comment !== "object" || Array.isArray(comment)) {
    return false;
  }

  if (
    Object.prototype.hasOwnProperty.call(comment, "correo") ||
    Object.prototype.hasOwnProperty.call(comment, "contrasena")
  ) {
    return false;
  }

  if (
    !isNonEmptyString(comment.id) ||
    !isNonEmptyString(comment.authorId) ||
    !isNonEmptyString(comment.authorName)
  ) {
    return false;
  }

  if (comment.parentId !== null && !isNonEmptyString(comment.parentId)) {
    return false;
  }

  if (typeof comment.text !== "string" || !validateCommentText(comment.text).ok) {
    return false;
  }

  return typeof comment.createdAt === "string" &&
    !Number.isNaN(Date.parse(comment.createdAt));
}

function sortComments(comments) {
  const list = Array.isArray(comments) ? comments.slice() : [];

  return list.sort((first, second) => {
    const firstDate = first && typeof first.createdAt === "string" ? first.createdAt : "";
    const secondDate = second && typeof second.createdAt === "string" ? second.createdAt : "";

    if (firstDate < secondDate) {
      return -1;
    }

    if (firstDate > secondDate) {
      return 1;
    }

    const firstId = first && typeof first.id === "string" ? first.id : "";
    const secondId = second && typeof second.id === "string" ? second.id : "";

    if (firstId < secondId) {
      return -1;
    }

    if (firstId > secondId) {
      return 1;
    }

    return 0;
  });
}

function buildCommentMap(comments) {
  const validComments = (Array.isArray(comments) ? comments : []).filter(isValidStoredComment);
  const rootsById = new Map();

  sortComments(validComments.filter((comment) => comment.parentId === null))
    .forEach((comment) => {
      if (!rootsById.has(comment.id)) {
        rootsById.set(comment.id, {
          comment: comment,
          replies: []
        });
      }
    });

  validComments.forEach((comment) => {
    if (comment.parentId === null) {
      return;
    }

    const root = rootsById.get(comment.parentId);

    if (root) {
      root.replies.push(comment);
    }
  });

  const roots = Array.from(rootsById.values());

  roots.forEach((root) => {
    root.replies = sortComments(root.replies);
  });

  return roots;
}

function obtenerTituloHilo(recuentoComentarios, recuentoValoraciones) {
  const comentarios = Number.isInteger(recuentoComentarios) && recuentoComentarios > 0
    ? recuentoComentarios
    : 0;
  const valoraciones = Number.isInteger(recuentoValoraciones) && recuentoValoraciones > 0
    ? recuentoValoraciones
    : 0;

  if (comentarios === 0 && valoraciones === 0) {
    return "Comentarios y valoraciones";
  }

  if (comentarios > 0 && valoraciones > 0) {
    return "Comentarios y valoraciones";
  }

  return valoraciones > 0 ? "Valoraciones" : "Comentarios";
}

function marcaTemporalHilo(fecha) {
  const marca = Date.parse(fecha);

  return Number.isNaN(marca) ? 0 : marca;
}

function idEntradaHilo(entrada) {
  return entrada.tipo === "comentario" ? entrada.comment.id : entrada.valoracion.id;
}

function fechaEntradaHilo(entrada) {
  return entrada.tipo === "comentario" ? entrada.comment.createdAt : entrada.valoracion.fecha;
}

// Más reciente primero; en empate de fecha, id ascendente como texto.
function compararRaicesHilo(primera, segunda) {
  const diferencia = marcaTemporalHilo(fechaEntradaHilo(segunda)) -
    marcaTemporalHilo(fechaEntradaHilo(primera));

  if (diferencia !== 0) {
    return diferencia;
  }

  const primerId = idEntradaHilo(primera);
  const segundoId = idEntradaHilo(segunda);

  if (primerId < segundoId) {
    return -1;
  }

  return primerId > segundoId ? 1 : 0;
}

function construirHiloProducto(comentarios, valoraciones, productoId) {
  const raices = buildCommentMap(comentarios).map((entrada) => ({
    tipo: "comentario",
    comment: entrada.comment,
    replies: entrada.replies.slice()
  }));
  const delProducto = (Array.isArray(valoraciones) ? valoraciones : [])
    .filter((valoracion) => valoracion && valoracion.productoId === productoId);

  seleccionarValoracionesUnicas(delProducto).forEach((valoracion) => {
    raices.push({ tipo: "valoracion", valoracion: valoracion });
  });

  return raices.sort(compararRaicesHilo);
}

function obtenerHiloProducto(productoId) {
  const resultado = getProductComments(productoId);

  if (!resultado.ok) {
    return resultado;
  }

  const validas = obtenerValoracionesValidas();
  const raices = construirHiloProducto(resultado.comments, validas, productoId);
  const recuentoComentarios = raices.reduce((total, entrada) => (
    entrada.tipo === "comentario" ? total + 1 + entrada.replies.length : total
  ), 0);
  const recuentoValoraciones = raices.filter((entrada) => entrada.tipo === "valoracion").length;

  return {
    ok: true,
    product: resultado.product,
    raices: raices,
    titulo: obtenerTituloHilo(recuentoComentarios, recuentoValoraciones),
    resumen: calcularResumenValoraciones(validas, productoId)
  };
}

function validarEstrellas(valor) {
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < 1 || valor > 5) {
    return { ok: false, reason: "invalid_stars" };
  }

  return { ok: true, value: valor };
}

function normalizarComentarioValoracion(comentario) {
  if (comentario === null || comentario === undefined) {
    return { ok: true, value: null };
  }

  if (typeof comentario !== "string") {
    return { ok: false, reason: "invalid_comment" };
  }

  const value = comentario.trim();

  if (!value) {
    return { ok: true, value: null };
  }

  if (Array.from(value).length > 500) {
    return { ok: false, reason: "too_long" };
  }

  return { ok: true, value: value };
}

function crearValoracion(campos) {
  const datos = campos && typeof campos === "object" ? campos : {};
  const comentario = normalizarComentarioValoracion(datos.comentario);
  const valoracion = {
    id: datos.id,
    pedidoId: datos.pedidoId,
    productoId: datos.productoId,
    compradorId: datos.compradorId,
    estrellas: datos.estrellas,
    fecha: datos.fecha
  };

  if (comentario.ok && comentario.value !== null) {
    valoracion.comentario = comentario.value;
  }

  return valoracion;
}

function esValoracionAlmacenadaValida(valoracion) {
  if (!valoracion || typeof valoracion !== "object" || Array.isArray(valoracion)) {
    return false;
  }

  const clavesPrivadas = ["correo", "contrasena", "email", "password", "compradorNombre"];

  if (clavesPrivadas.some((clave) => Object.prototype.hasOwnProperty.call(valoracion, clave))) {
    return false;
  }

  if (
    !isNonEmptyString(valoracion.id) ||
    !isNonEmptyString(valoracion.pedidoId) ||
    !isNonEmptyString(valoracion.productoId) ||
    !isNonEmptyString(valoracion.compradorId)
  ) {
    return false;
  }

  if (!validarEstrellas(valoracion.estrellas).ok) {
    return false;
  }

  if (!normalizarComentarioValoracion(valoracion.comentario).ok) {
    return false;
  }

  return typeof valoracion.fecha === "string" &&
    !Number.isNaN(Date.parse(valoracion.fecha));
}

function seleccionarValoracionesUnicas(valoraciones) {
  const lista = (Array.isArray(valoraciones) ? valoraciones : [])
    .filter(esValoracionAlmacenadaValida);
  const porPedido = new Map();

  lista.forEach((valoracion) => {
    const actual = porPedido.get(valoracion.pedidoId);

    if (!actual) {
      porPedido.set(valoracion.pedidoId, valoracion);
      return;
    }

    const fechaActual = Date.parse(actual.fecha);
    const fechaCandidata = Date.parse(valoracion.fecha);

    if (
      fechaCandidata < fechaActual ||
      (fechaCandidata === fechaActual && valoracion.id < actual.id)
    ) {
      porPedido.set(valoracion.pedidoId, valoracion);
    }
  });

  return Array.from(porPedido.values());
}

function resolverValoracionesValidas(valoraciones, pedidos, productos, usuarios) {
  const listaValoraciones = Array.isArray(valoraciones) ? valoraciones : [];
  const listaPedidos = Array.isArray(pedidos) ? pedidos : [];
  const listaProductos = Array.isArray(productos) ? productos : [];
  const listaUsuarios = Array.isArray(usuarios) ? usuarios : [];
  const usuariosPorId = new Set(
    listaUsuarios
      .filter((usuario) => usuario && isNonEmptyString(usuario.id))
      .map((usuario) => usuario.id)
  );
  const pedidosPorId = new Map();

  listaPedidos.forEach((pedido) => {
    if (isValidStoredOrder(pedido) && !pedidosPorId.has(pedido.id)) {
      pedidosPorId.set(pedido.id, pedido);
    }
  });

  const validasGlobalmente = listaValoraciones.filter((valoracion) => {
    if (!esValoracionAlmacenadaValida(valoracion)) {
      return false;
    }

    const pedido = pedidosPorId.get(valoracion.pedidoId);

    if (!pedido || pedido.status !== "Entregado") {
      return false;
    }

    if (valoracion.productoId !== pedido.product.id) {
      return false;
    }

    if (valoracion.compradorId !== pedido.buyerId) {
      return false;
    }

    if (!usuariosPorId.has(pedido.buyerId) || !usuariosPorId.has(pedido.sellerId)) {
      return false;
    }

    const producto = listaProductos.find((item) => (
      item &&
      item.id === valoracion.productoId &&
      item.vendedorId === pedido.sellerId
    ));

    return Boolean(producto);
  });

  return seleccionarValoracionesUnicas(validasGlobalmente);
}

// Spec 004, D-10: solo con usuarios legibles se puede afirmar que el vendedor
// del pedido ya no existe. Con usuarios ilegibles no se bloquea por vendedor.
function vendedorInexistente(pedido, lectura) {
  return Boolean(
    lectura &&
    lectura.legibles === true &&
    !buscarUsuarioVendedor(lectura.usuarios, pedido.sellerId)
  );
}

function puedeValorarPedido(pedido, producto, sesion, valoracionesValidas, lectura) {
  if (!sesion || !isNonEmptyString(sesion.id)) {
    return { ok: false, reason: "no_session" };
  }

  if (!pedido) {
    return { ok: false, reason: "order_not_found" };
  }

  if (!isValidStoredOrder(pedido)) {
    return { ok: false, reason: "invalid_order" };
  }

  if (pedido.buyerId !== sesion.id) {
    return { ok: false, reason: "forbidden" };
  }

  if (pedido.status !== "Entregado") {
    return { ok: false, reason: "invalid_state" };
  }

  if (
    !producto ||
    typeof producto !== "object" ||
    Array.isArray(producto) ||
    producto.id !== pedido.product.id ||
    producto.vendedorId !== pedido.sellerId
  ) {
    return { ok: false, reason: "product_not_found" };
  }

  if (vendedorInexistente(pedido, lectura)) {
    return { ok: false, reason: "seller_not_found" };
  }

  const yaValorada = (Array.isArray(valoracionesValidas) ? valoracionesValidas : [])
    .some((valoracion) => valoracion && valoracion.pedidoId === pedido.id);

  if (yaValorada) {
    return { ok: false, reason: "already_rated" };
  }

  return { ok: true };
}

function obtenerEstadoValoracionPedido(pedido, producto, sesion, valoracionesValidas, lectura) {
  if (!pedido || !isValidStoredOrder(pedido)) {
    return "no_valorable";
  }

  if (!sesion || !isNonEmptyString(sesion.id) || sesion.id !== pedido.buyerId) {
    return "no_comprador";
  }

  if (pedido.status === "Pendiente") {
    return "pendiente";
  }

  if (pedido.status === "Cancelado") {
    return "cancelado";
  }

  const productoActual = producto &&
    typeof producto === "object" &&
    !Array.isArray(producto)
    ? producto
    : null;

  if (
    !productoActual ||
    productoActual.id !== pedido.product.id ||
    productoActual.vendedorId !== pedido.sellerId
  ) {
    return "producto_eliminado";
  }

  if (vendedorInexistente(pedido, lectura)) {
    return "vendedor_inexistente";
  }

  const valorada = (Array.isArray(valoracionesValidas) ? valoracionesValidas : [])
    .some((valoracion) => valoracion && valoracion.pedidoId === pedido.id);

  return valorada ? "valorada" : "sin_valorar";
}

function obtenerValoracionesCrudas() {
  const valoraciones = leer(CLAVES.valoraciones, []);
  return Array.isArray(valoraciones) ? valoraciones : [];
}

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

function guardarValoraciones(valoraciones) {
  if (!Array.isArray(valoraciones)) {
    return { ok: false, reason: "save_failed" };
  }

  try {
    localStorage.setItem(CLAVES.valoraciones, JSON.stringify(valoraciones));
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: esErrorDeCuotaLlena(error) ? "storage_full" : "save_failed"
    };
  }
}

function obtenerValoracionesValidas() {
  return resolverValoracionesValidas(
    obtenerValoracionesCrudas(),
    obtenerPedidosCrudos(),
    obtenerProductos(),
    obtenerUsuarios()
  );
}

function obtenerValoracionDePedido(pedidoId, valoracionesValidas) {
  if (!isNonEmptyString(pedidoId)) {
    return null;
  }

  const lista = Array.isArray(valoracionesValidas)
    ? valoracionesValidas
    : obtenerValoracionesValidas();
  const coincidentes = seleccionarValoracionesUnicas(
    lista.filter((valoracion) => valoracion && valoracion.pedidoId === pedidoId)
  );

  return coincidentes.length > 0 ? coincidentes[0] : null;
}

function buscarPedidoCrudoPorId(pedidos, pedidoId) {
  return (Array.isArray(pedidos) ? pedidos : []).find((pedido) => (
    pedido &&
    typeof pedido === "object" &&
    !Array.isArray(pedido) &&
    pedido.id === pedidoId
  )) || null;
}

function buscarProductoActualDePedido(productos, pedido) {
  return (Array.isArray(productos) ? productos : []).find((producto) => (
    producto &&
    typeof producto === "object" &&
    !Array.isArray(producto) &&
    producto.id === pedido.product.id &&
    producto.vendedorId === pedido.sellerId
  )) || null;
}

function validarEnvioValoracion(
  pedidoId,
  sesion,
  pedidos,
  productos,
  lectura,
  valoracionesCrudas
) {
  const pedido = buscarPedidoCrudoPorId(pedidos, pedidoId);

  if (!pedido) {
    return { ok: false, reason: "order_not_found" };
  }

  if (!isValidStoredOrder(pedido)) {
    return { ok: false, reason: "invalid_order" };
  }

  if (pedido.buyerId !== sesion.id) {
    return { ok: false, reason: "forbidden" };
  }

  if (pedido.status !== "Entregado") {
    return { ok: false, reason: "invalid_state" };
  }

  const producto = buscarProductoActualDePedido(productos, pedido);

  if (!producto) {
    return { ok: false, reason: "product_not_found" };
  }

  if (vendedorInexistente(pedido, lectura)) {
    return { ok: false, reason: "seller_not_found" };
  }

  const valoracionesValidas = resolverValoracionesValidas(
    valoracionesCrudas,
    pedidos,
    productos,
    lectura ? lectura.usuarios : []
  );

  if (obtenerValoracionDePedido(pedido.id, valoracionesValidas)) {
    return { ok: false, reason: "already_rated" };
  }

  return { ok: true, pedido: pedido, producto: producto };
}

function enviarValoracion(pedidoId, estrellas, comentario, sesion, opciones) {
  const activeSession = getActiveOperationSession(sesion);

  if (!activeSession) {
    return { ok: false, reason: "no_session" };
  }

  const estrellasValidadas = validarEstrellas(estrellas);

  if (!estrellasValidadas.ok) {
    return { ok: false, reason: "invalid_stars" };
  }

  const comentarioValidado = normalizarComentarioValoracion(comentario);

  if (!comentarioValidado.ok) {
    return { ok: false, reason: "invalid_comment" };
  }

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

  const sesionFinal = getActiveOperationSession(sesion);

  if (!sesionFinal) {
    return { ok: false, reason: "no_session" };
  }

  const pedidosFinales = obtenerPedidosCrudos();
  const productosFinales = obtenerProductos();
  const lecturaFinal = leerUsuariosLegibles();
  const crudasFinales = obtenerValoracionesCrudas();
  const segundaValidacion = validarEnvioValoracion(
    pedidoId,
    sesionFinal,
    pedidosFinales,
    productosFinales,
    lecturaFinal,
    crudasFinales
  );

  if (!segundaValidacion.ok) {
    return segundaValidacion;
  }

  const valoracion = crearValoracion({
    id: opciones && isNonEmptyString(opciones.id) ? opciones.id : crearId(),
    pedidoId: segundaValidacion.pedido.id,
    productoId: segundaValidacion.pedido.product.id,
    compradorId: sesionFinal.id,
    estrellas: estrellasValidadas.value,
    comentario: comentarioValidado.value,
    fecha: resolvePurchaseDate(opciones)
  });
  const guardado = guardarValoraciones(crudasFinales.concat([valoracion]));

  if (!guardado.ok) {
    return guardado;
  }

  return { ok: true, valoracion: valoracion };
}

function calcularResumenValoraciones(valoraciones, productoId) {
  const resumenVacio = {
    hay: false,
    media: null,
    recuento: 0,
    desglose: null
  };

  if (!isNonEmptyString(productoId)) {
    return resumenVacio;
  }

  const delProducto = (Array.isArray(valoraciones) ? valoraciones : [])
    .filter((valoracion) => valoracion && valoracion.productoId === productoId);
  const validas = seleccionarValoracionesUnicas(delProducto);

  if (validas.length === 0) {
    return resumenVacio;
  }

  const desglose = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  let suma = 0;

  validas.forEach((valoracion) => {
    suma += valoracion.estrellas;
    desglose[valoracion.estrellas] += 1;
  });

  return {
    hay: true,
    media: suma / validas.length,
    recuento: validas.length,
    desglose: desglose
  };
}

function redondearMediaHalfUp(media) {
  if (typeof media !== "number" || !Number.isFinite(media)) {
    return null;
  }

  return Math.round((media + Number.EPSILON) * 10) / 10;
}

function formatearMedia(media) {
  const redondeada = redondearMediaHalfUp(media);

  if (redondeada === null) {
    return null;
  }

  return redondeada.toFixed(1).replace(".", ",");
}

function formatearRecuentoValoraciones(recuento) {
  if (!Number.isInteger(recuento) || recuento < 0) {
    return null;
  }

  return recuento === 1 ? "1 valoración" : `${recuento} valoraciones`;
}

// Evaluación del vendedor (spec 004, T2). Solo cálculo: no escribe.
// `valoraciones` debe ser la lista de obtenerValoracionesValidas().
// Media aritmética de las medias exactas por producto, sin redondear y sin
// ponderar. Cada producto cuenta una vez; sin valoraciones válidas no cuenta.
function calcularEvaluacionVendedor(productos, valoraciones, vendedorId) {
  const sinEvaluacion = { hay: false, media: null, productosValorados: 0 };

  if (!isNonEmptyString(vendedorId)) {
    return sinEvaluacion;
  }

  const vistos = new Set();
  const medias = [];

  (Array.isArray(productos) ? productos : []).forEach((producto) => {
    if (!producto || typeof producto !== "object" || !isNonEmptyString(producto.id)) {
      return;
    }

    if (producto.vendedorId !== vendedorId || vistos.has(producto.id)) {
      return;
    }

    vistos.add(producto.id);

    const resumen = calcularResumenValoraciones(valoraciones, producto.id);

    if (resumen.hay) {
      medias.push(resumen.media);
    }
  });

  if (medias.length === 0) {
    return sinEvaluacion;
  }

  const suma = medias.reduce((total, media) => total + media, 0);

  return {
    hay: true,
    media: suma / medias.length,
    productosValorados: medias.length
  };
}

// "4,3 de 5 estrellas" o null si no hay evaluación. Redondea solo aquí.
function formatearEvaluacionVendedor(evaluacion) {
  if (!evaluacion || evaluacion.hay !== true) {
    return null;
  }

  const media = formatearMedia(evaluacion.media);

  return media === null ? null : `${media} de 5 estrellas`;
}

// "1 producto valorado" / "N productos valorados", o null si no es entero positivo.
function formatearTextoProductosValorados(cantidad) {
  if (!Number.isInteger(cantidad) || cantidad < 1) {
    return null;
  }

  return cantidad === 1 ? "1 producto valorado" : `${cantidad} productos valorados`;
}

// Contexto de vendedores (spec 004, T4): se lee una vez por render y se pasa
// a cada tarjeta. Solo lectura. Con usuarios ilegibles no hay valoraciones
// válidas (D-9, R-2).
function obtenerContextoVendedores() {
  const lectura = leerUsuariosLegibles();

  return {
    productos: obtenerProductos(),
    lectura: lectura,
    valoraciones: lectura.legibles ? obtenerValoracionesValidas() : []
  };
}

// Información visible y accesible del vendedor de un producto (spec 004, T4).
// Devuelve { nombreVisible, evaluacionVisible, textoAccesible } o null si no hay
// nada que mostrar o si los usuarios no son legibles (D-9).
function construirInfoVendedor(producto, contexto) {
  if (
    !producto ||
    typeof producto !== "object" ||
    !isNonEmptyString(producto.id) ||
    !isNonEmptyString(producto.vendedorId) ||
    !contexto ||
    !contexto.lectura
  ) {
    return null;
  }

  if (contexto.lectura.legibles !== true) {
    return null;
  }

  const nombre = resolverNombreVendedor(producto, contexto.lectura);
  const evaluacion = calcularEvaluacionVendedor(
    contexto.productos,
    contexto.valoraciones,
    producto.vendedorId
  );
  const notaTexto = formatearEvaluacionVendedor(evaluacion);

  if (nombre === null && notaTexto === null) {
    return null;
  }

  const cantidadTexto = notaTexto === null
    ? null
    : formatearTextoProductosValorados(evaluacion.productosValorados);
  const evaluacionTexto = notaTexto === null
    ? null
    : `${notaTexto} (${cantidadTexto})`;

  let textoAccesible;

  if (nombre !== null && evaluacionTexto !== null) {
    textoAccesible = `Vendedor: ${nombre}, evaluación ${evaluacionTexto}`;
  } else if (nombre !== null) {
    textoAccesible = `Vendedor: ${nombre}`;
  } else {
    textoAccesible = `Evaluación del vendedor: ${evaluacionTexto}`;
  }

  return {
    nombreVisible: nombre !== null ? `Vendedor: ${nombre}` : null,
    evaluacionVisible: evaluacionTexto !== null ? `Evaluación del vendedor: ${evaluacionTexto}` : null,
    textoAccesible: textoAccesible
  };
}

function formatearResumenValoraciones(resumen) {
  if (!resumen || resumen.hay !== true) {
    return null;
  }

  const media = formatearMedia(resumen.media);
  const recuento = formatearRecuentoValoraciones(resumen.recuento);

  if (media === null || recuento === null) {
    return null;
  }

  return `${media} de 5 estrellas · ${recuento}`;
}

function textoAccesibleValoraciones(resumen) {
  if (!resumen || resumen.hay !== true) {
    return null;
  }

  const media = formatearMedia(resumen.media);
  const recuento = formatearRecuentoValoraciones(resumen.recuento);

  if (media === null || recuento === null) {
    return null;
  }

  return `Media: ${media} de 5 estrellas. ${recuento}.`;
}

function formatearDesgloseValoraciones(desglose) {
  if (!desglose || typeof desglose !== "object" || Array.isArray(desglose)) {
    return null;
  }

  return [5, 4, 3, 2, 1].map((estrellas) => {
    const cantidad = Number.isInteger(desglose[estrellas]) && desglose[estrellas] >= 0
      ? desglose[estrellas]
      : 0;
    const etiqueta = estrellas === 1 ? "1 estrella" : `${estrellas} estrellas`;

    return `${etiqueta}: ${formatearRecuentoValoraciones(cantidad)}`;
  });
}

function formatearEtiquetaEstrellas(estrellas) {
  const validacion = validarEstrellas(estrellas);

  if (!validacion.ok) {
    return null;
  }

  return `${validacion.value} de 5 estrellas`;
}

function formatearTextoContadorValoraciones(cantidad) {
  const total = Number.isInteger(cantidad) && cantidad > 0 ? cantidad : 0;

  return total === 1
    ? "1 pedido pendiente de valorar"
    : total + " pedidos pendientes de valorar";
}

function esPedidoPendienteDeValorar(pedido, productos, valoraciones, sesion) {
  if (!sesion || !isNonEmptyString(sesion.id)) {
    return false;
  }

  if (!pedido || !isValidStoredOrder(pedido) || pedido.buyerId !== sesion.id) {
    return false;
  }

  if (pedido.status !== "Entregado") {
    return false;
  }

  if (!buscarProductoActualDePedido(productos, pedido)) {
    return false;
  }

  return !(Array.isArray(valoraciones) ? valoraciones : []).some((valoracion) => (
    valoracion && valoracion.pedidoId === pedido.id
  ));
}

function contarPendientesValoracion(pedidos, productos, valoraciones, sesion) {
  return (Array.isArray(pedidos) ? pedidos : []).filter((pedido) => (
    esPedidoPendienteDeValorar(pedido, productos, valoraciones, sesion)
  )).length;
}

function actualizarContadorValoraciones() {
  const sesion = obtenerSesion();
  const total = sesion
    ? contarPendientesValoracion(
      obtenerPedidosComprador(sesion),
      obtenerProductos(),
      obtenerValoracionesValidas(),
      sesion
    )
    : 0;

  const enlace = typeof document.querySelector === "function"
    ? document.querySelector('a[href="pedidos.html"]')
    : null;

  if (!enlace) {
    return total;
  }

  const existente = typeof enlace.querySelector === "function"
    ? enlace.querySelector(".nav-contador-valoraciones")
    : null;

  if (total <= 0) {
    if (existente && typeof existente.remove === "function") {
      existente.remove();
    }

    return total;
  }

  const contenedor = existente || document.createElement("span");
  contenedor.className = "nav-contador-valoraciones";
  contenedor.textContent = "";

  const numero = document.createElement("span");
  numero.className = "nav-contador-valoraciones-numero";
  numero.setAttribute("aria-hidden", "true");
  numero.textContent = String(total);

  const texto = document.createElement("span");
  texto.className = "solo-lector";
  texto.textContent = formatearTextoContadorValoraciones(total);

  contenedor.append(numero, texto);

  if (!existente && typeof enlace.appendChild === "function") {
    enlace.appendChild(contenedor);
  }

  return total;
}

function isSeller(product, session) {
  return Boolean(
    product &&
    session &&
    isNonEmptyString(product.vendedorId) &&
    isNonEmptyString(session.id) &&
    product.vendedorId === session.id
  );
}

function canEditComment(comment, session) {
  return Boolean(
    comment &&
    session &&
    isNonEmptyString(comment.authorId) &&
    isNonEmptyString(session.id) &&
    comment.authorId === session.id
  );
}

function canDeleteComment(comment, product, session) {
  return Boolean(
    comment &&
    session &&
    (canEditComment(comment, session) || isSeller(product, session))
  );
}

function createComment(fields) {
  const data = fields || {};

  return {
    id: data.id,
    parentId: data.parentId == null ? null : data.parentId,
    authorId: data.authorId,
    authorName: data.authorName,
    text: data.text,
    createdAt: data.createdAt
  };
}

function addCommentToProduct(product, comment) {
  if (!product || typeof product !== "object" || Array.isArray(product)) {
    return { ok: false, reason: "invalid_product" };
  }

  if (!isValidStoredComment(comment)) {
    return { ok: false, reason: "invalid_comment" };
  }

  const comments = Array.isArray(product.comments) ? product.comments : [];

  if (comments.some((item) => item && item.id === comment.id)) {
    return { ok: false, reason: "duplicate_id" };
  }

  if (comment.parentId !== null) {
    const parent = comments.find((item) => item && item.id === comment.parentId);

    if (!parent || !isValidStoredComment(parent)) {
      return { ok: false, reason: "parent_not_found" };
    }

    if (parent.parentId !== null) {
      return { ok: false, reason: "reply_to_reply" };
    }
  }

  return {
    ok: true,
    product: Object.assign({}, product, {
      comments: comments.concat([comment])
    })
  };
}

function editCommentInProduct(product, commentId, session, text) {
  if (!product || typeof product !== "object" || Array.isArray(product)) {
    return { ok: false, reason: "invalid_product" };
  }

  const comments = Array.isArray(product.comments) ? product.comments : [];
  const index = comments.findIndex((comment) => comment && comment.id === commentId);

  if (index === -1) {
    return { ok: false, reason: "comment_not_found" };
  }

  if (!canEditComment(comments[index], session)) {
    return { ok: false, reason: "forbidden" };
  }

  const validation = validateCommentText(text);

  if (!validation.ok) {
    return { ok: false, reason: validation.reason };
  }

  const updatedComments = comments.map((comment, commentIndex) => {
    if (commentIndex !== index) {
      return comment;
    }

    return Object.assign({}, comment, { text: validation.value });
  });

  return {
    ok: true,
    product: Object.assign({}, product, { comments: updatedComments })
  };
}

function deleteCommentInProduct(product, commentId, session) {
  if (!product || typeof product !== "object" || Array.isArray(product)) {
    return { ok: false, reason: "invalid_product" };
  }

  const comments = Array.isArray(product.comments) ? product.comments : [];
  const comment = comments.find((item) => item && item.id === commentId);

  if (!comment) {
    return { ok: false, reason: "comment_not_found" };
  }

  if (!canDeleteComment(comment, product, session)) {
    return { ok: false, reason: "forbidden" };
  }

  const removedIds = new Set([commentId]);

  if (comment.parentId === null) {
    comments.forEach((item) => {
      if (item && item.parentId === commentId) {
        removedIds.add(item.id);
      }
    });
  }

  const remainingComments = comments.filter((item) => !removedIds.has(item && item.id));

  return {
    ok: true,
    product: Object.assign({}, product, { comments: remainingComments })
  };
}

function getActiveCommentSession(session) {
  const activeSession = obtenerSesion();

  if (!activeSession) {
    return null;
  }

  if (session && session.id && session.id !== activeSession.id) {
    return null;
  }

  return activeSession;
}

// Un producto oculto por vendedor inexistente no tiene comentarios visibles ni
// admite escrituras (spec 004, C-3 y D-11). Con usuarios ilegibles nunca se oculta (D-9).
function productoOcultoPorVendedor(producto) {
  return !esProductoVisible(producto, leerUsuariosLegibles());
}

function getProductComments(productId) {
  const products = obtenerProductos();
  const product = products.find((item) => item && item.id === productId);

  if (!product) {
    return { ok: false, reason: "product_not_found" };
  }

  if (productoOcultoPorVendedor(product)) {
    return { ok: false, reason: "seller_not_found" };
  }

  if (product.comments !== undefined && !Array.isArray(product.comments)) {
    return { ok: false, reason: "invalid_comments" };
  }

  return {
    ok: true,
    product: product,
    comments: Array.isArray(product.comments) ? product.comments : []
  };
}

function addProductComment(productId, text, parentId, session) {
  const activeSession = getActiveCommentSession(session);

  if (!activeSession) {
    return { ok: false, reason: "no_session" };
  }

  const products = obtenerProductos();
  const index = products.findIndex((item) => item && item.id === productId);

  if (index === -1) {
    return { ok: false, reason: "product_not_found" };
  }

  const product = products[index];

  if (productoOcultoPorVendedor(product)) {
    return { ok: false, reason: "seller_not_found" };
  }

  if (product.comments !== undefined && !Array.isArray(product.comments)) {
    return { ok: false, reason: "invalid_comments" };
  }

  const validation = validateCommentText(text);

  if (!validation.ok) {
    return { ok: false, reason: validation.reason };
  }

  const comment = createComment({
    id: crearId(),
    parentId: parentId == null ? null : parentId,
    authorId: activeSession.id,
    authorName: activeSession.nombre,
    text: validation.value,
    createdAt: new Date().toISOString()
  });
  const result = addCommentToProduct(product, comment);

  if (!result.ok) {
    return result;
  }

  const updatedProducts = products.slice();
  updatedProducts[index] = result.product;

  if (!guardarProductos(updatedProducts)) {
    return { ok: false, reason: "save_failed" };
  }

  return {
    ok: true,
    comment: comment,
    comments: result.product.comments
  };
}

function editProductComment(productId, commentId, text, session) {
  const activeSession = getActiveCommentSession(session);

  if (!activeSession) {
    return { ok: false, reason: "no_session" };
  }

  const products = obtenerProductos();
  const index = products.findIndex((item) => item && item.id === productId);

  if (index === -1) {
    return { ok: false, reason: "product_not_found" };
  }

  const product = products[index];

  if (productoOcultoPorVendedor(product)) {
    return { ok: false, reason: "seller_not_found" };
  }

  if (product.comments !== undefined && !Array.isArray(product.comments)) {
    return { ok: false, reason: "invalid_comments" };
  }

  const result = editCommentInProduct(product, commentId, activeSession, text);

  if (!result.ok) {
    return result;
  }

  const updatedComments = result.product.comments;
  const updatedProducts = products.slice();
  updatedProducts[index] = result.product;

  if (!guardarProductos(updatedProducts)) {
    return { ok: false, reason: "save_failed" };
  }

  return {
    ok: true,
    comment: updatedComments.find((comment) => comment && comment.id === commentId),
    comments: updatedComments
  };
}

function deleteProductComment(productId, commentId, session) {
  const activeSession = getActiveCommentSession(session);

  if (!activeSession) {
    return { ok: false, reason: "no_session" };
  }

  const products = obtenerProductos();
  const index = products.findIndex((item) => item && item.id === productId);

  if (index === -1) {
    return { ok: false, reason: "product_not_found" };
  }

  const product = products[index];

  if (productoOcultoPorVendedor(product)) {
    return { ok: false, reason: "seller_not_found" };
  }

  if (product.comments !== undefined && !Array.isArray(product.comments)) {
    return { ok: false, reason: "invalid_comments" };
  }

  const result = deleteCommentInProduct(product, commentId, activeSession);

  if (!result.ok) {
    return result;
  }

  const updatedProducts = products.slice();
  updatedProducts[index] = result.product;

  if (!guardarProductos(updatedProducts)) {
    return { ok: false, reason: "save_failed" };
  }

  return {
    ok: true,
    comments: result.product.comments
  };
}

function formatearPrecio(precio) {
  return "$" + Number(precio).toLocaleString("es-ES", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function obtenerMensajeErrorCompra(reason) {
  const mensajes = {
    no_session: "Tu sesión ha caducado. Inicia sesión de nuevo.",
    invalid_quantity: "Elige una cantidad entera de al menos 1.",
    insufficient_stock: "No hay suficientes unidades disponibles. Elige una cantidad menor.",
    self_purchase: "No puedes comprar tu propio producto.",
    product_not_found: "Este producto ya no está disponible.",
    codes_exhausted: "No hay códigos de entrega disponibles. Inténtalo más tarde.",
    save_failed_sin_cambios: "No se pudo guardar la compra. No se descontó stock; inténtalo de nuevo.",
    order_save_failed: "No se pudo registrar el pedido. Se devolvió el stock; inténtalo de nuevo.",
    inconsistent_stock: "No se pudo completar la compra y el stock necesita revisión. Revisa Pedidos y Ventas."
  };

  return mensajes[reason] || "No se pudo completar la compra. Inténtalo de nuevo.";
}

function validatePurchaseQuantity(value, stock) {
  if (typeof value !== "number" && typeof value !== "string") {
    return { ok: false, reason: "invalid_quantity" };
  }

  if (typeof value === "string" && value.trim() === "") {
    return { ok: false, reason: "invalid_quantity" };
  }

  const quantity = Number(value);

  if (!Number.isInteger(quantity) || quantity < 1) {
    return { ok: false, reason: "invalid_quantity" };
  }

  const available = Number(stock);
  const limit = Number.isNaN(available) ? Infinity : available;

  if (quantity > limit) {
    return { ok: false, reason: "insufficient_stock" };
  }

  return { ok: true, value: quantity };
}

function isValidOrderCode(code) {
  return typeof code === "string" && /^\d{5}$/.test(code);
}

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

  const generator = typeof random === "function" ? random : Math.random;
  const pickIndex = () => {
    const value = Number(generator());

    if (!Number.isFinite(value)) {
      return Math.floor(Math.random() * max);
    }

    return Math.abs(Math.floor(value * max)) % max;
  };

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

function createProductSnapshot(product, quantity) {
  const source = product && typeof product === "object" ? product : {};

  return {
    id: source.id,
    name: source.nombre,
    category: source.categoria,
    unitPrice: source.precio,
    image: source.imagen,
    quantity: quantity
  };
}

function createOrder(fields) {
  const data = fields || {};
  const snapshot = data.product && typeof data.product === "object"
    ? Object.assign({}, data.product)
    : {};

  if (snapshot.quantity === undefined && data.quantity !== undefined) {
    snapshot.quantity = data.quantity;
  }

  const unitPrice = Number(snapshot.unitPrice);
  const quantity = Number(snapshot.quantity);

  return {
    id: data.id,
    buyerId: data.buyerId,
    buyerName: data.buyerName,
    sellerId: data.sellerId,
    sellerName: data.sellerName,
    product: snapshot,
    total: unitPrice * quantity,
    createdAt: data.createdAt,
    status: "Pendiente",
    deliveryCode: data.deliveryCode !== undefined ? data.deliveryCode : data.code,
    deliveredAt: null,
    cancelledAt: null,
    cancelledBy: null,
    stockReturned: null
  };
}

function isValidStoredOrder(order) {
  if (!order || typeof order !== "object" || Array.isArray(order)) {
    return false;
  }

  if (Object.prototype.hasOwnProperty.call(order, "kind")) {
    return false;
  }

  const privateKeys = ["correo", "contrasena", "email", "password"];

  if (privateKeys.some((key) => Object.prototype.hasOwnProperty.call(order, key))) {
    return false;
  }

  if (
    !isNonEmptyString(order.id) ||
    !isNonEmptyString(order.buyerId) ||
    !isNonEmptyString(order.buyerName) ||
    !isNonEmptyString(order.sellerId) ||
    !isNonEmptyString(order.sellerName)
  ) {
    return false;
  }

  const product = order.product;

  if (!product || typeof product !== "object" || Array.isArray(product)) {
    return false;
  }

  if (privateKeys.some((key) => Object.prototype.hasOwnProperty.call(product, key))) {
    return false;
  }

  if (
    !isNonEmptyString(product.id) ||
    !isNonEmptyString(product.name) ||
    !isNonEmptyString(product.category) ||
    typeof product.image !== "string" ||
    typeof product.unitPrice !== "number" ||
    !Number.isFinite(product.unitPrice) ||
    product.unitPrice < 0 ||
    !Number.isInteger(product.quantity) ||
    product.quantity < 1
  ) {
    return false;
  }

  if (
    typeof order.total !== "number" ||
    !Number.isFinite(order.total) ||
    order.total !== product.unitPrice * product.quantity
  ) {
    return false;
  }

  if (
    !isValidOrderCode(order.deliveryCode) ||
    typeof order.createdAt !== "string" ||
    Number.isNaN(Date.parse(order.createdAt))
  ) {
    return false;
  }

  if (!["Pendiente", "Entregado", "Cancelado"].includes(order.status)) {
    return false;
  }

  if (
    order.deliveredAt !== null &&
    (typeof order.deliveredAt !== "string" || Number.isNaN(Date.parse(order.deliveredAt)))
  ) {
    return false;
  }

  if (
    order.cancelledAt !== null &&
    (typeof order.cancelledAt !== "string" || Number.isNaN(Date.parse(order.cancelledAt)))
  ) {
    return false;
  }

  if (
    order.cancelledBy !== null &&
    order.cancelledBy !== "buyer" &&
    order.cancelledBy !== "seller"
  ) {
    return false;
  }

  if (order.stockReturned !== null && typeof order.stockReturned !== "boolean") {
    return false;
  }

  if (order.status === "Pendiente") {
    return order.deliveredAt === null &&
      order.cancelledAt === null &&
      order.cancelledBy === null &&
      order.stockReturned === null;
  }

  if (order.status === "Entregado") {
    return typeof order.deliveredAt === "string" &&
      order.cancelledAt === null &&
      order.cancelledBy === null &&
      order.stockReturned === null;
  }

  return typeof order.cancelledAt === "string" &&
    (order.cancelledBy === "buyer" || order.cancelledBy === "seller") &&
    typeof order.stockReturned === "boolean" &&
    order.deliveredAt === null;
}

function isValidStoredMessage(message) {
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return false;
  }

  const privateKeys = ["correo", "contrasena", "email", "password"];

  if (privateKeys.some((key) => Object.prototype.hasOwnProperty.call(message, key))) {
    return false;
  }

  if (
    !isNonEmptyString(message.id) ||
    !isNonEmptyString(message.orderId) ||
    !isNonEmptyString(message.authorId) ||
    !isNonEmptyString(message.authorName)
  ) {
    return false;
  }

  if (typeof message.text !== "string" || !validateCommentText(message.text).ok) {
    return false;
  }

  return typeof message.createdAt === "string" &&
    !Number.isNaN(Date.parse(message.createdAt));
}

function sortOrdersNewestFirst(orders) {
  const list = Array.isArray(orders) ? orders.slice() : [];

  return list.sort((first, second) => {
    const firstDate = first && typeof first.createdAt === "string" ? first.createdAt : "";
    const secondDate = second && typeof second.createdAt === "string" ? second.createdAt : "";

    if (firstDate < secondDate) {
      return 1;
    }

    if (firstDate > secondDate) {
      return -1;
    }

    const firstId = first && typeof first.id === "string" ? first.id : "";
    const secondId = second && typeof second.id === "string" ? second.id : "";

    if (firstId < secondId) {
      return -1;
    }

    if (firstId > secondId) {
      return 1;
    }

    return 0;
  });
}

function sortMessagesOldestFirst(messages) {
  const list = Array.isArray(messages) ? messages.slice() : [];

  return list.sort((first, second) => {
    const firstDate = first && typeof first.createdAt === "string" ? first.createdAt : "";
    const secondDate = second && typeof second.createdAt === "string" ? second.createdAt : "";

    if (firstDate < secondDate) {
      return -1;
    }

    if (firstDate > secondDate) {
      return 1;
    }

    const firstId = first && typeof first.id === "string" ? first.id : "";
    const secondId = second && typeof second.id === "string" ? second.id : "";

    if (firstId < secondId) {
      return -1;
    }

    if (firstId > secondId) {
      return 1;
    }

    return 0;
  });
}

function isOrderParticipant(order, session) {
  if (!order || typeof order !== "object" || !session || !isNonEmptyString(session.id)) {
    return false;
  }

  return (
    (isNonEmptyString(order.buyerId) && order.buyerId === session.id) ||
    (isNonEmptyString(order.sellerId) && order.sellerId === session.id)
  );
}

function canViewOrder(order, session) {
  return isOrderParticipant(order, session);
}

function canDeliverOrder(order, session) {
  return Boolean(
    order &&
    session &&
    isNonEmptyString(session.id) &&
    isNonEmptyString(order.sellerId) &&
    order.sellerId === session.id &&
    order.status === "Pendiente"
  );
}

function canCancelOrder(order, session) {
  return isOrderParticipant(order, session) && order.status === "Pendiente";
}

function canSendChatMessage(order, session) {
  return isOrderParticipant(order, session) && order.status === "Pendiente";
}

function validateChatMessage(text) {
  return validateCommentText(text);
}

function filterOrdersForSession(orders, users, session, role) {
  if (!session || !isNonEmptyString(session.id) || (role !== "buyer" && role !== "seller")) {
    return [];
  }

  const userList = Array.isArray(users) ? users : [];
  const userIds = new Set(
    userList
      .filter((user) => user && isNonEmptyString(user.id))
      .map((user) => user.id)
  );
  const list = Array.isArray(orders) ? orders : [];

  const filtered = list.filter((order) => {
    if (!isValidStoredOrder(order)) {
      return false;
    }

    if (!userIds.has(order.buyerId) || !userIds.has(order.sellerId)) {
      return false;
    }

    return role === "buyer" ? order.buyerId === session.id : order.sellerId === session.id;
  });

  return sortOrdersNewestFirst(filtered);
}

function esMarcadorDeReconciliacion(registro) {
  return Boolean(
    registro &&
    typeof registro === "object" &&
    !Array.isArray(registro) &&
    (registro.kind === "pending_purchase" || registro.kind === "pending_cancel")
  );
}

function obtenerPedidosCrudos() {
  const pedidos = leer(CLAVES.pedidos, []);
  return Array.isArray(pedidos) ? pedidos : [];
}

function obtenerPedidos() {
  return obtenerPedidosCrudos().filter((registro) => isValidStoredOrder(registro));
}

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

function obtenerPedidosComprador(session) {
  return filterOrdersForSession(obtenerPedidos(), obtenerUsuarios(), session, "buyer");
}

function obtenerPedidosVendedor(session) {
  return filterOrdersForSession(obtenerPedidos(), obtenerUsuarios(), session, "seller");
}

function guardarPedidosCrudos(lista) {
  if (!Array.isArray(lista)) {
    return false;
  }

  return guardar(CLAVES.pedidos, lista);
}

function obtenerMarcadoresReconciliacion() {
  return obtenerPedidosCrudos().filter(esMarcadorDeReconciliacion);
}

function obtenerMensajes() {
  const mensajes = leer(CLAVES.mensajes, []);
  return Array.isArray(mensajes) ? mensajes.filter((mensaje) => isValidStoredMessage(mensaje)) : [];
}

function guardarMensajes(mensajes) {
  if (!Array.isArray(mensajes)) {
    return false;
  }

  return guardar(CLAVES.mensajes, mensajes);
}

function obtenerMensajesPedido(orderId, session) {
  if (!session || !isNonEmptyString(session.id)) {
    return [];
  }

  const order = obtenerPedidoVisible(orderId, session);

  if (!order) {
    return [];
  }

  return sortMessagesOldestFirst(
    obtenerMensajes().filter((message) => message.orderId === orderId)
  );
}

function enviarMensaje(orderId, text, session, options) {
  const activeSession = getActiveOperationSession(session);

  if (!activeSession) {
    return { ok: false, reason: "no_session" };
  }

  const order = findValidStoredOrder(obtenerPedidosCrudos(), orderId);

  if (!order) {
    return { ok: false, reason: "order_not_found" };
  }

  const isBuyer = order.buyerId === activeSession.id;
  const isSeller = order.sellerId === activeSession.id;

  if (!isBuyer && !isSeller) {
    return { ok: false, reason: "forbidden" };
  }

  if (order.status !== "Pendiente") {
    return { ok: false, reason: "invalid_state" };
  }

  const validation = validateChatMessage(text);

  if (!validation.ok) {
    return { ok: false, reason: validation.reason };
  }

  const message = {
    id: crearId(),
    orderId: order.id,
    authorId: activeSession.id,
    authorRole: isBuyer ? "buyer" : "seller",
    authorName: isBuyer ? order.buyerName : order.sellerName,
    text: validation.value,
    createdAt: resolvePurchaseDate(options)
  };
  const stored = leer(CLAVES.mensajes, []);
  const messages = Array.isArray(stored) ? stored : [];

  if (!guardarMensajes(messages.concat(message))) {
    return { ok: false, reason: "save_failed" };
  }

  return { ok: true, message: message };
}

let formateadorFechaHora = null;

function obtenerFormateadorFechaHora() {
  if (!formateadorFechaHora) {
    formateadorFechaHora = new Intl.DateTimeFormat("es-ES", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  return formateadorFechaHora;
}

function formatearFechaHora(iso) {
  if (typeof iso !== "string" || iso.trim() === "") {
    return "Fecha no disponible";
  }

  const fecha = new Date(iso);

  if (Number.isNaN(fecha.getTime())) {
    return "Fecha no disponible";
  }

  return obtenerFormateadorFechaHora().format(fecha);
}

function llenarSelectCategorias(select, textoInicial) {
  if (!select) {
    return;
  }

  const valorAnterior = select.value;
  select.innerHTML = "";

  const opcionInicial = document.createElement("option");
  opcionInicial.value = "";
  opcionInicial.textContent = textoInicial;
  select.appendChild(opcionInicial);

  CATEGORIAS.forEach((categoria) => {
    const opcion = document.createElement("option");
    opcion.value = categoria;
    opcion.textContent = categoria;
    select.appendChild(opcion);
  });

  select.value = valorAnterior;
}

function mostrarMensaje(elemento, texto, tipo) {
  if (!elemento) {
    return;
  }

  elemento.textContent = texto;
  elemento.className = "mensaje-formulario " + (tipo || "error");
}

function limpiarMensaje(elemento) {
  if (!elemento) {
    return;
  }

  elemento.textContent = "";
  elemento.className = "mensaje-formulario";
}

function marcarError(campo, tieneError) {
  if (campo) {
    campo.classList.toggle("campo-invalido", tieneError);
  }
}

let temporizadorAviso = null;

function mostrarAviso(texto) {
  let aviso = document.getElementById("aviso-flotante");

  if (!aviso) {
    aviso = document.createElement("div");
    aviso.id = "aviso-flotante";
    aviso.className = "aviso-flotante";
    aviso.setAttribute("role", "status");
    aviso.setAttribute("aria-live", "polite");
    document.body.appendChild(aviso);
  }

  aviso.textContent = texto;
  aviso.classList.add("visible");
  clearTimeout(temporizadorAviso);

  temporizadorAviso = setTimeout(() => {
    aviso.classList.remove("visible");
  }, 3200);
}

function comprimirImagen(archivo) {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();

    lector.onerror = () => {
      rechazar(new Error("No se pudo leer la imagen."));
    };

    lector.onload = () => {
      const imagen = new Image();

      imagen.onerror = () => {
        rechazar(new Error("El archivo no es una imagen válida."));
      };

      imagen.onload = () => {
        const ladoMaximo = 1000;
        let ancho = imagen.width;
        let alto = imagen.height;

        if (ancho > ladoMaximo || alto > ladoMaximo) {
          const escala = Math.min(ladoMaximo / ancho, ladoMaximo / alto);
          ancho = Math.round(ancho * escala);
          alto = Math.round(alto * escala);
        }

        const lienzo = document.createElement("canvas");
        lienzo.width = ancho;
        lienzo.height = alto;

        const contexto = lienzo.getContext("2d");
        contexto.fillStyle = "#ffffff";
        contexto.fillRect(0, 0, ancho, alto);
        contexto.drawImage(imagen, 0, 0, ancho, alto);

        try {
          resolver(lienzo.toDataURL("image/jpeg", 0.82));
        } catch (error) {
          rechazar(new Error("No se pudo procesar la imagen."));
        }
      };

      imagen.src = lector.result;
    };

    lector.readAsDataURL(archivo);
  });
}

function resolvePurchaseDate(options) {
  const now = options && options.now;

  if (typeof now === "function") {
    const value = now();
    return value && typeof value.toISOString === "function" ? value.toISOString() : value;
  }

  if (now && typeof now.toISOString === "function") {
    return now.toISOString();
  }

  if (typeof now === "string") {
    return now;
  }

  return new Date().toISOString();
}

function removeReconciliationMarker(markerId) {
  const actuales = obtenerPedidosCrudos();
  const restantes = actuales.filter((registro) => !(
    registro &&
    registro.id === markerId &&
    esMarcadorDeReconciliacion(registro)
  ));

  return guardarPedidosCrudos(restantes);
}

function descartarMarcador(markerId) {
  if (!isNonEmptyString(markerId)) {
    return false;
  }

  return removeReconciliationMarker(markerId);
}

function detectarInconsistencias() {
  const registros = obtenerPedidosCrudos();
  const pedidos = registros.filter((registro) => isValidStoredOrder(registro));
  const productos = obtenerProductos();
  const marcadores = registros.filter(esMarcadorDeReconciliacion);
  const avisos = [];

  marcadores.forEach((marker) => {
    const pedido = pedidos.find((item) => item.id === marker.orderId);
    const producto = productos.find((item) => item && item.id === marker.productId);
    const stock = producto && Number.isInteger(producto.cantidad) ? producto.cantidad : null;
    const previousStock = marker.previousStock;
    const quantity = marker.quantity;
    const numerosValidos = Number.isInteger(previousStock) &&
      Number.isInteger(quantity) &&
      quantity > 0;

    const avisar = (type, severity, message) => {
      avisos.push({
        id: marker.id,
        markerId: marker.id,
        kind: marker.kind,
        orderId: marker.orderId,
        productId: marker.productId,
        previousStock: previousStock,
        quantity: quantity,
        currentStock: stock,
        type: type,
        severity: severity,
        message: message
      });
    };

    const revisarStock = (stockEsperado, tipoInconsistente, mensajeInconsistente, mensajeRevertido) => {
      if (stock === null || !numerosValidos) {
        avisar(
          "manual_review",
          "warning",
          "No se pudo comprobar el stock del producto " + marker.productId + "; requiere revisión manual."
        );
        return;
      }

      if (stock === stockEsperado) {
        avisar("possible_inconsistency", "warning", mensajeInconsistente);
        return;
      }

      if (stock === previousStock) {
        avisar("reverted", "info", mensajeRevertido);
        return;
      }

      avisar(
        "manual_review",
        "warning",
        "El stock del producto " + marker.productId + " no coincide con el intento registrado; requiere revisión manual."
      );
    };

    if (marker.kind === "pending_purchase") {
      if (pedido) {
        avisar(
          "completed",
          "info",
          "La compra del pedido " + marker.orderId + " ya está registrada; el marcador es residual."
        );
        return;
      }

      revisarStock(
        previousStock - quantity,
        "possible_inconsistency",
        "Se descontó stock del producto " + marker.productId + " sin pedido asociado; revisa la posible inconsistencia.",
        "El stock del producto " + marker.productId + " se revirtió correctamente tras un intento fallido."
      );
      return;
    }

    if (pedido && pedido.status === "Cancelado") {
      avisar(
        "completed",
        "info",
        "La cancelación del pedido " + marker.orderId + " ya está registrada; el marcador es residual."
      );
      return;
    }

    if (pedido && pedido.status === "Pendiente") {
      revisarStock(
        previousStock + quantity,
        "possible_inconsistency",
        "Se devolvió stock del producto " + marker.productId + " sin que el pedido figure como cancelado; revisa la posible inconsistencia.",
        "La devolución de stock del producto " + marker.productId + " se revirtió correctamente."
      );
      return;
    }

    avisar(
      "manual_review",
      "warning",
      "La cancelación del pedido " + marker.orderId + " no coincide con el estado actual; requiere revisión manual."
    );
  });

  return avisos;
}

function comprarProducto(productId, quantity, callback, options) {
  if (typeof quantity === "function") {
    options = callback;
    callback = quantity;
    quantity = 1;
  } else if (callback && typeof callback === "object" && !options) {
    options = callback;
    callback = null;
  }

  const config = options && typeof options === "object" ? options : {};
  const finalizar = (resultado) => {
    if (typeof callback === "function") {
      callback(resultado);
    }

    return resultado;
  };

  const session = obtenerSesion();

  if (!session) {
    return finalizar({ ok: false, reason: "no_session" });
  }

  const validation = validatePurchaseQuantity(quantity, Infinity);

  if (!validation.ok) {
    return finalizar({ ok: false, reason: validation.reason });
  }

  const cantidad = validation.value;

  let productos = obtenerProductos();
  let indice = productos.findIndex((producto) => producto && producto.id === productId);

  if (indice === -1) {
    return finalizar({ ok: false, reason: "product_not_found" });
  }

  let producto = productos[indice];

  if (producto.vendedorId === session.id) {
    return finalizar({ ok: false, reason: "self_purchase" });
  }

  if (!Number.isInteger(producto.cantidad) || producto.cantidad < cantidad) {
    return finalizar({ ok: false, reason: "insufficient_stock" });
  }

  let pedidosCrudos = obtenerPedidosCrudos();
  let codigo = generateOrderCode(
    pedidosCrudos.filter((registro) => isValidStoredOrder(registro)),
    config.random
  );

  if (!codigo) {
    return finalizar({ ok: false, reason: "codes_exhausted" });
  }

  const vendedorId = producto.vendedorId;

  productos = obtenerProductos();
  indice = productos.findIndex((item) => item && item.id === productId);

  if (indice === -1) {
    return finalizar({ ok: false, reason: "product_not_found" });
  }

  producto = productos[indice];

  if (producto.vendedorId !== vendedorId) {
    return finalizar({ ok: false, reason: "product_not_found" });
  }

  if (producto.vendedorId === session.id) {
    return finalizar({ ok: false, reason: "self_purchase" });
  }

  if (!Number.isInteger(producto.cantidad) || producto.cantidad < cantidad) {
    return finalizar({ ok: false, reason: "insufficient_stock" });
  }

  pedidosCrudos = obtenerPedidosCrudos();

  const codigoOcupado = pedidosCrudos.some((registro) => (
    isValidStoredOrder(registro) && registro.deliveryCode === codigo
  ));

  if (codigoOcupado) {
    codigo = generateOrderCode(
      pedidosCrudos.filter((registro) => isValidStoredOrder(registro)),
      config.random
    );

    if (!codigo) {
      return finalizar({ ok: false, reason: "codes_exhausted" });
    }
  }

  const usuarios = obtenerUsuarios();
  const vendedor = usuarios.find((usuario) => usuario && usuario.id === producto.vendedorId);
  const vendedorNombre = isNonEmptyString(producto.vendedorNombre)
    ? producto.vendedorNombre
    : vendedor && isNonEmptyString(vendedor.nombre)
      ? vendedor.nombre
      : "";

  const productoValido = isNonEmptyString(producto.id) &&
    isNonEmptyString(producto.nombre) &&
    isNonEmptyString(producto.categoria) &&
    typeof producto.imagen === "string" &&
    typeof producto.precio === "number" &&
    Number.isFinite(producto.precio) &&
    isNonEmptyString(producto.vendedorId) &&
    vendedorNombre !== "";

  if (!productoValido) {
    return finalizar({ ok: false, reason: "product_not_found" });
  }

  const previousStock = producto.cantidad;
  const createdAt = resolvePurchaseDate(config);
  const order = createOrder({
    id: crearId(),
    buyerId: session.id,
    buyerName: session.nombre,
    sellerId: producto.vendedorId,
    sellerName: vendedorNombre,
    product: createProductSnapshot(producto, cantidad),
    code: codigo,
    createdAt: createdAt
  });

  const marker = {
    kind: "pending_purchase",
    id: crearId(),
    orderId: order.id,
    productId: producto.id,
    previousStock: previousStock,
    quantity: cantidad,
    createdAt: createdAt
  };

  if (!guardarPedidosCrudos(pedidosCrudos.concat(marker))) {
    return finalizar({ ok: false, reason: "save_failed_sin_cambios" });
  }

  const productosActualizados = productos.slice();
  productosActualizados[indice] = Object.assign({}, producto, {
    cantidad: previousStock - cantidad
  });

  if (!guardarProductos(productosActualizados)) {
    removeReconciliationMarker(marker.id);
    return finalizar({ ok: false, reason: "save_failed_sin_cambios" });
  }

  const pedidosConMarcador = obtenerPedidosCrudos();
  const pedidosFinales = pedidosConMarcador.filter((registro) => !(
    registro &&
    registro.id === marker.id &&
    esMarcadorDeReconciliacion(registro)
  ));
  pedidosFinales.push(order);

  if (!guardarPedidosCrudos(pedidosFinales)) {
    const productosReleidos = obtenerProductos();
    const indiceReversion = productosReleidos.findIndex((item) => (
      item && item.id === producto.id
    ));
    let revertido = false;

    if (indiceReversion !== -1) {
      productosReleidos[indiceReversion] = Object.assign(
        {},
        productosReleidos[indiceReversion],
        { cantidad: previousStock }
      );
      revertido = guardarProductos(productosReleidos);
    }

    if (revertido) {
      removeReconciliationMarker(marker.id);
      return finalizar({ ok: false, reason: "order_save_failed" });
    }

    return finalizar({ ok: false, reason: "inconsistent_stock" });
  }

  return finalizar({ ok: true, order: order });
}

function getActiveOperationSession(session) {
  const activeSession = obtenerSesion();

  if (!activeSession) {
    return null;
  }

  if (session && session.id && session.id !== activeSession.id) {
    return null;
  }

  return activeSession;
}

function findValidStoredOrder(orders, orderId) {
  if (!Array.isArray(orders)) {
    return null;
  }

  return orders.find((order) => isValidStoredOrder(order) && order.id === orderId) || null;
}

function buildCancellationResult(order, role, stockReturned) {
  const isBuyer = role === "buyer";

  return {
    ok: true,
    order: order,
    cancelledBy: role,
    cancelledByUser: {
      id: isBuyer ? order.buyerId : order.sellerId,
      name: isBuyer ? order.buyerName : order.sellerName,
      role: role
    },
    stockReturned: stockReturned,
    legend: isBuyer ? "Cancelado por el comprador" : "Cancelado por el vendedor",
    stockMessage: stockReturned
      ? "Se devolvió el stock al producto."
      : "No se devolvió stock porque el producto ya no está disponible."
  };
}

function entregarPedido(orderId, code, session, options) {
  const activeSession = getActiveOperationSession(session);

  if (!activeSession) {
    return { ok: false, reason: "no_session" };
  }

  if (!isValidOrderCode(code)) {
    return { ok: false, reason: "invalid_code" };
  }

  const pedidosCrudos = obtenerPedidosCrudos();
  const order = findValidStoredOrder(pedidosCrudos, orderId);

  if (!order) {
    return { ok: false, reason: "order_not_found" };
  }

  if (order.sellerId !== activeSession.id) {
    return { ok: false, reason: "forbidden" };
  }

  if (order.status !== "Pendiente") {
    return { ok: false, reason: "invalid_state" };
  }

  if (order.deliveryCode !== code) {
    return { ok: false, reason: "wrong_code" };
  }

  const updatedOrder = Object.assign({}, order, {
    status: "Entregado",
    deliveredAt: resolvePurchaseDate(options)
  });
  const pedidosActualizados = pedidosCrudos.map((registro) => (
    registro && registro.id === order.id && isValidStoredOrder(registro)
      ? updatedOrder
      : registro
  ));

  if (!guardarPedidosCrudos(pedidosActualizados)) {
    return { ok: false, reason: "save_failed" };
  }

  return { ok: true, order: updatedOrder };
}

function cancelarPedido(orderId, session, options) {
  const activeSession = getActiveOperationSession(session);

  if (!activeSession) {
    return { ok: false, reason: "no_session" };
  }

  const pedidosCrudos = obtenerPedidosCrudos();
  const order = findValidStoredOrder(pedidosCrudos, orderId);

  if (!order) {
    return { ok: false, reason: "order_not_found" };
  }

  const isBuyer = order.buyerId === activeSession.id;
  const isSeller = order.sellerId === activeSession.id;

  if (!isBuyer && !isSeller) {
    return { ok: false, reason: "forbidden" };
  }

  if (order.status !== "Pendiente") {
    return { ok: false, reason: "invalid_state" };
  }

  const role = isBuyer ? "buyer" : "seller";
  const cancelledAt = resolvePurchaseDate(options);
  const productos = obtenerProductos();
  const indiceProducto = productos.findIndex((producto) => (
    producto && producto.id === order.product.id
  ));
  const producto = indiceProducto === -1 ? null : productos[indiceProducto];
  const puedeDevolverStock = Boolean(
    producto &&
    Number.isInteger(producto.cantidad) &&
    producto.cantidad >= 0
  );

  if (puedeDevolverStock) {
    const previousStock = producto.cantidad;
    const marker = {
      kind: "pending_cancel",
      id: crearId(),
      orderId: order.id,
      productId: producto.id,
      previousStock: previousStock,
      quantity: order.product.quantity,
      createdAt: cancelledAt
    };

    if (!guardarPedidosCrudos(pedidosCrudos.concat(marker))) {
      return { ok: false, reason: "save_failed_sin_cambios" };
    }

    const productosActualizados = productos.slice();
    productosActualizados[indiceProducto] = Object.assign({}, producto, {
      cantidad: previousStock + order.product.quantity
    });

    if (!guardarProductos(productosActualizados)) {
      removeReconciliationMarker(marker.id);
      return { ok: false, reason: "save_failed_sin_cambios" };
    }

    const cancelledOrder = Object.assign({}, order, {
      status: "Cancelado",
      cancelledAt: cancelledAt,
      cancelledBy: role,
      stockReturned: true
    });
    const pedidosConMarcador = pedidosCrudos.concat(marker);
    const pedidosFinales = pedidosConMarcador.filter((registro) => !(
      registro &&
      (
        (registro.id === marker.id && esMarcadorDeReconciliacion(registro)) ||
        (registro.id === order.id && isValidStoredOrder(registro))
      )
    ));
    pedidosFinales.push(cancelledOrder);

    if (!guardarPedidosCrudos(pedidosFinales)) {
      const productosReleidos = obtenerProductos();
      const indiceReversion = productosReleidos.findIndex((item) => (
        item && item.id === producto.id
      ));
      let revertido = false;

      if (indiceReversion !== -1) {
        productosReleidos[indiceReversion] = Object.assign(
          {},
          productosReleidos[indiceReversion],
          { cantidad: previousStock }
        );
        revertido = guardarProductos(productosReleidos);
      }

      if (revertido) {
        removeReconciliationMarker(marker.id);
        return { ok: false, reason: "cancel_save_failed" };
      }

      return { ok: false, reason: "inconsistent_stock" };
    }

    return buildCancellationResult(cancelledOrder, role, true);
  }

  const cancelledOrder = Object.assign({}, order, {
    status: "Cancelado",
    cancelledAt: cancelledAt,
    cancelledBy: role,
    stockReturned: false
  });
  const pedidosActualizados = pedidosCrudos.map((registro) => (
    registro && registro.id === order.id && isValidStoredOrder(registro)
      ? cancelledOrder
      : registro
  ));

  if (!guardarPedidosCrudos(pedidosActualizados)) {
    return { ok: false, reason: "save_failed_sin_cambios" };
  }

  return buildCancellationResult(cancelledOrder, role, false);
}

function agregarTextoValoracionAccesible(contenedor, resumen) {
  const textoVisible = formatearResumenValoraciones(resumen);
  const textoAccesible = textoAccesibleValoraciones(resumen);

  if (textoVisible === null || textoAccesible === null) {
    return false;
  }

  const visible = document.createElement("span");
  visible.setAttribute("aria-hidden", "true");
  visible.textContent = textoVisible;

  const alternativo = document.createElement("span");
  alternativo.className = "solo-lector";
  alternativo.textContent = textoAccesible;

  contenedor.append(visible, alternativo);
  return true;
}

// Bloque de vendedor de la tarjeta o del modal (spec 004, T4 y T5). Las líneas
// visibles van ocultas al lector; el texto completo va en un span solo-lector (R-7).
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

function crearTarjetaProducto(producto, alTerminar, contexto) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta-producto";

  const botonImagen = document.createElement("button");
  botonImagen.type = "button";
  botonImagen.className = "tarjeta-imagen-boton";
  botonImagen.dataset.idProducto = producto.id;
  botonImagen.setAttribute("aria-label", "Ver detalles de " + producto.nombre);
  botonImagen.addEventListener("click", () => {
    abrirModalProducto(producto.id, alTerminar);
  });

  const imagen = document.createElement("img");
  imagen.src = producto.imagen;
  imagen.alt = "Imagen de " + producto.nombre;
  imagen.loading = "lazy";
  botonImagen.appendChild(imagen);

  if (producto.cantidad <= 0) {
    const insignia = document.createElement("span");
    insignia.className = "insignia-agotado";
    insignia.textContent = "Agotado";
    botonImagen.appendChild(insignia);
  }

  const cuerpo = document.createElement("div");
  cuerpo.className = "tarjeta-cuerpo";

  const categoria = document.createElement("span");
  categoria.className = "categoria";
  categoria.textContent = producto.categoria;
  cuerpo.appendChild(categoria);

  const titulo = document.createElement("h3");
  titulo.className = "tarjeta-titulo";

  const botonTitulo = document.createElement("button");
  botonTitulo.type = "button";
  botonTitulo.className = "titulo-boton";
  botonTitulo.textContent = producto.nombre;
  botonTitulo.addEventListener("click", () => {
    abrirModalProducto(producto.id, alTerminar);
  });

  titulo.appendChild(botonTitulo);
  cuerpo.appendChild(titulo);

  const info = construirInfoVendedor(producto, contexto || obtenerContextoVendedores());

  if (info) {
    cuerpo.appendChild(crearBloqueVendedor(info));
  }

  const resumenValoraciones = calcularResumenValoraciones(
    obtenerValoracionesValidas(),
    producto.id
  );

  if (resumenValoraciones.hay) {
    const valoracion = document.createElement("p");
    valoracion.className = "tarjeta-valoracion";

    if (agregarTextoValoracionAccesible(valoracion, resumenValoraciones)) {
      cuerpo.appendChild(valoracion);
    }
  }

  const meta = document.createElement("div");
  meta.className = "tarjeta-meta";

  const precio = document.createElement("span");
  precio.className = "precio";
  precio.textContent = formatearPrecio(producto.precio);

  const vistas = document.createElement("span");
  vistas.className = "vistas";
  const cantidadVistas = Number(producto.vistas) || 0;
  vistas.textContent = cantidadVistas === 1 ? "1 visita" : cantidadVistas + " visitas";

  meta.append(precio, vistas);
  cuerpo.appendChild(meta);

  const pie = document.createElement("div");
  pie.className = "tarjeta-pie";

  const stock = document.createElement("span");
  stock.className = "stock" + (producto.cantidad <= 0 ? " agotado" : "");

  if (producto.cantidad <= 0) {
    stock.textContent = "Sin unidades";
  } else if (producto.cantidad === 1) {
    stock.textContent = "1 disponible";
  } else {
    stock.textContent = producto.cantidad + " disponibles";
  }

  const botonComprar = document.createElement("button");
  botonComprar.type = "button";
  botonComprar.className = "boton boton-primario boton-pequeno";

  const sesion = obtenerSesion();
  const esProductoPropio = Boolean(sesion && producto.vendedorId === sesion.id);

  if (esProductoPropio) {
    botonComprar.textContent = "Tu producto";
    botonComprar.disabled = true;
  } else if (producto.cantidad <= 0) {
    botonComprar.textContent = "Agotado";
    botonComprar.disabled = true;
  } else {
    botonComprar.textContent = "Comprar";
    botonComprar.disabled = false;
    botonComprar.addEventListener("click", () => {
      abrirModalProducto(producto.id, alTerminar);
    });
  }

  pie.append(stock, botonComprar);
  cuerpo.appendChild(pie);
  tarjeta.append(botonImagen, cuerpo);

  return tarjeta;
}

// Devuelve el foco tras cerrar el modal: origen si sigue en el DOM; si no, el
// botón "Ver detalles" de la tarjeta (el listado puede haberse re-renderizado);
// si tampoco existe, el contenedor del listado.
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

function abrirModalProducto(idProducto, alTerminar) {
  // Se busca solo entre los visibles, pero se guarda la lista completa: el
  // filtro no debe borrar productos ocultos (spec 004, C-3).
  const productos = obtenerProductos();
  const producto = filtrarProductosVisibles(productos, leerUsuariosLegibles())
    .find((item) => item.id === idProducto);

  if (!producto) {
    mostrarAviso("Este producto ya no está disponible.");
    if (alTerminar) {
      alTerminar();
    }
    return;
  }

  producto.vistas = (Number(producto.vistas) || 0) + 1;
  guardarProductos(productos);

  const elementoOrigen = document.activeElement;
  const fondo = document.createElement("div");
  fondo.className = "modal-fondo";

  const modal = document.createElement("div");
  modal.className = "modal-producto";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-labelledby", "modal-titulo-producto");

  const botonCerrar = document.createElement("button");
  botonCerrar.type = "button";
  botonCerrar.className = "modal-cerrar";
  botonCerrar.setAttribute("aria-label", "Cerrar");
  botonCerrar.textContent = "×";

  const imagen = document.createElement("img");
  imagen.className = "modal-imagen";
  imagen.src = producto.imagen;
  imagen.alt = "Imagen de " + producto.nombre;

  const media = document.createElement("div");
  media.className = "modal-media";
  media.appendChild(imagen);

  const resumenModal = calcularResumenValoraciones(
    obtenerValoracionesValidas(),
    producto.id
  );

  if (resumenModal.hay) {
    const distintivo = document.createElement("span");
    distintivo.className = "modal-media-valoracion";

    if (agregarTextoValoracionAccesible(distintivo, resumenModal)) {
      media.appendChild(distintivo);
    }
  }

  const contenido = document.createElement("div");
  contenido.className = "modal-contenido";

  const comentarios = document.createElement("section");
  comentarios.className = "modal-comentarios";
  comentarios.setAttribute("aria-label", "Comentarios del producto");

  const categoria = document.createElement("span");
  categoria.className = "categoria";
  categoria.textContent = producto.categoria;

  const titulo = document.createElement("h2");
  titulo.id = "modal-titulo-producto";
  titulo.textContent = producto.nombre;

  const infoVendedor = construirInfoVendedor(producto, obtenerContextoVendedores());

  const precio = document.createElement("p");
  precio.className = "modal-precio";
  precio.textContent = formatearPrecio(producto.precio);

  const detalles = document.createElement("div");
  detalles.className = "modal-detalles";

  const stock = document.createElement("span");
  stock.className = producto.cantidad <= 0 ? "agotado" : "";
  stock.textContent = producto.cantidad <= 0
    ? "Agotado"
    : producto.cantidad === 1
      ? "1 unidad disponible"
      : producto.cantidad + " unidades disponibles";

  const vistas = document.createElement("span");
  vistas.textContent = producto.vistas === 1
    ? "1 visita"
    : producto.vistas + " visitas";

  detalles.append(stock, vistas);

  const sesion = obtenerSesion();
  const esProductoPropio = Boolean(sesion && producto.vendedorId === sesion.id);
  const estaAgotado = producto.cantidad <= 0;
  const bloqueCompra = document.createElement("div");
  bloqueCompra.className = "modal-compra";

  if (esProductoPropio) {
    const aviso = document.createElement("p");
    aviso.className = "modal-aviso";
    aviso.setAttribute("role", "note");
    aviso.textContent = "Este producto es tuyo; no puedes comprarlo.";
    bloqueCompra.appendChild(aviso);
  } else {
    let entradaCantidad = null;

    if (!estaAgotado) {
      const campoCantidad = document.createElement("div");
      campoCantidad.className = "campo modal-cantidad";

      const etiquetaCantidad = document.createElement("label");
      etiquetaCantidad.htmlFor = "modal-cantidad-producto";
      etiquetaCantidad.textContent = "Cantidad";

      entradaCantidad = document.createElement("input");
      entradaCantidad.id = "modal-cantidad-producto";
      entradaCantidad.name = "cantidad";
      entradaCantidad.type = "number";
      entradaCantidad.inputMode = "numeric";
      entradaCantidad.min = "1";
      entradaCantidad.max = String(producto.cantidad);
      entradaCantidad.step = "1";
      entradaCantidad.value = "1";
      entradaCantidad.setAttribute("aria-describedby", "modal-cantidad-ayuda");

      const ayudaCantidad = document.createElement("p");
      ayudaCantidad.id = "modal-cantidad-ayuda";
      ayudaCantidad.className = "campo-ayuda";
      ayudaCantidad.textContent = producto.cantidad === 1
        ? "1 unidad disponible."
        : "Máximo " + producto.cantidad + " unidades.";

      campoCantidad.append(etiquetaCantidad, entradaCantidad, ayudaCantidad);
      bloqueCompra.appendChild(campoCantidad);
    }

    const botonComprar = document.createElement("button");
    botonComprar.type = "button";
    botonComprar.className = "boton boton-primario boton-ancho";
    botonComprar.textContent = estaAgotado ? "Producto agotado" : "Comprar ahora";
    botonComprar.disabled = estaAgotado;

    const errorCompra = document.createElement("p");
    errorCompra.className = "mensaje-formulario error modal-error";
    errorCompra.setAttribute("role", "alert");
    errorCompra.hidden = true;

    const mostrarErrorCompra = (reason) => {
      errorCompra.textContent = obtenerMensajeErrorCompra(reason);
      errorCompra.hidden = false;
    };

    if (!estaAgotado) {
      botonComprar.addEventListener("click", () => {
        if (botonComprar.disabled) {
          return;
        }

        errorCompra.hidden = true;
        errorCompra.textContent = "";

        const validacion = validatePurchaseQuantity(
          entradaCantidad ? entradaCantidad.value : null,
          producto.cantidad
        );

        if (!validacion.ok) {
          mostrarErrorCompra(validacion.reason);

          if (entradaCantidad) {
            entradaCantidad.focus();
          }

          return;
        }

        botonComprar.disabled = true;
        botonComprar.textContent = "Comprobando…";

        comprarProducto(producto.id, validacion.value, (resultado) => {
          if (resultado.ok) {
            const productoActualizado = obtenerProductos()
              .find((item) => item && item.id === producto.id);
            const agotado = !productoActualizado || productoActualizado.cantidad <= 0;
            const cantidadComprada = resultado.order.product.quantity;
            const textoCantidad = cantidadComprada === 1
              ? "1 unidad"
              : cantidadComprada + " unidades";

            mostrarAviso(
              "Compra realizada: " + textoCantidad + " de " +
              resultado.order.product.name + "." +
              (agotado ? " El producto se ha agotado." : "")
            );
            cerrarModal();
            return;
          }

          if (resultado.reason === "no_session") {
            window.location.href = "inicioSesion.html";
            return;
          }

          botonComprar.disabled = false;
          botonComprar.textContent = "Comprar ahora";
          mostrarErrorCompra(resultado.reason);
        });
      });
    }

    bloqueCompra.append(botonComprar, errorCompra);
  }

  contenido.append(categoria, titulo);

  if (infoVendedor) {
    contenido.appendChild(crearBloqueVendedor(infoVendedor, "div", "modal-vendedor"));
  }

  contenido.append(precio, detalles, bloqueCompra);
  modal.append(botonCerrar, media, contenido, comentarios);
  fondo.appendChild(modal);

  function cerrarModal() {
    document.removeEventListener("keydown", alPresionarTecla);
    document.body.classList.remove("modal-abierto");
    fondo.remove();

    if (alTerminar) {
      alTerminar();
    }

    enfocarTrasCerrarModal(producto.id, elementoOrigen);
  }

  function alPresionarTecla(evento) {
    if (evento.key === "Escape") {
      cerrarModal();
    }
  }

  botonCerrar.addEventListener("click", cerrarModal);

  fondo.addEventListener("click", (evento) => {
    if (evento.target === fondo) {
      cerrarModal();
    }
  });

  document.body.appendChild(fondo);
  document.body.classList.add("modal-abierto");
  document.addEventListener("keydown", alPresionarTecla);

  if (typeof renderCommentsSection === "function") {
    renderCommentsSection(comentarios, producto.id, null);
  }

  botonCerrar.focus();
}

function inicializarNavegacion() {
  const sesion = obtenerSesion();
  const contenedorUsuario = document.getElementById("nav-usuario");

  if (contenedorUsuario && sesion) {
    contenedorUsuario.textContent = "Hola, " + sesion.nombre;
    contenedorUsuario.title = sesion.nombre;
  }

  const botonSalir = document.getElementById("boton-salir");

  if (botonSalir) {
    botonSalir.addEventListener("click", cerrarSesion);
  }

  actualizarContadorValoraciones();
}

protegerPagina();
document.addEventListener("DOMContentLoaded", inicializarNavegacion);
