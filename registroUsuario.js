document.addEventListener("DOMContentLoaded", () => {
  const formulario = document.getElementById("form-registro");

  if (!formulario) {
    return;
  }

  const campoCorreo = document.getElementById("correo");
  const campoNombre = document.getElementById("nombre");
  const campoContrasena = document.getElementById("contrasena");
  const mensaje = document.getElementById("mensaje");
  const campos = [campoCorreo, campoNombre, campoContrasena];

  campos.forEach((campo) => {
    campo.addEventListener("input", () => {
      marcarError(campo, false);
    });
  });

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    limpiarMensaje(mensaje);
    campos.forEach((campo) => marcarError(campo, false));

    const correo = campoCorreo.value.trim().toLowerCase();
    const nombre = campoNombre.value.trim();
    const contrasena = campoContrasena.value;

    marcarError(campoCorreo, !correo);
    marcarError(campoNombre, !nombre);
    marcarError(campoContrasena, !contrasena);

    if (!correo || !nombre || !contrasena) {
      mostrarMensaje(mensaje, "Completa todos los campos obligatorios.", "error");
      return;
    }

    if (!esCorreoValido(correo)) {
      marcarError(campoCorreo, true);
      mostrarMensaje(mensaje, "Escribe un correo institucional válido.", "error");
      campoCorreo.focus();
      return;
    }

    const usuarios = obtenerUsuarios();
    const correoRegistrado = usuarios.some((usuario) => usuario.correo === correo);

    if (correoRegistrado) {
      marcarError(campoCorreo, true);
      mostrarMensaje(mensaje, "Ya existe una cuenta con este correo.", "error");
      campoCorreo.focus();
      return;
    }

    const nuevoUsuario = {
      id: crearId(),
      correo: correo,
      nombre: nombre,
      contrasena: contrasena
    };

    if (!guardarUsuarios([...usuarios, nuevoUsuario])) {
      mostrarMensaje(mensaje, "No se pudo guardar la cuenta. Revisa el almacenamiento de tu navegador.", "error");
      return;
    }

    window.location.href = "inicioSesion.html?registrado=1";
  });
});
