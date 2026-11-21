const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const CLAVE_USUARIOS = "marketplace_usuarios";
const CLAVE_PRODUCTOS = "marketplace_productos";
const CLAVE_PEDIDOS = "marketplace_pedidos";
const CLAVE_VALORACIONES = "marketplace_valoraciones";

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const writes = [];

  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      writes.push(key);
      data.set(key, String(value));
    },
    removeItem(key) {
      writes.push(key);
      data.delete(key);
    },
    clear() {
      data.clear();
    },
    key(index) {
      return Array.from(data.keys())[index] || null;
    },
    get length() {
      return data.size;
    },
    snapshot() {
      return Object.fromEntries(data);
    },
    writes
  };
}

// Carga app.js en un contexto aislado. console.warn se sustituye por un
// contador: cada aviso se guarda en `avisos`.
// opciones.documento permite un DOM falso para abrir el modal; opciones.setTimeout
// permite no esperar los avisos flotantes.
function cargarApp(storage = createStorage(), avisos = [], opciones = {}) {
  const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const document = opciones.documento || {
    documentElement: {
      dataset: {
        pagina: "tests"
      }
    },
    body: {
      classList: {
        add() {},
        remove() {}
      }
    },
    addEventListener() {},
    removeEventListener() {},
    getElementById() {
      return null;
    },
    createElement() {
      return {
        classList: {
          add() {},
          remove() {},
          toggle() {}
        },
        style: {},
        appendChild() {},
        append() {},
        setAttribute() {},
        addEventListener() {},
        remove() {}
      };
    }
  };
  const context = {
    document,
    window: {
      location: {
        href: "",
        replace() {}
      }
    },
    localStorage: storage,
    console: {
      warn(...args) {
        avisos.push(args);
      },
      log() {},
      error() {}
    },
    setTimeout: opciones.setTimeout || setTimeout,
    clearTimeout,
    Date,
    Math,
    JSON,
    Intl,
    Map,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    RegExp,
    Promise
  };

  vm.createContext(context);
  vm.runInContext(source, context, { filename: "app.js" });

  return context;
}

function json(valor) {
  return JSON.parse(JSON.stringify(valor));
}

function crearProducto(overrides = {}) {
  return Object.assign({
    id: "p1",
    nombre: "Libro de cálculo",
    categoria: "Libros",
    precio: 10,
    imagen: "data:image/jpeg;base64,AAA",
    cantidad: 10,
    vistas: 0,
    vendedorId: "s1",
    vendedorNombre: "Luis",
    fecha: "2026-01-01T10:00:00.000Z"
  }, overrides);
}

const usuariosLegibles = [
  { id: "u1", nombre: "Ana", correo: "ana@example.com" },
  { id: "s1", nombre: "Luis", correo: "luis@example.com" },
  { id: "u3", nombre: "Eva", correo: "eva@example.com" }
];

function lecturaLegible(usuarios = usuariosLegibles) {
  return { legibles: true, usuarios };
}

const lecturaIlegible = { legibles: false, usuarios: [] };

// ---------------------------------------------------------------------------
// Nombre del vendedor (RF-1, RF-9, SP-7)
// ---------------------------------------------------------------------------

test("resolverNombreVendedor usa vendedorNombre válido aunque el usuario tenga otro nombre", () => {
  const app = cargarApp(createStorage({ [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles) }));
  const producto = crearProducto({ vendedorNombre: "Luis antiguo" });

  assert.equal(app.resolverNombreVendedor(producto, lecturaLegible()), "Luis antiguo");
});

test("resolverNombreVendedor trata vendedorNombre vacío como ausente y usa el usuario", () => {
  const app = cargarApp();

  assert.equal(app.resolverNombreVendedor(crearProducto({ vendedorNombre: "" }), lecturaLegible()), "Luis");
});

test("resolverNombreVendedor trata vendedorNombre con solo espacios como ausente", () => {
  const app = cargarApp();

  assert.equal(app.resolverNombreVendedor(crearProducto({ vendedorNombre: "   \n\t " }), lecturaLegible()), "Luis");
});

test("resolverNombreVendedor trata vendedorNombre que no es texto como ausente", () => {
  const app = cargarApp();
  const valores = [42, null, {}, ["Luis"], true];

  for (const valor of valores) {
    assert.equal(
      app.resolverNombreVendedor(crearProducto({ vendedorNombre: valor }), lecturaLegible()),
      "Luis",
      `valor no válido: ${JSON.stringify(valor)}`
    );
  }
});

test("resolverNombreVendedor usa el usuario cuando vendedorNombre no existe", () => {
  const app = cargarApp();
  const producto = crearProducto();
  delete producto.vendedorNombre;

  assert.equal(app.resolverNombreVendedor(producto, lecturaLegible()), "Luis");
});

test("resolverNombreVendedor devuelve null si no hay vendedorNombre ni usuario", () => {
  const app = cargarApp();
  const producto = crearProducto({ vendedorId: "inexistente", vendedorNombre: "" });

  assert.equal(app.resolverNombreVendedor(producto, lecturaLegible()), null);
});

test("resolverNombreVendedor devuelve null si el usuario no tiene nombre de texto", () => {
  const app = cargarApp();
  const usuarios = [{ id: "s1", nombre: "   " }];
  const producto = crearProducto({ vendedorNombre: "" });

  assert.equal(app.resolverNombreVendedor(producto, lecturaLegible(usuarios)), null);
});

test("resolverNombreVendedor devuelve el texto tal cual, sin interpretar HTML", () => {
  const app = cargarApp();
  const producto = crearProducto({ vendedorNombre: "<b>Luis</b>" });

  assert.equal(app.resolverNombreVendedor(producto, lecturaLegible()), "<b>Luis</b>");
});

test("resolverNombreVendedor devuelve null con usuarios ilegibles (D-9, R-2)", () => {
  const app = cargarApp();

  assert.equal(app.resolverNombreVendedor(crearProducto(), lecturaIlegible), null);
});

test("resolverNombreVendedor no lanza con un producto que no es objeto", () => {
  const app = cargarApp();

  assert.equal(app.resolverNombreVendedor(null, lecturaLegible()), null);
  assert.equal(app.resolverNombreVendedor("Luis", lecturaLegible()), null);
});

// ---------------------------------------------------------------------------
// Visibilidad (SP-9, RF-9)
// ---------------------------------------------------------------------------

test("esProductoVisible es verdadero si el vendedor existe en usuarios legibles", () => {
  const app = cargarApp();

  assert.equal(app.esProductoVisible(crearProducto(), lecturaLegible()), true);
});

test("esProductoVisible es falso si el vendedor no existe, aunque tenga vendedorNombre", () => {
  const app = cargarApp();
  const producto = crearProducto({ vendedorId: "fantasma", vendedorNombre: "Fantasma" });

  assert.equal(app.esProductoVisible(producto, lecturaLegible()), false);
});

test("esProductoVisible es falso para un producto sin id o con id vacío", () => {
  const app = cargarApp();
  const sinId = crearProducto();
  delete sinId.id;

  assert.equal(app.esProductoVisible(sinId, lecturaLegible()), false);
  assert.equal(app.esProductoVisible(crearProducto({ id: "   " }), lecturaLegible()), false);
});

test("esProductoVisible es falso si el producto no tiene vendedorId de texto", () => {
  const app = cargarApp();
  const sinVendedor = crearProducto();
  delete sinVendedor.vendedorId;

  assert.equal(app.esProductoVisible(sinVendedor, lecturaLegible()), false);
  assert.equal(app.esProductoVisible(crearProducto({ vendedorId: 7 }), lecturaLegible([{ id: 7, nombre: "X" }])), false);
});

test("esProductoVisible ignora usuarios sin id de texto", () => {
  const app = cargarApp();
  const usuarios = [{ nombre: "Sin identificador" }, { id: 7, nombre: "Numérico" }];

  assert.equal(app.esProductoVisible(crearProducto({ vendedorId: "s1" }), lecturaLegible(usuarios)), false);
  assert.equal(app.esProductoVisible(crearProducto({ vendedorId: "7" }), lecturaLegible(usuarios)), false);
});

test("esProductoVisible ignora entradas que no son objeto", () => {
  const app = cargarApp();

  assert.equal(app.esProductoVisible(null, lecturaLegible()), false);
  assert.equal(app.esProductoVisible("p1", lecturaLegible()), false);
  assert.equal(app.esProductoVisible(3, lecturaLegible()), false);
});

test("filtrarProductosVisibles conserva el orden de la entrada", () => {
  const app = cargarApp();
  const productos = [
    crearProducto({ id: "p3", vendedorId: "s1" }),
    crearProducto({ id: "p1", vendedorId: "fantasma" }),
    crearProducto({ id: "p2", vendedorId: "u1" }),
    crearProducto({ id: "p4", vendedorId: "u3" })
  ];

  const visibles = app.filtrarProductosVisibles(productos, lecturaLegible());

  assert.deepEqual(visibles.map((p) => p.id), ["p3", "p2", "p4"]);
});

test("filtrarProductosVisibles no muta la entrada y devuelve un array nuevo", () => {
  const app = cargarApp();
  const productos = [
    crearProducto({ id: "p1", vendedorId: "fantasma" }),
    crearProducto({ id: "p2", vendedorId: "s1" })
  ];
  const antes = JSON.stringify(productos);

  const visibles = app.filtrarProductosVisibles(productos, lecturaLegible());

  assert.notEqual(visibles, productos);
  assert.equal(JSON.stringify(productos), antes);
  assert.equal(productos.length, 2);
});

test("filtrarProductosVisibles devuelve lista vacía si la entrada no es array", () => {
  const app = cargarApp();

  assert.deepEqual(json(app.filtrarProductosVisibles(null, lecturaLegible())), []);
});

test("obtenerProductosVisibles oculta vendedores inexistentes con datos legibles", () => {
  const storage = createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: JSON.stringify([
      crearProducto({ id: "p1", vendedorId: "s1" }),
      crearProducto({ id: "p2", vendedorId: "borrado", vendedorNombre: "Borrado" })
    ])
  });
  const app = cargarApp(storage);

  assert.deepEqual(json(app.obtenerProductosVisibles()).map((p) => p.id), ["p1"]);
});

test("obtenerProductos sigue devolviendo la lista completa, incluidos los ocultos", () => {
  const storage = createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: JSON.stringify([
      crearProducto({ id: "p1", vendedorId: "s1" }),
      crearProducto({ id: "p2", vendedorId: "borrado" })
    ])
  });
  const app = cargarApp(storage);

  assert.deepEqual(json(app.obtenerProductos()).map((p) => p.id), ["p1", "p2"]);
});

// ---------------------------------------------------------------------------
// Lectura de usuarios con estado (D-9)
// ---------------------------------------------------------------------------

test("leerUsuariosLegibles devuelve legibles y usuarios sin avisar cuando la clave es válida", () => {
  const avisos = [];
  const storage = createStorage({ [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles) });
  const app = cargarApp(storage, avisos);

  const lectura = json(app.leerUsuariosLegibles());

  assert.equal(lectura.legibles, true);
  assert.equal(lectura.usuarios.length, usuariosLegibles.length);
  assert.equal(avisos.length, 0);
});

test("leerUsuariosLegibles es legible con una lista vacía", () => {
  const avisos = [];
  const app = cargarApp(createStorage({ [CLAVE_USUARIOS]: "[]" }), avisos);

  assert.deepEqual(json(app.leerUsuariosLegibles()), { legibles: true, usuarios: [] });
  assert.equal(avisos.length, 0);
});

const variantesIlegibles = [
  ["clave ausente", {}],
  ["JSON corrupto", { [CLAVE_USUARIOS]: "{no es json" }],
  ["cadena vacía", { [CLAVE_USUARIOS]: "" }],
  ["objeto en lugar de array", { [CLAVE_USUARIOS]: JSON.stringify({ id: "s1", nombre: "Luis" }) }],
  ["null JSON", { [CLAVE_USUARIOS]: "null" }],
  ["texto JSON", { [CLAVE_USUARIOS]: JSON.stringify("Luis") }]
];

for (const [descripcion, inicial] of variantesIlegibles) {
  test(`D-9: usuarios ilegibles (${descripcion}) no ocultan productos, no escriben y avisan una vez`, () => {
    const avisos = [];
    const productos = [
      crearProducto({ id: "p1", vendedorId: "fantasma", vendedorNombre: "Fantasma" }),
      crearProducto({ id: "p2", vendedorId: "s1" }),
      crearProducto({ id: "p3", vendedorId: "nadie" })
    ];
    const datos = Object.assign({}, inicial, { [CLAVE_PRODUCTOS]: JSON.stringify(productos) });
    const storage = createStorage(datos);
    const antes = JSON.stringify(storage.snapshot());
    const app = cargarApp(storage, avisos);

    const lectura = json(app.leerUsuariosLegibles());
    assert.equal(lectura.legibles, false);
    assert.deepEqual(lectura.usuarios, []);

    // Varias llamadas en la misma carga: un único aviso.
    const visibles = json(app.obtenerProductosVisibles());
    json(app.obtenerProductosVisibles());
    app.leerUsuariosLegibles();

    assert.deepEqual(visibles.map((p) => p.id), ["p1", "p2", "p3"]);
    assert.equal(avisos.length, 1);
    assert.equal(storage.writes.length, 0);
    assert.equal(JSON.stringify(storage.snapshot()), antes);
  });
}

test("D-9: con usuarios ilegibles el nombre es null aunque el producto tenga vendedorNombre", () => {
  const avisos = [];
  const storage = createStorage({ [CLAVE_USUARIOS]: "{roto" });
  const app = cargarApp(storage, avisos);
  const producto = crearProducto({ vendedorNombre: "Luis" });

  assert.equal(app.resolverNombreVendedor(producto, app.leerUsuariosLegibles()), null);
  assert.equal(app.esProductoVisible(producto, app.leerUsuariosLegibles()), true);
});

test("D-9: con usuarios ilegibles se siguen omitiendo productos sin id", () => {
  const avisos = [];
  const sinId = crearProducto();
  delete sinId.id;
  const storage = createStorage({
    [CLAVE_PRODUCTOS]: JSON.stringify([sinId, crearProducto({ id: "p2" })])
  });
  const app = cargarApp(storage, avisos);

  assert.deepEqual(json(app.obtenerProductosVisibles()).map((p) => p.id), ["p2"]);
});

test("D-9: cada carga de página emite su propio aviso", () => {
  const avisos = [];
  const storage = createStorage({ [CLAVE_USUARIOS]: "{roto" });

  cargarApp(storage, avisos).leerUsuariosLegibles();
  cargarApp(storage, avisos).leerUsuariosLegibles();

  assert.equal(avisos.length, 2);
});

test("productos con JSON corrupto dan lista vacía sin lanzar, con usuarios legibles", () => {
  const storage = createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: "[{roto"
  });
  const app = cargarApp(storage);

  assert.deepEqual(json(app.obtenerProductosVisibles()), []);
});

// ---------------------------------------------------------------------------
// Evaluación del vendedor (spec 004, T2; RF-2 a RF-7, RF-11)
// ---------------------------------------------------------------------------

// App base para construir pedidos con createOrder (misma forma que la de
// ratings.test.js). Solo se usa para fabricar datos de prueba.
const appBase = cargarApp();

function pedidoEntregado({ id, producto, compradorId = "u1" }) {
  return Object.assign(appBase.createOrder({
    id,
    buyerId: compradorId,
    buyerName: "Ana",
    sellerId: producto.vendedorId,
    sellerName: "Luis",
    product: appBase.createProductSnapshot(producto, 1),
    code: "00042",
    createdAt: "2026-01-01T10:00:00.000Z"
  }), {
    status: "Entregado",
    deliveredAt: "2026-01-02T10:00:00.000Z"
  });
}

function valoracion({ id, pedidoId, productoId, compradorId = "u1", estrellas, fecha = "2026-01-03T10:00:00.000Z" }) {
  return { id, pedidoId, productoId, compradorId, estrellas, comentario: null, fecha };
}

// entradas: [{ producto, estrellas: [4, 5] }]. Cada estrella genera un pedido
// Entregado y una valoración válida de ese pedido.
function sembrarEvaluaciones(entradas, { usuarios = usuariosLegibles, extraPedidos = [], extraValoraciones = [] } = {}) {
  const productos = [];
  const pedidos = [];
  const valoraciones = [];
  let n = 0;

  entradas.forEach(({ producto, estrellas = [] }) => {
    productos.push(producto);
    estrellas.forEach((estrella) => {
      n += 1;
      const pedidoId = `o${n}`;
      pedidos.push(pedidoEntregado({ id: pedidoId, producto }));
      valoraciones.push(valoracion({ id: `v${n}`, pedidoId, productoId: producto.id, estrellas: estrella }));
    });
  });

  return createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuarios),
    [CLAVE_PRODUCTOS]: JSON.stringify(productos),
    [CLAVE_PEDIDOS]: JSON.stringify(pedidos.concat(extraPedidos)),
    [CLAVE_VALORACIONES]: JSON.stringify(valoraciones.concat(extraValoraciones))
  });
}

// Evalúa como lo haría una página: productos completos y valoraciones validadas.
function evaluarVendedor(storage, vendedorId = "s1") {
  const app = cargarApp(storage);

  return json(app.calcularEvaluacionVendedor(
    app.obtenerProductos(),
    app.obtenerValoracionesValidas(),
    vendedorId
  ));
}

function textoEvaluacion(storage, vendedorId = "s1") {
  const app = cargarApp(storage);
  const evaluacion = app.calcularEvaluacionVendedor(
    app.obtenerProductos(),
    app.obtenerValoracionesValidas(),
    vendedorId
  );

  return app.formatearEvaluacionVendedor(evaluacion);
}

test("evaluación: medias 4 y 4,5 dan 4,25 y se muestran como 4,3 de 5 estrellas", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [4] },
    { producto: crearProducto({ id: "p2" }), estrellas: [4, 5] }
  ]);

  const evaluacion = evaluarVendedor(storage);

  assert.equal(evaluacion.hay, true);
  assert.equal(evaluacion.media, 4.25);
  assert.equal(evaluacion.productosValorados, 2);
  assert.equal(textoEvaluacion(storage), "4,3 de 5 estrellas");
});

test("evaluación: medias 2,25 y 5 dan 3,625 y se muestran como 3,6", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [2, 2, 2, 3] },
    { producto: crearProducto({ id: "p2" }), estrellas: [5] }
  ]);

  const evaluacion = evaluarVendedor(storage);

  assert.equal(evaluacion.media, 3.625);
  assert.equal(evaluacion.productosValorados, 2);
  assert.equal(textoEvaluacion(storage), "3,6 de 5 estrellas");
});

test("evaluación: un único producto con 5 se muestra como 5,0", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [5] }
  ]);

  assert.equal(evaluarVendedor(storage).media, 5);
  assert.equal(textoEvaluacion(storage), "5,0 de 5 estrellas");
});

test("evaluación: productos sin valoraciones válidas se excluyen y no cuentan como 0", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [4] },
    { producto: crearProducto({ id: "p2" }), estrellas: [] }
  ]);

  const evaluacion = evaluarVendedor(storage);

  assert.equal(evaluacion.media, 4);
  assert.equal(evaluacion.productosValorados, 1);
});

test("evaluación: productos de otro vendedor no entran", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1", vendedorId: "s1" }), estrellas: [4] },
    { producto: crearProducto({ id: "p3", vendedorId: "u3", vendedorNombre: "Eva" }), estrellas: [1] }
  ]);

  const evaluacion = evaluarVendedor(storage, "s1");

  assert.equal(evaluacion.media, 4);
  assert.equal(evaluacion.productosValorados, 1);
});

test("evaluación: un producto agotado cuenta", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1", cantidad: 0 }), estrellas: [2] },
    { producto: crearProducto({ id: "p2" }), estrellas: [4] }
  ]);

  const evaluacion = evaluarVendedor(storage);

  assert.equal(evaluacion.media, 3);
  assert.equal(evaluacion.productosValorados, 2);
});

test("evaluación: un producto eliminado no cuenta aunque sus valoraciones sigan en el almacenamiento", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [4] },
    { producto: crearProducto({ id: "p2" }), estrellas: [1] }
  ]);
  // p2 se elimina: sale de marketplace_productos, pero sus pedidos y valoraciones siguen.
  storage.setItem(CLAVE_PRODUCTOS, JSON.stringify([crearProducto({ id: "p1" })]));

  const evaluacion = evaluarVendedor(storage);

  assert.equal(evaluacion.media, 4);
  assert.equal(evaluacion.productosValorados, 1);
});

test("evaluación: sin productos valorados devuelve hay false y no muestra texto", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [] }
  ]);

  const evaluacion = evaluarVendedor(storage);

  assert.deepEqual(evaluacion, { hay: false, media: null, productosValorados: 0 });
  assert.equal(textoEvaluacion(storage), null);
});

test("evaluación: sin ponderar, una valoración pesa igual que 50 de otro producto", () => {
  const muchas = Array.from({ length: 50 }, () => 1);
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [5] },
    { producto: crearProducto({ id: "p2" }), estrellas: muchas }
  ]);

  const evaluacion = evaluarVendedor(storage);

  assert.equal(evaluacion.media, 3);
  assert.equal(evaluacion.productosValorados, 2);
  assert.equal(textoEvaluacion(storage), "3,0 de 5 estrellas");
});

test("formato: 4,24 se muestra como 4,2 y 4,25 como 4,3", () => {
  const app = cargarApp();

  assert.equal(app.formatearEvaluacionVendedor({ hay: true, media: 4.24, productosValorados: 2 }), "4,2 de 5 estrellas");
  assert.equal(app.formatearEvaluacionVendedor({ hay: true, media: 4.25, productosValorados: 2 }), "4,3 de 5 estrellas");
});

test("formato: sin evaluación devuelve null", () => {
  const app = cargarApp();

  assert.equal(app.formatearEvaluacionVendedor({ hay: false, media: null, productosValorados: 0 }), null);
  assert.equal(app.formatearEvaluacionVendedor(null), null);
});

test("formatearTextoProductosValorados distingue singular y plural", () => {
  const app = cargarApp();

  assert.equal(app.formatearTextoProductosValorados(1), "1 producto valorado");
  assert.equal(app.formatearTextoProductosValorados(2), "2 productos valorados");
  assert.equal(app.formatearTextoProductosValorados(12), "12 productos valorados");
});

test("formatearTextoProductosValorados devuelve null si no es entero positivo", () => {
  const app = cargarApp();
  const valores = [0, -1, 1.5, "2", NaN, null, undefined];

  for (const valor of valores) {
    assert.equal(app.formatearTextoProductosValorados(valor), null, `valor: ${String(valor)}`);
  }
});

test("base validada: 6 estrellas, duplicado del mismo pedido y huérfana no entran", () => {
  const storage = sembrarEvaluaciones(
    [{ producto: crearProducto({ id: "p1" }), estrellas: [5] }],
    {
      extraValoraciones: [
        // 6 estrellas: no válida.
        valoracion({ id: "v20", pedidoId: "o20", productoId: "p1", estrellas: 6 }),
        // Duplicado del mismo pedido o21: se conserva la más antigua (2 estrellas).
        valoracion({ id: "v21", pedidoId: "o21", productoId: "p1", estrellas: 2, fecha: "2026-01-04T10:00:00.000Z" }),
        valoracion({ id: "v22", pedidoId: "o21", productoId: "p1", estrellas: 1, fecha: "2026-01-05T10:00:00.000Z" }),
        // Huérfana: su pedido no existe.
        valoracion({ id: "v30", pedidoId: "no-existe", productoId: "p1", estrellas: 1 })
      ],
      extraPedidos: [
        pedidoEntregado({ id: "o20", producto: crearProducto({ id: "p1" }) }),
        pedidoEntregado({ id: "o21", producto: crearProducto({ id: "p1" }) })
      ]
    }
  );

  // Solo cuentan 5 (o1) y 2 (o21): media del producto 3,5.
  const evaluacion = evaluarVendedor(storage);

  assert.equal(evaluacion.media, 3.5);
  assert.equal(evaluacion.productosValorados, 1);
  assert.equal(textoEvaluacion(storage), "3,5 de 5 estrellas");
});

test("usuarios ilegibles: no hay evaluación (D-9, R-2)", () => {
  const legible = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [5] }
  ]);
  assert.equal(evaluarVendedor(legible).hay, true, "control: con usuarios legibles sí hay evaluación");

  const ilegible = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [5] }
  ]);
  ilegible.setItem(CLAVE_USUARIOS, "{roto");

  const evaluacion = evaluarVendedor(ilegible);

  assert.deepEqual(evaluacion, { hay: false, media: null, productosValorados: 0 });
  assert.equal(textoEvaluacion(ilegible), null);
});

test("calcularEvaluacionVendedor no escribe en localStorage", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [4, 5] }
  ]);

  evaluarVendedor(storage);
  evaluarVendedor(storage, "nadie");

  assert.equal(storage.writes.length, 0);
});

test("calcularEvaluacionVendedor sin vendedorId de texto devuelve hay false", () => {
  const app = cargarApp();
  const productos = [crearProducto({ id: "p1" })];
  const valoraciones = [];

  for (const vendedorId of [undefined, null, "", 7]) {
    assert.deepEqual(
      json(app.calcularEvaluacionVendedor(productos, valoraciones, vendedorId)),
      { hay: false, media: null, productosValorados: 0 }
    );
  }
});

// ---------------------------------------------------------------------------
// Filtro de visibilidad (T3, parte A): catálogo, búsqueda, detalle y comentarios
// ---------------------------------------------------------------------------

const CLAVE_SESION = "marketplace_sesion";
const sesionAna = { id: "u1", correo: "ana@example.com", nombre: "Ana" };

// Un producto visible (vendedor s1) y otro oculto (vendedor inexistente).
function almacenConOculto({ usuariosTexto = JSON.stringify(usuariosLegibles), comentarios = [] } = {}) {
  return createStorage({
    [CLAVE_USUARIOS]: usuariosTexto,
    [CLAVE_SESION]: JSON.stringify(sesionAna),
    [CLAVE_PRODUCTOS]: JSON.stringify([
      crearProducto({ id: "visible", vendedorId: "s1", vistas: 1 }),
      crearProducto({
        id: "oculto",
        vendedorId: "fantasma",
        vendedorNombre: "Fantasma",
        vistas: 5,
        comments: comentarios
      })
    ])
  });
}

function comentarioSembrado() {
  return json(cargarApp().createComment({
    id: "c1",
    parentId: null,
    authorId: "u1",
    authorName: "Ana",
    text: "Hola",
    createdAt: "2026-01-01T10:00:00.000Z"
  }));
}

// Nodo falso para ejecutar el modal sin DOM: cualquier propiedad o llamada
// devuelve otro nodo; las asignaciones se guardan tal cual.
function crearNodoFalso(nodos) {
  const destino = function nodoFalso() {};
  const nodo = new Proxy(destino, {
    get(objetivo, propiedad) {
      if (propiedad === Symbol.toPrimitive) {
        return () => "";
      }

      if (Object.prototype.hasOwnProperty.call(objetivo, propiedad)) {
        return objetivo[propiedad];
      }

      return nodo;
    },
    set(objetivo, propiedad, valor) {
      objetivo[propiedad] = valor;
      return true;
    },
    apply() {
      return nodo;
    }
  });

  nodos.push(nodo);
  return nodo;
}

function documentoFalso(nodos) {
  return {
    documentElement: { dataset: { pagina: "tests" } },
    body: crearNodoFalso(nodos),
    activeElement: null,
    addEventListener() {},
    removeEventListener() {},
    getElementById() {
      return null;
    },
    createElement() {
      return crearNodoFalso(nodos);
    }
  };
}

function cargarAppConDom(storage, avisos = []) {
  const nodos = [];
  const app = cargarApp(storage, avisos, {
    documento: documentoFalso(nodos),
    setTimeout: () => 0
  });

  return { app, nodos };
}

function textoAviso(nodos) {
  const aviso = nodos.find((nodo) => nodo.id === "aviso-flotante");
  return aviso ? aviso.textContent : null;
}

test("catálogo y búsqueda: obtenerProductosVisibles y filtrarProductosVisibles dan la misma lista", () => {
  const app = cargarApp(almacenConOculto());

  const porInicio = json(app.obtenerProductosVisibles()).map((producto) => producto.id);
  const porFiltro = json(app.filtrarProductosVisibles(
    app.obtenerProductos(),
    app.leerUsuariosLegibles()
  )).map((producto) => producto.id);

  assert.deepEqual(porInicio, ["visible"]);
  assert.deepEqual(porFiltro, porInicio);
});

test("index.js y busqueda.js listan con obtenerProductosVisibles y no con obtenerProductos", () => {
  for (const archivo of ["index.js", "busqueda.js"]) {
    const codigo = fs.readFileSync(path.join(__dirname, "..", archivo), "utf8");

    assert.match(codigo, /obtenerProductosVisibles\(\)/, archivo);
    assert.doesNotMatch(codigo, /obtenerProductos\(\)/, archivo);
  }
});

test("detalle: abrir un producto oculto muestra el aviso, no suma vistas y no escribe", () => {
  const storage = almacenConOculto();
  const { app, nodos } = cargarAppConDom(storage);
  const antes = storage.snapshot()[CLAVE_PRODUCTOS];
  let terminado = false;
  storage.writes.length = 0;

  app.abrirModalProducto("oculto", () => {
    terminado = true;
  });

  assert.equal(textoAviso(nodos), "Este producto ya no está disponible.");
  assert.equal(terminado, true);
  assert.equal(storage.writes.length, 0);
  assert.equal(storage.snapshot()[CLAVE_PRODUCTOS], antes);
});

test("detalle: abrir un producto visible suma vistas y guarda la lista completa sin perder ocultos", () => {
  const storage = almacenConOculto();
  const { app } = cargarAppConDom(storage);
  storage.writes.length = 0;

  app.abrirModalProducto("visible", null);

  const guardados = JSON.parse(storage.snapshot()[CLAVE_PRODUCTOS]);

  assert.deepEqual(storage.writes, [CLAVE_PRODUCTOS]);
  assert.equal(guardados.length, 2);
  assert.equal(guardados.find((producto) => producto.id === "visible").vistas, 2);
  assert.equal(guardados.find((producto) => producto.id === "oculto").vistas, 5);
});

test("D-9: con usuarios ilegibles el detalle abre cualquier producto y suma vistas como antes", () => {
  const storage = almacenConOculto({ usuariosTexto: "{roto" });
  const { app, nodos } = cargarAppConDom(storage, []);
  storage.writes.length = 0;

  app.abrirModalProducto("oculto", null);

  const guardados = JSON.parse(storage.snapshot()[CLAVE_PRODUCTOS]);

  assert.equal(textoAviso(nodos), null);
  assert.equal(guardados.find((producto) => producto.id === "oculto").vistas, 6);
});

test("comentarios: getProductComments y el hilo no devuelven nada de un producto oculto", () => {
  const app = cargarApp(almacenConOculto({ comentarios: [comentarioSembrado()] }));

  assert.deepEqual(json(app.getProductComments("oculto")), {
    ok: false,
    reason: "seller_not_found"
  });
  assert.deepEqual(json(app.obtenerHiloProducto("oculto")), {
    ok: false,
    reason: "seller_not_found"
  });
  assert.equal(json(app.getProductComments("visible")).ok, true);
});

test("comentarios: añadir, editar y borrar sobre un producto oculto dan seller_not_found sin escribir", () => {
  const storage = almacenConOculto({ comentarios: [comentarioSembrado()] });
  const app = cargarApp(storage);
  const antes = storage.snapshot();
  storage.writes.length = 0;

  assert.equal(app.addProductComment("oculto", "Hola", null, sesionAna).reason, "seller_not_found");
  assert.equal(app.editProductComment("oculto", "c1", "Cambio", sesionAna).reason, "seller_not_found");
  assert.equal(app.deleteProductComment("oculto", "c1", sesionAna).reason, "seller_not_found");

  assert.equal(storage.writes.length, 0);
  assert.deepEqual(storage.snapshot(), antes);
});

test("D-9: con usuarios ilegibles los comentarios de cualquier producto funcionan como antes", () => {
  const storage = almacenConOculto({
    usuariosTexto: "{roto",
    comentarios: [comentarioSembrado()]
  });
  const app = cargarApp(storage, []);

  assert.equal(json(app.getProductComments("oculto")).ok, true);
  assert.equal(app.addProductComment("oculto", "Hola", null, sesionAna).ok, true);
  assert.equal(json(app.obtenerHiloProducto("oculto")).ok, true);
  assert.equal(app.deleteProductComment("oculto", "c1", sesionAna).ok, true);
});

// ---------------------------------------------------------------------------
// Bloqueo de valoración por vendedor inexistente (T3, parte B; D-10, A)
// ---------------------------------------------------------------------------

// Pedido del comprador sesionAna sobre p1, vendido por vendedorId.
function almacenParaValorar({
  usuariosTexto = JSON.stringify(usuariosLegibles),
  vendedorId = "fantasma",
  estado = "Entregado"
} = {}) {
  const producto = crearProducto({ id: "p1", vendedorId: vendedorId, vendedorNombre: "Vendedor" });
  const pedido = estado === "Entregado"
    ? pedidoEntregado({ id: "o1", producto })
    : appBase.createOrder({
      id: "o1",
      buyerId: "u1",
      buyerName: "Ana",
      sellerId: producto.vendedorId,
      sellerName: "Vendedor",
      product: appBase.createProductSnapshot(producto, 1),
      code: "00042",
      createdAt: "2026-01-01T10:00:00.000Z"
    });

  return createStorage({
    [CLAVE_USUARIOS]: usuariosTexto,
    [CLAVE_SESION]: JSON.stringify(sesionAna),
    [CLAVE_PRODUCTOS]: JSON.stringify([producto]),
    [CLAVE_PEDIDOS]: JSON.stringify([pedido]),
    [CLAVE_VALORACIONES]: "[]"
  });
}

test("A: puedeValorarPedido con vendedor inexistente y usuarios legibles da seller_not_found", () => {
  const app = cargarApp();
  const producto = crearProducto({ id: "p1", vendedorId: "fantasma" });
  const pedido = pedidoEntregado({ id: "o1", producto });

  assert.deepEqual(
    json(app.puedeValorarPedido(pedido, producto, sesionAna, [], lecturaLegible())),
    { ok: false, reason: "seller_not_found" }
  );
});

test("A: puedeValorarPedido con vendedor existente sigue ok; con usuarios ilegibles no bloquea", () => {
  const app = cargarApp();
  const productoDeS1 = crearProducto({ id: "p1", vendedorId: "s1" });
  const pedidoDeS1 = pedidoEntregado({ id: "o1", producto: productoDeS1 });
  const productoFantasma = crearProducto({ id: "p1", vendedorId: "fantasma" });
  const pedidoFantasma = pedidoEntregado({ id: "o1", producto: productoFantasma });

  assert.deepEqual(
    json(app.puedeValorarPedido(pedidoDeS1, productoDeS1, sesionAna, [], lecturaLegible())),
    { ok: true }
  );
  assert.deepEqual(
    json(app.puedeValorarPedido(pedidoFantasma, productoFantasma, sesionAna, [], lecturaIlegible)),
    { ok: true }
  );
  assert.deepEqual(
    json(app.puedeValorarPedido(pedidoFantasma, productoFantasma, sesionAna, [])),
    { ok: true }
  );
});

test("A: un pedido no Entregado conserva su motivo aunque el vendedor no exista", () => {
  const app = cargarApp();
  const producto = crearProducto({ id: "p1", vendedorId: "fantasma" });
  const pendiente = appBase.createOrder({
    id: "o1",
    buyerId: "u1",
    buyerName: "Ana",
    sellerId: "fantasma",
    sellerName: "Vendedor",
    product: appBase.createProductSnapshot(producto, 1),
    code: "00042",
    createdAt: "2026-01-01T10:00:00.000Z"
  });

  assert.equal(pendiente.status, "Pendiente");
  assert.equal(
    app.puedeValorarPedido(pendiente, producto, sesionAna, [], lecturaLegible()).reason,
    "invalid_state"
  );
});

test("A: obtenerEstadoValoracionPedido distingue vendedor inexistente y conserva el resto de estados", () => {
  const app = cargarApp();
  const producto = crearProducto({ id: "p1", vendedorId: "fantasma" });
  const pedido = pedidoEntregado({ id: "o1", producto });

  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, producto, sesionAna, [], lecturaLegible()),
    "vendedor_inexistente"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, producto, sesionAna, [], lecturaIlegible),
    "sin_valorar"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, null, sesionAna, [], lecturaLegible()),
    "producto_eliminado"
  );
});

test("A: enviarValoracion con vendedor inexistente y usuarios legibles da seller_not_found y no guarda", () => {
  const storage = almacenParaValorar();
  const app = cargarApp(storage);
  storage.writes.length = 0;

  assert.deepEqual(
    json(app.enviarValoracion("o1", 4, "Bien", sesionAna, { id: "v1" })),
    { ok: false, reason: "seller_not_found" }
  );
  assert.equal(storage.writes.length, 0);
  assert.equal(storage.snapshot()[CLAVE_VALORACIONES], "[]");
});

test("A: enviarValoracion con vendedor existente sigue guardando", () => {
  const storage = almacenParaValorar({ vendedorId: "s1" });
  const app = cargarApp(storage);

  const resultado = json(app.enviarValoracion("o1", 4, "Bien", sesionAna, { id: "v1" }));
  const guardadas = JSON.parse(storage.snapshot()[CLAVE_VALORACIONES]);

  assert.equal(resultado.ok, true);
  assert.equal(guardadas.length, 1);
  assert.equal(guardadas[0].pedidoId, "o1");
});

test("A: enviarValoracion de un pedido Pendiente conserva invalid_state", () => {
  const storage = almacenParaValorar({ estado: "Pendiente" });
  const app = cargarApp(storage);

  assert.equal(
    app.enviarValoracion("o1", 4, "Bien", sesionAna, { id: "v1" }).reason,
    "invalid_state"
  );
});

test("D-10: con usuarios ilegibles enviarValoracion no bloquea por vendedor inexistente", () => {
  const storage = almacenParaValorar({ usuariosTexto: "{roto" });
  const app = cargarApp(storage, []);

  const resultado = json(app.enviarValoracion("o1", 4, "Bien", sesionAna, { id: "v1" }));

  assert.notEqual(resultado.reason, "seller_not_found");
  assert.equal(resultado.ok, true);
});

// ---------------------------------------------------------------------------
// T4. Información del vendedor en la tarjeta.
// ---------------------------------------------------------------------------

const TEXTO_EVALUACION_2 = "Evaluación del vendedor: 4,3 de 5 estrellas (2 productos valorados)";

function contextoDesde(storage) {
  return cargarApp(storage).obtenerContextoVendedores();
}

function almacenEvaluadoT4(usuarios = usuariosLegibles) {
  return sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1" }), estrellas: [4] },
    { producto: crearProducto({ id: "p2" }), estrellas: [4, 5] }
  ], { usuarios });
}

test("T4 construirInfoVendedor: con nombre y evaluación da las dos líneas y el texto accesible completo", () => {
  const storage = almacenEvaluadoT4();
  const app = cargarApp(storage);
  const info = json(app.construirInfoVendedor(crearProducto({ id: "p1" }), app.obtenerContextoVendedores()));

  assert.deepEqual(info, {
    nombreVisible: "Vendedor: Luis",
    evaluacionVisible: TEXTO_EVALUACION_2,
    textoAccesible: "Vendedor: Luis, evaluación 4,3 de 5 estrellas (2 productos valorados)"
  });
});

test("T4 construirInfoVendedor: sin evaluación solo muestra el nombre, sin sustitutos", () => {
  const storage = createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: JSON.stringify([crearProducto({ id: "p1" })])
  });
  const app = cargarApp(storage);
  const info = json(app.construirInfoVendedor(crearProducto({ id: "p1" }), app.obtenerContextoVendedores()));

  assert.deepEqual(info, {
    nombreVisible: "Vendedor: Luis",
    evaluacionVisible: null,
    textoAccesible: "Vendedor: Luis"
  });
  assert.doesNotMatch(JSON.stringify(info), /Sin evaluación|0 estrellas|0 valoraciones/);
});

test("T4 construirInfoVendedor: sin nombre pero con evaluación usa la etiqueta de evaluación (D-4)", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1", vendedorNombre: "" }), estrellas: [4, 5] }
  ], { usuarios: [{ id: "s1", nombre: "" }, { id: "u1", nombre: "Ana" }] });
  const app = cargarApp(storage);
  const info = json(app.construirInfoVendedor(
    crearProducto({ id: "p1", vendedorNombre: "" }),
    app.obtenerContextoVendedores()
  ));

  assert.deepEqual(info, {
    nombreVisible: null,
    evaluacionVisible: "Evaluación del vendedor: 4,5 de 5 estrellas (1 producto valorado)",
    textoAccesible: "Evaluación del vendedor: 4,5 de 5 estrellas (1 producto valorado)"
  });
});

test("T4 construirInfoVendedor: sin nombre ni evaluación devuelve null", () => {
  const app = cargarApp(createStorage({ [CLAVE_USUARIOS]: "[]" }));
  const contexto = app.obtenerContextoVendedores();

  assert.equal(
    app.construirInfoVendedor(crearProducto({ id: "p1", vendedorNombre: "" , vendedorId: "nadie" }), contexto),
    null
  );
});

test("T4 construirInfoVendedor: con usuarios ilegibles devuelve null (D-9)", () => {
  const avisos = [];
  const storage = almacenEvaluadoT4();
  storage.setItem(CLAVE_USUARIOS, "{roto");
  const app = cargarApp(storage, avisos);
  const contexto = app.obtenerContextoVendedores();

  assert.equal(app.construirInfoVendedor(crearProducto({ id: "p1" }), contexto), null);
  assert.equal(
    app.construirInfoVendedor(crearProducto({ id: "p1" }), { productos: [], lectura: { legibles: false, usuarios: [] }, valoraciones: [] }),
    null
  );
});

test("T4 construirInfoVendedor: singular y plural de productos valorados", () => {
  const app = cargarApp(almacenEvaluadoT4());
  const contexto = app.obtenerContextoVendedores();
  const soloUno = json(app.construirInfoVendedor(
    crearProducto({ id: "p1" }),
    Object.assign({}, contexto, {
      valoraciones: contexto.valoraciones.filter((valoracion) => valoracion.productoId === "p1")
    })
  ));

  assert.equal(soloUno.textoAccesible, "Vendedor: Luis, evaluación 4,0 de 5 estrellas (1 producto valorado)");
  assert.equal(soloUno.evaluacionVisible, "Evaluación del vendedor: 4,0 de 5 estrellas (1 producto valorado)");

  const varios = json(app.construirInfoVendedor(crearProducto({ id: "p1" }), contexto));
  assert.match(varios.textoAccesible, /\(2 productos valorados\)$/);
});

test("T4 construirInfoVendedor: no muestra correo, contraseña ni identificador del vendedor", () => {
  const usuarios = [{ id: "vend-77", nombre: "Luis", correo: "luis@example.com", contrasena: "secreto" }];
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1", vendedorId: "vend-77", vendedorNombre: "Luis" }), estrellas: [5] }
  ], { usuarios });
  const app = cargarApp(storage);
  const info = app.construirInfoVendedor(
    crearProducto({ id: "p1", vendedorId: "vend-77", vendedorNombre: "Luis" }),
    app.obtenerContextoVendedores()
  );
  const texto = JSON.stringify(json(info));

  assert.notEqual(info, null);
  assert.doesNotMatch(texto, /@/);
  assert.doesNotMatch(texto, /luis@example\.com/);
  assert.doesNotMatch(texto, /vend-77/);
  assert.doesNotMatch(texto, /secreto/);
});

test("T4 construirInfoVendedor: nombre con HTML se devuelve como texto plano", () => {
  const storage = almacenEvaluadoT4();
  const app = cargarApp(storage);
  const producto = crearProducto({ id: "p1", vendedorNombre: "<b>Luis</b>" });
  const info = json(app.construirInfoVendedor(producto, app.obtenerContextoVendedores()));

  assert.equal(info.nombreVisible, "Vendedor: <b>Luis</b>");
  assert.equal(info.textoAccesible, "Vendedor: <b>Luis</b>, evaluación 4,3 de 5 estrellas (2 productos valorados)");
});

test("T4 obtenerContextoVendedores lee una vez sin escribir y devuelve la base validada", () => {
  const storage = almacenEvaluadoT4();
  const app = cargarApp(storage);
  const contexto = json(app.obtenerContextoVendedores());

  assert.equal(contexto.lectura.legibles, true);
  assert.equal(contexto.productos.length, 2);
  assert.equal(contexto.valoraciones.length, 3);
  assert.equal(storage.writes.length, 0);
});

test("T4 obtenerContextoVendedores con usuarios ilegibles marca legibles false, avisa una vez y no escribe", () => {
  const avisos = [];
  const storage = almacenEvaluadoT4();
  storage.setItem(CLAVE_USUARIOS, "{roto");
  const writesAntes = storage.writes.length;
  const app = cargarApp(storage, avisos);
  const contexto = json(app.obtenerContextoVendedores());

  assert.equal(contexto.lectura.legibles, false);
  assert.deepEqual(contexto.valoraciones, []);
  assert.equal(avisos.length, 1);
  assert.equal(storage.writes.length, writesAntes);
});

// Fake DOM con hijos y textos registrados, para ejecutar crearTarjetaProducto.
function crearElementoFalsoT4(etiqueta) {
  return {
    tagName: String(etiqueta).toUpperCase(),
    className: "",
    textContent: "",
    attributes: {},
    children: [],
    dataset: {},
    style: {},
    disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    setAttribute(clave, valor) { this.attributes[clave] = String(valor); },
    getAttribute(clave) { return Object.prototype.hasOwnProperty.call(this.attributes, clave) ? this.attributes[clave] : null; },
    appendChild(hijo) { this.children.push(hijo); return hijo; },
    append(...hijos) { this.children.push(...hijos); },
    addEventListener() {},
    removeEventListener() {},
    focus() {},
    remove() {}
  };
}

function documentoFalsoT4() {
  return {
    documentElement: { dataset: { pagina: "tests" } },
    body: crearElementoFalsoT4("body"),
    activeElement: null,
    addEventListener() {},
    removeEventListener() {},
    getElementById() { return null; },
    querySelectorAll() { return []; },
    createElement: crearElementoFalsoT4
  };
}

function buscarNodosT4(nodo, predicado, acumulado = []) {
  if (predicado(nodo)) {
    acumulado.push(nodo);
  }

  nodo.children.forEach((hijo) => buscarNodosT4(hijo, predicado, acumulado));
  return acumulado;
}

function bloqueVendedorT4(tarjeta) {
  const bloques = buscarNodosT4(tarjeta, (nodo) => nodo.className === "tarjeta-vendedor");
  return bloques.length === 1 ? bloques[0] : null;
}

test("T4 crearTarjetaProducto con contexto muestra líneas visibles ocultas al lector y texto accesible completo", () => {
  const storage = almacenEvaluadoT4();
  const app = cargarApp(storage, [], { documento: documentoFalsoT4() });
  const tarjeta = app.crearTarjetaProducto(crearProducto({ id: "p1" }), () => {}, app.obtenerContextoVendedores());
  const bloque = bloqueVendedorT4(tarjeta);

  assert.notEqual(bloque, null);
  assert.equal(bloque.tagName, "P");
  assert.equal(bloque.children.length, 3);
  assert.equal(bloque.children[0].textContent, "Vendedor: Luis");
  assert.equal(bloque.children[0].getAttribute("aria-hidden"), "true");
  assert.equal(bloque.children[1].textContent, TEXTO_EVALUACION_2);
  assert.equal(bloque.children[1].getAttribute("aria-hidden"), "true");
  assert.equal(bloque.children[2].tagName, "SPAN");
  assert.equal(bloque.children[2].className, "solo-lector");
  assert.equal(
    bloque.children[2].textContent,
    "Vendedor: Luis, evaluación 4,3 de 5 estrellas (2 productos valorados)"
  );
});

test("T4 crearTarjetaProducto sin evaluación solo añade el nombre, sin sustitutos", () => {
  const storage = createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: JSON.stringify([crearProducto({ id: "p1" })])
  });
  const app = cargarApp(storage, [], { documento: documentoFalsoT4() });
  const tarjeta = app.crearTarjetaProducto(crearProducto({ id: "p1" }), () => {}, app.obtenerContextoVendedores());
  const bloque = bloqueVendedorT4(tarjeta);
  const texto = JSON.stringify(json(bloque.children.map((hijo) => hijo.textContent)));

  assert.equal(bloque.children.length, 2);
  assert.equal(bloque.children[0].textContent, "Vendedor: Luis");
  assert.equal(bloque.children[1].textContent, "Vendedor: Luis");
  assert.doesNotMatch(texto, /Sin evaluación|estrellas|0/);
});

test("T4 crearTarjetaProducto muestra el nombre con HTML como texto, sin elementos hijos", () => {
  const storage = almacenEvaluadoT4();
  const app = cargarApp(storage, [], { documento: documentoFalsoT4() });
  const producto = crearProducto({ id: "p1", vendedorNombre: "<b>Luis</b>" });
  const tarjeta = app.crearTarjetaProducto(producto, () => {}, app.obtenerContextoVendedores());
  const bloque = bloqueVendedorT4(tarjeta);

  assert.equal(bloque.children[0].textContent, "Vendedor: <b>Luis</b>");
  assert.equal(buscarNodosT4(tarjeta, (nodo) => nodo.tagName === "B").length, 0);
});

test("T4 crearTarjetaProducto sin contexto lo obtiene por sí misma", () => {
  const storage = almacenEvaluadoT4();
  const app = cargarApp(storage, [], { documento: documentoFalsoT4() });
  const tarjeta = app.crearTarjetaProducto(crearProducto({ id: "p1" }), () => {});

  assert.equal(bloqueVendedorT4(tarjeta).children[1].textContent, TEXTO_EVALUACION_2);
});

test("T4 crearTarjetaProducto usa el contexto recibido aunque el almacenamiento tenga más datos", () => {
  const storage = almacenEvaluadoT4();
  const app = cargarApp(storage, [], { documento: documentoFalsoT4() });
  const sinValoraciones = { productos: [], lectura: { legibles: true, usuarios: usuariosLegibles }, valoraciones: [] };
  const tarjeta = app.crearTarjetaProducto(crearProducto({ id: "p1" }), () => {}, sinValoraciones);

  assert.equal(bloqueVendedorT4(tarjeta).children.length, 2);
});

test("T4 crearTarjetaProducto con usuarios ilegibles no añade bloque de vendedor (D-9)", () => {
  const storage = almacenEvaluadoT4();
  storage.setItem(CLAVE_USUARIOS, "{roto");
  const avisos = [];
  const app = cargarApp(storage, avisos, { documento: documentoFalsoT4() });
  const tarjeta = app.crearTarjetaProducto(crearProducto({ id: "p1" }), () => {}, app.obtenerContextoVendedores());

  assert.equal(bloqueVendedorT4(tarjeta), null);
  assert.doesNotMatch(JSON.stringify(json(tarjeta.children.map((hijo) => hijo.className))), /tarjeta-vendedor/);
});

test("T4 index.js y busqueda.js leen el contexto una vez por render y lo pasan a cada tarjeta", () => {
  for (const archivo of ["index.js", "busqueda.js"]) {
    const codigo = fs.readFileSync(path.join(__dirname, "..", archivo), "utf8");
    const lecturas = codigo.match(/obtenerContextoVendedores\(\)/g) || [];

    assert.equal(lecturas.length, 1, archivo);
    assert.match(codigo, /const contexto = obtenerContextoVendedores\(\);/, archivo);
    assert.match(codigo, /crearTarjetaProducto\(producto, \w+, contexto\)/, archivo);
  }
});

function luminanciaRelativa(hex) {
  const canales = [1, 3, 5].map((indice) => parseInt(hex.slice(indice, indice + 2), 16) / 255);
  const [r, g, b] = canales.map((c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(colorA, colorB) {
  const [claro, oscuro] = [luminanciaRelativa(colorA), luminanciaRelativa(colorB)].sort((a, b) => b - a);
  return (claro + 0.05) / (oscuro + 0.05);
}

test("T4 index.css: .tarjeta-vendedor no desborda y su texto tiene contraste de al menos 4,5:1", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "index.css"), "utf8");
  const bloque = css.match(/\.tarjeta-vendedor\s*\{([^}]*)\}/);

  assert.notEqual(bloque, null);
  assert.match(bloque[1], /overflow-wrap:\s*anywhere/);
  assert.match(bloque[1], /color:\s*var\(--texto\)/);
  assert.doesNotMatch(bloque[1], /width:\s*\d{3,}px/);

  const texto = "#111c17";
  const fondoTarjeta = "#fffdf6";
  assert.ok(contraste(texto, fondoTarjeta) >= 4.5);
});

// ---------------------------------------------------------------------------
// T5. Información del vendedor en el modal de detalle.
// ---------------------------------------------------------------------------

function abrirModalT5(storage, idProducto = "p1", avisos = []) {
  const documento = documentoFalsoT4();
  const app = cargarApp(storage, avisos, {
    documento,
    setTimeout: () => 0
  });

  app.abrirModalProducto(idProducto, null);
  return { app, documento };
}

function bloqueVendedorModalT5(documento) {
  const bloques = buscarNodosT4(documento.body, (nodo) => nodo.className === "modal-vendedor");
  return bloques.length === 1 ? bloques[0] : null;
}

test("T5 abrirModalProducto añade div.modal-vendedor en la zona de datos con el mismo texto que la tarjeta", () => {
  const storage = almacenEvaluadoT4();
  const { app, documento } = abrirModalT5(storage, "p1");
  const tarjeta = app.crearTarjetaProducto(crearProducto({ id: "p1" }), () => {}, app.obtenerContextoVendedores());
  const bloqueTarjeta = bloqueVendedorT4(tarjeta);
  const bloqueModal = bloqueVendedorModalT5(documento);
  const contenido = buscarNodosT4(documento.body, (nodo) => nodo.className === "modal-contenido")[0];

  assert.notEqual(bloqueModal, null);
  assert.equal(bloqueModal.tagName, "DIV");
  assert.equal(contenido.children.includes(bloqueModal), true);
  assert.equal(contenido.children[1].id, "modal-titulo-producto");
  assert.equal(contenido.children[2], bloqueModal);
  assert.equal(contenido.children[3].className, "modal-precio");

  assert.equal(bloqueModal.children.length, 3);
  assert.equal(bloqueModal.children[0].className, "modal-vendedor-linea");
  assert.equal(bloqueModal.children[0].getAttribute("aria-hidden"), "true");
  assert.equal(bloqueModal.children[0].textContent, "Vendedor: Luis");
  assert.equal(bloqueModal.children[1].className, "modal-vendedor-linea");
  assert.equal(bloqueModal.children[1].getAttribute("aria-hidden"), "true");
  assert.equal(bloqueModal.children[1].textContent, TEXTO_EVALUACION_2);
  assert.equal(bloqueModal.children[2].tagName, "SPAN");
  assert.equal(bloqueModal.children[2].className, "solo-lector");
  assert.equal(
    bloqueModal.children[2].textContent,
    "Vendedor: Luis, evaluación 4,3 de 5 estrellas (2 productos valorados)"
  );

  assert.deepEqual(
    bloqueModal.children.map((hijo) => [hijo.textContent, hijo.getAttribute("aria-hidden"), hijo.className === "solo-lector"]),
    bloqueTarjeta.children.map((hijo) => [hijo.textContent, hijo.getAttribute("aria-hidden"), hijo.className === "solo-lector"])
  );
});

test("T5 abrirModalProducto sin evaluación muestra solo el nombre del vendedor, sin sustitutos", () => {
  const storage = createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: JSON.stringify([crearProducto({ id: "p1" })])
  });
  const { documento } = abrirModalT5(storage, "p1");
  const bloqueModal = bloqueVendedorModalT5(documento);
  const texto = JSON.stringify(json(bloqueModal.children.map((hijo) => hijo.textContent)));

  assert.notEqual(bloqueModal, null);
  assert.equal(bloqueModal.children.length, 2);
  assert.equal(bloqueModal.children[0].textContent, "Vendedor: Luis");
  assert.equal(bloqueModal.children[0].getAttribute("aria-hidden"), "true");
  assert.equal(bloqueModal.children[1].className, "solo-lector");
  assert.equal(bloqueModal.children[1].textContent, "Vendedor: Luis");
  assert.doesNotMatch(texto, /Sin evaluación|estrellas|0/);
});

test("T5 abrirModalProducto sin nombre pero con evaluación muestra la línea de evaluación (D-4)", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1", vendedorNombre: "" }), estrellas: [4, 5] }
  ], { usuarios: [{ id: "s1", nombre: "" }, { id: "u1", nombre: "Ana" }] });
  const { documento } = abrirModalT5(storage, "p1");
  const bloqueModal = bloqueVendedorModalT5(documento);

  assert.notEqual(bloqueModal, null);
  assert.equal(bloqueModal.children.length, 2);
  assert.equal(bloqueModal.children[0].getAttribute("aria-hidden"), "true");
  assert.equal(
    bloqueModal.children[0].textContent,
    "Evaluación del vendedor: 4,5 de 5 estrellas (1 producto valorado)"
  );
  assert.equal(bloqueModal.children[1].className, "solo-lector");
  assert.equal(
    bloqueModal.children[1].textContent,
    "Evaluación del vendedor: 4,5 de 5 estrellas (1 producto valorado)"
  );
});

test("T5 abrirModalProducto muestra nombre con HTML como texto plano y no añade acciones ni formularios", () => {
  const storage = sembrarEvaluaciones([
    { producto: crearProducto({ id: "p1", vendedorNombre: "<b>Luis</b>" }), estrellas: [5] }
  ]);
  const { documento } = abrirModalT5(storage, "p1");
  const bloqueModal = bloqueVendedorModalT5(documento);

  assert.notEqual(bloqueModal, null);
  assert.equal(bloqueModal.children[0].textContent, "Vendedor: <b>Luis</b>");
  assert.equal(buscarNodosT4(bloqueModal, (nodo) => ["B", "BUTTON", "FORM", "INPUT", "A"].includes(nodo.tagName)).length, 0);
});

test("T5 abrirModalProducto con usuarios ilegibles no añade bloque de vendedor (D-9)", () => {
  const storage = almacenEvaluadoT4();
  storage.setItem(CLAVE_USUARIOS, "{roto");
  const avisos = [];
  const { documento } = abrirModalT5(storage, "p1", avisos);
  const modales = buscarNodosT4(documento.body, (nodo) => nodo.className === "modal-producto");

  assert.equal(modales.length, 1);
  assert.equal(bloqueVendedorModalT5(documento), null);
});

test("T5 abrirModalProducto conserva la media del producto sobre la imagen y el resto del modal (RF-8)", () => {
  const storage = almacenEvaluadoT4();
  const { documento } = abrirModalT5(storage, "p1");
  const distintivoProducto = buscarNodosT4(documento.body, (nodo) => nodo.className === "modal-media-valoracion")[0];
  const bloqueModal = bloqueVendedorModalT5(documento);

  assert.notEqual(distintivoProducto, undefined);
  assert.notEqual(bloqueModal, null);
  assert.equal(distintivoProducto.children[0].textContent, "4,0 de 5 estrellas · 1 valoración");
  assert.equal(distintivoProducto.children[1].textContent, "Media: 4,0 de 5 estrellas. 1 valoración.");
  assert.equal(bloqueModal.children[1].textContent, TEXTO_EVALUACION_2);
  assert.equal(buscarNodosT4(documento.body, (nodo) => nodo.className === "modal-detalles").length, 1);
  assert.equal(buscarNodosT4(documento.body, (nodo) => nodo.className === "modal-compra").length, 1);
  assert.equal(buscarNodosT4(documento.body, (nodo) => nodo.className === "modal-comentarios").length, 1);
});

test("T5 index.css: .modal-vendedor no desborda y su texto tiene contraste de al menos 4,5:1", () => {
  const css = fs.readFileSync(path.join(__dirname, "..", "index.css"), "utf8");
  const bloque = css.match(/\.modal-vendedor\s*\{([^}]*)\}/);

  assert.notEqual(bloque, null);
  assert.match(bloque[1], /overflow-wrap:\s*anywhere/);
  assert.match(bloque[1], /color:\s*var\(--texto\)/);
  assert.match(bloque[1], /min-width:\s*0/);
  assert.doesNotMatch(bloque[1], /width:\s*\d{3,}px/);

  const texto = "#111c17";
  const fondoModal = "#fffdf6";
  assert.ok(contraste(texto, fondoModal) >= 4.5);
});

// ---------------------------------------------------------------------------
// T6. Compatibilidad, robustez y fallback de datos.
// ---------------------------------------------------------------------------

test("T6 producto antiguo sin vendedorNombre usa el nombre actual del usuario en tarjeta y modal", () => {
  const antiguo = crearProducto({ id: "p-antiguo", vendedorId: "s1" });
  delete antiguo.vendedorNombre;
  const usuarios = [
    { id: "u1", nombre: "Ana", correo: "ana@example.com" },
    { id: "s1", nombre: "Luis Actual", correo: "luis@example.com" }
  ];
  const storage = sembrarEvaluaciones([
    { producto: antiguo, estrellas: [4, 5] }
  ], { usuarios });

  const { app, documento } = abrirModalT5(storage, "p-antiguo");
  const visibles = json(app.obtenerProductosVisibles());
  const contexto = app.obtenerContextoVendedores();
  const info = json(app.construirInfoVendedor(antiguo, contexto));
  const tarjeta = app.crearTarjetaProducto(antiguo, () => {}, contexto);
  const bloqueTarjeta = bloqueVendedorT4(tarjeta);
  const bloqueModal = bloqueVendedorModalT5(documento);

  assert.deepEqual(visibles.map((p) => p.id), ["p-antiguo"]);
  assert.deepEqual(info, {
    nombreVisible: "Vendedor: Luis Actual",
    evaluacionVisible: "Evaluación del vendedor: 4,5 de 5 estrellas (1 producto valorado)",
    textoAccesible: "Vendedor: Luis Actual, evaluación 4,5 de 5 estrellas (1 producto valorado)"
  });
  assert.notEqual(bloqueTarjeta, null);
  assert.equal(bloqueTarjeta.children[0].textContent, "Vendedor: Luis Actual");
  assert.equal(
    bloqueTarjeta.children[1].textContent,
    "Evaluación del vendedor: 4,5 de 5 estrellas (1 producto valorado)"
  );
  assert.notEqual(bloqueModal, null);
  assert.equal(bloqueModal.children[0].textContent, "Vendedor: Luis Actual");
  assert.equal(
    bloqueModal.children[1].textContent,
    "Evaluación del vendedor: 4,5 de 5 estrellas (1 producto valorado)"
  );
});

test("T6 vendedorNombre vacío, con espacios o no texto usa el nombre del usuario en tarjeta y modal", () => {
  const variantes = ["", "   \t\n ", null, 42, false, {}, ["Luis"]];

  for (const variante of variantes) {
    const producto = crearProducto({ id: "p1", vendedorId: "s1", vendedorNombre: variante });
    const storage = sembrarEvaluaciones([
      { producto, estrellas: [5] }
    ]);
    const { app, documento } = abrirModalT5(storage, "p1");
    const tarjeta = app.crearTarjetaProducto(producto, () => {}, app.obtenerContextoVendedores());
    const bloqueTarjeta = bloqueVendedorT4(tarjeta);
    const bloqueModal = bloqueVendedorModalT5(documento);

    assert.equal(bloqueTarjeta.children[0].textContent, "Vendedor: Luis");
    assert.equal(bloqueModal.children[0].textContent, "Vendedor: Luis");
  }
});

test("T6 productos corruptos se omiten sin excepción en visibilidad, evaluación, contexto e info", () => {
  const sinId = crearProducto({ vendedorNombre: "Luis" });
  delete sinId.id;
  const sinVendedor = crearProducto({ id: "p-sin-vendedor", vendedorNombre: "Luis" });
  delete sinVendedor.vendedorId;
  const vendedorNumerico = crearProducto({ id: "p-num", vendedorId: 7, vendedorNombre: "Siete" });
  const idVacio = crearProducto({ id: "   ", vendedorId: "s1" });
  const idNumerico = crearProducto({ id: 99, vendedorId: "s1" });
  const productoValido = crearProducto({ id: "p-valido", vendedorId: "s1", vendedorNombre: "Luis" });
  const corruptos = [null, undefined, "texto", 123, [], sinId, idVacio, idNumerico, sinVendedor, vendedorNumerico];

  const pedidoValido = pedidoEntregado({ id: "o-valido", producto: productoValido });
  const valoracionValida = valoracion({ id: "v-valida", pedidoId: "o-valido", productoId: "p-valido", estrellas: 4 });
  const valoracionDeCorrupto = valoracion({ id: "v-corrupta", pedidoId: "o-valido", productoId: "p-num", estrellas: 1 });

  const storage = createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles.concat([null, { id: 7, nombre: "Siete" }])),
    [CLAVE_PRODUCTOS]: JSON.stringify(corruptos.concat([productoValido])),
    [CLAVE_PEDIDOS]: JSON.stringify([pedidoValido]),
    [CLAVE_VALORACIONES]: JSON.stringify([valoracionValida, valoracionDeCorrupto])
  });
  const app = cargarApp(storage);
  const lectura = app.leerUsuariosLegibles();
  const lecturaConNulos = { legibles: true, usuarios: [null, undefined, "malo", { id: "s1", nombre: "Luis" }] };

  for (const corrupto of corruptos) {
    assert.equal(app.esProductoVisible(corrupto, lectura), false);
    assert.equal(app.esProductoVisible(corrupto, lecturaConNulos), false);
    assert.equal(app.construirInfoVendedor(corrupto, app.obtenerContextoVendedores()), null);
  }

  assert.equal(app.resolverNombreVendedor(productoValido, lecturaConNulos), "Luis");
  assert.equal(app.esProductoVisible(productoValido, lecturaConNulos), true);
  assert.deepEqual(json(app.obtenerProductosVisibles()).map((p) => p.id), ["p-valido"]);

  const contexto = app.obtenerContextoVendedores();
  const evaluacion = json(app.calcularEvaluacionVendedor(contexto.productos, contexto.valoraciones, "s1"));
  const infoValido = json(app.construirInfoVendedor(productoValido, contexto));

  assert.deepEqual(evaluacion, { hay: true, media: 4, productosValorados: 1 });
  assert.deepEqual(infoValido, {
    nombreVisible: "Vendedor: Luis",
    evaluacionVisible: "Evaluación del vendedor: 4,0 de 5 estrellas (1 producto valorado)",
    textoAccesible: "Vendedor: Luis, evaluación 4,0 de 5 estrellas (1 producto valorado)"
  });
});

test("T6 claves ausentes (productos, usuarios y valoraciones) no lanzan excepciones", () => {
  const producto = crearProducto({ id: "p1", vendedorId: "s1", vendedorNombre: "Luis" });

  // Todas las claves ausentes
  const appVacia = cargarApp(createStorage({}), []);
  assert.deepEqual(json(appVacia.obtenerProductosVisibles()), []);
  assert.deepEqual(
    json(appVacia.calcularEvaluacionVendedor(appVacia.obtenerProductos(), appVacia.obtenerValoracionesValidas(), "s1")),
    { hay: false, media: null, productosValorados: 0 }
  );
  assert.equal(appVacia.construirInfoVendedor(producto, appVacia.obtenerContextoVendedores()), null);

  // Solo falta marketplace_productos
  const appSinProductos = cargarApp(createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_VALORACIONES]: "[]"
  }));
  assert.deepEqual(json(appSinProductos.obtenerProductosVisibles()), []);
  assert.deepEqual(
    json(appSinProductos.calcularEvaluacionVendedor(
      appSinProductos.obtenerProductos(),
      appSinProductos.obtenerValoracionesValidas(),
      "s1"
    )),
    { hay: false, media: null, productosValorados: 0 }
  );

  // Solo falta marketplace_valoraciones
  const appSinValoraciones = cargarApp(createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: JSON.stringify([producto])
  }));
  assert.deepEqual(json(appSinValoraciones.obtenerProductosVisibles()).map((p) => p.id), ["p1"]);
  assert.deepEqual(json(appSinValoraciones.construirInfoVendedor(producto, appSinValoraciones.obtenerContextoVendedores())), {
    nombreVisible: "Vendedor: Luis",
    evaluacionVisible: null,
    textoAccesible: "Vendedor: Luis"
  });
});

test("T6 JSON corrupto en cada clave no lanza excepciones", () => {
  const producto = crearProducto({ id: "p1", vendedorId: "s1", vendedorNombre: "Luis" });
  const pedido = pedidoEntregado({ id: "o1", producto });
  const val = valoracion({ id: "v1", pedidoId: "o1", productoId: "p1", estrellas: 5 });

  // marketplace_productos corrupto
  const appProdRoto = cargarApp(createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: "[{roto",
    [CLAVE_PEDIDOS]: JSON.stringify([pedido]),
    [CLAVE_VALORACIONES]: JSON.stringify([val])
  }));
  assert.deepEqual(json(appProdRoto.obtenerProductosVisibles()), []);
  assert.deepEqual(
    json(appProdRoto.calcularEvaluacionVendedor(
      appProdRoto.obtenerProductos(),
      appProdRoto.obtenerValoracionesValidas(),
      "s1"
    )),
    { hay: false, media: null, productosValorados: 0 }
  );

  // marketplace_valoraciones corrupto
  const appValRota = cargarApp(createStorage({
    [CLAVE_USUARIOS]: JSON.stringify(usuariosLegibles),
    [CLAVE_PRODUCTOS]: JSON.stringify([producto]),
    [CLAVE_PEDIDOS]: JSON.stringify([pedido]),
    [CLAVE_VALORACIONES]: "[{roto"
  }));
  assert.deepEqual(json(appValRota.obtenerProductosVisibles()).map((p) => p.id), ["p1"]);
  assert.deepEqual(json(appValRota.construirInfoVendedor(producto, appValRota.obtenerContextoVendedores())), {
    nombreVisible: "Vendedor: Luis",
    evaluacionVisible: null,
    textoAccesible: "Vendedor: Luis"
  });

  // Las tres claves con JSON corrupto a la vez
  const appTodoRoto = cargarApp(createStorage({
    [CLAVE_USUARIOS]: "{roto",
    [CLAVE_PRODUCTOS]: "[{roto",
    [CLAVE_VALORACIONES]: "[{roto"
  }), []);
  assert.deepEqual(json(appTodoRoto.obtenerProductosVisibles()), []);
  assert.equal(appTodoRoto.construirInfoVendedor(producto, appTodoRoto.obtenerContextoVendedores()), null);
});

test("T6 fallback D-9 de punta a punta: con marketplace_usuarios ausente o corrupta muestra todos los productos con id sin nombre ni evaluación en inicio, búsqueda, tarjeta y modal", () => {
  const sinId = crearProducto({ vendedorId: "s1" });
  delete sinId.id;
  const pConVendedor = crearProducto({ id: "p1", vendedorId: "s1", vendedorNombre: "Luis" });
  const pHuerfano = crearProducto({ id: "p2", vendedorId: "fantasma", vendedorNombre: "Fantasma" });
  const pedido = pedidoEntregado({ id: "o1", producto: pConVendedor });
  const val = valoracion({ id: "v1", pedidoId: "o1", productoId: "p1", estrellas: 5 });

  for (const caso of [
    { nombre: "ausente", usuariosRaw: null },
    { nombre: "corrupta", usuariosRaw: "{json-roto" }
  ]) {
    const inicial = {
      [CLAVE_PRODUCTOS]: JSON.stringify([pConVendedor, pHuerfano, sinId]),
      [CLAVE_PEDIDOS]: JSON.stringify([pedido]),
      [CLAVE_VALORACIONES]: JSON.stringify([val])
    };
    if (caso.usuariosRaw !== null) {
      inicial[CLAVE_USUARIOS] = caso.usuariosRaw;
    }

    const storage = createStorage(inicial);
    const avisos = [];
    const documento = documentoFalsoT4();
    const app = cargarApp(storage, avisos, {
      documento,
      setTimeout: () => 0
    });

    // Inicio y búsqueda: obtenerProductosVisibles devuelve todos los que tienen id válido
    const visibles = json(app.obtenerProductosVisibles());
    assert.deepEqual(visibles.map((p) => p.id), ["p1", "p2"], caso.nombre);

    // Tarjetas: sin bloque de vendedor (sin nombre ni evaluación)
    const contexto = app.obtenerContextoVendedores();
    for (const prod of visibles) {
      const tarjetaConContexto = app.crearTarjetaProducto(prod, () => {}, contexto);
      const tarjetaSinContexto = app.crearTarjetaProducto(prod, () => {});
      assert.equal(bloqueVendedorT4(tarjetaConContexto), null, `${caso.nombre} tarjeta con contexto ${prod.id}`);
      assert.equal(bloqueVendedorT4(tarjetaSinContexto), null, `${caso.nombre} tarjeta sin contexto ${prod.id}`);
    }

    // Modal de detalle: abre ambos productos visibles sin bloque de vendedor
    for (const prod of visibles) {
      const docModal = documentoFalsoT4();
      const appModal = cargarApp(storage, [], {
        documento: docModal,
        setTimeout: () => 0
      });
      appModal.abrirModalProducto(prod.id, null);
      const modales = buscarNodosT4(docModal.body, (nodo) => nodo.className === "modal-producto");
      assert.equal(modales.length, 1, `${caso.nombre} modal abierto ${prod.id}`);
      assert.equal(bloqueVendedorModalT5(docModal), null, `${caso.nombre} modal sin vendedor ${prod.id}`);
    }

    assert.equal(avisos.length, 1, `${caso.nombre} un único aviso por carga`);
  }
});

test("T6 ninguna función nueva escribe ni borra en localStorage y las claves permanecen idénticas", () => {
  const storage = almacenEvaluadoT4();
  const clavesAntes = Object.keys(storage.snapshot());
  const instantaneaAntes = storage.snapshot();
  storage.writes.length = 0;

  let llamadasSetItem = 0;
  let llamadasRemoveItem = 0;
  const setOriginal = storage.setItem.bind(storage);
  const removeOriginal = storage.removeItem.bind(storage);
  storage.setItem = (k, v) => {
    llamadasSetItem += 1;
    return setOriginal(k, v);
  };
  storage.removeItem = (k) => {
    llamadasRemoveItem += 1;
    return removeOriginal(k);
  };

  const app = cargarApp(storage, [], { documento: documentoFalsoT4() });
  const producto = crearProducto({ id: "p1", vendedorId: "s1", vendedorNombre: "Luis" });

  const lectura = app.leerUsuariosLegibles();
  const nombre = app.resolverNombreVendedor(producto, lectura);
  const visible = app.esProductoVisible(producto, lectura);
  const visibles = app.filtrarProductosVisibles(app.obtenerProductos(), lectura);
  const visiblesDirectos = app.obtenerProductosVisibles();
  const evaluacion = app.calcularEvaluacionVendedor(
    app.obtenerProductos(),
    app.obtenerValoracionesValidas(),
    "s1"
  );
  const textoEval = app.formatearEvaluacionVendedor(evaluacion);
  const textoCant = app.formatearTextoProductosValorados(evaluacion.productosValorados);
  const contexto = app.obtenerContextoVendedores();
  const info = app.construirInfoVendedor(producto, contexto);
  const bloque = app.crearBloqueVendedor(info);
  const tarjetaConContexto = app.crearTarjetaProducto(producto, () => {}, contexto);
  const tarjetaSinContexto = app.crearTarjetaProducto(producto, () => {});

  assert.equal(nombre, "Luis");
  assert.equal(visible, true);
  assert.equal(visibles.length, 2);
  assert.equal(visiblesDirectos.length, 2);
  assert.equal(textoEval, "4,3 de 5 estrellas");
  assert.equal(textoCant, "2 productos valorados");
  assert.notEqual(bloque, null);
  assert.notEqual(tarjetaConContexto, null);
  assert.notEqual(tarjetaSinContexto, null);

  assert.equal(llamadasSetItem, 0);
  assert.equal(llamadasRemoveItem, 0);
  assert.equal(storage.writes.length, 0);
  assert.deepEqual(Object.keys(storage.snapshot()), clavesAntes);
  assert.deepEqual(storage.snapshot(), instantaneaAntes);
});

test("T6 los datos de otro vendedor no se mezclan ni en el nombre ni en la evaluación", () => {
  const pLuis1 = crearProducto({ id: "p1", vendedorId: "s1", vendedorNombre: "Luis" });
  const pLuis2 = crearProducto({ id: "p2", vendedorId: "s1" });
  delete pLuis2.vendedorNombre;
  const pEva = crearProducto({ id: "p3", vendedorId: "u3", vendedorNombre: "Eva" });
  const pAnaSinVal = crearProducto({ id: "p4", vendedorId: "u1", vendedorNombre: "Ana" });

  const storage = sembrarEvaluaciones([
    { producto: pLuis1, estrellas: [4] },
    { producto: pLuis2, estrellas: [5] },
    { producto: pEva, estrellas: [1, 1, 1] },
    { producto: pAnaSinVal, estrellas: [] }
  ]);

  const app = cargarApp(storage, [], { documento: documentoFalsoT4() });
  const contexto = app.obtenerContextoVendedores();

  const infoLuis1 = json(app.construirInfoVendedor(pLuis1, contexto));
  const infoLuis2 = json(app.construirInfoVendedor(pLuis2, contexto));
  const infoEva = json(app.construirInfoVendedor(pEva, contexto));
  const infoAna = json(app.construirInfoVendedor(pAnaSinVal, contexto));

  assert.deepEqual(infoLuis1, {
    nombreVisible: "Vendedor: Luis",
    evaluacionVisible: "Evaluación del vendedor: 4,5 de 5 estrellas (2 productos valorados)",
    textoAccesible: "Vendedor: Luis, evaluación 4,5 de 5 estrellas (2 productos valorados)"
  });
  assert.deepEqual(infoLuis2, infoLuis1);
  assert.doesNotMatch(JSON.stringify(infoLuis1), /Vendedor: Eva|Vendedor: Ana|1,0 de 5/);

  assert.deepEqual(infoEva, {
    nombreVisible: "Vendedor: Eva",
    evaluacionVisible: "Evaluación del vendedor: 1,0 de 5 estrellas (1 producto valorado)",
    textoAccesible: "Vendedor: Eva, evaluación 1,0 de 5 estrellas (1 producto valorado)"
  });
  assert.doesNotMatch(JSON.stringify(infoEva), /Vendedor: Luis|Vendedor: Ana|4,5 de 5/);

  assert.deepEqual(infoAna, {
    nombreVisible: "Vendedor: Ana",
    evaluacionVisible: null,
    textoAccesible: "Vendedor: Ana"
  });
  assert.doesNotMatch(JSON.stringify(infoAna), /Vendedor: Luis|Vendedor: Eva|estrellas/);
});

