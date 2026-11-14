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
