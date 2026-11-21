document.addEventListener("DOMContentLoaded", () => {
  const formulario = document.getElementById("form-busqueda");
  const campo = document.getElementById("campo-busqueda");

  if (formulario && campo) {
    formulario.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const texto = campo.value.trim();

      if (!texto) {
        campo.focus();
        return;
      }

      window.location.href = "busqueda.html?q=" + encodeURIComponent(texto);
    });
  }

  mostrarProductos();
});

function mostrarProductos() {
  const contenedor = document.getElementById("lista-productos");
  const estadoVacio = document.getElementById("estado-vacio");

  if (!contenedor || !estadoVacio) {
    return;
  }

  const productos = obtenerProductosVisibles()
    .slice()
    .sort((a, b) => {
      const diferenciaVistas = (Number(b.vistas) || 0) - (Number(a.vistas) || 0);

      if (diferenciaVistas !== 0) {
        return diferenciaVistas;
      }

      return String(b.fecha || "").localeCompare(String(a.fecha || ""));
    });

  contenedor.innerHTML = "";

  if (productos.length === 0) {
    estadoVacio.hidden = false;
    return;
  }

  estadoVacio.hidden = true;

  const contexto = obtenerContextoVendedores();

  productos.forEach((producto) => {
    contenedor.appendChild(crearTarjetaProducto(producto, mostrarProductos, contexto));
  });
}
