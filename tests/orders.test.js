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
        throw new Error("storage write failed");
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
    failWriteAt(key, indexes) {
      failAt.set(key, indexes.slice());
    },
    overrideRead(key, readIndex, value) {
      if (!readOverrides.has(key)) {
        readOverrides.set(key, new Map());
      }

      readOverrides.get(key).set(readIndex, value);
    },
    resetFailures() {
      failWrites = false;
      failKeys.clear();
      failAt.clear();
      writeCounts.clear();
    },
    resetReads() {
      readCounts.clear();
      readOverrides.clear();
    }
  };
}

function loadApp() {
  const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const storage = createStorage();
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

const KEYS = {
  usuarios: "marketplace_usuarios",
  sesion: "marketplace_sesion",
  productos: "marketplace_productos",
  pedidos: "marketplace_pedidos",
  mensajes: "marketplace_mensajes"
};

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

function createProduct(overrides = {}) {
  return Object.assign({
    id: "p1",
    nombre: "Libro de cálculo",
    categoria: "Libros",
    precio: 10,
    imagen: "data:image/jpeg;base64,AAA",
    cantidad: 10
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
      product: app.createProductSnapshot(createProduct(), 3),
      code: "00042",
      createdAt: "2026-01-01T10:00:00.000Z"
    }),
    overrides
  );
}

function createStoredMessage(overrides = {}) {
  return Object.assign({
    id: "m1",
    orderId: "o1",
    authorId: "u1",
    authorName: "Ana",
    text: "Hola",
    createdAt: "2026-01-01T10:05:00.000Z"
  }, overrides);
}

function createReconciliationMarker(overrides = {}) {
  return Object.assign({
    kind: "pending_purchase",
    id: "r1",
    orderId: "o1",
    productId: "p1",
    previousStock: 10,
    quantity: 2,
    createdAt: "2026-01-01T10:00:00.000Z"
  }, overrides);
}

function seedPurchase(options = {}) {
  const product = createProduct(Object.assign({
    vendedorId: "s1",
    vendedorNombre: "Luis"
  }, options.product));
  const session = options.session === undefined
    ? { id: "u1", correo: "ana@example.com", nombre: "Ana" }
    : options.session;

  resetStorage({
    [KEYS.usuarios]: options.users || [{ id: "u1", nombre: "Ana" }, { id: "s1", nombre: "Luis" }],
    [KEYS.sesion]: session,
    [KEYS.productos]: options.products || [product],
    ...(options.pedidos ? { [KEYS.pedidos]: options.pedidos } : {})
  });

  return product;
}

function purchaseOptions(overrides = {}) {
  return Object.assign({
    random: () => 0.00001,
    now: () => "2026-02-01T09:30:00.000Z"
  }, overrides);
}

function storedProducts() {
  return JSON.parse(app.localStorage.getItem(KEYS.productos));
}

function sequenceRandom(values) {
  let index = 0;

  return () => {
    const value = values[Math.min(index, values.length - 1)];
    index += 1;
    return value;
  };
}

test("validatePurchaseQuantity accepts integers within the available stock", () => {
  [1, 5, "3", 3].forEach((value) => {
    const result = app.validatePurchaseQuantity(value, value === 3 ? Infinity : 5);

    assert.equal(result.ok, true);
    assert.equal(result.value, Number(value));
  });
});

test("validatePurchaseQuantity rejects zero, negatives, decimals and non-numbers", () => {
  assert.equal(app.validatePurchaseQuantity(0, 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity(-1, 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity(1.5, 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity("2.5", 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity(NaN, 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity(null, 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity(undefined, 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity("", 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity("   ", 5).reason, "invalid_quantity");
  assert.equal(app.validatePurchaseQuantity("abc", 5).reason, "invalid_quantity");
});

test("validatePurchaseQuantity rejects quantities above stock", () => {
  assert.equal(app.validatePurchaseQuantity(6, 5).reason, "insufficient_stock");
  assert.equal(app.validatePurchaseQuantity(1, 0).reason, "insufficient_stock");
});

test("isValidOrderCode accepts exactly five digits with leading zeros", () => {
  assert.equal(app.isValidOrderCode("00000"), true);
  assert.equal(app.isValidOrderCode("00042"), true);
  assert.equal(app.isValidOrderCode("99999"), true);
});

test("isValidOrderCode rejects non-strings and wrong lengths", () => {
  assert.equal(app.isValidOrderCode("1234"), false);
  assert.equal(app.isValidOrderCode("123456"), false);
  assert.equal(app.isValidOrderCode("12a45"), false);
  assert.equal(app.isValidOrderCode(42), false);
  assert.equal(app.isValidOrderCode(null), false);
  assert.equal(app.isValidOrderCode(" 00042"), false);
});

test("generateOrderCode returns a padded five-digit code", () => {
  assert.equal(app.generateOrderCode([], () => 0), "00000");
  assert.equal(app.generateOrderCode([], () => 0.00004), "00004");
  assert.equal(app.generateOrderCode([], () => 0.99999), "99999");
});

test("generateOrderCode skips used codes and falls back to a deterministic sweep", () => {
  assert.equal(
    app.generateOrderCode([{ deliveryCode: "00000" }], () => 0),
    "00001"
  );
  assert.equal(
    app.generateOrderCode(
      [{ deliveryCode: "00000" }, { deliveryCode: "00003" }],
      sequenceRandom([0, 0.00005])
    ),
    "00005"
  );
});

test("generateOrderCode ignores invalid stored codes", () => {
  assert.equal(
    app.generateOrderCode([{ deliveryCode: "123" }, { deliveryCode: 42 }, {}], () => 0),
    "00000"
  );
});

test("generateOrderCode returns null when all codes are used", () => {
  const orders = Array.from({ length: 100000 }, (_, index) => ({
    deliveryCode: String(index).padStart(5, "0")
  }));

  assert.equal(app.generateOrderCode(orders, () => 0), null);
});

test("createProductSnapshot copies only the frozen product fields", () => {
  const product = createProduct({ precio: 12.5, cantidad: 10 });
  const snapshot = app.createProductSnapshot(product, 4);

  assert.deepEqual(JSON.parse(JSON.stringify(snapshot)), {
    id: "p1",
    name: "Libro de cálculo",
    category: "Libros",
    unitPrice: 12.5,
    image: "data:image/jpeg;base64,AAA",
    quantity: 4
  });

  product.nombre = "Cambiado";
  assert.equal(snapshot.name, "Libro de cálculo");
  assert.equal(snapshot.quantity, 4);
});

test("createOrder builds a pending order with the computed total", () => {
  const order = app.createOrder({
    id: "o1",
    buyerId: "u1",
    buyerName: "Ana",
    sellerId: "s1",
    sellerName: "Luis",
    product: app.createProductSnapshot(createProduct({ precio: 10 }), 3),
    code: "00042",
    createdAt: "2026-01-01T10:00:00.000Z"
  });

  assert.equal(order.id, "o1");
  assert.equal(order.buyerId, "u1");
  assert.equal(order.buyerName, "Ana");
  assert.equal(order.sellerId, "s1");
  assert.equal(order.sellerName, "Luis");
  assert.equal(order.product.name, "Libro de cálculo");
  assert.equal(order.product.quantity, 3);
  assert.equal(order.total, 30);
  assert.equal(order.createdAt, "2026-01-01T10:00:00.000Z");
  assert.equal(order.status, "Pendiente");
  assert.equal(order.deliveryCode, "00042");
  assert.equal(order.deliveredAt, null);
  assert.equal(order.cancelledAt, null);
  assert.equal(order.cancelledBy, null);
  assert.equal(order.stockReturned, null);
});

test("isValidStoredOrder accepts the full contract for every status", () => {
  const pending = createStoredOrder();
  const delivered = createStoredOrder({
    id: "o2",
    status: "Entregado",
    deliveredAt: "2026-01-02T10:00:00.000Z"
  });
  const cancelled = createStoredOrder({
    id: "o3",
    status: "Cancelado",
    cancelledAt: "2026-01-02T10:00:00.000Z",
    cancelledBy: "seller",
    stockReturned: false
  });

  assert.equal(app.isValidStoredOrder(pending), true);
  assert.equal(app.isValidStoredOrder(delivered), true);
  assert.equal(app.isValidStoredOrder(cancelled), true);
});

test("isValidStoredOrder rejects malformed, inconsistent and private records", () => {
  assert.equal(app.isValidStoredOrder(null), false);
  assert.equal(app.isValidStoredOrder([]), false);
  assert.equal(app.isValidStoredOrder(createStoredOrder({ id: "" })), false);
  assert.equal(app.isValidStoredOrder(createStoredOrder({ deliveryCode: "1234" })), false);
  assert.equal(app.isValidStoredOrder(createStoredOrder({ status: "pending" })), false);
  assert.equal(app.isValidStoredOrder(createStoredOrder({ createdAt: "not-a-date" })), false);
  assert.equal(app.isValidStoredOrder(createStoredOrder({ total: 999 })), false);
  assert.equal(
    app.isValidStoredOrder(createStoredOrder({
      product: Object.assign({}, createStoredOrder().product, { quantity: 0 })
    })),
    false
  );
  assert.equal(app.isValidStoredOrder(createStoredOrder({ status: "Entregado" })), false);
  assert.equal(
    app.isValidStoredOrder(createStoredOrder({
      status: "Cancelado",
      cancelledAt: "2026-01-02T10:00:00.000Z",
      stockReturned: true
    })),
    false
  );
  assert.equal(
    app.isValidStoredOrder(createStoredOrder({ cancelledAt: "2026-01-02T10:00:00.000Z" })),
    false
  );
  assert.equal(app.isValidStoredOrder(createStoredOrder({ correo: "ana@example.com" })), false);
  assert.equal(app.isValidStoredOrder(createStoredOrder({ contrasena: "secreto" })), false);
  assert.equal(app.isValidStoredOrder(createStoredOrder({ kind: "pending_purchase" })), false);
});

test("isValidStoredMessage accepts valid messages", () => {
  assert.equal(app.isValidStoredMessage(createStoredMessage()), true);
  assert.equal(
    app.isValidStoredMessage(createStoredMessage({ text: "😀".repeat(500) })),
    true
  );
});

test("isValidStoredMessage rejects malformed and private messages", () => {
  assert.equal(app.isValidStoredMessage(null), false);
  assert.equal(app.isValidStoredMessage([]), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ id: "" })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ orderId: "" })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ authorId: "" })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ authorName: "   " })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ text: "   " })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ text: "😀".repeat(501) })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ createdAt: "not-a-date" })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ correo: "ana@example.com" })), false);
  assert.equal(app.isValidStoredMessage(createStoredMessage({ contrasena: "secreto" })), false);
});

test("sortOrdersNewestFirst orders by date descending and id ascending", () => {
  const first = createStoredOrder({ id: "b", createdAt: "2026-01-01T10:00:00.000Z" });
  const second = createStoredOrder({ id: "a", createdAt: "2026-01-01T10:00:00.000Z" });
  const third = createStoredOrder({ id: "c", createdAt: "2026-01-02T10:00:00.000Z" });
  const orders = [first, third, second];
  const sorted = app.sortOrdersNewestFirst(orders);

  assert.equal(sorted.map((order) => order.id).join(","), "c,a,b");
  assert.equal(orders.map((order) => order.id).join(","), "b,c,a");
});

test("sortMessagesOldestFirst orders by date ascending and id ascending", () => {
  const first = createStoredMessage({ id: "b", createdAt: "2026-01-01T10:00:00.000Z" });
  const second = createStoredMessage({ id: "a", createdAt: "2026-01-01T10:00:00.000Z" });
  const third = createStoredMessage({ id: "c", createdAt: "2026-01-02T10:00:00.000Z" });
  const messages = [third, first, second];
  const sorted = app.sortMessagesOldestFirst(messages);

  assert.equal(sorted.map((message) => message.id).join(","), "a,b,c");
  assert.equal(messages.map((message) => message.id).join(","), "c,b,a");
});

test("sort functions accept missing lists", () => {
  assert.equal(app.sortOrdersNewestFirst(null).length, 0);
  assert.equal(app.sortMessagesOldestFirst("invalid").length, 0);
});

test("isOrderParticipant recognizes the buyer and the seller", () => {
  const order = createStoredOrder();

  assert.equal(app.isOrderParticipant(order, { id: "u1" }), true);
  assert.equal(app.isOrderParticipant(order, { id: "s1" }), true);
  assert.equal(app.isOrderParticipant(order, { id: "u2" }), false);
  assert.equal(app.isOrderParticipant(order, null), false);
  assert.equal(app.isOrderParticipant(null, { id: "u1" }), false);
});

test("canViewOrder allows only participants", () => {
  const order = createStoredOrder();

  assert.equal(app.canViewOrder(order, { id: "u1" }), true);
  assert.equal(app.canViewOrder(order, { id: "s1" }), true);
  assert.equal(app.canViewOrder(order, { id: "u2" }), false);
  assert.equal(app.canViewOrder(order, null), false);
});

test("canDeliverOrder allows only the seller on pending orders", () => {
  const pending = createStoredOrder();
  const delivered = createStoredOrder({
    status: "Entregado",
    deliveredAt: "2026-01-02T10:00:00.000Z"
  });

  assert.equal(app.canDeliverOrder(pending, { id: "s1" }), true);
  assert.equal(app.canDeliverOrder(pending, { id: "u1" }), false);
  assert.equal(app.canDeliverOrder(pending, { id: "u2" }), false);
  assert.equal(app.canDeliverOrder(delivered, { id: "s1" }), false);
});

test("canCancelOrder allows both participants on pending orders", () => {
  const pending = createStoredOrder();
  const cancelled = createStoredOrder({
    status: "Cancelado",
    cancelledAt: "2026-01-02T10:00:00.000Z",
    cancelledBy: "buyer",
    stockReturned: true
  });

  assert.equal(app.canCancelOrder(pending, { id: "u1" }), true);
  assert.equal(app.canCancelOrder(pending, { id: "s1" }), true);
  assert.equal(app.canCancelOrder(pending, { id: "u2" }), false);
  assert.equal(app.canCancelOrder(cancelled, { id: "u1" }), false);
  assert.equal(app.canCancelOrder(pending, null), false);
});

test("canSendChatMessage allows only participants on pending orders", () => {
  const pending = createStoredOrder();
  const delivered = createStoredOrder({
    status: "Entregado",
    deliveredAt: "2026-01-02T10:00:00.000Z"
  });

  assert.equal(app.canSendChatMessage(pending, { id: "u1" }), true);
  assert.equal(app.canSendChatMessage(pending, { id: "s1" }), true);
  assert.equal(app.canSendChatMessage(pending, { id: "u2" }), false);
  assert.equal(app.canSendChatMessage(delivered, { id: "u1" }), false);
  assert.equal(app.canSendChatMessage(pending, null), false);
});

test("validateChatMessage trims text and enforces 500 code points", () => {
  const trimmed = app.validateChatMessage("  Hola \n");
  const atLimit = app.validateChatMessage("😀".repeat(500));

  assert.equal(trimmed.ok, true);
  assert.equal(trimmed.value, "Hola");
  assert.equal(atLimit.ok, true);
  assert.equal(atLimit.value, "😀".repeat(500));
  assert.equal(app.validateChatMessage("").reason, "empty");
  assert.equal(app.validateChatMessage("   ").reason, "empty");
  assert.equal(app.validateChatMessage("😀".repeat(501)).reason, "too_long");
});

test("filterOrdersForSession filters by role and drops orphans and corrupt records", () => {
  const users = [{ id: "u1" }, { id: "u2" }, { id: "s1" }, { id: "s2" }];
  const buyerOrder = createStoredOrder({
    id: "o1",
    buyerId: "u1",
    sellerId: "s1",
    createdAt: "2026-01-01T10:00:00.000Z"
  });
  const otherBuyerOrder = createStoredOrder({
    id: "o2",
    buyerId: "u2",
    sellerId: "s1",
    createdAt: "2026-01-03T10:00:00.000Z"
  });
  const sellerOrder = createStoredOrder({
    id: "o3",
    buyerId: "u2",
    sellerId: "s1",
    createdAt: "2026-01-02T10:00:00.000Z"
  });
  const orphanOrder = createStoredOrder({
    id: "o4",
    buyerId: "u1",
    sellerId: "missing",
    createdAt: "2026-01-04T10:00:00.000Z"
  });
  const corruptOrder = createStoredOrder({
    id: "o5",
    buyerId: "u1",
    sellerId: "s1",
    total: 1,
    createdAt: "2026-01-05T10:00:00.000Z"
  });
  const orders = [buyerOrder, otherBuyerOrder, sellerOrder, orphanOrder, corruptOrder];

  assert.deepEqual(
    app.filterOrdersForSession(orders, users, { id: "u1" }, "buyer").map((order) => order.id),
    ["o1"]
  );
  assert.deepEqual(
    app.filterOrdersForSession(orders, users, { id: "s1" }, "seller").map((order) => order.id),
    ["o2", "o3", "o1"]
  );
  assert.deepEqual(
    app.filterOrdersForSession(orders, users, { id: "u2" }, "buyer").map((order) => order.id),
    ["o2", "o3"]
  );
  assert.deepEqual(
    app.filterOrdersForSession(orders, users, { id: "u1" }, "seller").map((order) => order.id),
    []
  );
  assert.equal(app.filterOrdersForSession(orders, users, null, "buyer").length, 0);
  assert.equal(app.filterOrdersForSession(orders, users, { id: "u1" }, "other").length, 0);
});

test("pure order functions do not read or write storage", () => {
  const originalGetItem = app.localStorage.getItem;
  const originalSetItem = app.localStorage.setItem;

  app.localStorage.getItem = () => {
    throw new Error("unexpected storage read");
  };
  app.localStorage.setItem = () => {
    throw new Error("unexpected storage write");
  };

  try {
    const snapshot = app.createProductSnapshot(createProduct(), 2);
    const order = app.createOrder({
      id: "o1",
      buyerId: "u1",
      buyerName: "Ana",
      sellerId: "s1",
      sellerName: "Luis",
      product: snapshot,
      code: "00042",
      createdAt: "2026-01-01T10:00:00.000Z"
    });

    assert.equal(app.validatePurchaseQuantity(2, 5).ok, true);
    assert.equal(app.isValidOrderCode("00042"), true);
    assert.equal(app.generateOrderCode([order], () => 0), "00000");
    assert.equal(app.isValidStoredOrder(order), true);
    assert.equal(app.isValidStoredMessage(createStoredMessage()), true);
    assert.equal(app.sortOrdersNewestFirst([order]).length, 1);
    assert.equal(app.sortMessagesOldestFirst([createStoredMessage()]).length, 1);
    assert.equal(app.isOrderParticipant(order, { id: "u1" }), true);
    assert.equal(app.canViewOrder(order, { id: "u1" }), true);
    assert.equal(app.canDeliverOrder(order, { id: "s1" }), true);
    assert.equal(app.canCancelOrder(order, { id: "u1" }), true);
    assert.equal(app.canSendChatMessage(order, { id: "u1" }), true);
    assert.equal(app.validateChatMessage("Hola").ok, true);
    assert.equal(
      app.filterOrdersForSession(
        [order],
        [{ id: "u1" }, { id: "s1" }],
        { id: "u1" },
        "buyer"
      ).length,
      1
    );
  } finally {
    app.localStorage.getItem = originalGetItem;
    app.localStorage.setItem = originalSetItem;
  }
});

test("obtenerPedidosCrudos treats missing, non-array and unreadable values as empty", () => {
  resetStorage();
  assert.equal(app.obtenerPedidosCrudos().length, 0);

  resetStorage({ [KEYS.pedidos]: "not-json" });
  assert.equal(app.obtenerPedidosCrudos().length, 0);
  assert.equal(app.localStorage.getItem(KEYS.pedidos), "not-json");

  resetStorage({ [KEYS.pedidos]: { id: "o1" } });
  assert.equal(app.obtenerPedidosCrudos().length, 0);
  assert.equal(JSON.parse(app.localStorage.getItem(KEYS.pedidos)).id, "o1");

  resetStorage({ [KEYS.pedidos]: '"texto"' });
  assert.equal(app.obtenerPedidosCrudos().length, 0);
});

test("obtenerPedidos omits journal markers and corrupt records but keeps orphan orders", () => {
  const orphanOrder = createStoredOrder({
    id: "o1",
    buyerId: "ghost",
    sellerId: "missing",
    createdAt: "2026-01-01T10:00:00.000Z"
  });
  const corruptOrder = createStoredOrder({ id: "o2", total: 1 });
  const purchaseMarker = createReconciliationMarker({ id: "r1" });
  const cancelMarker = createReconciliationMarker({
    kind: "pending_cancel",
    id: "r2",
    orderId: "o3"
  });

  resetStorage({
    [KEYS.pedidos]: [orphanOrder, corruptOrder, purchaseMarker, cancelMarker]
  });

  assert.deepEqual(app.obtenerPedidos().map((order) => order.id), ["o1"]);
  assert.deepEqual(
    app.obtenerMarcadoresReconciliacion().map((marker) => marker.id),
    ["r1", "r2"]
  );
  assert.equal(app.obtenerPedidosCrudos().length, 4);
  assert.deepEqual(
    app.filterOrdersForSession(
      app.obtenerPedidos(),
      [{ id: "ghost" }],
      { id: "ghost" },
      "buyer"
    ),
    []
  );
});

test("obtenerPedidosComprador and obtenerPedidosVendedor omit orphan orders", () => {
  const visibleOrder = createStoredOrder({
    id: "o1",
    buyerId: "u1",
    sellerId: "s1",
    createdAt: "2026-01-01T10:00:00.000Z"
  });
  const orphanOrder = createStoredOrder({
    id: "o2",
    buyerId: "u1",
    sellerId: "ghost",
    createdAt: "2026-01-02T10:00:00.000Z"
  });

  resetStorage({
    [KEYS.pedidos]: [visibleOrder, orphanOrder],
    [KEYS.usuarios]: [{ id: "u1" }, { id: "s1" }]
  });

  assert.deepEqual(
    app.obtenerPedidosComprador({ id: "u1" }).map((order) => order.id),
    ["o1"]
  );
  assert.deepEqual(
    app.obtenerPedidosVendedor({ id: "s1" }).map((order) => order.id),
    ["o1"]
  );
  assert.equal(app.obtenerPedidosVendedor({ id: "ghost" }).length, 0);
});

test("guardarPedidosCrudos round-trips orders and journal markers", () => {
  const order = createStoredOrder();
  const marker = createReconciliationMarker();

  resetStorage();
  assert.equal(app.guardarPedidosCrudos([order, marker]), true);
  assert.equal(app.obtenerPedidosCrudos().length, 2);
  assert.deepEqual(app.obtenerPedidos().map((item) => item.id), ["o1"]);
  assert.deepEqual(
    app.obtenerMarcadoresReconciliacion().map((item) => item.id),
    ["r1"]
  );
  assert.deepEqual(storageKeys(), [KEYS.pedidos]);
});

test("guardarPedidosCrudos reports write failures without losing previous data", () => {
  const order = createStoredOrder();

  resetStorage({ [KEYS.pedidos]: [order] });
  app.localStorage.failWrites = true;

  try {
    assert.equal(app.guardarPedidosCrudos([createStoredOrder({ id: "o2" })]), false);
  } finally {
    app.localStorage.failWrites = false;
  }

  assert.deepEqual(app.obtenerPedidos().map((item) => item.id), ["o1"]);
});

test("guardarPedidosCrudos and guardarMensajes reject non-arrays without overwriting", () => {
  resetStorage({
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.mensajes]: [createStoredMessage()]
  });

  assert.equal(app.guardarPedidosCrudos(null), false);
  assert.equal(app.guardarMensajes("invalid"), false);
  assert.equal(app.obtenerPedidosCrudos().length, 1);
  assert.equal(app.obtenerMensajes().length, 1);
});

test("obtenerMensajes reads arrays, omits corrupt records and treats invalid storage as empty", () => {
  resetStorage();
  assert.equal(app.obtenerMensajes().length, 0);

  resetStorage({ [KEYS.mensajes]: "not-json" });
  assert.equal(app.obtenerMensajes().length, 0);

  resetStorage({ [KEYS.mensajes]: { id: "m1" } });
  assert.equal(app.obtenerMensajes().length, 0);

  resetStorage({ [KEYS.mensajes]: [createStoredMessage()] });
  assert.equal(app.obtenerMensajes().length, 1);
  assert.equal(app.obtenerMensajes()[0].text, "Hola");

  const corrupt = createStoredMessage({ id: "m2", text: "   " });

  resetStorage({ [KEYS.mensajes]: [createStoredMessage(), corrupt] });
  assert.deepEqual(app.obtenerMensajes().map((message) => message.id), ["m1"]);
  assert.equal(JSON.parse(app.localStorage.getItem(KEYS.mensajes)).length, 2);
});

test("guardarMensajes persists messages and reports write failures", () => {
  resetStorage();
  assert.equal(app.guardarMensajes([createStoredMessage()]), true);
  assert.equal(app.obtenerMensajes()[0].id, "m1");

  app.localStorage.failWrites = true;

  try {
    assert.equal(app.guardarMensajes([createStoredMessage({ id: "m2" })]), false);
  } finally {
    app.localStorage.failWrites = false;
  }

  assert.deepEqual(app.obtenerMensajes().map((message) => message.id), ["m1"]);
});

test("formatearFechaHora uses the es-ES medium date and short time format", () => {
  const iso = "2026-01-01T10:00:00.000Z";
  const expected = new Intl.DateTimeFormat("es-ES", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(iso));

  assert.equal(app.formatearFechaHora(iso), expected);
  assert.equal(app.formatearFechaHora("not-a-date"), "Fecha no disponible");
  assert.equal(app.formatearFechaHora(""), "Fecha no disponible");
  assert.equal(app.formatearFechaHora(null), "Fecha no disponible");
});

test("pedidos storage uses only the two authorized keys", () => {
  resetStorage({
    [KEYS.usuarios]: [{ id: "u1", nombre: "Ana" }],
    [KEYS.productos]: [createProduct()],
    [KEYS.pedidos]: [createStoredOrder()],
    [KEYS.mensajes]: [createStoredMessage()]
  });

  app.obtenerPedidosCrudos();
  app.obtenerPedidos();
  app.obtenerMarcadoresReconciliacion();
  app.obtenerMensajes();
  app.guardarPedidosCrudos(app.obtenerPedidosCrudos());
  app.guardarMensajes(app.obtenerMensajes());
  app.formatearFechaHora("2026-01-01T10:00:00.000Z");

  assert.deepEqual(Object.values(KEYS).sort(), [
    "marketplace_mensajes",
    "marketplace_pedidos",
    "marketplace_productos",
    "marketplace_sesion",
    "marketplace_usuarios"
  ]);
  assert.deepEqual(storageKeys(), [
    KEYS.mensajes,
    KEYS.pedidos,
    KEYS.productos,
    KEYS.usuarios
  ].sort());
});

test("comprarProducto creates one order and discounts exactly the requested units", () => {
  seedPurchase({ product: { cantidad: 5, precio: 10 } });

  let callbackCalls = 0;
  let callbackResult = null;
  const result = app.comprarProducto(
    "p1",
    3,
    (value) => {
      callbackCalls += 1;
      callbackResult = value;
    },
    purchaseOptions()
  );

  assert.equal(result.ok, true);
  assert.equal(callbackCalls, 1);
  assert.equal(callbackResult, result);
  assert.equal(result.order.buyerId, "u1");
  assert.equal(result.order.buyerName, "Ana");
  assert.equal(result.order.sellerId, "s1");
  assert.equal(result.order.sellerName, "Luis");
  assert.equal(result.order.product.id, "p1");
  assert.equal(result.order.product.quantity, 3);
  assert.equal(result.order.total, 30);
  assert.equal(result.order.status, "Pendiente");
  assert.equal(result.order.deliveryCode, "00001");
  assert.equal(result.order.createdAt, "2026-02-01T09:30:00.000Z");
  assert.equal(app.isValidStoredOrder(result.order), true);

  assert.equal(storedProducts()[0].cantidad, 2);
  assert.equal(app.obtenerPedidos().length, 1);
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
  assert.equal(app.detectarInconsistencias().length, 0);
});

test("comprarProducto keeps the legacy two-argument call and leading zeros", () => {
  seedPurchase({ product: { cantidad: 4 } });

  let finished = false;
  const result = app.comprarProducto(
    "p1",
    () => {
      finished = true;
    },
    purchaseOptions({ random: () => 0 })
  );

  assert.equal(result.ok, true);
  assert.equal(finished, true);
  assert.equal(result.order.product.quantity, 1);
  assert.equal(result.order.deliveryCode, "00000");
  assert.equal(typeof result.order.deliveryCode, "string");
  assert.equal(storedProducts()[0].cantidad, 3);
});

test("comprarProducto rejects invalid quantities without touching data", () => {
  [0, -1, 1.5, "2.5", "abc", NaN, null, undefined, ""].forEach((quantity) => {
    seedPurchase({ product: { cantidad: 5 } });

    let callbackCalls = 0;
    const result = app.comprarProducto("p1", quantity, () => {
      callbackCalls += 1;
    }, purchaseOptions());

    assert.equal(result.ok, false, String(quantity));
    assert.equal(result.reason, "invalid_quantity", String(quantity));
    assert.equal(callbackCalls, 1);
    assert.equal(storedProducts()[0].cantidad, 5);
    assert.equal(app.obtenerPedidosCrudos().length, 0);
  });
});

test("comprarProducto rejects insufficient stock and missing products", () => {
  seedPurchase({ product: { cantidad: 2 } });
  assert.equal(
    app.comprarProducto("p1", 3, null, purchaseOptions()).reason,
    "insufficient_stock"
  );

  seedPurchase({ product: { cantidad: 0 } });
  assert.equal(
    app.comprarProducto("p1", 1, null, purchaseOptions()).reason,
    "insufficient_stock"
  );

  seedPurchase({ product: { cantidad: "5" } });
  assert.equal(
    app.comprarProducto("p1", 1, null, purchaseOptions()).reason,
    "insufficient_stock"
  );

  seedPurchase();
  assert.equal(
    app.comprarProducto("missing", 1, null, purchaseOptions()).reason,
    "product_not_found"
  );

  assert.equal(storedProducts()[0].cantidad, 10);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
});

test("comprarProducto rejects purchases without a session or from the seller", () => {
  seedPurchase({ session: null });
  assert.equal(
    app.comprarProducto("p1", 1, null, purchaseOptions()).reason,
    "no_session"
  );
  assert.equal(storedProducts()[0].cantidad, 10);

  seedPurchase({
    session: { id: "s1", correo: "luis@example.com", nombre: "Luis" }
  });
  assert.equal(
    app.comprarProducto("p1", 1, null, purchaseOptions()).reason,
    "self_purchase"
  );
  assert.equal(storedProducts()[0].cantidad, 10);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
});

test("comprarProducto rejects the operation when no code is available", () => {
  seedPurchase();
  const original = app.generateOrderCode;
  app.generateOrderCode = () => null;

  try {
    assert.equal(
      app.comprarProducto("p1", 1, null, purchaseOptions()).reason,
      "codes_exhausted"
    );
  } finally {
    app.generateOrderCode = original;
  }

  assert.equal(storedProducts()[0].cantidad, 10);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
});

test("comprarProducto re-reads products before saving and rejects a changed stock", () => {
  seedPurchase({ product: { cantidad: 5 } });
  app.localStorage.overrideRead(
    KEYS.productos,
    2,
    JSON.stringify([createProduct({
      cantidad: 1,
      vendedorId: "s1",
      vendedorNombre: "Luis"
    })])
  );

  const result = app.comprarProducto("p1", 3, null, purchaseOptions());

  assert.equal(result.reason, "insufficient_stock");
  assert.equal(storedProducts()[0].cantidad, 5);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
});

test("comprarProducto re-reads products before saving and rejects a deleted product", () => {
  seedPurchase({ product: { cantidad: 5 } });
  app.localStorage.overrideRead(KEYS.productos, 2, JSON.stringify([]));

  const result = app.comprarProducto("p1", 1, null, purchaseOptions());

  assert.equal(result.reason, "product_not_found");
  assert.equal(storedProducts()[0].cantidad, 5);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
});

test("two separate purchases create two orders and discount the stock twice", () => {
  seedPurchase({ product: { cantidad: 5 } });

  const first = app.comprarProducto("p1", 2, null, purchaseOptions());
  const second = app.comprarProducto("p1", 2, null, purchaseOptions());

  assert.equal(first.ok, true);
  assert.equal(second.ok, true);
  assert.notEqual(first.order.id, second.order.id);
  assert.deepEqual(
    app.obtenerPedidos().map((order) => order.deliveryCode).sort(),
    ["00001", "00002"]
  );
  assert.equal(app.obtenerPedidos().length, 2);
  assert.equal(storedProducts()[0].cantidad, 1);
});

test("comprarProducto aborts without changes when the journal marker cannot be saved", () => {
  seedPurchase({ product: { cantidad: 5 } });
  app.localStorage.failKeys.add(KEYS.pedidos);

  const result = app.comprarProducto("p1", 2, null, purchaseOptions());

  assert.equal(result.reason, "save_failed_sin_cambios");
  assert.equal(storedProducts()[0].cantidad, 5);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
});

test("comprarProducto removes the marker when the product cannot be saved", () => {
  seedPurchase({ product: { cantidad: 5 } });
  app.localStorage.failKeys.add(KEYS.productos);

  const result = app.comprarProducto("p1", 2, null, purchaseOptions());

  assert.equal(result.reason, "save_failed_sin_cambios");
  assert.equal(storedProducts()[0].cantidad, 5);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
});

test("comprarProducto restores the exact stock when the order cannot be saved", () => {
  seedPurchase({ product: { cantidad: 5 } });
  app.localStorage.failWriteAt(KEYS.pedidos, [2]);

  const result = app.comprarProducto("p1", 2, null, purchaseOptions());

  assert.equal(result.reason, "order_save_failed");
  assert.equal(storedProducts()[0].cantidad, 5);
  assert.equal(app.obtenerPedidosCrudos().length, 0);
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
});

test("comprarProducto leaves a marker when the stock reversal also fails", () => {
  seedPurchase({ product: { cantidad: 5 } });
  app.localStorage.failWriteAt(KEYS.pedidos, [2]);
  app.localStorage.failWriteAt(KEYS.productos, [2]);

  const result = app.comprarProducto("p1", 2, null, purchaseOptions());

  assert.equal(result.reason, "inconsistent_stock");
  assert.equal(storedProducts()[0].cantidad, 3);
  assert.equal(app.obtenerPedidosCrudos().length, 1);

  const markers = app.obtenerMarcadoresReconciliacion();
  assert.equal(markers.length, 1);
  assert.equal(markers[0].kind, "pending_purchase");
  assert.equal(markers[0].previousStock, 5);
  assert.equal(markers[0].quantity, 2);

  const warnings = app.detectarInconsistencias();
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].type, "possible_inconsistency");
  assert.equal(warnings[0].severity, "warning");
  assert.equal(warnings[0].productId, "p1");
});

test("detectarInconsistencias reports finished purchase journal markers", () => {
  const order = createStoredOrder({ id: "o1" });
  const marker = createReconciliationMarker({ id: "r1", orderId: "o1" });

  resetStorage({
    [KEYS.productos]: [createProduct({ cantidad: 8 })],
    [KEYS.pedidos]: [order, marker]
  });

  const warnings = app.detectarInconsistencias();

  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].type, "completed");
  assert.equal(warnings[0].severity, "info");
  assert.equal(warnings[0].orderId, "o1");
});

test("detectarInconsistencias distinguishes reverted, lost and unknown stock", () => {
  const possible = createReconciliationMarker({ id: "r1", productId: "p1" });
  const reverted = createReconciliationMarker({ id: "r2", productId: "p2" });
  const manual = createReconciliationMarker({ id: "r3", productId: "p3" });

  resetStorage({
    [KEYS.productos]: [
      createProduct({ id: "p1", cantidad: 8 }),
      createProduct({ id: "p2", cantidad: 10 }),
      createProduct({ id: "p3", cantidad: 7 })
    ],
    [KEYS.pedidos]: [possible, reverted, manual]
  });

  assert.equal(
    app.detectarInconsistencias().map((warning) => warning.type).join(","),
    "possible_inconsistency,reverted,manual_review"
  );
});

test("detectarInconsistencias reports completed, returned and reverted cancellations", () => {
  const cancelledOrder = createStoredOrder({
    id: "o1",
    status: "Cancelado",
    cancelledAt: "2026-01-02T10:00:00.000Z",
    cancelledBy: "buyer",
    stockReturned: true
  });
  const pendingOrder = createStoredOrder({ id: "o2" });
  const anotherPendingOrder = createStoredOrder({ id: "o3" });
  const completed = createReconciliationMarker({
    kind: "pending_cancel",
    id: "r1",
    orderId: "o1",
    productId: "p1"
  });
  const returned = createReconciliationMarker({
    kind: "pending_cancel",
    id: "r2",
    orderId: "o2",
    productId: "p2"
  });
  const reverted = createReconciliationMarker({
    kind: "pending_cancel",
    id: "r3",
    orderId: "o3",
    productId: "p3"
  });

  resetStorage({
    [KEYS.productos]: [
      createProduct({ id: "p1", cantidad: 10 }),
      createProduct({ id: "p2", cantidad: 12 }),
      createProduct({ id: "p3", cantidad: 10 })
    ],
    [KEYS.pedidos]: [
      cancelledOrder,
      pendingOrder,
      anotherPendingOrder,
      completed,
      returned,
      reverted
    ]
  });

  assert.equal(
    app.detectarInconsistencias().map((warning) => warning.type).join(","),
    "completed,possible_inconsistency,reverted"
  );
});

test("descartarMarcador removes only the explicitly discarded journal marker", () => {
  const order = createStoredOrder({ id: "o1" });
  const marker = createReconciliationMarker({ id: "r1", orderId: "o1" });
  const otherMarker = createReconciliationMarker({ id: "r2", orderId: "o2" });

  resetStorage({
    [KEYS.pedidos]: [order, marker, otherMarker]
  });

  assert.equal(app.descartarMarcador("r1"), true);
  assert.deepEqual(
    app.obtenerPedidosCrudos().map((registro) => registro.id),
    ["o1", "r2"]
  );
  assert.equal(app.descartarMarcador("r1"), true);
  assert.equal(app.descartarMarcador(""), false);
  assert.equal(app.descartarMarcador(null), false);
  assert.deepEqual(
    app.obtenerPedidosCrudos().map((registro) => registro.id),
    ["o1", "r2"]
  );
});

test("comprarProducto accepts options as the third argument", () => {
  seedPurchase({ product: { cantidad: 3 } });

  const result = app.comprarProducto(
    "p1",
    2,
    purchaseOptions({ random: () => 0, now: () => "2026-03-01T08:00:00.000Z" })
  );

  assert.equal(result.ok, true);
  assert.equal(result.order.deliveryCode, "00000");
  assert.equal(result.order.createdAt, "2026-03-01T08:00:00.000Z");
});

const SELLER_SESSION = { id: "s1", correo: "luis@example.com", nombre: "Luis" };
const BUYER_SESSION = { id: "u1", correo: "ana@example.com", nombre: "Ana" };
const THIRD_SESSION = { id: "u2", correo: "eva@example.com", nombre: "Eva" };

function seedOrder(options = {}) {
  const product = createProduct(Object.assign({
    vendedorId: "s1",
    vendedorNombre: "Luis",
    cantidad: 7
  }, options.product));
  const order = createStoredOrder(options.order);
  const session = options.session === undefined ? BUYER_SESSION : options.session;
  const initial = {
    [KEYS.usuarios]: options.users || [
      { id: "u1", nombre: "Ana" },
      { id: "s1", nombre: "Luis" },
      { id: "u2", nombre: "Eva" }
    ],
    [KEYS.sesion]: session,
    [KEYS.productos]: options.products === undefined ? [product] : options.products,
    [KEYS.pedidos]: options.pedidos === undefined ? [order] : options.pedidos
  };

  if (options.mensajes !== undefined) {
    initial[KEYS.mensajes] = options.mensajes;
  }

  resetStorage(initial);

  return { product, order, session };
}

function storedOrders() {
  return JSON.parse(app.localStorage.getItem(KEYS.pedidos));
}

function storedOrder(orderId) {
  return storedOrders().find((order) => order && order.id === orderId);
}

function operationOptions(now) {
  return { now: () => now };
}

test("entregarPedido marks a pending order as delivered with the seller and correct code", () => {
  const { order } = seedOrder({ session: SELLER_SESSION });
  const result = app.entregarPedido(
    "o1",
    "00042",
    SELLER_SESSION,
    operationOptions("2026-02-02T12:00:00.000Z")
  );

  assert.equal(result.ok, true);
  assert.equal(result.order.status, "Entregado");
  assert.equal(result.order.deliveredAt, "2026-02-02T12:00:00.000Z");
  assert.equal(result.order.cancelledAt, null);
  assert.equal(storedOrder("o1").status, "Entregado");
  assert.equal(storedOrder("o1").deliveredAt, "2026-02-02T12:00:00.000Z");
  assert.equal(storedOrder("o1").deliveryCode, order.deliveryCode);
  assert.equal(storedProducts()[0].cantidad, 7);
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
  assert.equal(app.detectarInconsistencias().length, 0);
});

test("entregarPedido rejects an incorrect code without changing the order and allows retries", () => {
  seedOrder({ session: SELLER_SESSION });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const result = app.entregarPedido("o1", "11111", SELLER_SESSION);

    assert.equal(result.ok, false);
    assert.equal(result.reason, "wrong_code");
    assert.equal(storedOrder("o1").status, "Pendiente");
    assert.equal(storedOrder("o1").deliveredAt, null);
  }

  const result = app.entregarPedido(
    "o1",
    "00042",
    SELLER_SESSION,
    operationOptions("2026-02-02T12:00:00.000Z")
  );

  assert.equal(result.ok, true);
  assert.equal(storedOrder("o1").status, "Entregado");
});

test("entregarPedido rejects codes that are not exactly five digits", () => {
  seedOrder({ session: SELLER_SESSION });

  ["1234", "123456", "12a45", " 00042", 42, null, undefined].forEach((code) => {
    const result = app.entregarPedido("o1", code, SELLER_SESSION);

    assert.equal(result.ok, false);
    assert.equal(result.reason, "invalid_code", String(code));
    assert.equal(storedOrder("o1").status, "Pendiente");
  });
});

test("entregarPedido rejects the buyer, third parties and missing sessions", () => {
  seedOrder({ session: BUYER_SESSION });
  assert.equal(app.entregarPedido("o1", "00042", BUYER_SESSION).reason, "forbidden");
  assert.equal(storedOrder("o1").status, "Pendiente");

  seedOrder({ session: THIRD_SESSION });
  assert.equal(app.entregarPedido("o1", "00042", THIRD_SESSION).reason, "forbidden");
  assert.equal(storedOrder("o1").status, "Pendiente");

  seedOrder({ session: null });
  assert.equal(app.entregarPedido("o1", "00042", null).reason, "no_session");
  assert.equal(storedOrder("o1").status, "Pendiente");
});

test("entregarPedido rejects missing orders and terminal states", () => {
  seedOrder({ session: SELLER_SESSION });
  assert.equal(app.entregarPedido("missing", "00042", SELLER_SESSION).reason, "order_not_found");

  seedOrder({
    session: SELLER_SESSION,
    order: {
      status: "Entregado",
      deliveredAt: "2026-02-02T12:00:00.000Z"
    }
  });
  assert.equal(app.entregarPedido("o1", "00042", SELLER_SESSION).reason, "invalid_state");
  assert.equal(storedOrder("o1").deliveredAt, "2026-02-02T12:00:00.000Z");

  seedOrder({
    session: SELLER_SESSION,
    order: {
      status: "Cancelado",
      cancelledAt: "2026-02-02T12:00:00.000Z",
      cancelledBy: "buyer",
      stockReturned: true
    }
  });
  assert.equal(app.entregarPedido("o1", "00042", SELLER_SESSION).reason, "invalid_state");
  assert.equal(storedOrder("o1").status, "Cancelado");
});

test("entregarPedido does not report success when the order cannot be saved", () => {
  seedOrder({ session: SELLER_SESSION });
  app.localStorage.failKeys.add(KEYS.pedidos);

  const result = app.entregarPedido("o1", "00042", SELLER_SESSION);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "save_failed");
  assert.equal(storedOrder("o1").status, "Pendiente");
  assert.equal(storedOrder("o1").deliveredAt, null);
});

test("cancelarPedido returns the purchased quantity to the existing product for the buyer", () => {
  seedOrder({ session: BUYER_SESSION });
  const result = app.cancelarPedido(
    "o1",
    BUYER_SESSION,
    operationOptions("2026-02-03T12:00:00.000Z")
  );

  assert.equal(result.ok, true);
  assert.equal(result.order.status, "Cancelado");
  assert.equal(result.order.cancelledAt, "2026-02-03T12:00:00.000Z");
  assert.equal(result.order.cancelledBy, "buyer");
  assert.equal(result.order.stockReturned, true);
  assert.equal(result.cancelledByUser.id, "u1");
  assert.equal(result.cancelledByUser.name, "Ana");
  assert.equal(result.cancelledByUser.role, "buyer");
  assert.equal(result.legend, "Cancelado por el comprador");
  assert.equal(storedProducts()[0].cantidad, 10);
  assert.equal(storedOrder("o1").status, "Cancelado");
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
  assert.equal(app.detectarInconsistencias().length, 0);
});

test("cancelarPedido returns the stock for the seller and records the seller legend", () => {
  seedOrder({ session: SELLER_SESSION });
  const result = app.cancelarPedido(
    "o1",
    SELLER_SESSION,
    operationOptions("2026-02-03T12:00:00.000Z")
  );

  assert.equal(result.ok, true);
  assert.equal(result.order.cancelledBy, "seller");
  assert.equal(result.cancelledByUser.id, "s1");
  assert.equal(result.cancelledByUser.name, "Luis");
  assert.equal(result.cancelledByUser.role, "seller");
  assert.equal(result.legend, "Cancelado por el vendedor");
  assert.equal(result.stockReturned, true);
  assert.equal(storedProducts()[0].cantidad, 10);
});

test("cancelarPedido never returns stock twice and rejects terminal orders", () => {
  seedOrder({ session: BUYER_SESSION });
  assert.equal(app.cancelarPedido("o1", BUYER_SESSION).ok, true);
  assert.equal(storedProducts()[0].cantidad, 10);

  const second = app.cancelarPedido("o1", BUYER_SESSION);

  assert.equal(second.ok, false);
  assert.equal(second.reason, "invalid_state");
  assert.equal(storedProducts()[0].cantidad, 10);
  assert.equal(storedOrder("o1").cancelledBy, "buyer");

  seedOrder({
    session: SELLER_SESSION,
    order: {
      status: "Entregado",
      deliveredAt: "2026-02-02T12:00:00.000Z"
    }
  });
  assert.equal(app.cancelarPedido("o1", SELLER_SESSION).reason, "invalid_state");
  assert.equal(storedProducts()[0].cantidad, 7);
});

test("cancelarPedido rejects third parties, missing sessions and missing orders", () => {
  seedOrder({ session: THIRD_SESSION });
  assert.equal(app.cancelarPedido("o1", THIRD_SESSION).reason, "forbidden");
  assert.equal(storedProducts()[0].cantidad, 7);

  seedOrder({ session: null });
  assert.equal(app.cancelarPedido("o1", null).reason, "no_session");
  assert.equal(storedProducts()[0].cantidad, 7);

  seedOrder({ session: BUYER_SESSION });
  assert.equal(app.cancelarPedido("missing", BUYER_SESSION).reason, "order_not_found");
});

test("cancelarPedido allows cancellation without touching products when the product was deleted", () => {
  seedOrder({ session: BUYER_SESSION, products: [] });
  app.localStorage.failKeys.add(KEYS.productos);

  const result = app.cancelarPedido(
    "o1",
    BUYER_SESSION,
    operationOptions("2026-02-03T12:00:00.000Z")
  );

  assert.equal(result.ok, true);
  assert.equal(result.stockReturned, false);
  assert.equal(result.order.stockReturned, false);
  assert.equal(result.stockMessage, "No se devolvió stock porque el producto ya no está disponible.");
  assert.deepEqual(storedProducts(), []);
  assert.equal(storedOrder("o1").status, "Cancelado");
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
  assert.equal(app.detectarInconsistencias().length, 0);
});

test("cancelarPedido does not touch products with an unreadable stock", () => {
  seedOrder({
    session: BUYER_SESSION,
    product: { cantidad: "7" }
  });

  const result = app.cancelarPedido("o1", BUYER_SESSION);

  assert.equal(result.ok, true);
  assert.equal(result.stockReturned, false);
  assert.equal(storedProducts()[0].cantidad, "7");
  assert.equal(storedOrder("o1").status, "Cancelado");
});

test("cancelarPedido aborts without changes when the cancellation marker cannot be saved", () => {
  seedOrder({ session: BUYER_SESSION });
  app.localStorage.failKeys.add(KEYS.pedidos);

  const result = app.cancelarPedido("o1", BUYER_SESSION);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "save_failed_sin_cambios");
  assert.equal(storedProducts()[0].cantidad, 7);
  assert.equal(storedOrder("o1").status, "Pendiente");
  assert.equal(app.obtenerPedidosCrudos().length, 1);
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
});

test("cancelarPedido aborts and removes the marker when the product cannot be saved", () => {
  seedOrder({ session: BUYER_SESSION });
  app.localStorage.failKeys.add(KEYS.productos);

  const result = app.cancelarPedido("o1", BUYER_SESSION);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "save_failed_sin_cambios");
  assert.equal(storedProducts()[0].cantidad, 7);
  assert.equal(storedOrder("o1").status, "Pendiente");
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
});

test("cancelarPedido restores the exact stock when the order cannot be saved", () => {
  seedOrder({ session: BUYER_SESSION });
  app.localStorage.failWriteAt(KEYS.pedidos, [2]);

  const result = app.cancelarPedido("o1", BUYER_SESSION);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "cancel_save_failed");
  assert.equal(storedProducts()[0].cantidad, 7);
  assert.equal(storedOrder("o1").status, "Pendiente");
  assert.equal(app.obtenerMarcadoresReconciliacion().length, 0);
});

test("cancelarPedido keeps the marker when the stock reversal also fails", () => {
  seedOrder({ session: BUYER_SESSION });
  app.localStorage.failWriteAt(KEYS.pedidos, [2]);
  app.localStorage.failWriteAt(KEYS.productos, [2]);

  const result = app.cancelarPedido("o1", BUYER_SESSION);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "inconsistent_stock");
  assert.equal(storedProducts()[0].cantidad, 10);
  assert.equal(storedOrder("o1").status, "Pendiente");

  const markers = app.obtenerMarcadoresReconciliacion();
  assert.equal(markers.length, 1);
  assert.equal(markers[0].kind, "pending_cancel");
  assert.equal(markers[0].orderId, "o1");
  assert.equal(markers[0].productId, "p1");
  assert.equal(markers[0].previousStock, 7);
  assert.equal(markers[0].quantity, 3);

  const warnings = app.detectarInconsistencias();
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].type, "possible_inconsistency");
});

test("cancelarPedido without a product reports a save failure without changing the order", () => {
  seedOrder({ session: BUYER_SESSION, products: [] });
  app.localStorage.failKeys.add(KEYS.pedidos);

  const result = app.cancelarPedido("o1", BUYER_SESSION);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "save_failed_sin_cambios");
  assert.equal(storedOrder("o1").status, "Pendiente");
  assert.deepEqual(storedProducts(), []);
});

function storedMessages() {
  return JSON.parse(app.localStorage.getItem(KEYS.mensajes) || "[]");
}

test("obtenerMensajesPedido returns only the order history sorted by date and id", () => {
  seedOrder({
    mensajes: [
      createStoredMessage({ id: "m3", createdAt: "2026-01-01T10:07:00.000Z" }),
      createStoredMessage({ id: "m1", createdAt: "2026-01-01T10:05:00.000Z" }),
      createStoredMessage({ id: "m2", createdAt: "2026-01-01T10:05:00.000Z" })
    ]
  });

  const messages = app.obtenerMensajesPedido("o1", BUYER_SESSION);

  assert.deepEqual(messages.map((message) => message.id), ["m1", "m2", "m3"]);
  assert.deepEqual(app.obtenerMensajesPedido("o1", SELLER_SESSION).map((message) => message.id), [
    "m1",
    "m2",
    "m3"
  ]);
});

test("obtenerPedidoVisible requires a participant session and existing participants", () => {
  seedOrder({
    users: [{ id: "u1", nombre: "Ana" }],
    mensajes: [createStoredMessage()]
  });

  assert.equal(app.obtenerPedidoVisible("o1", BUYER_SESSION), null);
  assert.equal(app.obtenerPedidoVisible("o1", SELLER_SESSION), null);
  assert.equal(app.obtenerMensajesPedido("o1", BUYER_SESSION).length, 0);

  seedOrder({
    users: [
      { id: "u1", nombre: "Ana" },
      { id: "s1", nombre: "Luis" },
      { id: "u2", nombre: "Eva" }
    ],
    mensajes: [createStoredMessage()]
  });

  assert.equal(app.obtenerPedidoVisible("o1", BUYER_SESSION).id, "o1");
  assert.equal(app.obtenerPedidoVisible("o1", SELLER_SESSION).id, "o1");
  assert.equal(app.obtenerPedidoVisible("o1", THIRD_SESSION), null);
  assert.equal(app.obtenerPedidoVisible("o1", null), null);
  assert.equal(app.obtenerPedidoVisible("missing", BUYER_SESSION), null);
  assert.deepEqual(
    app.obtenerMensajesPedido("o1", BUYER_SESSION).map((message) => message.id),
    ["m1"]
  );
});

test("enviarMensaje persists frozen author data and trims the text", () => {
  seedOrder({
    order: {
      buyerName: "Ana Congelada",
      sellerName: "Luis Congelado"
    }
  });

  const first = app.enviarMensaje(
    "o1",
    "  Hola, ¿podemos quedar?  ",
    BUYER_SESSION,
    operationOptions("2026-03-01T10:00:00.000Z")
  );

  assert.equal(first.ok, true);
  assert.equal(first.message.orderId, "o1");
  assert.equal(first.message.authorId, "u1");
  assert.equal(first.message.authorRole, "buyer");
  assert.equal(first.message.authorName, "Ana Congelada");
  assert.equal(first.message.text, "Hola, ¿podemos quedar?");
  assert.equal(first.message.createdAt, "2026-03-01T10:00:00.000Z");
  assert.ok(first.message.id);

  app.localStorage.setItem(KEYS.sesion, JSON.stringify(SELLER_SESSION));
  app.localStorage.resetReads();

  const second = app.enviarMensaje(
    "o1",
    "Perfecto",
    SELLER_SESSION,
    operationOptions("2026-03-01T10:05:00.000Z")
  );

  assert.equal(second.ok, true);
  assert.equal(second.message.authorId, "s1");
  assert.equal(second.message.authorRole, "seller");
  assert.equal(second.message.authorName, "Luis Congelado");
  assert.notEqual(second.message.id, first.message.id);
  assert.deepEqual(
    storedMessages().map((message) => message.id),
    [first.message.id, second.message.id]
  );
  assert.equal(storedMessages()[0].text, "Hola, ¿podemos quedar?");
  assert.deepEqual(
    app.obtenerMensajesPedido("o1", BUYER_SESSION).map((message) => message.id),
    [first.message.id, second.message.id]
  );
});

test("chat messages stay isolated and a third party cannot read or write", () => {
  const orderTwo = createStoredOrder({
    id: "o2",
    buyerId: "u2",
    buyerName: "Eva",
    sellerId: "s2",
    sellerName: "Marta"
  });

  seedOrder({
    users: [
      { id: "u1", nombre: "Ana" },
      { id: "s1", nombre: "Luis" },
      { id: "u2", nombre: "Eva" },
      { id: "s2", nombre: "Marta" }
    ],
    pedidos: [createStoredOrder(), orderTwo],
    mensajes: [
      createStoredMessage({ id: "m1" }),
      createStoredMessage({ id: "m2", orderId: "o2", authorId: "u2", authorName: "Eva" }),
      createStoredMessage({ id: "m3", orderId: "missing" }),
      { id: "m4", orderId: "o1", authorId: "u1", authorName: "Ana", text: "Hola", createdAt: "2026-01-01T10:05:00.000Z", correo: "ana@example.com" }
    ]
  });

  assert.deepEqual(app.obtenerMensajesPedido("o1", BUYER_SESSION).map((message) => message.id), ["m1"]);
  assert.deepEqual(app.obtenerMensajesPedido("o2", THIRD_SESSION).map((message) => message.id), ["m2"]);
  assert.equal(app.obtenerMensajesPedido("o1", THIRD_SESSION).length, 0);
  assert.equal(app.obtenerMensajesPedido("missing", BUYER_SESSION).length, 0);

  app.localStorage.setItem(KEYS.sesion, JSON.stringify(THIRD_SESSION));
  app.localStorage.resetReads();

  const forbidden = app.enviarMensaje("o1", "Hola", THIRD_SESSION);

  assert.equal(forbidden.ok, false);
  assert.equal(forbidden.reason, "forbidden");
  assert.deepEqual(storedMessages().map((message) => message.id), ["m1", "m2", "m3", "m4"]);

  app.localStorage.setItem(KEYS.sesion, JSON.stringify(BUYER_SESSION));
  app.localStorage.resetReads();

  assert.equal(app.enviarMensaje("missing", "Hola", BUYER_SESSION).reason, "order_not_found");
});

test("enviarMensaje rejects missing sessions", () => {
  seedOrder({ session: null });

  assert.equal(app.obtenerMensajesPedido("o1", null).length, 0);
  assert.equal(app.enviarMensaje("o1", "Hola", null).reason, "no_session");
  assert.equal(storedMessages().length, 0);
});

test("enviarMensaje enforces empty text and the 500 code point limit", () => {
  seedOrder();

  const atLimit = app.enviarMensaje("o1", "😀".repeat(500), BUYER_SESSION);

  assert.equal(atLimit.ok, true);
  assert.equal(Array.from(atLimit.message.text).length, 500);

  const overLimit = app.enviarMensaje("o1", "😀".repeat(501), BUYER_SESSION);

  assert.equal(overLimit.ok, false);
  assert.equal(overLimit.reason, "too_long");
  assert.equal(storedMessages().length, 1);

  ["", "   \n\t "].forEach((text) => {
    const result = app.enviarMensaje("o1", text, BUYER_SESSION);

    assert.equal(result.ok, false);
    assert.equal(result.reason, "empty");
  });

  assert.equal(storedMessages().length, 1);
});

test("closed orders keep the chat history readable and reject new messages", () => {
  [
    {
      status: "Entregado",
      deliveredAt: "2026-02-02T12:00:00.000Z"
    },
    {
      status: "Cancelado",
      cancelledAt: "2026-02-02T12:00:00.000Z",
      cancelledBy: "buyer",
      stockReturned: true
    }
  ].forEach((terminalState) => {
    seedOrder({
      order: terminalState,
      mensajes: [createStoredMessage({ id: "m1" })]
    });

    assert.deepEqual(app.obtenerMensajesPedido("o1", BUYER_SESSION).map((message) => message.id), ["m1"]);
    assert.deepEqual(app.obtenerMensajesPedido("o1", SELLER_SESSION).map((message) => message.id), ["m1"]);

    const result = app.enviarMensaje("o1", "Nuevo mensaje", BUYER_SESSION);

    assert.equal(result.ok, false);
    assert.equal(result.reason, "invalid_state");
    assert.deepEqual(storedMessages().map((message) => message.id), ["m1"]);
  });
});

test("enviarMensaje does not report success when the message cannot be saved", () => {
  seedOrder({ mensajes: [createStoredMessage({ id: "m1" })] });
  app.localStorage.failKeys.add(KEYS.mensajes);

  const result = app.enviarMensaje("o1", "Hola", BUYER_SESSION);

  assert.equal(result.ok, false);
  assert.equal(result.reason, "save_failed");
  assert.deepEqual(storedMessages().map((message) => message.id), ["m1"]);
  assert.deepEqual(app.obtenerMensajesPedido("o1", BUYER_SESSION).map((message) => message.id), ["m1"]);
});
