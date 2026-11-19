const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  const failKeys = new Set();
  const failAt = new Map();
  const writeCounts = new Map();
  const readCounts = new Map();
  const readOverrides = new Map();

  let failWrites = false;
  let writeError = null;

  return {
    getItem(key) {
      const readIndex = (readCounts.get(key) || 0) + 1;
      readCounts.set(key, readIndex);

      const overrides = readOverrides.get(key);

      if (overrides && overrides.has(readIndex)) {
        return overrides.get(readIndex);
      }

      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      const writeIndex = (writeCounts.get(key) || 0) + 1;
      writeCounts.set(key, writeIndex);

      const blocked = failWrites ||
        failKeys.has(key) ||
        (failAt.get(key) || []).includes(writeIndex);

      if (blocked) {
        throw writeError || new Error("storage write failed");
      }

      data.set(key, String(value));
    },
    removeItem(key) {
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
    get failWrites() {
      return failWrites;
    },
    set failWrites(value) {
      failWrites = Boolean(value);
    },
    get failKeys() {
      return failKeys;
    },
    get writeError() {
      return writeError;
    },
    set writeError(value) {
      writeError = value;
    },
    failWriteAt(key, indexes) {
      failAt.set(key, indexes.slice());
    },
    overrideRead(key, readIndex, value) {
      if (!readOverrides.has(key)) {
        readOverrides.set(key, new Map());
      }

      readOverrides.get(key).set(readIndex, value);
    },
    writeCount(key) {
      return writeCounts.get(key) || 0;
    },
    resetFailures() {
      failWrites = false;
      failKeys.clear();
      failAt.clear();
      writeCounts.clear();
      writeError = null;
    },
    resetReads() {
      readCounts.clear();
      readOverrides.clear();
    },
    totalReads() {
      return Array.from(readCounts.values())
        .reduce((total, count) => total + count, 0);
    }
  };
}

function loadApp(storage = createStorage()) {
  const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const document = {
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
    console,
    setTimeout,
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

const app = loadApp();

const usuarios = [
  { id: "u1", nombre: "Ana", correo: "ana@example.com" },
  { id: "s1", nombre: "Luis", correo: "luis@example.com" },
  { id: "u3", nombre: "Eva", correo: "eva@example.com" }
];

const sesionComprador = { id: "u1", correo: "ana@example.com", nombre: "Ana" };

function json(value) {
  return JSON.parse(JSON.stringify(value));
}

function createProduct(overrides = {}) {
  return Object.assign({
    id: "p1",
    nombre: "Libro de cálculo",
    categoria: "Libros",
    precio: 10,
    imagen: "data:image/jpeg;base64,AAA",
    cantidad: 10,
    vendedorId: "s1",
    vendedorNombre: "Luis"
  }, overrides);
}

function createStoredOrder(overrides = {}) {
  return Object.assign(
    app.createOrder({
      id: "o1",
      buyerId: "u1",
      buyerName: "Ana",
      sellerId: "s1",
      sellerName: "Luis",
      product: app.createProductSnapshot(createProduct(), 2),
      code: "00042",
      createdAt: "2026-01-01T10:00:00.000Z"
    }),
    {
      status: "Entregado",
      deliveredAt: "2026-01-02T10:00:00.000Z"
    },
    overrides
  );
}

function createValoracion(overrides = {}) {
  return Object.assign({
    id: "v1",
    pedidoId: "o1",
    productoId: "p1",
    compradorId: "u1",
    estrellas: 5,
    comentario: "Muy bien",
    fecha: "2026-01-03T10:00:00.000Z"
  }, overrides);
}

const KEYS = {
  usuarios: "marketplace_usuarios",
  sesion: "marketplace_sesion",
  productos: "marketplace_productos",
  pedidos: "marketplace_pedidos",
  mensajes: "marketplace_mensajes",
  valoraciones: "marketplace_valoraciones"
};

const productoBase = createProduct({
  vendedorId: "s1",
  vendedorNombre: "Luis"
});

function resetStorage(initial = {}) {
  app.localStorage.resetFailures();
  app.localStorage.resetReads();
  app.localStorage.clear();

  Object.keys(initial).forEach((key) => {
    const value = initial[key];
    app.localStorage.setItem(key, typeof value === "string" ? value : JSON.stringify(value));
  });

  app.localStorage.resetFailures();
  app.localStorage.resetReads();
}

function storageKeys() {
  const keys = [];

  for (let index = 0; index < app.localStorage.length; index += 1) {
    keys.push(app.localStorage.key(index));
  }

  return keys.sort();
}

function seedEnvio(options = {}) {
  const initial = {
    [KEYS.usuarios]: options.usuarios === undefined ? usuarios : options.usuarios,
    [KEYS.productos]: options.productos === undefined ? [productoBase] : options.productos,
    [KEYS.pedidos]: options.pedidos === undefined ? [createStoredOrder()] : options.pedidos
  };
  const sesion = options.sesion === undefined ? sesionComprador : options.sesion;

  if (sesion !== null) {
    initial[KEYS.sesion] = sesion;
  }

  if (options.valoraciones !== undefined) {
    initial[KEYS.valoraciones] = options.valoraciones;
  }

  if (options.mensajes !== undefined) {
    initial[KEYS.mensajes] = options.mensajes;
  }

  resetStorage(initial);
}

function storedValoraciones() {
  const raw = app.localStorage.getItem(KEYS.valoraciones);
  return raw === null ? null : JSON.parse(raw);
}

function opcionesEnvio(overrides = {}) {
  return Object.assign({
    id: "v1",
    now: () => new Date("2026-03-01T10:00:00.000Z")
  }, overrides);
}

test("validarEstrellas accepts every integer from 1 to 5", () => {
  [1, 2, 3, 4, 5].forEach((valor) => {
    assert.deepEqual(json(app.validarEstrellas(valor)), { ok: true, value: valor });
  });
});

test("validarEstrellas rejects empty, non-integer and out-of-range selections", () => {
  [0, 6, -1, 1.5, 4.5, "4", "", "   ", null, undefined, NaN, Infinity, {}, [], true].forEach(
    (valor) => {
      const resultado = app.validarEstrellas(valor);

      assert.equal(resultado.ok, false);
      assert.equal(resultado.reason, "invalid_stars");
    }
  );
});

test("normalizarComentarioValoracion treats absence and whitespace as no comment", () => {
  [null, undefined, "", "   ", "\n\t "].forEach((comentario) => {
    assert.deepEqual(
      json(app.normalizarComentarioValoracion(comentario)),
      { ok: true, value: null }
    );
  });
});

test("normalizarComentarioValoracion trims and preserves plain text", () => {
  assert.deepEqual(
    json(app.normalizarComentarioValoracion("  Hola <b>mundo</b>  ")),
    { ok: true, value: "Hola <b>mundo</b>" }
  );
  assert.deepEqual(
    json(app.normalizarComentarioValoracion("línea 1\nlínea 2")),
    { ok: true, value: "línea 1\nlínea 2" }
  );
});

test("normalizarComentarioValoracion counts code points with a 500 limit", () => {
  const enLimite = app.normalizarComentarioValoracion("😀".repeat(500));
  const pasado = app.normalizarComentarioValoracion("😀".repeat(501));

  assert.equal(enLimite.ok, true);
  assert.equal(Array.from(enLimite.value).length, 500);
  assert.equal(pasado.ok, false);
  assert.equal(pasado.reason, "too_long");
});

test("normalizarComentarioValoracion trims spaces before applying the 500 limit", () => {
  const enLimite = app.normalizarComentarioValoracion("  " + "a".repeat(500) + "  ");
  const pasado = app.normalizarComentarioValoracion("  " + "a".repeat(501) + "  ");

  assert.equal(enLimite.ok, true);
  assert.equal(enLimite.value, "a".repeat(500));
  assert.equal(pasado.ok, false);
  assert.equal(pasado.reason, "too_long");
});

test("normalizarComentarioValoracion rejects non-text comments", () => {
  [42, {}, [], true].forEach((comentario) => {
    const resultado = app.normalizarComentarioValoracion(comentario);

    assert.equal(resultado.ok, false);
    assert.equal(resultado.reason, "invalid_comment");
  });
});

test("crearValoracion builds a whitelisted record and normalizes the comment", () => {
  const entrada = {
    id: "v1",
    pedidoId: "o1",
    productoId: "p1",
    compradorId: "u1",
    estrellas: 4,
    comentario: "  Buen estado  ",
    fecha: "2026-01-03T10:00:00.000Z",
    correo: "ana@example.com",
    contrasena: "secreto",
    compradorNombre: "Ana",
    vendedorNombre: "Luis",
    extra: true
  };
  const resultado = app.crearValoracion(entrada);

  assert.deepEqual(json(resultado), {
    id: "v1",
    pedidoId: "o1",
    productoId: "p1",
    compradorId: "u1",
    estrellas: 4,
    comentario: "Buen estado",
    fecha: "2026-01-03T10:00:00.000Z"
  });
  assert.equal(entrada.comentario, "  Buen estado  ");
});

test("crearValoracion omits an absent comment", () => {
  const resultado = app.crearValoracion({
    id: "v1",
    pedidoId: "o1",
    productoId: "p1",
    compradorId: "u1",
    estrellas: 3,
    comentario: "   ",
    fecha: "2026-01-03T10:00:00.000Z"
  });

  assert.equal(Object.prototype.hasOwnProperty.call(resultado, "comentario"), false);
});

test("esValoracionAlmacenadaValida accepts valid records with and without comment", () => {
  const sinComentario = createValoracion();
  delete sinComentario.comentario;

  assert.equal(app.esValoracionAlmacenadaValida(createValoracion()), true);
  assert.equal(app.esValoracionAlmacenadaValida(sinComentario), true);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ comentario: null })), true);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ comentario: "   " })), true);
  assert.equal(
    app.esValoracionAlmacenadaValida(createValoracion({ comentario: "😀".repeat(500) })),
    true
  );
});

test("esValoracionAlmacenadaValida rejects malformed and private records", () => {
  assert.equal(app.esValoracionAlmacenadaValida(null), false);
  assert.equal(app.esValoracionAlmacenadaValida([]), false);
  assert.equal(app.esValoracionAlmacenadaValida("texto"), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ id: "" })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ pedidoId: "  " })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ productoId: "" })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ compradorId: "" })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ estrellas: 0 })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ estrellas: 6 })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ estrellas: 4.5 })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ estrellas: "5" })), false);
  assert.equal(
    app.esValoracionAlmacenadaValida(createValoracion({ comentario: "😀".repeat(501) })),
    false
  );
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ comentario: 42 })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ fecha: "no-es-fecha" })), false);
  assert.equal(app.esValoracionAlmacenadaValida(createValoracion({ fecha: 42 })), false);
  assert.equal(
    app.esValoracionAlmacenadaValida(createValoracion({ correo: "ana@example.com" })),
    false
  );
  assert.equal(
    app.esValoracionAlmacenadaValida(createValoracion({ contrasena: "secreto" })),
    false
  );
  assert.equal(
    app.esValoracionAlmacenadaValida(createValoracion({ compradorNombre: "Ana" })),
    false
  );
});

test("seleccionarValoracionesUnicas filters structurally invalid records", () => {
  const resultado = app.seleccionarValoracionesUnicas([
    null,
    createValoracion({ estrellas: 0 }),
    createValoracion(),
    createValoracion({ id: "v2", pedidoId: "o2", productoId: "p2" })
  ]);

  assert.equal(resultado.length, 2);
  assert.equal(resultado[0].pedidoId, "o1");
  assert.equal(resultado[1].pedidoId, "o2");
});

test("seleccionarValoracionesUnicas keeps the oldest record per order", () => {
  const tarde = createValoracion({ id: "v-tarde", fecha: "2026-02-01T10:00:00.000Z" });
  const temprano = createValoracion({ id: "v-temprano", fecha: "2026-01-01T10:00:00.000Z" });
  const resultado = app.seleccionarValoracionesUnicas([tarde, temprano]);

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "v-temprano");
  assert.equal(tarde.id, "v-tarde");
});

test("seleccionarValoracionesUnicas breaks date ties by id as text", () => {
  const fecha = "2026-01-01T10:00:00.000Z";
  const resultado = app.seleccionarValoracionesUnicas([
    createValoracion({ id: "b", fecha: fecha }),
    createValoracion({ id: "a", fecha: fecha })
  ]);

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "a");
});

test("seleccionarValoracionesUnicas compares numeric-looking ids as text", () => {
  const fecha = "2026-01-01T10:00:00.000Z";
  const resultado = app.seleccionarValoracionesUnicas([
    createValoracion({ id: "9", fecha: fecha }),
    createValoracion({ id: "10", fecha: fecha })
  ]);

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "10");
});

test("seleccionarValoracionesUnicas keeps different orders of the same product", () => {
  const resultado = app.seleccionarValoracionesUnicas([
    createValoracion({ id: "v1", pedidoId: "o1" }),
    createValoracion({ id: "v2", pedidoId: "o2" })
  ]);

  assert.equal(resultado.length, 2);
});

test("resolverValoracionesValidas accepts a delivered order with matching data", () => {
  const resultado = app.resolverValoracionesValidas(
    [createValoracion()],
    [createStoredOrder()],
    [createProduct()],
    usuarios
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "v1");
});

test("resolverValoracionesValidas rejects pending, cancelled and malformed orders", () => {
  const pendiente = createStoredOrder({ status: "Pendiente", deliveredAt: null });
  const cancelado = createStoredOrder({
    status: "Cancelado",
    deliveredAt: null,
    cancelledAt: "2026-01-02T10:00:00.000Z",
    cancelledBy: "buyer",
    stockReturned: true
  });
  const malformado = createStoredOrder({ total: 999 });

  [pendiente, cancelado, malformado].forEach((pedido) => {
    const resultado = app.resolverValoracionesValidas(
      [createValoracion()],
      [pedido],
      [createProduct()],
      usuarios
    );

    assert.equal(resultado.length, 0);
  });
});

test("resolverValoracionesValidas rejects mismatched product or buyer", () => {
  const productoAjeno = createValoracion({ productoId: "p2" });
  const compradorAjeno = createValoracion({ compradorId: "u3" });

  [productoAjeno, compradorAjeno].forEach((valoracion) => {
    const resultado = app.resolverValoracionesValidas(
      [valoracion],
      [createStoredOrder()],
      [createProduct()],
      usuarios
    );

    assert.equal(resultado.length, 0);
  });
});

test("resolverValoracionesValidas rejects missing participants or current product", () => {
  const sinComprador = usuarios.filter((usuario) => usuario.id !== "u1");
  const sinVendedor = usuarios.filter((usuario) => usuario.id !== "s1");

  assert.equal(
    app.resolverValoracionesValidas(
      [createValoracion()],
      [createStoredOrder()],
      [createProduct()],
      sinComprador
    ).length,
    0
  );
  assert.equal(
    app.resolverValoracionesValidas(
      [createValoracion()],
      [createStoredOrder()],
      [createProduct()],
      sinVendedor
    ).length,
    0
  );
  assert.equal(
    app.resolverValoracionesValidas(
      [createValoracion()],
      [createStoredOrder()],
      [],
      usuarios
    ).length,
    0
  );
  assert.equal(
    app.resolverValoracionesValidas(
      [createValoracion()],
      [createStoredOrder()],
      [createProduct({ vendedorId: "s2" })],
      usuarios
    ).length,
    0
  );
});

test("resolverValoracionesValidas deduplicates valid records deterministically", () => {
  const tarde = createValoracion({ id: "v-b", fecha: "2026-02-01T10:00:00.000Z" });
  const temprano = createValoracion({ id: "v-z", fecha: "2026-01-01T10:00:00.000Z" });
  const resultado = app.resolverValoracionesValidas(
    [tarde, temprano],
    [createStoredOrder()],
    [createProduct()],
    usuarios
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "v-z");
});

test("resolverValoracionesValidas lets a valid rating survive an invalid older duplicate", () => {
  const antiguaInvalida = createValoracion({
    id: "v-old",
    productoId: "p2",
    fecha: "2026-01-01T10:00:00.000Z"
  });
  const nuevaValida = createValoracion({
    id: "v-new",
    fecha: "2026-02-01T10:00:00.000Z"
  });
  const resultado = app.resolverValoracionesValidas(
    [antiguaInvalida, nuevaValida],
    [createStoredOrder()],
    [createProduct()],
    usuarios
  );

  assert.equal(resultado.length, 1);
  assert.equal(resultado[0].id, "v-new");
});

test("puedeValorarPedido allows the buyer of a delivered order with product", () => {
  assert.deepEqual(
    json(app.puedeValorarPedido(createStoredOrder(), createProduct(), sesionComprador, [])),
    { ok: true }
  );
  assert.deepEqual(
    json(app.puedeValorarPedido(
      createStoredOrder(),
      createProduct({ cantidad: 0 }),
      sesionComprador,
      []
    )),
    { ok: true }
  );
});

test("puedeValorarPedido rejects missing or empty sessions", () => {
  [null, {}, { id: "" }, { id: "   " }].forEach((sesion) => {
    assert.equal(
      app.puedeValorarPedido(createStoredOrder(), createProduct(), sesion, []).reason,
      "no_session"
    );
  });
});

test("puedeValorarPedido rejects missing and malformed orders", () => {
  assert.equal(
    app.puedeValorarPedido(null, createProduct(), sesionComprador, []).reason,
    "order_not_found"
  );
  assert.equal(
    app.puedeValorarPedido(undefined, createProduct(), sesionComprador, []).reason,
    "order_not_found"
  );
  assert.equal(
    app.puedeValorarPedido(
      createStoredOrder({ total: 999 }),
      createProduct(),
      sesionComprador,
      []
    ).reason,
    "invalid_order"
  );
});

test("puedeValorarPedido rejects the seller, third parties and other buyers", () => {
  ["s1", "u3", "u2"].forEach((id) => {
    assert.equal(
      app.puedeValorarPedido(createStoredOrder(), createProduct(), { id: id }, []).reason,
      "forbidden"
    );
  });
});

test("puedeValorarPedido rejects pending and cancelled orders", () => {
  const pendiente = createStoredOrder({ status: "Pendiente", deliveredAt: null });
  const cancelado = createStoredOrder({
    status: "Cancelado",
    deliveredAt: null,
    cancelledAt: "2026-01-02T10:00:00.000Z",
    cancelledBy: "buyer",
    stockReturned: true
  });

  [pendiente, cancelado].forEach((pedido) => {
    assert.equal(
      app.puedeValorarPedido(pedido, createProduct(), sesionComprador, []).reason,
      "invalid_state"
    );
  });
});

test("puedeValorarPedido rejects missing, deleted or mismatched products", () => {
  [
    null,
    createProduct({ id: "p2" }),
    createProduct({ vendedorId: "s2" })
  ].forEach((producto) => {
    assert.equal(
      app.puedeValorarPedido(createStoredOrder(), producto, sesionComprador, []).reason,
      "product_not_found"
    );
  });
});

test("puedeValorarPedido rejects an order that is already rated", () => {
  assert.equal(
    app.puedeValorarPedido(
      createStoredOrder(),
      createProduct(),
      sesionComprador,
      [createValoracion()]
    ).reason,
    "already_rated"
  );
  assert.deepEqual(
    json(app.puedeValorarPedido(
      createStoredOrder(),
      createProduct(),
      sesionComprador,
      [createValoracion({ pedidoId: "o2" })]
    )),
    { ok: true }
  );
});

test("obtenerEstadoValoracionPedido derives every presentation state", () => {
  const pedido = createStoredOrder();
  const producto = createProduct();
  const pendiente = createStoredOrder({ status: "Pendiente", deliveredAt: null });
  const cancelado = createStoredOrder({
    status: "Cancelado",
    deliveredAt: null,
    cancelledAt: "2026-01-02T10:00:00.000Z",
    cancelledBy: "buyer",
    stockReturned: true
  });

  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, producto, sesionComprador, []),
    "sin_valorar"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, producto, sesionComprador, [createValoracion()]),
    "valorada"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(
      pedido,
      producto,
      sesionComprador,
      [createValoracion({ pedidoId: "o2" })]
    ),
    "sin_valorar"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(pendiente, producto, sesionComprador, []),
    "pendiente"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(cancelado, producto, sesionComprador, []),
    "cancelado"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, createProduct({ cantidad: 0 }), sesionComprador, []),
    "sin_valorar"
  );
});

test("obtenerEstadoValoracionPedido marks deleted or mismatched products", () => {
  const pedido = createStoredOrder();

  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, null, sesionComprador, []),
    "producto_eliminado"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(pedido, createProduct({ id: "p2" }), sesionComprador, []),
    "producto_eliminado"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(
      pedido,
      createProduct({ vendedorId: "s2" }),
      sesionComprador,
      []
    ),
    "producto_eliminado"
  );
});

test("obtenerEstadoValoracionPedido hides the state from non-buyers", () => {
  const pedido = createStoredOrder();
  const producto = createProduct();

  [null, { id: "" }, { id: "s1" }, { id: "u3" }].forEach((sesion) => {
    assert.equal(
      app.obtenerEstadoValoracionPedido(pedido, producto, sesion, []),
      "no_comprador"
    );
  });
});

test("obtenerEstadoValoracionPedido marks unreadable orders as not rateable", () => {
  assert.equal(
    app.obtenerEstadoValoracionPedido(null, createProduct(), sesionComprador, []),
    "no_valorable"
  );
  assert.equal(
    app.obtenerEstadoValoracionPedido(
      createStoredOrder({ total: 999 }),
      createProduct(),
      sesionComprador,
      []
    ),
    "no_valorable"
  );
});

test("las funciones puras no leen localStorage", () => {
  const pedido = createStoredOrder();
  const producto = createProduct();
  const valoracion = createValoracion();

  app.localStorage.resetReads();
  app.validarEstrellas(5);
  app.normalizarComentarioValoracion("Hola");
  app.crearValoracion(valoracion);
  app.esValoracionAlmacenadaValida(valoracion);
  app.seleccionarValoracionesUnicas([valoracion]);
  app.resolverValoracionesValidas([valoracion], [pedido], [producto], usuarios);
  app.puedeValorarPedido(pedido, producto, sesionComprador, []);
  app.obtenerEstadoValoracionPedido(pedido, producto, sesionComprador, []);

  assert.equal(app.localStorage.totalReads(), 0);
});

test("obtenerValoracionesCrudas tolera clave ausente, no array y lectura fallida sin borrar", () => {
  resetStorage();
  assert.deepEqual(json(app.obtenerValoracionesCrudas()), []);
  assert.equal(app.localStorage.getItem(KEYS.valoraciones), null);

  resetStorage({ [KEYS.valoraciones]: { id: "v1" } });
  assert.deepEqual(json(app.obtenerValoracionesCrudas()), []);
  assert.equal(app.localStorage.getItem(KEYS.valoraciones), JSON.stringify({ id: "v1" }));

  resetStorage({ [KEYS.valoraciones]: "no-json" });
  assert.deepEqual(json(app.obtenerValoracionesCrudas()), []);
  assert.equal(app.localStorage.getItem(KEYS.valoraciones), "no-json");
});

test("obtenerValoracionesCrudas conserva registros inválidos", () => {
  const crudas = [null, { id: "corrupta" }, createValoracion()];
  resetStorage({ [KEYS.valoraciones]: crudas });

  assert.deepEqual(json(app.obtenerValoracionesCrudas()), json(crudas));
  assert.equal(app.localStorage.getItem(KEYS.valoraciones), JSON.stringify(crudas));
});

test("guardarValoraciones escribe la lista completa en una sola llamada", () => {
  resetStorage();
  const lista = [createValoracion(), null];

  assert.deepEqual(json(app.guardarValoraciones(lista)), { ok: true });
  assert.deepEqual(storedValoraciones(), json(lista));
  assert.equal(app.localStorage.writeCount(KEYS.valoraciones), 1);
  assert.deepEqual(storageKeys(), [KEYS.valoraciones]);
});

test("guardarValoraciones rechaza listas que no son array", () => {
  resetStorage();

  assert.deepEqual(json(app.guardarValoraciones(null)), {
    ok: false,
    reason: "save_failed"
  });
  assert.deepEqual(json(app.guardarValoraciones({ id: "v1" })), {
    ok: false,
    reason: "save_failed"
  });
  assert.equal(app.localStorage.getItem(KEYS.valoraciones), null);
});

test("guardarValoraciones distingue save_failed de storage_full sin escribir a medias", () => {
  resetStorage({ [KEYS.valoraciones]: [] });

  app.localStorage.failWrites = true;
  assert.deepEqual(json(app.guardarValoraciones([createValoracion()])), {
    ok: false,
    reason: "save_failed"
  });
  assert.deepEqual(storedValoraciones(), []);

  app.localStorage.writeError = Object.assign(new Error("quota"), {
    name: "QuotaExceededError"
  });
  assert.deepEqual(json(app.guardarValoraciones([createValoracion()])), {
    ok: false,
    reason: "storage_full"
  });
  assert.deepEqual(storedValoraciones(), []);

  app.localStorage.resetFailures();
  app.localStorage.failKeys.add(KEYS.valoraciones);
  assert.deepEqual(json(app.guardarValoraciones([createValoracion()])), {
    ok: false,
    reason: "save_failed"
  });
  assert.deepEqual(storedValoraciones(), []);

  app.localStorage.resetFailures();
});

test("obtenerValoracionesValidas omite corruptas y huérfanas sin borrar datos", () => {
  resetStorage({
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [productoBase],
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.valoraciones]: [
      null,
      createValoracion({ estrellas: 0 }),
      createValoracion(),
      createValoracion({ id: "v2", pedidoId: "o2" })
    ]
  });

  const validas = app.obtenerValoracionesValidas();

  assert.deepEqual(validas.map((valoracion) => valoracion.id), ["v1"]);
  assert.equal(storedValoraciones().length, 4);
});

test("obtenerValoracionesValidas omite huérfanas de pedido, comprador, vendedor y producto", () => {
  const base = {
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [productoBase],
    [KEYS.pedidos]: [createStoredOrder()]
  };
  const casos = [
    {
      titulo: "pedido inexistente",
      initial: { [KEYS.pedidos]: [] }
    },
    {
      titulo: "comprador inexistente",
      initial: { [KEYS.usuarios]: usuarios.filter((usuario) => usuario.id !== "u1") }
    },
    {
      titulo: "vendedor inexistente",
      initial: { [KEYS.usuarios]: usuarios.filter((usuario) => usuario.id !== "s1") }
    },
    {
      titulo: "producto eliminado",
      initial: { [KEYS.productos]: [] }
    },
    {
      titulo: "producto con otro vendedor",
      initial: { [KEYS.productos]: [createProduct({ vendedorId: "s2" })] }
    },
    {
      titulo: "pedido pendiente",
      initial: {
        [KEYS.pedidos]: [createStoredOrder({ status: "Pendiente", deliveredAt: null })]
      }
    }
  ];

  casos.forEach((caso) => {
    resetStorage(Object.assign({}, base, caso.initial, {
      [KEYS.valoraciones]: [createValoracion()]
    }));

    assert.equal(app.obtenerValoracionesValidas().length, 0, caso.titulo);
  });
});

test("obtenerValoracionesValidas conserva la valoración de un producto agotado", () => {
  resetStorage({
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [createProduct({ vendedorId: "s1", cantidad: 0 })],
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.valoraciones]: [createValoracion()]
  });

  assert.equal(app.obtenerValoracionesValidas().length, 1);
});

test("obtenerValoracionDePedido devuelve la valoración del pedido o null", () => {
  resetStorage({
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [productoBase],
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.valoraciones]: [createValoracion()]
  });

  assert.equal(app.obtenerValoracionDePedido("o1").id, "v1");
  assert.equal(app.obtenerValoracionDePedido("o2"), null);
  assert.equal(app.obtenerValoracionDePedido(""), null);
  assert.equal(app.obtenerValoracionDePedido(null), null);
});

test("obtenerValoracionDePedido acepta una lista ya resuelta sin leer localStorage", () => {
  app.localStorage.resetReads();

  assert.equal(app.obtenerValoracionDePedido("o1", [createValoracion()]).id, "v1");
  assert.equal(app.obtenerValoracionDePedido("o2", [createValoracion()]), null);
  assert.equal(app.localStorage.totalReads(), 0);
});

test("enviarValoracion persiste y sólo crea la sexta clave", () => {
  seedEnvio();
  const resultado = app.enviarValoracion("o1", 4, "  Muy bien  ", sesionComprador, opcionesEnvio());

  assert.deepEqual(json(resultado), {
    ok: true,
    valoracion: {
      id: "v1",
      pedidoId: "o1",
      productoId: "p1",
      compradorId: "u1",
      estrellas: 4,
      comentario: "Muy bien",
      fecha: "2026-03-01T10:00:00.000Z"
    }
  });
  assert.deepEqual(storedValoraciones(), [json(resultado.valoracion)]);
  assert.equal(app.localStorage.writeCount(KEYS.valoraciones), 1);
  assert.deepEqual(storageKeys(), [
    KEYS.pedidos,
    KEYS.productos,
    KEYS.sesion,
    KEYS.usuarios,
    KEYS.valoraciones
  ]);
  assert.equal(app.obtenerValoracionDePedido("o1").id, "v1");
});

test("enviarValoracion omite el comentario ausente y usa la sesión releída", () => {
  seedEnvio();
  const resultado = app.enviarValoracion("o1", 5, "   ", null, opcionesEnvio());

  assert.equal(resultado.ok, true);
  assert.equal(Object.prototype.hasOwnProperty.call(resultado.valoracion, "comentario"), false);
  assert.equal(storedValoraciones().length, 1);
});

test("enviarValoracion valida estrellas y comentario antes de leer datos", () => {
  seedEnvio({ pedidos: [] });

  assert.equal(
    app.enviarValoracion("o1", 0, "x", sesionComprador, opcionesEnvio()).reason,
    "invalid_stars"
  );
  assert.equal(
    app.enviarValoracion("o1", 5, "😀".repeat(501), sesionComprador, opcionesEnvio()).reason,
    "invalid_comment"
  );
  assert.equal(
    app.enviarValoracion("o1", 5, 42, sesionComprador, opcionesEnvio()).reason,
    "invalid_comment"
  );
  assert.equal(app.localStorage.getItem(KEYS.valoraciones), null);
});

test("enviarValoracion devuelve motivos estables de sesión, pedido y permisos", () => {
  seedEnvio({ sesion: null });
  assert.equal(
    app.enviarValoracion("o1", 5, null, null, opcionesEnvio()).reason,
    "no_session"
  );

  seedEnvio();
  assert.equal(
    app.enviarValoracion("o1", 5, null, { id: "u3" }, opcionesEnvio()).reason,
    "no_session"
  );

  seedEnvio({ pedidos: [] });
  assert.equal(
    app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio()).reason,
    "order_not_found"
  );

  seedEnvio({ pedidos: [createStoredOrder({ total: 999 })] });
  assert.equal(
    app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio()).reason,
    "invalid_order"
  );

  resetStorage({
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [productoBase],
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.sesion]: { id: "s1", correo: "luis@example.com", nombre: "Luis" }
  });
  assert.equal(
    app.enviarValoracion("o1", 5, null, null, opcionesEnvio()).reason,
    "forbidden"
  );

  resetStorage({
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [productoBase],
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.sesion]: { id: "u3", correo: "eva@example.com", nombre: "Eva" }
  });
  assert.equal(
    app.enviarValoracion("o1", 5, null, null, opcionesEnvio()).reason,
    "forbidden"
  );
});

test("enviarValoracion devuelve motivos estables de estado, producto y duplicado", () => {
  seedEnvio({
    pedidos: [createStoredOrder({ status: "Pendiente", deliveredAt: null })]
  });
  assert.equal(
    app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio()).reason,
    "invalid_state"
  );

  seedEnvio({
    pedidos: [createStoredOrder({
      status: "Cancelado",
      deliveredAt: null,
      cancelledAt: "2026-01-02T10:00:00.000Z",
      cancelledBy: "buyer",
      stockReturned: true
    })]
  });
  assert.equal(
    app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio()).reason,
    "invalid_state"
  );

  [
    [],
    [createProduct({ id: "p2", vendedorId: "s1" })],
    [createProduct({ id: "p1", vendedorId: "s2" })]
  ].forEach((productos) => {
    seedEnvio({ productos });
    assert.equal(
      app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio()).reason,
      "product_not_found"
    );
  });

  seedEnvio({ valoraciones: [createValoracion()] });
  assert.equal(
    app.enviarValoracion("o1", 4, null, sesionComprador, opcionesEnvio()).reason,
    "already_rated"
  );
  assert.equal(storedValoraciones().length, 1);
});

test("enviarValoracion no escribe si la sesión desaparece antes del guardado", () => {
  seedEnvio();
  app.localStorage.overrideRead(KEYS.sesion, 2, null);

  const resultado = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());

  assert.equal(resultado.reason, "no_session");
  assert.equal(storedValoraciones(), null);
  assert.equal(app.localStorage.writeCount(KEYS.valoraciones), 0);
});

test("enviarValoracion no escribe si el producto desaparece en la relectura", () => {
  seedEnvio();
  app.localStorage.overrideRead(KEYS.productos, 2, JSON.stringify([]));

  const resultado = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());

  assert.equal(resultado.reason, "product_not_found");
  assert.equal(storedValoraciones(), null);
  assert.equal(app.localStorage.writeCount(KEYS.valoraciones), 0);
});

test("enviarValoracion detecta una valoración creada entre las dos lecturas", () => {
  seedEnvio();
  const valoracionAjena = createValoracion({ id: "v-otra-pestana" });
  app.localStorage.overrideRead(
    KEYS.valoraciones,
    2,
    JSON.stringify([valoracionAjena])
  );

  const resultado = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());

  assert.equal(resultado.reason, "already_rated");
  assert.equal(app.localStorage.writeCount(KEYS.valoraciones), 0);
  assert.deepEqual(storedValoraciones(), null);
});

test("enviarValoracion permite valorar si el registro previo del pedido es corrupto", () => {
  seedEnvio({ valoraciones: [createValoracion({ estrellas: 0 })] });

  const resultado = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());

  assert.equal(resultado.ok, true);
  assert.equal(storedValoraciones().length, 2);
  assert.equal(app.obtenerValoracionesValidas().length, 1);
});

test("enviarValoracion no confirma éxito si falla el guardado", () => {
  seedEnvio();
  app.localStorage.failKeys.add(KEYS.valoraciones);

  const resultado = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());

  assert.deepEqual(json(resultado), { ok: false, reason: "save_failed" });
  assert.equal(storedValoraciones(), null);
  assert.equal(app.localStorage.writeCount(KEYS.valoraciones), 1);
  assert.equal(app.obtenerValoracionesValidas().length, 0);

  app.localStorage.resetFailures();
});

test("enviarValoracion distingue la cuota llena y no deja datos a medias", () => {
  seedEnvio();
  app.localStorage.failWrites = true;
  app.localStorage.writeError = Object.assign(new Error("quota"), {
    name: "QuotaExceededError"
  });

  const resultado = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());

  assert.deepEqual(json(resultado), { ok: false, reason: "storage_full" });
  assert.equal(storedValoraciones(), null);
  assert.equal(app.obtenerValoracionesValidas().length, 0);

  app.localStorage.resetFailures();
});

test("enviarValoracion no duplica en un doble envío", () => {
  seedEnvio();

  const primera = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());
  const segunda = app.enviarValoracion("o1", 4, null, sesionComprador, opcionesEnvio({
    id: "v2"
  }));

  assert.equal(primera.ok, true);
  assert.equal(segunda.reason, "already_rated");
  assert.equal(storedValoraciones().length, 1);
  assert.equal(storedValoraciones()[0].id, "v1");
  assert.equal(app.localStorage.writeCount(KEYS.valoraciones), 1);
});

test("enviarValoracion permite dos pedidos distintos del mismo producto", () => {
  seedEnvio({
    pedidos: [
      createStoredOrder(),
      createStoredOrder({ id: "o2", deliveryCode: "11111" })
    ]
  });

  const primera = app.enviarValoracion("o1", 5, null, sesionComprador, opcionesEnvio());
  const segunda = app.enviarValoracion("o2", 4, null, sesionComprador, opcionesEnvio({
    id: "v2"
  }));

  assert.equal(primera.ok, true);
  assert.equal(segunda.ok, true);
  assert.equal(storedValoraciones().length, 2);
  assert.deepEqual(storedValoraciones().map((valoracion) => valoracion.pedidoId), ["o1", "o2"]);
});

test("la valoración persiste al recargar la aplicación", () => {
  const storage = createStorage({
    [KEYS.usuarios]: JSON.stringify(usuarios),
    [KEYS.sesion]: JSON.stringify(sesionComprador),
    [KEYS.productos]: JSON.stringify([productoBase]),
    [KEYS.pedidos]: JSON.stringify([createStoredOrder()])
  });
  const primera = loadApp(storage);
  const resultado = primera.enviarValoracion(
    "o1",
    4,
    "Buen estado",
    sesionComprador,
    opcionesEnvio()
  );

  assert.equal(resultado.ok, true);

  const recargada = loadApp(storage);

  assert.equal(recargada.obtenerValoracionDePedido("o1").id, "v1");
  assert.equal(recargada.obtenerValoracionesValidas().length, 1);
});

test("obtenerValoracionesCrudas tolera un getItem que lanza", () => {
  resetStorage();
  const originalGetItem = app.localStorage.getItem;
  app.localStorage.getItem = () => {
    throw new Error("lectura fallida");
  };

  try {
    assert.deepEqual(json(app.obtenerValoracionesCrudas()), []);
  } finally {
    app.localStorage.getItem = originalGetItem;
  }
});

test("obtenerValoracionesValidas descarta duplicados almacenados sin borrarlos", () => {
  const temprana = createValoracion({ id: "v-temprana", fecha: "2026-01-01T10:00:00.000Z" });
  const tardia = createValoracion({ id: "v-tardia", fecha: "2026-02-01T10:00:00.000Z" });

  resetStorage({
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [productoBase],
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.valoraciones]: [tardia, temprana]
  });

  const validas = app.obtenerValoracionesValidas();

  assert.equal(validas.length, 1);
  assert.equal(validas[0].id, "v-temprana");
  assert.equal(storedValoraciones().length, 2);
});

test("calcularResumenValoraciones oculta media, recuento y desglose sin valoraciones válidas", () => {
  const vacio = {
    hay: false,
    media: null,
    recuento: 0,
    desglose: null
  };

  assert.deepEqual(json(app.calcularResumenValoraciones([], "p1")), vacio);
  assert.deepEqual(json(app.calcularResumenValoraciones(null, "p1")), vacio);
  assert.deepEqual(
    json(app.calcularResumenValoraciones([
      createValoracion({ productoId: "p2" })
    ], "p1")),
    vacio
  );
  assert.deepEqual(
    json(app.calcularResumenValoraciones([
      createValoracion({ id: "v1", pedidoId: "o1", estrellas: 0 })
    ], "p1")),
    vacio
  );
  assert.deepEqual(
    json(app.calcularResumenValoraciones([
      { id: "v1", pedidoId: "o1", productoId: "p1", estrellas: 5 }
    ], "p1")),
    vacio
  );
});

test("calcularResumenValoraciones calcula una y varias valoraciones con su desglose", () => {
  const una = app.calcularResumenValoraciones([
    createValoracion({ id: "v1", pedidoId: "o1", estrellas: 4 })
  ], "p1");

  assert.deepEqual(json(una), {
    hay: true,
    media: 4,
    recuento: 1,
    desglose: { 5: 0, 4: 1, 3: 0, 2: 0, 1: 0 }
  });

  const varias = app.calcularResumenValoraciones([
    createValoracion({
      id: "v1",
      pedidoId: "o1",
      estrellas: 5,
      fecha: "2026-01-01T10:00:00.000Z"
    }),
    createValoracion({
      id: "v2",
      pedidoId: "o2",
      estrellas: 4,
      fecha: "2026-01-02T10:00:00.000Z"
    }),
    createValoracion({
      id: "v3",
      pedidoId: "o3",
      estrellas: 3,
      fecha: "2026-01-03T10:00:00.000Z"
    }),
    createValoracion({
      id: "v4",
      pedidoId: "o4",
      estrellas: 1,
      fecha: "2026-01-04T10:00:00.000Z"
    })
  ], "p1");

  assert.deepEqual(json(varias), {
    hay: true,
    media: 3.25,
    recuento: 4,
    desglose: { 5: 1, 4: 1, 3: 1, 2: 0, 1: 1 }
  });
});

test("calcularResumenValoraciones ignora otros productos, corruptas y duplicados", () => {
  const resumen = app.calcularResumenValoraciones([
    createValoracion({
      id: "v1",
      pedidoId: "o1",
      productoId: "p1",
      estrellas: 5,
      fecha: "2026-01-01T10:00:00.000Z"
    }),
    createValoracion({
      id: "v2",
      pedidoId: "o1",
      productoId: "p1",
      estrellas: 1,
      fecha: "2026-02-01T10:00:00.000Z"
    }),
    createValoracion({
      id: "v3",
      pedidoId: "o2",
      productoId: "p2",
      estrellas: 1
    }),
    createValoracion({
      id: "v4",
      pedidoId: "o3",
      productoId: "p1",
      estrellas: 4,
      comentario: "😀".repeat(501)
    }),
    {
      id: "v5",
      pedidoId: "o4",
      productoId: "p1",
      compradorId: "u1",
      estrellas: 5,
      fecha: "no-es-fecha"
    }
  ], "p1");

  assert.deepEqual(json(resumen), {
    hay: true,
    media: 5,
    recuento: 1,
    desglose: { 5: 1, 4: 0, 3: 0, 2: 0, 1: 0 }
  });
});

test("redondearMediaHalfUp y formatearMedia aplican half-up, coma y un decimal", () => {
  assert.equal(app.redondearMediaHalfUp(4.25), 4.3);
  assert.equal(app.redondearMediaHalfUp(4.24), 4.2);
  assert.equal(app.redondearMediaHalfUp(5), 5);
  assert.equal(app.redondearMediaHalfUp(4), 4);
  assert.equal(app.redondearMediaHalfUp(null), null);
  assert.equal(app.redondearMediaHalfUp("4,5"), null);

  assert.equal(app.formatearMedia(4.25), "4,3");
  assert.equal(app.formatearMedia(4.24), "4,2");
  assert.equal(app.formatearMedia(5), "5,0");
  assert.equal(app.formatearMedia(4), "4,0");
  assert.equal(app.formatearMedia(4.5), "4,5");
  assert.equal(app.formatearMedia(null), null);
});

test("formatearRecuentoValoraciones usa singular y plural", () => {
  assert.equal(app.formatearRecuentoValoraciones(0), "0 valoraciones");
  assert.equal(app.formatearRecuentoValoraciones(1), "1 valoración");
  assert.equal(app.formatearRecuentoValoraciones(2), "2 valoraciones");
  assert.equal(app.formatearRecuentoValoraciones(12), "12 valoraciones");
  assert.equal(app.formatearRecuentoValoraciones(-1), null);
  assert.equal(app.formatearRecuentoValoraciones(1.5), null);
});

test("formatearResumenValoraciones compone media, estrellas y recuento", () => {
  const dos = app.calcularResumenValoraciones([
    createValoracion({ id: "v1", pedidoId: "o1", estrellas: 5 }),
    createValoracion({ id: "v2", pedidoId: "o2", estrellas: 4 })
  ], "p1");
  const una = app.calcularResumenValoraciones([
    createValoracion({ id: "v1", pedidoId: "o1", estrellas: 4 })
  ], "p1");

  assert.equal(
    app.formatearResumenValoraciones(dos),
    "4,5 de 5 estrellas · 2 valoraciones"
  );
  assert.equal(
    app.formatearResumenValoraciones(una),
    "4,0 de 5 estrellas · 1 valoración"
  );
  assert.equal(
    app.formatearResumenValoraciones(app.calcularResumenValoraciones([], "p1")),
    null
  );
  assert.equal(app.formatearResumenValoraciones(null), null);
});

test("formatearResumenValoraciones redondea half-up la media", () => {
  const cuatroVeinticinco = app.calcularResumenValoraciones([
    createValoracion({ id: "v1", pedidoId: "o1", estrellas: 4 }),
    createValoracion({ id: "v2", pedidoId: "o2", estrellas: 4 }),
    createValoracion({ id: "v3", pedidoId: "o3", estrellas: 4 }),
    createValoracion({ id: "v4", pedidoId: "o4", estrellas: 5 })
  ], "p1");

  assert.equal(cuatroVeinticinco.media, 4.25);
  assert.equal(
    app.formatearResumenValoraciones(cuatroVeinticinco),
    "4,3 de 5 estrellas · 4 valoraciones"
  );

  const cuatroVeinticuatro = [];

  for (let indice = 0; indice < 19; indice += 1) {
    cuatroVeinticuatro.push(createValoracion({
      id: `v4-${indice}`,
      pedidoId: `o4-${indice}`,
      estrellas: 4
    }));
  }

  for (let indice = 0; indice < 6; indice += 1) {
    cuatroVeinticuatro.push(createValoracion({
      id: `v5-${indice}`,
      pedidoId: `o5-${indice}`,
      estrellas: 5
    }));
  }

  const resumenCuatroVeinticuatro = app.calcularResumenValoraciones(
    cuatroVeinticuatro,
    "p1"
  );

  assert.equal(resumenCuatroVeinticuatro.media, 4.24);
  assert.equal(
    app.formatearResumenValoraciones(resumenCuatroVeinticuatro),
    "4,2 de 5 estrellas · 25 valoraciones"
  );
});

test("textoAccesibleValoraciones describe media y recuento", () => {
  const dos = app.calcularResumenValoraciones([
    createValoracion({ id: "v1", pedidoId: "o1", estrellas: 5 }),
    createValoracion({ id: "v2", pedidoId: "o2", estrellas: 4 })
  ], "p1");
  const una = app.calcularResumenValoraciones([
    createValoracion({ id: "v1", pedidoId: "o1", estrellas: 4 })
  ], "p1");

  assert.equal(
    app.textoAccesibleValoraciones(dos),
    "Media: 4,5 de 5 estrellas. 2 valoraciones."
  );
  assert.equal(
    app.textoAccesibleValoraciones(una),
    "Media: 4,0 de 5 estrellas. 1 valoración."
  );
  assert.equal(
    app.textoAccesibleValoraciones(app.calcularResumenValoraciones([], "p1")),
    null
  );
  assert.equal(app.textoAccesibleValoraciones(null), null);
});

test("formatearDesgloseValoraciones produce líneas accesibles de 5 a 1", () => {
  const resumen = app.calcularResumenValoraciones([
    createValoracion({ id: "v1", pedidoId: "o1", estrellas: 5 }),
    createValoracion({ id: "v2", pedidoId: "o2", estrellas: 4 }),
    createValoracion({ id: "v3", pedidoId: "o3", estrellas: 4 }),
    createValoracion({ id: "v4", pedidoId: "o4", estrellas: 1 })
  ], "p1");

  assert.deepEqual(json(app.formatearDesgloseValoraciones(resumen.desglose)), [
    "5 estrellas: 1 valoración",
    "4 estrellas: 2 valoraciones",
    "3 estrellas: 0 valoraciones",
    "2 estrellas: 0 valoraciones",
    "1 estrella: 1 valoración"
  ]);
  assert.equal(app.formatearDesgloseValoraciones(null), null);
});

test("formatearEtiquetaEstrellas describe el valor sobre cinco", () => {
  assert.equal(app.formatearEtiquetaEstrellas(1), "1 de 5 estrellas");
  assert.equal(app.formatearEtiquetaEstrellas(4), "4 de 5 estrellas");
  assert.equal(app.formatearEtiquetaEstrellas(5), "5 de 5 estrellas");
  assert.equal(app.formatearEtiquetaEstrellas(0), null);
  assert.equal(app.formatearEtiquetaEstrellas(6), null);
  assert.equal(app.formatearEtiquetaEstrellas(4.5), null);
  assert.equal(app.formatearEtiquetaEstrellas("4"), null);
  assert.equal(app.formatearEtiquetaEstrellas(null), null);
});

function createFakeCounterElement() {
  return {
    className: "",
    textContent: "",
    attributes: {},
    children: [],
    removed: false,
    append(...children) {
      this.children.push(...children);
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    remove() {
      this.removed = true;
    }
  };
}

function createFakeNavLink() {
  return {
    children: [],
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    querySelector(selector) {
      if (selector !== ".nav-contador-valoraciones") {
        return null;
      }

      return this.children.find((child) => (
        !child.removed &&
        typeof child.className === "string" &&
        child.className.split(/\s+/).includes("nav-contador-valoraciones")
      )) || null;
    }
  };
}

function installNav(enlace) {
  const originalQuery = app.document.querySelector;
  const originalCreate = app.document.createElement;

  app.document.querySelector = (selector) => (
    selector === 'a[href="pedidos.html"]' ? enlace : null
  );
  app.document.createElement = () => createFakeCounterElement();

  return () => {
    app.document.querySelector = originalQuery;
    app.document.createElement = originalCreate;
  };
}

test("formatearTextoContadorValoraciones usa singular, plural y cero", () => {
  assert.equal(app.formatearTextoContadorValoraciones(1), "1 pedido pendiente de valorar");
  assert.equal(app.formatearTextoContadorValoraciones(3), "3 pedidos pendientes de valorar");
  assert.equal(app.formatearTextoContadorValoraciones(0), "0 pedidos pendientes de valorar");
  assert.equal(app.formatearTextoContadorValoraciones(-2), "0 pedidos pendientes de valorar");
  assert.equal(app.formatearTextoContadorValoraciones("2"), "0 pedidos pendientes de valorar");
});

test("esPedidoPendienteDeValorar exige comprador, entrega, producto y ausencia de valoración", () => {
  const pedido = createStoredOrder();
  const productos = [productoBase];
  const vendedor = { id: "s1", correo: "luis@example.com", nombre: "Luis" };
  const tercero = { id: "u3", correo: "eva@example.com", nombre: "Eva" };
  const pendiente = createStoredOrder({
    id: "o2",
    status: "Pendiente",
    deliveredAt: null
  });
  const cancelado = createStoredOrder({
    id: "o3",
    status: "Cancelado",
    deliveredAt: null,
    cancelledAt: "2026-02-01T10:00:00.000Z",
    cancelledBy: "buyer",
    stockReturned: true
  });

  assert.equal(app.esPedidoPendienteDeValorar(pedido, productos, [], sesionComprador), true);
  assert.equal(app.esPedidoPendienteDeValorar(pedido, productos, [], null), false);
  assert.equal(app.esPedidoPendienteDeValorar(pedido, productos, [], vendedor), false);
  assert.equal(app.esPedidoPendienteDeValorar(pedido, productos, [], tercero), false);
  assert.equal(app.esPedidoPendienteDeValorar(pendiente, productos, [], sesionComprador), false);
  assert.equal(app.esPedidoPendienteDeValorar(cancelado, productos, [], sesionComprador), false);
  assert.equal(app.esPedidoPendienteDeValorar(pedido, [], [], sesionComprador), false);
  assert.equal(
    app.esPedidoPendienteDeValorar(pedido, [createProduct({ id: "p2" })], [], sesionComprador),
    false
  );
  assert.equal(
    app.esPedidoPendienteDeValorar(pedido, productos, [createValoracion()], sesionComprador),
    false
  );
  assert.equal(app.esPedidoPendienteDeValorar(null, productos, [], sesionComprador), false);
});

test("contarPendientesValoracion cuenta sólo entregas valorables del comprador", () => {
  const pendiente = createStoredOrder({
    id: "o3",
    status: "Pendiente",
    deliveredAt: null
  });
  const cancelado = createStoredOrder({
    id: "o4",
    status: "Cancelado",
    deliveredAt: null,
    cancelledAt: "2026-02-01T10:00:00.000Z",
    cancelledBy: "buyer",
    stockReturned: true
  });
  const pedidos = [
    createStoredOrder({ id: "o1" }),
    createStoredOrder({ id: "o2" }),
    pendiente,
    cancelado,
    createStoredOrder({ id: "o5", buyerId: "u3", buyerName: "Eva" })
  ];
  const valorada = createValoracion({ id: "v2", pedidoId: "o2" });

  assert.equal(
    app.contarPendientesValoracion(pedidos, [productoBase], [valorada], sesionComprador),
    1
  );
  assert.equal(
    app.contarPendientesValoracion(pedidos, [productoBase], [], sesionComprador),
    2
  );
  assert.equal(app.contarPendientesValoracion(pedidos, [], [valorada], sesionComprador), 0);
  assert.equal(app.contarPendientesValoracion(null, [productoBase], [], sesionComprador), 0);
  assert.equal(app.contarPendientesValoracion(pedidos, [productoBase], [], null), 0);
});

test("actualizarContadorValoraciones crea, actualiza y oculta el contador de la navegación", () => {
  resetStorage({
    [KEYS.usuarios]: usuarios,
    [KEYS.productos]: [productoBase],
    [KEYS.pedidos]: [
      createStoredOrder({ id: "o1" }),
      createStoredOrder({ id: "o2" })
    ],
    [KEYS.sesion]: sesionComprador
  });

  const enlace = createFakeNavLink();
  const restore = installNav(enlace);

  try {
    assert.equal(app.actualizarContadorValoraciones(), 2);
    assert.equal(enlace.children.length, 1);

    let contenedor = enlace.querySelector(".nav-contador-valoraciones");
    assert.equal(contenedor.className, "nav-contador-valoraciones");
    assert.equal(contenedor.children[0].textContent, "2");
    assert.equal(contenedor.children[0].attributes["aria-hidden"], "true");
    assert.equal(contenedor.children[1].className, "solo-lector");
    assert.equal(contenedor.children[1].textContent, "2 pedidos pendientes de valorar");

    app.localStorage.setItem(
      KEYS.valoraciones,
      JSON.stringify([createValoracion({ id: "v1", pedidoId: "o1" })])
    );
    app.localStorage.resetReads();

    assert.equal(app.actualizarContadorValoraciones(), 1);
    assert.equal(enlace.children.length, 1);

    contenedor = enlace.querySelector(".nav-contador-valoraciones");
    const actualizados = contenedor.children.slice(-2);
    assert.equal(actualizados[0].textContent, "1");
    assert.equal(actualizados[1].textContent, "1 pedido pendiente de valorar");

    app.localStorage.setItem(
      KEYS.valoraciones,
      JSON.stringify([
        createValoracion({ id: "v1", pedidoId: "o1" }),
        createValoracion({ id: "v2", pedidoId: "o2" })
      ])
    );
    app.localStorage.resetReads();

    assert.equal(app.actualizarContadorValoraciones(), 0);
    assert.equal(enlace.querySelector(".nav-contador-valoraciones"), null);
    assert.equal(contenedor.removed, true);
  } finally {
    restore();
  }
});
