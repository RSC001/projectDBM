document.addEventListener("DOMContentLoaded", () => {
  const formulario = document.getElementById("form-login");

  if (!formulario) {
    return;
  }

  const campoCorreo = document.getElementById("correo");
  const campoContrasena = document.getElementById("contrasena");
  const mensaje = document.getElementById("mensaje");
  const parametros = new URLSearchParams(window.location.search);

  if (parametros.get("registrado") === "1") {
    mostrarMensaje(mensaje, "Cuenta creada correctamente. Inicia sesión.", "exito");
  }

  campoCorreo.addEventListener("input", () => {
    marcarError(campoCorreo, false);
  });

  campoContrasena.addEventListener("input", () => {
    marcarError(campoContrasena, false);
  });

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    limpiarMensaje(mensaje);
    marcarError(campoCorreo, false);
    marcarError(campoContrasena, false);

    const correo = campoCorreo.value.trim().toLowerCase();
    const contrasena = campoContrasena.value;

    marcarError(campoCorreo, !correo);
    marcarError(campoContrasena, !contrasena);

    if (!correo || !contrasena) {
      mostrarMensaje(mensaje, "Completa todos los campos obligatorios.", "error");
      return;
    }

    const usuarios = obtenerUsuarios();
    const usuario = usuarios.find((item) => {
      return item.correo === correo && item.contrasena === contrasena;
    });

    if (!usuario) {
      mostrarMensaje(mensaje, "El correo o la contraseña no son correctos.", "error");
      campoContrasena.value = "";
      campoContrasena.focus();
      return;
    }

    if (!guardarSesion(usuario)) {
      mostrarMensaje(mensaje, "No se pudo iniciar sesión. Revisa el almacenamiento de tu navegador.", "error");
      return;
    }

    window.location.href = "index.html";
  });
});
