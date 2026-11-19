const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

function createStorage(initial = {}) {
  const data = new Map(Object.entries(initial));

  let failWrites = false;

  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      if (failWrites) {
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

function createUserComment(overrides = {}) {
  return Object.assign({
    id: "c1",
    parentId: null,
    authorId: "u1",
    authorName: "Ana",
    text: "Hola",
    createdAt: "2026-01-01T10:00:00.000Z"
  }, overrides);
}

function createProduct(overrides = {}) {
  return Object.assign({
    id: "p1",
    vendedorId: "seller1",
    comments: []
  }, overrides);
}

test("validateCommentText trims text", () => {
  const result = app.validateCommentText("  Hola \n");

  assert.equal(result.ok, true);
  assert.equal(result.value, "Hola");
});

test("validateCommentText rejects empty and whitespace-only text", () => {
  assert.equal(app.validateCommentText("").ok, false);
  assert.equal(app.validateCommentText("").reason, "empty");
  assert.equal(app.validateCommentText("   \n\t ").reason, "empty");
  assert.equal(app.validateCommentText(null).reason, "empty");
});

test("validateCommentText counts code points and preserves line breaks", () => {
  const atLimit = app.validateCommentText("😀".repeat(500));
  const overLimit = app.validateCommentText("😀".repeat(501));
  const multiline = app.validateCommentText("línea 1\nlínea 2");

  assert.equal(atLimit.ok, true);
  assert.equal(atLimit.value, "😀".repeat(500));
  assert.equal(overLimit.ok, false);
  assert.equal(overLimit.reason, "too_long");
  assert.equal(multiline.value, "línea 1\nlínea 2");
});

test("isValidStoredComment accepts valid roots and replies", () => {
  assert.equal(app.isValidStoredComment(createUserComment()), true);
  assert.equal(
    app.isValidStoredComment(createUserComment({ parentId: "c0" })),
    true
  );
});

test("isValidStoredComment rejects malformed or private data", () => {
  assert.equal(app.isValidStoredComment(null), false);
  assert.equal(app.isValidStoredComment(createUserComment({ id: "" })), false);
  assert.equal(app.isValidStoredComment(createUserComment({ authorId: "" })), false);
  assert.equal(app.isValidStoredComment(createUserComment({ authorName: "  " })), false);
  assert.equal(app.isValidStoredComment(createUserComment({ text: "   " })), false);
  assert.equal(app.isValidStoredComment(createUserComment({ parentId: "" })), false);
  assert.equal(
    app.isValidStoredComment(createUserComment({ createdAt: "not-a-date" })),
    false
  );
  assert.equal(
    app.isValidStoredComment(createUserComment({ correo: "ana@example.com" })),
    false
  );
  assert.equal(
    app.isValidStoredComment(createUserComment({ contrasena: "secreto" })),
    false
  );
});

test("sortComments orders by date and then by id without mutating", () => {
  const first = createUserComment({ id: "b", createdAt: "2026-01-01T10:00:00.000Z" });
  const second = createUserComment({ id: "a", createdAt: "2026-01-01T10:00:00.000Z" });
  const third = createUserComment({ id: "c", createdAt: "2026-01-02T10:00:00.000Z" });
  const comments = [third, first, second];
  const sorted = app.sortComments(comments);

  assert.equal(sorted.map((comment) => comment.id).join(","), "a,b,c");
  assert.equal(comments.map((comment) => comment.id).join(","), "c,b,a");
});

test("buildCommentMap groups one level of replies and drops invalid entries", () => {
  const laterRoot = createUserComment({
    id: "root-late",
    createdAt: "2026-01-01T11:00:00.000Z"
  });
  const earlierRoot = createUserComment({
    id: "root-early",
    createdAt: "2026-01-01T09:00:00.000Z"
  });
  const laterReply = createUserComment({
    id: "reply-late",
    parentId: "root-late",
    createdAt: "2026-01-01T11:30:00.000Z"
  });
  const earlierReply = createUserComment({
    id: "reply-early",
    parentId: "root-late",
    createdAt: "2026-01-01T11:15:00.000Z"
  });
  const orphan = createUserComment({
    id: "orphan",
    parentId: "missing-root"
  });
  const replyToReply = createUserComment({
    id: "reply-to-reply",
    parentId: "reply-late"
  });
  const invalidRoot = createUserComment({
    id: "invalid-root",
    text: "   "
  });
  const invalidReply = createUserComment({
    id: "invalid-reply",
    parentId: "invalid-root"
  });

  const map = app.buildCommentMap([
    laterRoot,
    earlierRoot,
    laterReply,
    earlierReply,
    orphan,
    replyToReply,
    invalidRoot,
    invalidReply
  ]);

  assert.equal(map.length, 2);
  assert.equal(map.map((entry) => entry.comment.id).join(","), "root-early,root-late");
  assert.equal(map[1].replies.map((reply) => reply.id).join(","), "reply-early,reply-late");
  assert.equal(map[0].replies.length, 0);
});

test("buildCommentMap accepts a missing list", () => {
  assert.equal(app.buildCommentMap(null).length, 0);
  assert.equal(app.buildCommentMap("invalid").length, 0);
});

test("isSeller compares the session with the product seller", () => {
  const product = createProduct({ vendedorId: "seller1" });

  assert.equal(app.isSeller(product, { id: "seller1" }), true);
  assert.equal(app.isSeller(product, { id: "u1" }), false);
  assert.equal(app.isSeller(product, null), false);
});

test("canEditComment allows only the author", () => {
  const comment = createUserComment({ authorId: "u1" });

  assert.equal(app.canEditComment(comment, { id: "u1" }), true);
  assert.equal(app.canEditComment(comment, { id: "u2" }), false);
  assert.equal(app.canEditComment(comment, null), false);
});

test("canDeleteComment allows the author and the seller", () => {
  const product = createProduct({ vendedorId: "seller1" });
  const comment = createUserComment({ authorId: "u1" });

  assert.equal(app.canDeleteComment(comment, product, { id: "u1" }), true);
  assert.equal(app.canDeleteComment(comment, product, { id: "seller1" }), true);
  assert.equal(app.canDeleteComment(comment, product, { id: "u3" }), false);
  assert.equal(app.canDeleteComment(comment, product, null), false);
});

test("createComment returns the expected comment shape", () => {
  const comment = app.createComment({
    id: "c2",
    parentId: null,
    authorId: "u1",
    authorName: "Ana",
    text: "Hola",
    createdAt: "2026-01-01T10:00:00.000Z"
  });

  assert.equal(comment.id, "c2");
  assert.equal(comment.parentId, null);
  assert.equal(comment.authorId, "u1");
  assert.equal(comment.authorName, "Ana");
  assert.equal(comment.text, "Hola");
  assert.equal(comment.createdAt, "2026-01-01T10:00:00.000Z");
});

test("addCommentToProduct adds a root without mutating the product", () => {
  const product = createProduct();
  const comment = createUserComment({ id: "c1" });
  const result = app.addCommentToProduct(product, comment);

  assert.equal(result.ok, true);
  assert.equal(result.product.comments.length, 1);
  assert.equal(result.product.comments[0].id, "c1");
  assert.equal(product.comments.length, 0);
});

test("addCommentToProduct adds a reply to an existing root", () => {
  const root = createUserComment({ id: "c1" });
  const product = createProduct({ comments: [root] });
  const reply = createUserComment({
    id: "r1",
    parentId: "c1",
    createdAt: "2026-01-01T10:05:00.000Z"
  });
  const result = app.addCommentToProduct(product, reply);

  assert.equal(result.ok, true);
  assert.equal(result.product.comments.length, 2);
  assert.equal(result.product.comments[1].parentId, "c1");
});

test("addCommentToProduct rejects invalid parents and comments", () => {
  const root = createUserComment({ id: "c1" });
  const reply = createUserComment({ id: "r1", parentId: "c1" });
  const product = createProduct({ comments: [root, reply] });

  assert.equal(
    app.addCommentToProduct(product, createUserComment({ id: "r2", parentId: "missing" })).reason,
    "parent_not_found"
  );
  assert.equal(
    app.addCommentToProduct(product, createUserComment({ id: "r3", parentId: "r1" })).reason,
    "reply_to_reply"
  );
  assert.equal(
    app.addCommentToProduct(product, createUserComment({ id: "c1" })).reason,
    "duplicate_id"
  );
  assert.equal(
    app.addCommentToProduct(product, createUserComment({ id: "r4", text: "   " })).reason,
    "invalid_comment"
  );
  assert.equal(app.addCommentToProduct(null, createUserComment()).reason, "invalid_product");
});

test("editCommentInProduct updates only the text of the author's comment", () => {
  const root = createUserComment({ id: "c1" });
  const reply = createUserComment({ id: "r1", parentId: "c1" });
  const product = createProduct({ comments: [root, reply] });
  const result = app.editCommentInProduct(product, "c1", { id: "u1" }, "  Texto nuevo  ");

  assert.equal(result.ok, true);
  assert.equal(result.product.comments[0].id, "c1");
  assert.equal(result.product.comments[0].text, "Texto nuevo");
  assert.equal(result.product.comments[0].authorId, "u1");
  assert.equal(result.product.comments[0].createdAt, root.createdAt);
  assert.equal(result.product.comments[1].id, "r1");
  assert.equal(product.comments[0].text, "Hola");
});

test("editCommentInProduct rejects invalid text, other users and missing comments", () => {
  const product = createProduct({ comments: [createUserComment({ id: "c1" })] });

  assert.equal(
    app.editCommentInProduct(product, "c1", { id: "u1" }, "   ").reason,
    "empty"
  );
  assert.equal(
    app.editCommentInProduct(product, "c1", { id: "u2" }, "Texto").reason,
    "forbidden"
  );
  assert.equal(
    app.editCommentInProduct(product, "c1", { id: "seller1" }, "Texto").reason,
    "forbidden"
  );
  assert.equal(
    app.editCommentInProduct(product, "missing", { id: "u1" }, "Texto").reason,
    "comment_not_found"
  );
});

test("deleteCommentInProduct removes a reply without removing its root", () => {
  const root = createUserComment({ id: "c1" });
  const reply = createUserComment({ id: "r1", parentId: "c1" });
  const product = createProduct({ comments: [root, reply] });
  const result = app.deleteCommentInProduct(product, "r1", { id: "u1" });

  assert.equal(result.ok, true);
  assert.equal(result.product.comments.length, 1);
  assert.equal(result.product.comments[0].id, "c1");
  assert.equal(product.comments.length, 2);
});

test("deleteCommentInProduct cascades replies when a root is removed", () => {
  const root = createUserComment({ id: "c1" });
  const reply = createUserComment({ id: "r1", parentId: "c1" });
  const otherRoot = createUserComment({ id: "c2" });
  const product = createProduct({ comments: [root, reply, otherRoot] });
  const result = app.deleteCommentInProduct(product, "c1", { id: "u1" });

  assert.equal(result.ok, true);
  assert.equal(result.product.comments.length, 1);
  assert.equal(result.product.comments[0].id, "c2");
});

test("deleteCommentInProduct lets the seller delete and rejects third parties", () => {
  const root = createUserComment({ id: "c1", authorId: "u1" });
  const product = createProduct({ vendedorId: "seller1", comments: [root] });

  assert.equal(
    app.deleteCommentInProduct(product, "c1", { id: "seller1" }).ok,
    true
  );
  assert.equal(
    app.deleteCommentInProduct(product, "c1", { id: "u3" }).reason,
    "forbidden"
  );
  assert.equal(
    app.deleteCommentInProduct(product, "missing", { id: "u1" }).reason,
    "comment_not_found"
  );
});

function resetData(options = {}) {
  const session = options.session === undefined
    ? { id: "u1", correo: "ana@example.com", nombre: "Ana" }
    : options.session;
  const products = options.products || [createProduct()];

  app.localStorage.failWrites = false;
  app.localStorage.clear();

  if (session) {
    app.localStorage.setItem("marketplace_sesion", JSON.stringify(session));
  }

  app.localStorage.setItem("marketplace_productos", JSON.stringify(products));

  return { session, products };
}

function readStoredProducts() {
  return JSON.parse(app.localStorage.getItem("marketplace_productos"));
}

test("getProductComments returns an empty list when the product has no comments", () => {
  resetData({
    products: [createProduct({ comments: undefined })]
  });
  const result = app.getProductComments("p1");

  assert.equal(result.ok, true);
  assert.equal(result.comments.length, 0);
  assert.equal(result.product.id, "p1");
});

test("getProductComments reports missing products and invalid comment lists", () => {
  resetData({
    products: [createProduct({ comments: "invalid" })]
  });

  assert.equal(app.getProductComments("missing").reason, "product_not_found");
  assert.equal(app.getProductComments("p1").reason, "invalid_comments");
});

test("addProductComment persists a root with the active session name", () => {
  const { session } = resetData({
    products: [createProduct({ comments: undefined })]
  });
  const result = app.addProductComment("p1", "  Hola  ", null, session);
  const stored = readStoredProducts()[0].comments[0];

  assert.equal(result.ok, true);
  assert.equal(result.comment.text, "Hola");
  assert.equal(result.comment.parentId, null);
  assert.equal(result.comment.authorId, "u1");
  assert.equal(result.comment.authorName, "Ana");
  assert.equal(stored.id, result.comment.id);
  assert.equal(stored.text, "Hola");
  assert.equal(Object.prototype.hasOwnProperty.call(stored, "correo"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(stored, "contrasena"), false);
});

test("addProductComment persists replies under their root", () => {
  const { session } = resetData({
    products: [createProduct({ comments: undefined })]
  });
  const root = app.addProductComment("p1", "Pregunta", null, session);
  const reply = app.addProductComment("p1", "Respuesta", root.comment.id, session);
  const stored = readStoredProducts()[0].comments;

  assert.equal(reply.ok, true);
  assert.equal(reply.comment.parentId, root.comment.id);
  assert.equal(stored.length, 2);
  assert.equal(stored[1].parentId, root.comment.id);
});

test("addProductComment rejects missing sessions and invalid stored lists", () => {
  resetData({
    products: [createProduct({ comments: "invalid" })]
  });
  const session = { id: "u1", correo: "ana@example.com", nombre: "Ana" };

  app.localStorage.removeItem("marketplace_sesion");
  assert.equal(
    app.addProductComment("p1", "Hola", null, session).reason,
    "no_session"
  );

  resetData({
    products: [createProduct({ comments: "invalid" })]
  });
  assert.equal(
    app.addProductComment("p1", "Hola", null, session).reason,
    "invalid_comments"
  );
});

test("addProductComment keeps the previous data when saving fails", () => {
  const { session } = resetData({
    products: [createProduct({ comments: undefined })]
  });

  app.localStorage.failWrites = true;
  const result = app.addProductComment("p1", "Hola", null, session);
  app.localStorage.failWrites = false;

  assert.equal(result.reason, "save_failed");
  assert.equal(readStoredProducts()[0].comments, undefined);
});

test("editProductComment persists the author's edit and keeps metadata", () => {
  const root = createUserComment({ id: "c1" });
  const { session } = resetData({
    products: [createProduct({ comments: [root] })]
  });
  const result = app.editProductComment("p1", "c1", "  Texto nuevo  ", session);
  const stored = readStoredProducts()[0].comments[0];

  assert.equal(result.ok, true);
  assert.equal(stored.text, "Texto nuevo");
  assert.equal(stored.authorId, "u1");
  assert.equal(stored.createdAt, root.createdAt);
});

test("editProductComment rejects invalid text, other users and save failures", () => {
  const root = createUserComment({ id: "c1" });
  resetData({
    products: [createProduct({ comments: [root] })]
  });
  const author = { id: "u1", correo: "ana@example.com", nombre: "Ana" };
  const seller = { id: "seller1", correo: "vendedor@example.com", nombre: "Vendedor" };

  assert.equal(
    app.editProductComment("p1", "c1", "   ", author).reason,
    "empty"
  );
  assert.equal(readStoredProducts()[0].comments[0].text, "Hola");

  resetData({
    session: seller,
    products: [createProduct({ comments: [root] })]
  });
  assert.equal(
    app.editProductComment("p1", "c1", "Texto", seller).reason,
    "forbidden"
  );

  resetData({
    session: author,
    products: [createProduct({ comments: [root] })]
  });
  app.localStorage.failWrites = true;
  assert.equal(
    app.editProductComment("p1", "c1", "Texto", author).reason,
    "save_failed"
  );
  app.localStorage.failWrites = false;
  assert.equal(readStoredProducts()[0].comments[0].text, "Hola");
});

test("deleteProductComment cascades replies and persists the result", () => {
  const root = createUserComment({ id: "c1" });
  const reply = createUserComment({ id: "r1", parentId: "c1" });
  const other = createUserComment({ id: "c2" });
  const { session } = resetData({
    products: [createProduct({ comments: [root, reply, other] })]
  });
  const result = app.deleteProductComment("p1", "c1", session);

  assert.equal(result.ok, true);
  assert.equal(readStoredProducts()[0].comments.length, 1);
  assert.equal(readStoredProducts()[0].comments[0].id, "c2");
});

test("deleteProductComment allows the seller and rejects third parties", () => {
  const root = createUserComment({ id: "c1", authorId: "u1" });
  const seller = { id: "seller1", correo: "vendedor@example.com", nombre: "Vendedor" };
  const third = { id: "u3", correo: "tercero@example.com", nombre: "Tercero" };

  resetData({
    session: seller,
    products: [createProduct({ vendedorId: "seller1", comments: [root] })]
  });
  assert.equal(app.deleteProductComment("p1", "c1", seller).ok, true);
  assert.equal(readStoredProducts()[0].comments.length, 0);

  resetData({
    session: third,
    products: [createProduct({ vendedorId: "seller1", comments: [root] })]
  });
  assert.equal(
    app.deleteProductComment("p1", "c1", third).reason,
    "forbidden"
  );
  assert.equal(readStoredProducts()[0].comments.length, 1);
});

test("deleteProductComment keeps data when saving fails", () => {
  const root = createUserComment({ id: "c1" });
  const { session } = resetData({
    products: [createProduct({ comments: [root] })]
  });

  app.localStorage.failWrites = true;
  const result = app.deleteProductComment("p1", "c1", session);
  app.localStorage.failWrites = false;

  assert.equal(result.reason, "save_failed");
  assert.equal(readStoredProducts()[0].comments.length, 1);
});

test("comments stay isolated between products", () => {
  const { session } = resetData({
    products: [
      createProduct({ id: "p1", comments: undefined }),
      createProduct({ id: "p2", comments: undefined })
    ]
  });

  app.addProductComment("p1", "Solo para p1", null, session);

  assert.equal(app.getProductComments("p1").comments.length, 1);
  assert.equal(app.getProductComments("p2").comments.length, 0);
});

test("comment operations do not create new storage keys", () => {
  const { session } = resetData({
    products: [createProduct({ comments: undefined })]
  });
  const result = app.addProductComment("p1", "Hola", null, session);
  const keys = [app.localStorage.key(0), app.localStorage.key(1)].sort();

  assert.equal(result.ok, true);
  assert.equal(keys.join(","), "marketplace_productos,marketplace_sesion");
});

// ---------------------------------------------------------------------------
// T9: hilo integrado (comentarios + valoraciones)
// ---------------------------------------------------------------------------

const usuariosHilo = [
  { id: "u1", nombre: "Ana", correo: "ana@example.com" },
  { id: "u2", nombre: "Eva", correo: "eva@example.com" },
  { id: "s1", nombre: "Luis", correo: "luis@example.com" }
];

function productoHilo(overrides = {}) {
  return createProduct(Object.assign({
    id: "p1",
    nombre: "Libro de cálculo",
    categoria: "Libros",
    precio: 10,
    imagen: "data:image/jpeg;base64,AAA",
    cantidad: 5,
    vendedorId: "s1",
    vendedorNombre: "Luis"
  }, overrides));
}

function pedidoEntregadoHilo(overrides = {}) {
  return Object.assign(
    app.createOrder({
      id: "o1",
      buyerId: "u1",
      buyerName: "Ana",
      sellerId: "s1",
      sellerName: "Luis",
      product: app.createProductSnapshot(productoHilo(), 1),
      code: "00042",
      createdAt: "2026-01-01T08:00:00.000Z"
    }),
    { status: "Entregado", deliveredAt: "2026-01-02T08:00:00.000Z" },
    overrides
  );
}

function valoracionHilo(overrides = {}) {
  return Object.assign({
    id: "v1",
    pedidoId: "o1",
    productoId: "p1",
    compradorId: "u1",
    estrellas: 4,
    comentario: null,
    fecha: "2026-01-03T10:00:00.000Z"
  }, overrides);
}

function sembrarHilo(ctx, options = {}) {
  const sesion = options.sesion === undefined
    ? { id: "u1", correo: "ana@example.com", nombre: "Ana" }
    : options.sesion;

  ctx.localStorage.failWrites = false;
  ctx.localStorage.clear();

  if (sesion) {
    ctx.localStorage.setItem("marketplace_sesion", JSON.stringify(sesion));
  }

  ctx.localStorage.setItem("marketplace_usuarios", JSON.stringify(usuariosHilo));
  ctx.localStorage.setItem(
    "marketplace_productos",
    JSON.stringify(options.productos || [productoHilo({ comments: options.comments || [] })])
  );
  ctx.localStorage.setItem(
    "marketplace_pedidos",
    JSON.stringify(options.pedidos || [pedidoEntregadoHilo()])
  );

  if (options.valoraciones !== undefined) {
    ctx.localStorage.setItem("marketplace_valoraciones", JSON.stringify(options.valoraciones));
  }
}

function identificadoresHilo(raices) {
  return raices.map((entrada) => (
    entrada.tipo === "comentario" ? entrada.comment.id : entrada.valoracion.id
  )).join(",");
}

test("obtenerTituloHilo names the thread by its content", () => {
  assert.equal(app.obtenerTituloHilo(0, 0), "Comentarios y valoraciones");
  assert.equal(app.obtenerTituloHilo(3, 0), "Comentarios");
  assert.equal(app.obtenerTituloHilo(0, 2), "Valoraciones");
  assert.equal(app.obtenerTituloHilo(1, 2), "Comentarios y valoraciones");
  assert.equal(app.obtenerTituloHilo(undefined, NaN), "Comentarios y valoraciones");
});

test("enfocarTrasCerrarModal returns focus to the card detail button or the list", () => {
  const llamadas = [];
  const botonP1 = new NodoFalso("button");
  botonP1.dataset.idProducto = "p1";
  botonP1.focus = () => llamadas.push("p1");
  const botonP2 = new NodoFalso("button");
  botonP2.dataset.idProducto = "p2";
  botonP2.focus = () => llamadas.push("p2");
  const lista = new NodoFalso("div");
  lista.focus = () => llamadas.push("lista");

  const ctx = loadApp();
  ctx.document = {
    querySelectorAll(selector) {
      return selector === ".tarjeta-imagen-boton" ? [botonP2, botonP1] : [];
    },
    getElementById(id) {
      return id === "lista-productos" ? lista : null;
    }
  };

  ctx.enfocarTrasCerrarModal("p1", null);
  ctx.enfocarTrasCerrarModal("no-existe", null);

  assert.deepEqual(llamadas, ["p1", "lista"]);
  assert.equal(lista.getAttribute("tabindex"), "-1");
});

test("construirHiloProducto sorts roots from newest to oldest and mixes ratings", () => {
  const raices = app.construirHiloProducto(
    [
      createUserComment({ id: "c-antigua", createdAt: "2026-01-01T10:00:00.000Z" }),
      createUserComment({ id: "c-nueva", createdAt: "2026-01-04T10:00:00.000Z" })
    ],
    [
      valoracionHilo({ id: "v-media", pedidoId: "o2", fecha: "2026-01-02T10:00:00.000Z" }),
      valoracionHilo({ id: "v-nueva", pedidoId: "o3", fecha: "2026-01-05T10:00:00.000Z" })
    ],
    "p1"
  );

  assert.equal(identificadoresHilo(raices), "v-nueva,c-nueva,v-media,c-antigua");
});

test("construirHiloProducto breaks date ties by id ascending as text", () => {
  const sameDate = "2026-01-02T10:00:00.000Z";
  const raices = app.construirHiloProducto(
    [
      createUserComment({ id: "m", createdAt: sameDate }),
      createUserComment({ id: "9", createdAt: sameDate }),
      createUserComment({ id: "10", createdAt: sameDate })
    ],
    [valoracionHilo({ id: "a", pedidoId: "o2", fecha: sameDate })],
    "p1"
  );

  assert.equal(identificadoresHilo(raices), "10,9,a,m");
});

test("construirHiloProducto keeps replies oldest first without inverting them", () => {
  const raices = app.construirHiloProducto(
    [
      createUserComment({ id: "r", createdAt: "2026-01-01T10:00:00.000Z" }),
      createUserComment({ id: "r-tarde", parentId: "r", createdAt: "2026-01-01T11:30:00.000Z" }),
      createUserComment({ id: "r-pronto", parentId: "r", createdAt: "2026-01-01T11:15:00.000Z" }),
      createUserComment({ id: "r2", createdAt: "2026-01-02T10:00:00.000Z" })
    ],
    [],
    "p1"
  );

  assert.equal(identificadoresHilo(raices), "r2,r");
  assert.equal(raices[1].replies.map((reply) => reply.id).join(","), "r-pronto,r-tarde");
  assert.equal(raices[0].replies.length, 0);
});

test("construirHiloProducto never nests ratings and ignores other products", () => {
  const raices = app.construirHiloProducto(
    [createUserComment({ id: "c1" })],
    [
      valoracionHilo({ id: "v-p1" }),
      valoracionHilo({ id: "v-otro", pedidoId: "o9", productoId: "p2" })
    ],
    "p1"
  );

  assert.equal(identificadoresHilo(raices), "v-p1,c1");

  const valoracionEntrada = raices.find((entrada) => entrada.tipo === "valoracion");

  assert.equal(Object.prototype.hasOwnProperty.call(valoracionEntrada, "replies"), false);
  assert.equal(Object.prototype.hasOwnProperty.call(valoracionEntrada, "comment"), false);
});

test("construirHiloProducto keeps only the oldest rating per order", () => {
  const raices = app.construirHiloProducto(
    [],
    [
      valoracionHilo({ id: "v-tarde", fecha: "2026-01-04T10:00:00.000Z" }),
      valoracionHilo({ id: "v-pronto", fecha: "2026-01-03T10:00:00.000Z" })
    ],
    "p1"
  );

  assert.equal(identificadoresHilo(raices), "v-pronto");
});

test("construirHiloProducto ignores invalid comments and orphan replies", () => {
  const raices = app.construirHiloProducto(
    [
      createUserComment({ id: "valido" }),
      createUserComment({ id: "huerfano", parentId: "no-existe" }),
      createUserComment({ id: "vacio", text: "   " })
    ],
    [],
    "p1"
  );

  assert.equal(identificadoresHilo(raices), "valido");
});

test("obtenerHiloProducto integrates valid ratings and comments in one thread", () => {
  sembrarHilo(app, {
    comments: [
      createUserComment({ id: "c-antigua", createdAt: "2026-01-01T09:00:00.000Z" }),
      createUserComment({ id: "c-nueva", createdAt: "2026-01-04T09:00:00.000Z" }),
      createUserComment({
        id: "r1",
        parentId: "c-antigua",
        createdAt: "2026-01-01T10:00:00.000Z"
      })
    ],
    valoraciones: [
      valoracionHilo({ id: "v1", fecha: "2026-01-03T09:00:00.000Z" }),
      valoracionHilo({ id: "v-huerfana", pedidoId: "o-inexistente", estrellas: 5 })
    ]
  });

  const hilo = app.obtenerHiloProducto("p1");

  assert.equal(hilo.ok, true);
  assert.equal(hilo.product.id, "p1");
  assert.equal(hilo.titulo, "Comentarios y valoraciones");
  assert.equal(identificadoresHilo(hilo.raices), "c-nueva,v1,c-antigua");
  assert.equal(hilo.raices[2].replies.map((reply) => reply.id).join(","), "r1");
  assert.equal(hilo.resumen.hay, true);
  assert.equal(hilo.resumen.recuento, 1);
  assert.equal(hilo.resumen.desglose[4], 1);
  assert.equal(hilo.resumen.desglose[5], 0);
});

test("obtenerHiloProducto titles the thread Valoraciones when only ratings exist", () => {
  sembrarHilo(app, {
    comments: [],
    valoraciones: [valoracionHilo({ id: "v1" })]
  });

  const hilo = app.obtenerHiloProducto("p1");

  assert.equal(hilo.ok, true);
  assert.equal(hilo.titulo, "Valoraciones");
  assert.equal(identificadoresHilo(hilo.raices), "v1");
});

test("obtenerHiloProducto keeps the Comentarios title without valid ratings", () => {
  sembrarHilo(app, {
    comments: [createUserComment({ id: "c1" })],
    valoraciones: [valoracionHilo({ id: "v-huerfana", pedidoId: "o-inexistente" })]
  });

  const hilo = app.obtenerHiloProducto("p1");

  assert.equal(hilo.titulo, "Comentarios");
  assert.equal(hilo.resumen.hay, false);
  assert.equal(identificadoresHilo(hilo.raices), "c1");
});

test("obtenerHiloProducto reports missing products", () => {
  sembrarHilo(app, { comments: [] });

  const hilo = app.obtenerHiloProducto("no-existe");

  assert.equal(hilo.ok, false);
  assert.equal(hilo.reason, "product_not_found");
});

// Render real de comments-ui.js sobre un DOM mínimo simulado.

const commentsUiSource = fs.readFileSync(path.join(__dirname, "..", "comments-ui.js"), "utf8");

class NodoFalso {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.className = "";
    this.hidden = false;
    this.parentNode = null;
    this.ownText = "";
    this.tabIndex = 0;
  }

  get classList() {
    const self = this;

    return {
      add(...names) {
        const set = new Set(self.className.split(/\s+/).filter(Boolean));
        names.forEach((name) => set.add(name));
        self.className = Array.from(set).join(" ");
      },
      remove(...names) {
        self.className = self.className.split(/\s+/)
          .filter((name) => name && !names.includes(name))
          .join(" ");
      },
      toggle() {},
      contains(name) {
        return self.className.split(/\s+/).includes(name);
      }
    };
  }

  get textContent() {
    return this.children.length
      ? this.children.map((child) => child.textContent).join("")
      : this.ownText;
  }

  set textContent(value) {
    this.children.forEach((child) => {
      child.parentNode = null;
    });
    this.children = [];
    this.ownText = String(value);
  }

  appendChild(child) {
    if (child.parentNode) {
      child.remove();
    }

    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  append(...items) {
    items.forEach((item) => this.appendChild(item));
  }

  replaceChildren(...items) {
    this.children.forEach((child) => {
      child.parentNode = null;
    });
    this.children = [];
    this.append(...items);
  }

  remove() {
    if (this.parentNode) {
      this.parentNode.children = this.parentNode.children.filter((child) => child !== this);
      this.parentNode = null;
    }
  }

  before(node) {
    const parent = this.parentNode;
    parent.children.splice(parent.children.indexOf(this), 0, node);
    node.parentNode = parent;
  }

  after(node) {
    const parent = this.parentNode;
    parent.children.splice(parent.children.indexOf(this) + 1, 0, node);
    node.parentNode = parent;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name)
      ? this.attributes[name]
      : null;
  }

  addEventListener() {}

  focus() {}

  querySelector() {
    return null;
  }

  querySelectorAll() {
    return [];
  }
}

function crearDocumentoFalso() {
  return {
    documentElement: { dataset: { pagina: "tests" } },
    body: { classList: { add() {}, remove() {} } },
    addEventListener() {},
    removeEventListener() {},
    getElementById() {
      return null;
    },
    createElement(tag) {
      return new NodoFalso(tag);
    }
  };
}

function cargarInterfazHilo(options) {
  const ctx = loadApp();

  sembrarHilo(ctx, options);
  vm.runInContext(commentsUiSource, ctx, { filename: "comments-ui.js" });
  ctx.document = crearDocumentoFalso();

  const contenedor = new NodoFalso("section");
  ctx.renderCommentsSection(contenedor, "p1", null);

  return contenedor;
}

function recorrerNodos(nodo, visitar) {
  visitar(nodo);
  nodo.children.forEach((hijo) => recorrerNodos(hijo, visitar));
}

function nodosCon(nodo, predicado) {
  const encontrados = [];
  recorrerNodos(nodo, (actual) => {
    if (predicado(actual)) {
      encontrados.push(actual);
    }
  });
  return encontrados;
}

function hijoConClase(nodo, clase) {
  return nodo.children.find((hijo) => hijo.classList.contains(clase)) || null;
}

function accionesDe(articulo) {
  const acciones = hijoConClase(articulo, "comentario-acciones");

  return acciones
    ? acciones.children.filter((nodo) => nodo.tagName === "BUTTON").map((boton) => boton.textContent)
    : [];
}

function listaDelHilo(contenedor) {
  return hijoConClase(contenedor, "comentarios-lista");
}

function articulosRaiz(contenedor) {
  return listaDelHilo(contenedor).children.filter((hijo) => hijo.tagName === "ARTICLE");
}

test("comments UI titles the thread and places the breakdown right before the list", () => {
  const contenedor = cargarInterfazHilo({
    comments: [createUserComment({ id: "c1", authorId: "u1", authorName: "Ana" })],
    valoraciones: [valoracionHilo({ id: "v1", estrellas: 4, comentario: "Muy buena" })]
  });
  const titulo = nodosCon(contenedor, (nodo) => nodo.tagName === "H3")[0];
  const desglose = hijoConClase(contenedor, "valoraciones-desglose");
  const lista = listaDelHilo(contenedor);

  assert.equal(titulo.textContent, "Comentarios y valoraciones");
  assert.equal(desglose.hidden, false);
  assert.equal(
    contenedor.children[contenedor.children.indexOf(desglose) + 1],
    lista
  );
  assert.equal(desglose.children.map((linea) => linea.textContent).join("|"), [
    "5 estrellas: 0 valoraciones",
    "4 estrellas: 1 valoración",
    "3 estrellas: 0 valoraciones",
    "2 estrellas: 0 valoraciones",
    "1 estrella: 0 valoraciones"
  ].join("|"));
});

test("comments UI shows Valoraciones alone and hides the breakdown without ratings", () => {
  const soloValoraciones = cargarInterfazHilo({
    comments: [],
    valoraciones: [valoracionHilo({ id: "v1" })]
  });
  const tituloSolo = nodosCon(soloValoraciones, (nodo) => nodo.tagName === "H3")[0];

  assert.equal(tituloSolo.textContent, "Valoraciones");

  const sinValoraciones = cargarInterfazHilo({
    comments: [createUserComment({ id: "c1" })]
  });
  const tituloComentarios = nodosCon(sinValoraciones, (nodo) => nodo.tagName === "H3")[0];
  const desglose = hijoConClase(sinValoraciones, "valoraciones-desglose");

  assert.equal(tituloComentarios.textContent, "Comentarios");
  assert.equal(desglose.hidden, true);
});

test("comments UI renders the mixed thread in order with actions only on comments", () => {
  const contenedor = cargarInterfazHilo({
    comments: [
      createUserComment({
        id: "c-ana",
        authorId: "u1",
        authorName: "Ana",
        text: "Pregunta de Ana",
        createdAt: "2026-01-01T09:00:00.000Z"
      }),
      createUserComment({
        id: "c-vendedor",
        authorId: "s1",
        authorName: "Luis",
        text: "Respuesta general del vendedor",
        createdAt: "2026-01-05T09:00:00.000Z"
      }),
      createUserComment({
        id: "r-vendedor",
        parentId: "c-ana",
        authorId: "s1",
        authorName: "Luis",
        text: "Respuesta del vendedor",
        createdAt: "2026-01-01T10:00:00.000Z"
      }),
      createUserComment({
        id: "r-ana",
        parentId: "c-ana",
        authorId: "u1",
        authorName: "Ana",
        text: "Réplica de Ana",
        createdAt: "2026-01-01T11:00:00.000Z"
      })
    ],
    valoraciones: [valoracionHilo({ id: "v1", estrellas: 4, comentario: "Muy buena" })]
  });
  const raices = articulosRaiz(contenedor);

  assert.equal(
    raices.map((articulo) => articulo.dataset.commentId || "valoracion").join(","),
    "c-vendedor,valoracion,c-ana"
  );

  const [vendedor, valoracion, ana] = raices;

  assert.equal(accionesDe(vendedor).join(","), "Responder");
  assert.equal(
    nodosCon(vendedor, (nodo) => nodo.className === "etiqueta-vendedor").length,
    1
  );
  assert.equal(accionesDe(ana).join(","), "Responder,Editar,Eliminar");

  const respuestas = nodosCon(ana, (nodo) => nodo.className === "comentario-respuestas")[0];
  const textosRespuestas = respuestas.children.map((articulo) => articulo.textContent);

  assert.match(textosRespuestas[0], /Respuesta del vendedor/);
  assert.match(textosRespuestas[1], /Réplica de Ana/);
  assert.equal(accionesDe(respuestas.children[0]).length, 0);
  assert.equal(accionesDe(respuestas.children[1]).join(","), "Editar,Eliminar");

  assert.equal(valoracion.dataset.commentId, undefined);
  assert.equal(accionesDe(valoracion).length, 0);
  assert.equal(
    nodosCon(valoracion, (nodo) => nodo.tagName === "BUTTON" || nodo.className === "comentario-respuestas").length,
    0
  );
  assert.match(valoracion.textContent, /Valoración anónima/);
  assert.match(valoracion.textContent, /4 de 5 estrellas/);
  assert.match(valoracion.textContent, /Muy buena/);
  assert.doesNotMatch(valoracion.textContent, /Ana|Eva|Luis/);
});

test("comments UI shows the empty state when there are neither comments nor ratings", () => {
  const contenedor = cargarInterfazHilo({ comments: [] });
  const desglose = hijoConClase(contenedor, "valoraciones-desglose");

  assert.equal(desglose.hidden, true);
  assert.match(listaDelHilo(contenedor).textContent, /Todavía no hay comentarios\./);
});
