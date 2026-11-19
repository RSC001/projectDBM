const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const CLAVES = {
  usuarios: "marketplace_usuarios",
  sesion: "marketplace_sesion",
  productos: "marketplace_productos",
  pedidos: "marketplace_pedidos",
  mensajes: "marketplace_mensajes",
  valoraciones: "marketplace_valoraciones"
};

function crearAlmacenamiento(inicial = {}) {
  const datos = new Map(Object.entries(inicial));
  const operaciones = [];
  let falloAlBorrar = null;

  return {
    operaciones,
    getItem(clave) {
      return datos.has(clave) ? datos.get(clave) : null;
    },
    setItem(clave, valor) {
      operaciones.push({ tipo: "set", clave });
      datos.set(clave, String(valor));
    },
    removeItem(clave) {
      operaciones.push({ tipo: "remove", clave });

      if (falloAlBorrar === clave) {
        throw new Error("no se pudo borrar " + clave);
      }

      datos.delete(clave);
    },
    clear() {
      datos.clear();
    },
    key(indice) {
      return Array.from(datos.keys())[indice] || null;
    },
    get length() {
      return datos.size;
    },
    fallarAlBorrar(clave) {
      falloAlBorrar = clave;
    }
  };
}

function crearElemento() {
  const escuchas = new Map();

  return {
    textContent: "",
    className: "",
    disabled: false,
    hidden: true,
    addEventListener(tipo, manejador) {
      escuchas.set(tipo, manejador);
    },
    disparar(tipo, evento) {
      const manejador = escuchas.get(tipo);

      if (manejador) {
        manejador(evento);
      }
    }
  };
}

function crearDocumento() {
  const elementos = {
    "boton-cargar": crearElemento(),
    mensaje: crearElemento(),
    acciones: crearElemento(),
    "total-usuarios": crearElemento(),
    "total-productos": crearElemento()
  };
  elementos["boton-cargar"].disabled = false;
  elementos.acciones.hidden = true;

  const escuchas = new Map();

  return {
    elementos,
    addEventListener(tipo, manejador) {
      escuchas.set(tipo, manejador);
    },
    getElementById(id) {
      return elementos[id] || null;
    },
    disparar(tipo) {
      const manejador = escuchas.get(tipo);

      if (manejador) {
        manejador();
      }
    }
  };
}

function extraerScriptEnLinea() {
  const html = fs.readFileSync(
    path.join(__dirname, "..", "sembrarDatos.html"),
    "utf8"
  );
  const coincidencia = html.match(/<script>([\s\S]*?)<\/script>/);

  assert.ok(coincidencia, "sembrarDatos.html debe tener un script en línea");

  return coincidencia[1];
}

function cargarSembrador(almacenamiento, datosPrueba) {
  const documento = crearDocumento();
  const contexto = {
    document: documento,
    window: {
      DATOS_PRUEBA: datosPrueba
    },
    localStorage: almacenamiento,
    console,
    JSON
  };

  vm.createContext(contexto);
  vm.runInContext(extraerScriptEnLinea(), contexto, {
    filename: "sembrarDatos.html"
  });
  documento.disparar("DOMContentLoaded");

  return {
    documento,
    boton: documento.elementos["boton-cargar"],
    mensaje: documento.elementos.mensaje,
    acciones: documento.elementos.acciones
  };
}

const datosPrueba = {
  usuarios: [
    { id: "u_nuevo", nombre: "Nueva", correo: "nueva@example.com", contrasena: "x" }
  ],
  productos: [
    {
      id: "p_nuevo",
      nombre: "Producto nuevo",
      categoria: "Libros",
      precio: 10,
      cantidad: 1
    }
  ]
};

function almacenamientoConDatosPrevios() {
  return crearAlmacenamiento({
    [CLAVES.usuarios]: JSON.stringify([{ id: "u_viejo" }]),
    [CLAVES.sesion]: JSON.stringify({ id: "u_viejo" }),
    [CLAVES.productos]: JSON.stringify([{ id: "p_viejo" }]),
    [CLAVES.pedidos]: JSON.stringify([{ id: "pedido_previo" }]),
    [CLAVES.mensajes]: JSON.stringify([{ id: "mensaje_previo" }]),
    [CLAVES.valoraciones]: JSON.stringify([{ id: "valoracion_previa" }])
  });
}

test("sembrarDatos borra las valoraciones antes de reemplazar datos y sesión", () => {
  const almacenamiento = almacenamientoConDatosPrevios();
  const { boton, mensaje, acciones } = cargarSembrador(almacenamiento, datosPrueba);

  boton.disparar("click");

  assert.deepEqual(
    almacenamiento.operaciones,
    [
      { tipo: "remove", clave: CLAVES.valoraciones },
      { tipo: "set", clave: CLAVES.usuarios },
      { tipo: "set", clave: CLAVES.productos },
      { tipo: "remove", clave: CLAVES.sesion }
    ]
  );
  assert.equal(almacenamiento.getItem(CLAVES.valoraciones), null);
  assert.deepEqual(
    JSON.parse(almacenamiento.getItem(CLAVES.usuarios)),
    datosPrueba.usuarios
  );
  assert.deepEqual(
    JSON.parse(almacenamiento.getItem(CLAVES.productos)),
    datosPrueba.productos
  );
  assert.equal(almacenamiento.getItem(CLAVES.sesion), null);
  assert.equal(mensaje.className, "mensaje-formulario exito");
  assert.match(mensaje.textContent, /Datos cargados correctamente/);
  assert.equal(acciones.hidden, false);
  assert.equal(boton.textContent, "Volver a cargar datos");
});

test("sembrarDatos no toca pedidos ni mensajes", () => {
  const almacenamiento = almacenamientoConDatosPrevios();
  const pedidosPrevios = almacenamiento.getItem(CLAVES.pedidos);
  const mensajesPrevios = almacenamiento.getItem(CLAVES.mensajes);
  const { boton } = cargarSembrador(almacenamiento, datosPrueba);

  boton.disparar("click");

  assert.equal(almacenamiento.getItem(CLAVES.pedidos), pedidosPrevios);
  assert.equal(almacenamiento.getItem(CLAVES.mensajes), mensajesPrevios);
  assert.equal(
    almacenamiento.operaciones.some(
      (operacion) =>
        operacion.clave === CLAVES.pedidos || operacion.clave === CLAVES.mensajes
    ),
    false
  );
});

test("si falla el borrado de valoraciones no se reemplaza nada ni se limpia la sesión", () => {
  const almacenamiento = almacenamientoConDatosPrevios();
  almacenamiento.fallarAlBorrar(CLAVES.valoraciones);
  const usuariosPrevios = almacenamiento.getItem(CLAVES.usuarios);
  const productosPrevios = almacenamiento.getItem(CLAVES.productos);
  const sesionPrevia = almacenamiento.getItem(CLAVES.sesion);
  const pedidosPrevios = almacenamiento.getItem(CLAVES.pedidos);
  const mensajesPrevios = almacenamiento.getItem(CLAVES.mensajes);
  const valoracionesPrevias = almacenamiento.getItem(CLAVES.valoraciones);
  const { boton, mensaje, acciones } = cargarSembrador(almacenamiento, datosPrueba);

  boton.disparar("click");

  assert.deepEqual(
    almacenamiento.operaciones,
    [{ tipo: "remove", clave: CLAVES.valoraciones }]
  );
  assert.equal(almacenamiento.getItem(CLAVES.usuarios), usuariosPrevios);
  assert.equal(almacenamiento.getItem(CLAVES.productos), productosPrevios);
  assert.equal(almacenamiento.getItem(CLAVES.sesion), sesionPrevia);
  assert.equal(almacenamiento.getItem(CLAVES.pedidos), pedidosPrevios);
  assert.equal(almacenamiento.getItem(CLAVES.mensajes), mensajesPrevios);
  assert.equal(almacenamiento.getItem(CLAVES.valoraciones), valoracionesPrevias);
  assert.notEqual(mensaje.className, "mensaje-formulario exito");
  assert.equal(mensaje.className, "mensaje-formulario error");
  assert.ok(mensaje.textContent.trim().length > 0);
  assert.doesNotMatch(mensaje.textContent, /Datos cargados correctamente/);
  assert.equal(acciones.hidden, true);
  assert.notEqual(boton.textContent, "Volver a cargar datos");
});
