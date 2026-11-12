document.addEventListener("DOMContentLoaded", () => {
  const formulario = document.getElementById("form-producto");

  if (!formulario) {
    return;
  }

  const campoNombre = document.getElementById("nombre");
  const campoCategoria = document.getElementById("categoria");
  const campoPrecio = document.getElementById("precio");
  const campoImagen = document.getElementById("imagen");
  const campoCantidad = document.getElementById("cantidad");
  const vistaPrevia = document.getElementById("vista-previa");
  const mensaje = document.getElementById("mensaje");
  const botonPublicar = document.getElementById("boton-publicar");
  const campos = [campoNombre, campoCategoria, campoPrecio, campoImagen, campoCantidad];
  let urlVistaPrevia = null;

  llenarSelectCategorias(campoCategoria, "Selecciona una categoría");

  campoNombre.addEventListener("input", () => marcarError(campoNombre, false));
  campoCategoria.addEventListener("change", () => marcarError(campoCategoria, false));
  campoPrecio.addEventListener("input", () => marcarError(campoPrecio, false));
  campoCantidad.addEventListener("input", () => marcarError(campoCantidad, false));

  campoImagen.addEventListener("change", () => {
    marcarError(campoImagen, false);

    if (urlVistaPrevia) {
      URL.revokeObjectURL(urlVistaPrevia);
      urlVistaPrevia = null;
    }

    const archivo = campoImagen.files[0];

    if (!archivo) {
      vistaPrevia.hidden = true;
      vistaPrevia.removeAttribute("src");
      return;
    }

    urlVistaPrevia = URL.createObjectURL(archivo);
    vistaPrevia.src = urlVistaPrevia;
    vistaPrevia.hidden = false;
  });

  window.addEventListener("beforeunload", () => {
    if (urlVistaPrevia) {
      URL.revokeObjectURL(urlVistaPrevia);
    }
  });

  formulario.addEventListener("submit", async (evento) => {
    evento.preventDefault();
    limpiarMensaje(mensaje);
    campos.forEach((campo) => marcarError(campo, false));

    const nombre = campoNombre.value.trim();
    const categoria = campoCategoria.value;
    const precioTexto = campoPrecio.value.trim().replace(",", ".");
    const precio = Number(precioTexto);
    const cantidad = Number(campoCantidad.value);
    const archivo = campoImagen.files[0];

    let hayError = false;

    if (!nombre) {
      marcarError(campoNombre, true);
      hayError = true;
    }

    if (!categoria) {
      marcarError(campoCategoria, true);
      hayError = true;
    }

    if (!precioTexto || !Number.isFinite(precio) || precio <= 0) {
      marcarError(campoPrecio, true);
      hayError = true;
    }

    if (!campoCantidad.value || !Number.isInteger(cantidad) || cantidad < 1) {
      marcarError(campoCantidad, true);
      hayError = true;
    }

    if (!archivo) {
      marcarError(campoImagen, true);
      hayError = true;
    }

    if (hayError) {
      mostrarMensaje(mensaje, "Completa correctamente todos los campos obligatorios.", "error");
      return;
    }

    if (!archivo.type.startsWith("image/")) {
      marcarError(campoImagen, true);
      mostrarMensaje(mensaje, "El archivo debe ser una imagen.", "error");
      return;
    }

    if (archivo.size > 10 * 1024 * 1024) {
      marcarError(campoImagen, true);
      mostrarMensaje(mensaje, "La imagen no puede superar los 10 MB.", "error");
      return;
    }

    const sesion = obtenerSesion();

    if (!sesion) {
      window.location.href = "inicioSesion.html";
      return;
    }

    botonPublicar.disabled = true;
    botonPublicar.textContent = "Publicando...";

    try {
      const imagen = await comprimirImagen(archivo);
      const productos = obtenerProductos();
      const nuevoProducto = {
        id: crearId(),
        nombre: nombre,
        categoria: categoria,
        precio: precio,
        imagen: imagen,
        cantidad: cantidad,
        vistas: 0,
        vendedorId: sesion.id,
        vendedorNombre: sesion.nombre,
        fecha: new Date().toISOString()
      };

      if (!guardarProductos([...productos, nuevoProducto])) {
        mostrarMensaje(mensaje, "No se pudo guardar el producto. La imagen puede ser demasiado grande para el navegador.", "error");
        return;
      }

      formulario.reset();
      llenarSelectCategorias(campoCategoria, "Selecciona una categoría");

      if (urlVistaPrevia) {
        URL.revokeObjectURL(urlVistaPrevia);
        urlVistaPrevia = null;
      }

      vistaPrevia.hidden = true;
      vistaPrevia.removeAttribute("src");
      mostrarMensaje(mensaje, "Producto publicado correctamente.", "exito");
    } catch (error) {
      mostrarMensaje(mensaje, error.message || "No se pudo procesar la imagen.", "error");
    } finally {
      botonPublicar.disabled = false;
      botonPublicar.textContent = "Publicar producto";
    }
  });
});
