let textoBusqueda = "";

document.addEventListener("DOMContentLoaded", () => {
  const parametros = new URLSearchParams(window.location.search);
  textoBusqueda = (parametros.get("q") || "").trim();

  const formulario = document.getElementById("form-busqueda");
  const campo = document.getElementById("campo-busqueda");
  const filtroCategoria = document.getElementById("filtro-categoria");
  const filtroPrecio = document.getElementById("filtro-precio");
  const botonLimpiar = document.getElementById("boton-limpiar");

  if (campo) {
    campo.value = textoBusqueda;
  }

  llenarSelectCategorias(filtroCategoria, "Todas las categorías");

  if (formulario && campo) {
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const texto = campo.value.trim();

      if (texto) {
        window.location.href = "busqueda.html?q=" + encodeURIComponent(texto);
      } else {
        window.location.href = "busqueda.html";
      }
    });
  }

  if (filtroCategoria) {
    filtroCategoria.addEventListener("change", mostrarResultados);
  }

  if (filtroPrecio) {
    filtroPrecio.addEventListener("change", mostrarResultados);
  }

  if (botonLimpiar) {
    botonLimpiar.addEventListener("click", () => {
      if (filtroCategoria) {
        filtroCategoria.value = "";
      }

      if (filtroPrecio) {
        filtroPrecio.value = "";
      }

      mostrarResultados();
    });
  }

  mostrarResultados();
});

function mostrarResultados() {
  const contenedor = document.getElementById("lista-productos");
  const estadoVacio = document.getElementById("estado-vacio");
  const titulo = document.getElementById("titulo-resultados");
  const resumen = document.getElementById("resumen-resultados");
  const filtroCategoria = document.getElementById("filtro-categoria");
  const filtroPrecio = document.getElementById("filtro-precio");

  if (!contenedor || !estadoVacio) {
    return;
  }

  const categoria = filtroCategoria ? filtroCategoria.value : "";
  const rangoPrecio = filtroPrecio ? filtroPrecio.value : "";

  const productos = obtenerProductosVisibles()
    .filter((producto) => {
      return coincideBusqueda(producto, textoBusqueda, categoria, rangoPrecio);
    })
    .sort((a, b) => {
      const diferenciaVistas = (Number(b.vistas) || 0) - (Number(a.vistas) || 0);

      if (diferenciaVistas !== 0) {
        return diferenciaVistas;
      }

      return String(b.fecha || "").localeCompare(String(a.fecha || ""));
    });

  contenedor.innerHTML = "";
  estadoVacio.hidden = productos.length !== 0;

  if (titulo) {
    titulo.textContent = textoBusqueda
      ? "Resultados para «" + textoBusqueda + "»"
      : "Todos los productos";
  }

  if (resumen) {
    resumen.textContent = productos.length === 1
      ? "1 producto encontrado"
      : productos.length + " productos encontrados";
  }

  const contexto = obtenerContextoVendedores();

  productos.forEach((producto) => {
    contenedor.appendChild(crearTarjetaProducto(producto, mostrarResultados, contexto));
  });
}

function coincideBusqueda(producto, texto, categoria, rangoPrecio) {
  const textoNormalizado = texto.toLowerCase();
  const nombre = String(producto.nombre || "").toLowerCase();
  const categoriaProducto = String(producto.categoria || "").toLowerCase();

  const coincideTexto = !textoNormalizado
    || nombre.includes(textoNormalizado)
    || categoriaProducto.includes(textoNormalizado);

  const coincideCategoria = !categoria || producto.categoria === categoria;

  return coincideTexto
    && coincideCategoria
    && coincidePrecio(Number(producto.precio), rangoPrecio);
}

function coincidePrecio(precio, rango) {
  if (!rango) {
    return true;
  }

  const [minimoTexto, maximoTexto] = rango.split("-");
  const minimo = Number(minimoTexto);
  const maximo = maximoTexto ? Number(maximoTexto) : Infinity;

  return precio >= minimo && precio < maximo;
}
