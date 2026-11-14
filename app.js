const CLAVES = {
  usuarios: "marketplace_usuarios",
  sesion: "marketplace_sesion",
  productos: "marketplace_productos"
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

function protegerPagina() {
  const pagina = document.documentElement.dataset.pagina;
  const paginasProtegidas = ["index", "busqueda", "registroProducto"];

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

function getProductComments(productId) {
  const products = obtenerProductos();
  const product = products.find((item) => item && item.id === productId);

  if (!product) {
    return { ok: false, reason: "product_not_found" };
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

function comprarProducto(idProducto, alTerminar) {
  if (!obtenerSesion()) {
    window.location.href = "inicioSesion.html";
    return;
  }

  const productos = obtenerProductos();
  const indice = productos.findIndex((producto) => producto.id === idProducto);

  if (indice === -1) {
    mostrarAviso("Este producto ya no está disponible.");
    if (alTerminar) {
      alTerminar();
    }
    return;
  }

  const producto = productos[indice];

  if (producto.cantidad <= 0) {
    mostrarAviso("Este producto está agotado.");
    if (alTerminar) {
      alTerminar();
    }
    return;
  }

  producto.cantidad = producto.cantidad - 1;

  if (!guardarProductos(productos)) {
    mostrarAviso("No se pudo completar la compra. Inténtalo de nuevo.");
    return;
  }

  if (producto.cantidad === 0) {
    mostrarAviso("Compra realizada. El producto se ha agotado.");
  } else {
    mostrarAviso("Compra realizada correctamente.");
  }

  if (alTerminar) {
    alTerminar();
  }
}

function crearTarjetaProducto(producto, alTerminar) {
  const tarjeta = document.createElement("article");
  tarjeta.className = "tarjeta-producto";

  const botonImagen = document.createElement("button");
  botonImagen.type = "button";
  botonImagen.className = "tarjeta-imagen-boton";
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
  botonComprar.textContent = "Comprar";
  botonComprar.disabled = producto.cantidad <= 0;
  botonComprar.addEventListener("click", () => {
    comprarProducto(producto.id, alTerminar);
  });

  pie.append(stock, botonComprar);
  cuerpo.appendChild(pie);
  tarjeta.append(botonImagen, cuerpo);

  return tarjeta;
}

function abrirModalProducto(idProducto, alTerminar) {
  const productos = obtenerProductos();
  const producto = productos.find((item) => item.id === idProducto);

  if (!producto) {
    mostrarAviso("Este producto ya no está disponible.");
    if (alTerminar) {
      alTerminar();
    }
    return;
  }

  producto.vistas = (Number(producto.vistas) || 0) + 1;
  guardarProductos(productos);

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

  const botonComprar = document.createElement("button");
  botonComprar.type = "button";
  botonComprar.className = "boton boton-primario boton-ancho";
  botonComprar.textContent = producto.cantidad <= 0 ? "Producto agotado" : "Comprar ahora";
  botonComprar.disabled = producto.cantidad <= 0;

  contenido.append(categoria, titulo, precio, detalles, botonComprar);
  modal.append(botonCerrar, imagen, contenido, comentarios);
  fondo.appendChild(modal);

  function cerrarModal() {
    document.removeEventListener("keydown", alPresionarTecla);
    document.body.classList.remove("modal-abierto");
    fondo.remove();

    if (alTerminar) {
      alTerminar();
    }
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

  botonComprar.addEventListener("click", () => {
    comprarProducto(producto.id, cerrarModal);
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
}

protegerPagina();
document.addEventListener("DOMContentLoaded", inicializarNavegacion);
