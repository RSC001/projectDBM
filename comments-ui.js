let commentsSectionCounter = 0;
let commentDateFormatter = null;

function getCommentDateFormatter() {
  if (!commentDateFormatter) {
    commentDateFormatter = new Intl.DateTimeFormat("es-ES", {
      dateStyle: "medium",
      timeStyle: "short"
    });
  }

  return commentDateFormatter;
}

function createCommentElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text != null) {
    element.textContent = text;
  }

  return element;
}

function createCommentButton(text, className, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = text;

  if (action) {
    button.dataset.commentAction = action;
  }

  return button;
}

function getCommentErrorMessage(reason) {
  const messages = {
    empty: "Escribe un comentario antes de publicar.",
    too_long: "El comentario no puede superar los 500 caracteres.",
    forbidden: "No tienes permiso para realizar esta acción.",
    comment_not_found: "El comentario ya no existe.",
    parent_not_found: "El comentario al que intentas responder ya no existe.",
    reply_to_reply: "Solo se puede responder a un comentario principal.",
    save_failed: "No se pudo guardar el cambio. Inténtalo de nuevo.",
    no_session: "Tu sesión ha caducado. Inicia sesión de nuevo.",
    invalid_comments: "No se pudieron cargar los comentarios.",
    product_not_found: "Este producto ya no está disponible.",
    seller_not_found: "Este producto ya no está disponible."
  };

  return messages[reason] || "No se pudo completar la acción. Inténtalo de nuevo.";
}

function showCommentAviso(text) {
  if (typeof mostrarAviso === "function") {
    mostrarAviso(text);
  }
}

function focusCommentElement(list, commentId) {
  const elements = Array.from(list.querySelectorAll("[data-comment-id]"));
  const target = elements.find((element) => element.dataset.commentId === commentId);

  if (target) {
    target.focus();
  }
}

function renderCommentsSection(container, productId, onChanged) {
  if (!container) {
    return;
  }

  commentsSectionCounter += 1;
  const prefix = "comentarios-" + commentsSectionCounter;
  const state = {
    productId: productId,
    onChanged: onChanged,
    session: obtenerSesion(),
    product: null,
    raices: []
  };

  container.replaceChildren();

  const header = createCommentElement("div", "comentarios-cabecera");
  const title = createCommentElement("h3", null, "Comentarios");
  const subtitle = createCommentElement(
    "p",
    null,
    "Pregunta al vendedor o resuelve dudas con otros estudiantes."
  );
  header.append(title, subtitle);

  const notice = createCommentElement("p", "comentarios-aviso");
  notice.hidden = true;
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");

  const breakdown = document.createElement("ul");
  breakdown.className = "valoraciones-desglose";
  breakdown.setAttribute("aria-label", "Desglose de valoraciones por estrellas");
  breakdown.hidden = true;

  const list = createCommentElement("div", "comentarios-lista");

  function createForm(options) {
    const form = document.createElement("form");
    const suffix = String(options.commentId || "nuevo").replace(/[^a-zA-Z0-9_-]/g, "_");
    const fieldId = prefix + "-" + options.kind + "-" + suffix;
    const helpId = fieldId + "-ayuda";
    const errorId = fieldId + "-error";

    form.className = "comentario-formulario";
    form.dataset.commentForm = options.kind;

    if (options.commentId) {
      form.dataset.commentId = options.commentId;
    }

    form.noValidate = true;

    if (options.compact) {
      form.classList.add("comentario-formulario-inline");
    }

    const field = createCommentElement("div", "campo comentario-campo");
    const label = createCommentElement("label", null, options.label);
    label.htmlFor = fieldId;

    const textarea = document.createElement("textarea");
    textarea.id = fieldId;
    textarea.name = "comentario";
    textarea.rows = 3;
    textarea.value = options.value || "";
    textarea.setAttribute("aria-describedby", helpId + " " + errorId);

    const help = createCommentElement(
      "p",
      "campo-ayuda",
      "Máximo 500 caracteres. Se muestra como texto plano."
    );
    help.id = helpId;

    field.append(label, textarea, help);

    const error = createCommentElement("p", "mensaje-formulario comentario-error");
    error.id = errorId;
    error.setAttribute("role", "alert");
    error.setAttribute("aria-live", "assertive");

    const actions = createCommentElement("div", "comentario-formulario-acciones");
    const submit = document.createElement("button");
    submit.type = "submit";
    submit.className = "boton boton-primario boton-pequeno";
    submit.textContent = options.submitText;
    actions.appendChild(submit);

    if (options.compact) {
      actions.appendChild(
        createCommentButton("Cancelar", "boton boton-fantasma boton-pequeno", "cancel")
      );
    }

    form.append(field, error, actions);

    return form;
  }

  const rootForm = createForm({
    kind: "root",
    label: "Escribe un comentario",
    submitText: "Publicar comentario"
  });

  container.append(header, notice, rootForm, breakdown, list);

  function showNotice(text) {
    notice.textContent = text;
    notice.hidden = false;
  }

  function clearNotice() {
    notice.textContent = "";
    notice.hidden = true;
  }

  function renderBreakdown(resumen) {
    const lines = resumen && resumen.hay
      ? formatearDesgloseValoraciones(resumen.desglose)
      : null;

    breakdown.replaceChildren();

    if (!lines) {
      breakdown.hidden = true;
      return;
    }

    lines.forEach((line) => {
      breakdown.appendChild(createCommentElement("li", null, line));
    });
    breakdown.hidden = false;
  }

  function showSessionRequired() {
    state.session = null;
    title.textContent = "Comentarios";
    renderBreakdown(null);
    rootForm.hidden = true;
    list.hidden = true;
    showNotice("Inicia sesión para ver y escribir comentarios.");
  }

  function showFormError(form, message) {
    const error = form.querySelector(".comentario-error");
    const textarea = form.querySelector("textarea");

    if (error) {
      error.textContent = message;
    }

    if (textarea) {
      textarea.classList.add("campo-invalido");
      textarea.focus();
    }
  }

  function clearFormError(form) {
    const error = form.querySelector(".comentario-error");
    const textarea = form.querySelector("textarea");

    if (error) {
      error.textContent = "";
    }

    if (textarea) {
      textarea.classList.remove("campo-invalido");
    }
  }

  function buildCommentHeader(comment) {
    const headerElement = createCommentElement("header", "comentario-cabecera");
    const author = createCommentElement("span", "comentario-autor", comment.authorName);
    headerElement.appendChild(author);

    if (state.product && comment.authorId === state.product.vendedorId) {
      headerElement.appendChild(createCommentElement("span", "etiqueta-vendedor", "Vendedor"));
    }

    const time = document.createElement("time");
    time.className = "comentario-fecha";
    time.dateTime = comment.createdAt;
    time.textContent = getCommentDateFormatter().format(new Date(comment.createdAt));
    headerElement.appendChild(time);

    return headerElement;
  }

  function buildCommentActions(comment, isRoot, replyCount) {
    const actions = createCommentElement("div", "comentario-acciones");

    if (isRoot) {
      actions.appendChild(
        createCommentButton("Responder", "comentario-accion", "reply")
      );
    }

    if (canEditComment(comment, state.session)) {
      actions.appendChild(
        createCommentButton("Editar", "comentario-accion", "edit")
      );
    }

    if (canDeleteComment(comment, state.product, state.session)) {
      const deleteButton = createCommentButton("Eliminar", "comentario-accion comentario-accion-peligro", "delete");
      deleteButton.dataset.hasReplies = replyCount > 0 ? "true" : "false";
      actions.appendChild(deleteButton);
    }

    return actions;
  }

  function buildComment(comment, isRoot, replyCount) {
    const article = createCommentElement(
      "article",
      isRoot ? "comentario comentario-principal" : "comentario comentario-respuesta"
    );
    article.dataset.commentId = comment.id;
    article.tabIndex = -1;

    article.appendChild(buildCommentHeader(comment));
    article.appendChild(createCommentElement("p", "comentario-texto", comment.text));
    article.appendChild(buildCommentActions(comment, isRoot, replyCount));

    return article;
  }

  function buildRoot(entry) {
    const article = buildComment(entry.comment, true, entry.replies.length);
    const replies = createCommentElement("div", "comentario-respuestas");

    entry.replies.forEach((reply) => {
      replies.appendChild(buildComment(reply, false, 0));
    });

    article.appendChild(replies);

    return article;
  }

  // Valoración anónima: sin autor, sin id de comentario y sin acciones ni respuestas.
  function buildValoracion(valoracion) {
    const article = createCommentElement("article", "comentario comentario-valoracion");
    const headerElement = createCommentElement("header", "comentario-cabecera");
    const stars = createCommentElement("span", "valoracion-estrellas", "★".repeat(valoracion.estrellas) + "☆".repeat(5 - valoracion.estrellas));
    const label = createCommentElement("span", "valoracion-etiqueta", formatearEtiquetaEstrellas(valoracion.estrellas));
    const time = document.createElement("time");

    stars.setAttribute("aria-hidden", "true");
    headerElement.append(
      createCommentElement("span", "comentario-autor", "Valoración anónima"),
      stars,
      label
    );

    time.className = "comentario-fecha";
    time.dateTime = valoracion.fecha;
    time.textContent = getCommentDateFormatter().format(new Date(valoracion.fecha));
    headerElement.appendChild(time);
    article.appendChild(headerElement);

    if (valoracion.comentario) {
      article.appendChild(createCommentElement("p", "comentario-texto", valoracion.comentario));
    }

    return article;
  }

  function findComment(commentId) {
    for (const entry of state.raices) {
      if (entry.tipo !== "comentario") {
        continue;
      }

      if (entry.comment.id === commentId) {
        return {
          comment: entry.comment,
          isRoot: true,
          replyCount: entry.replies.length
        };
      }

      const reply = entry.replies.find((item) => item.id === commentId);

      if (reply) {
        return {
          comment: reply,
          isRoot: false,
          replyCount: 0
        };
      }
    }

    return null;
  }

  function removeInlineForm(article) {
    const form = article.querySelector(":scope > .comentario-formulario-inline");

    if (!form) {
      return;
    }

    if (form.dataset.commentForm === "edit") {
      const text = article.querySelector(":scope > .comentario-texto");
      const actions = article.querySelector(":scope > .comentario-acciones");

      if (text) {
        text.hidden = false;
      }

      if (actions) {
        actions.hidden = false;
      }
    }

    form.remove();
  }

  function openReplyForm(article, commentId) {
    removeInlineForm(article);

    const form = createForm({
      kind: "reply",
      commentId: commentId,
      label: "Tu respuesta",
      submitText: "Publicar respuesta",
      compact: true
    });
    const replies = article.querySelector(".comentario-respuestas");

    replies.before(form);
    form.querySelector("textarea").focus();
  }

  function openEditForm(article, comment) {
    removeInlineForm(article);

    const text = article.querySelector(":scope > .comentario-texto");
    const actions = article.querySelector(":scope > .comentario-acciones");
    const form = createForm({
      kind: "edit",
      commentId: comment.id,
      label: "Edita tu comentario",
      submitText: "Guardar",
      value: comment.text,
      compact: true
    });

    text.hidden = true;
    actions.hidden = true;
    text.after(form);
    form.querySelector("textarea").focus();
  }

  function refresh(options) {
    const settings = options || {};
    const hilo = obtenerHiloProducto(productId);

    clearNotice();
    list.replaceChildren();

    state.session = obtenerSesion();

    if (!state.session) {
      showSessionRequired();
      return;
    }

    if (!hilo.ok) {
      state.product = null;
      state.raices = [];
      title.textContent = "Comentarios";
      renderBreakdown(null);
      rootForm.hidden = true;
      list.hidden = true;
      showNotice(getCommentErrorMessage(hilo.reason));
      return;
    }

    state.product = hilo.product;
    state.raices = hilo.raices;
    title.textContent = hilo.titulo;
    renderBreakdown(hilo.resumen);
    rootForm.hidden = false;
    list.hidden = false;

    if (state.raices.length === 0) {
      const empty = createCommentElement("div", "comentarios-vacio");
      empty.appendChild(createCommentElement("p", null, "Todavía no hay comentarios."));
      empty.appendChild(
        createCommentElement("p", null, "Sé la primera persona en preguntar por este producto.")
      );
      list.appendChild(empty);
    } else {
      state.raices.forEach((entry) => {
        list.appendChild(
          entry.tipo === "valoracion"
            ? buildValoracion(entry.valoracion)
            : buildRoot(entry)
        );
      });
    }

    if (settings.commentId) {
      focusCommentElement(list, settings.commentId);
    } else if (settings.focusRootForm) {
      rootForm.querySelector("textarea").focus();
    }
  }

  function handleSessionError() {
    showSessionRequired();
    showCommentAviso("Tu sesión ha caducado. Inicia sesión de nuevo.");
    window.location.href = "inicioSesion.html";
  }

  function handleFormFailure(form, result) {
    if (result.reason === "no_session") {
      handleSessionError();
      return;
    }

    showFormError(form, getCommentErrorMessage(result.reason));
  }

  container.addEventListener("submit", (event) => {
    const form = event.target.closest("form[data-comment-form]");

    if (!form) {
      return;
    }

    event.preventDefault();

    const kind = form.dataset.commentForm;
    const commentId = form.dataset.commentId || null;
    const textarea = form.querySelector("textarea");
    const validation = validateCommentText(textarea.value);

    clearFormError(form);

    if (!validation.ok) {
      showFormError(form, getCommentErrorMessage(validation.reason));
      return;
    }

    let result = null;

    if (kind === "root") {
      result = addProductComment(productId, textarea.value, null, state.session);
    } else if (kind === "reply") {
      result = addProductComment(productId, textarea.value, commentId, state.session);
    } else if (kind === "edit") {
      result = editProductComment(productId, commentId, textarea.value, state.session);
    }

    if (!result) {
      return;
    }

    if (!result.ok) {
      handleFormFailure(form, result);
      return;
    }

    if (kind === "root") {
      textarea.value = "";
    }

    if (typeof state.onChanged === "function") {
      state.onChanged();
    }

    showCommentAviso(
      kind === "edit"
        ? "Comentario actualizado."
        : kind === "reply"
          ? "Respuesta publicada."
          : "Comentario publicado."
    );

    refresh({
      commentId: result.comment ? result.comment.id : commentId
    });
  });

  container.addEventListener("click", (event) => {
    const actionButton = event.target.closest("[data-comment-action]");

    if (!actionButton) {
      return;
    }

    const action = actionButton.dataset.commentAction;
    const article = actionButton.closest("article.comentario");

    if (!article) {
      return;
    }

    const commentId = article.dataset.commentId;
    const found = findComment(commentId);

    if (!found) {
      return;
    }

    if (action === "reply") {
      openReplyForm(article, commentId);
      return;
    }

    if (action === "edit") {
      openEditForm(article, found.comment);
      return;
    }

    if (action === "cancel") {
      removeInlineForm(article);
      return;
    }

    if (action !== "delete") {
      return;
    }

    const warning = found.isRoot && found.replyCount > 0
      ? "¿Eliminar este comentario? También se eliminarán sus respuestas."
      : "¿Eliminar este comentario?";

    if (!window.confirm(warning)) {
      return;
    }

    const result = deleteProductComment(productId, commentId, state.session);

    if (!result.ok) {
      if (result.reason === "no_session") {
        handleSessionError();
      } else {
        showCommentAviso(getCommentErrorMessage(result.reason));
      }
      return;
    }

    if (typeof state.onChanged === "function") {
      state.onChanged();
    }

    showCommentAviso("Comentario eliminado.");
    refresh({ focusRootForm: true });
  });

  container.addEventListener("input", (event) => {
    if (event.target.matches("textarea")) {
      const form = event.target.closest("form[data-comment-form]");

      if (form) {
        clearFormError(form);
      }
    }
  });

  refresh();
}
