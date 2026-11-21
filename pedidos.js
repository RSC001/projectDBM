let activeTabId = null;
let activeOrderModal = null;

const ORDER_STATUS_CLASS = {
  Pendiente: "pendiente",
  Entregado: "entregado",
  Cancelado: "cancelado"
};

const ORDER_DELIVERY_ERRORS = {
  invalid_code: "El código debe tener exactamente 5 dígitos.",
  wrong_code: "El código no coincide con este pedido. Inténtalo de nuevo.",
  invalid_state: "Este pedido ya no está pendiente.",
  forbidden: "Sólo el vendedor puede marcar este pedido como entregado.",
  order_not_found: "El pedido ya no está disponible.",
  no_session: "Tu sesión ha caducado. Vuelve a iniciar sesión para continuar.",
  save_failed: "No se pudo guardar la entrega. El pedido sigue pendiente."
};

const ORDER_CANCEL_ERRORS = {
  invalid_state: "Este pedido ya no está pendiente y no se puede cancelar.",
  forbidden: "No tienes permiso para cancelar este pedido.",
  order_not_found: "El pedido ya no está disponible.",
  no_session: "Tu sesión ha caducado. Vuelve a iniciar sesión para continuar.",
  save_failed_sin_cambios: "No se pudo cancelar el pedido. No se han modificado los datos.",
  cancel_save_failed: "No se pudo cancelar el pedido. Se ha revertido la devolución del stock.",
  inconsistent_stock: "No se pudo cancelar el pedido ni revertir el stock. Se avisará al recargar."
};

const ORDER_CHAT_ERRORS = {
  empty: "Escribe un mensaje antes de enviar.",
  too_long: "El mensaje no puede superar los 500 caracteres.",
  invalid_state: "Este pedido ya no admite mensajes.",
  forbidden: "No tienes permiso para escribir en esta conversación.",
  order_not_found: "El pedido ya no está disponible.",
  no_session: "Tu sesión ha caducado. Vuelve a iniciar sesión para continuar.",
  save_failed: "No se pudo guardar el mensaje. Inténtalo de nuevo."
};

const ORDER_RATING_ERRORS = {
  no_session: "Tu sesión ha caducado. Vuelve a iniciar sesión para valorar.",
  order_not_found: "El pedido ya no está disponible.",
  invalid_order: "No se puede valorar porque los datos del pedido no son válidos.",
  forbidden: "Sólo el comprador de este pedido puede valorarlo.",
  invalid_state: "Este pedido ya no se puede valorar.",
  product_not_found: "No se puede valorar porque el producto ya no está disponible.",
  seller_not_found: "No se puede valorar porque el producto ya no está disponible.",
  already_rated: "Este pedido ya tiene una valoración.",
  invalid_stars: "Selecciona una calificación de 1 a 5 estrellas.",
  invalid_comment: "El comentario no puede superar los 500 caracteres.",
  save_failed: "No se pudo guardar la valoración. Inténtalo de nuevo.",
  storage_full: "No hay espacio para guardar la valoración. Libera espacio e inténtalo de nuevo."
};

function createRatingStars(estrellas, className) {
  const stars = document.createElement("span");
  stars.className = className || "orders-rating-stars";
  stars.setAttribute("aria-hidden", "true");

  const valor = Number.isInteger(estrellas)
    ? Math.min(5, Math.max(0, estrellas))
    : 0;

  stars.textContent = "★".repeat(valor) + "☆".repeat(5 - valor);
  return stars;
}

function getOrderOtherParty(order, session) {
  const isBuyer = order.buyerId === session.id;

  return {
    label: isBuyer ? "Vendedor" : "Comprador",
    name: isBuyer ? order.sellerName : order.buyerName
  };
}

function createStatusBadge(order) {
  const badge = document.createElement("span");
  badge.className = "orders-status orders-status--" +
    (ORDER_STATUS_CLASS[order.status] || "pendiente");
  badge.textContent = order.status;

  return badge;
}

function createPendingRatingBadge() {
  const badge = document.createElement("span");
  badge.className = "orders-rating-badge";
  badge.textContent = "Sin valorar";

  return badge;
}

function formatQuantity(quantity) {
  return quantity === 1 ? "1 unidad" : quantity + " unidades";
}

function createProductMedia(order, className) {
  const media = document.createElement("div");
  media.className = className;

  const image = order.product && typeof order.product.image === "string"
    ? order.product.image
    : "";

  if (image) {
    const img = document.createElement("img");
    img.src = image;
    img.alt = "Imagen de " + order.product.name;
    img.loading = "lazy";
    media.appendChild(img);
  } else {
    const placeholder = document.createElement("span");
    placeholder.className = "orders-no-image";
    placeholder.textContent = "Sin imagen";
    media.appendChild(placeholder);
  }

  return media;
}

function createOrderCard(order, session, openDetail) {
  const card = document.createElement("article");
  card.className = "orders-card";

  card.appendChild(createProductMedia(order, "orders-card-media"));

  const info = document.createElement("div");
  info.className = "orders-card-info";

  const category = document.createElement("span");
  category.className = "categoria";
  category.textContent = order.product.category;
  info.appendChild(category);

  const title = document.createElement("h3");
  title.className = "orders-card-title";
  title.textContent = order.product.name;
  info.appendChild(title);

  const other = getOrderOtherParty(order, session);
  const otherLine = document.createElement("p");
  otherLine.className = "orders-card-other";
  otherLine.textContent = other.label + ": " + other.name;
  info.appendChild(otherLine);

  const meta = document.createElement("p");
  meta.className = "orders-card-meta";

  const date = document.createElement("span");
  date.textContent = formatearFechaHora(order.createdAt);

  const quantity = document.createElement("span");
  quantity.textContent = formatQuantity(order.product.quantity);

  meta.append(date, quantity);
  info.appendChild(meta);

  if (order.status === "Cancelado") {
    const cancelledBy = order.cancelledBy === "buyer" ? "el comprador" : "el vendedor";
    const cancellation = document.createElement("p");
    cancellation.className = "orders-card-cancel";
    cancellation.textContent = "Cancelado por " + cancelledBy + " el " +
      formatearFechaHora(order.cancelledAt) + ".";

    if (order.stockReturned === false) {
      cancellation.textContent +=
        " No se devolvió stock porque el producto ya no estaba disponible.";
    }

    info.appendChild(cancellation);
  }

  const footer = document.createElement("div");
  footer.className = "orders-card-footer";

  const total = document.createElement("span");
  total.className = "orders-card-total";
  total.textContent = formatearPrecio(order.total);

  const badges = document.createElement("span");
  badges.className = "orders-card-badges";
  badges.appendChild(createStatusBadge(order));

  const pendienteValorar = esPedidoPendienteDeValorar(
    order,
    obtenerProductos(),
    obtenerValoracionesValidas(),
    session
  );

  if (pendienteValorar) {
    badges.appendChild(createPendingRatingBadge());
  }

  footer.append(total, badges);
  info.appendChild(footer);

  const actions = document.createElement("div");
  actions.className = "orders-card-actions";

  const detailButton = document.createElement("button");
  detailButton.type = "button";
  detailButton.className = "boton boton-secundario boton-pequeno";
  detailButton.textContent = "Ver detalle";
  detailButton.dataset.orderId = order.id;
  detailButton.addEventListener("click", () => {
    openDetail(order.id, detailButton);
  });

  actions.appendChild(detailButton);
  card.append(info, actions);

  return card;
}

function renderOrderList(list, emptyState, orders, session, openDetail) {
  if (!list) {
    return;
  }

  list.textContent = "";

  if (emptyState) {
    emptyState.hidden = orders.length > 0;
  }

  orders.forEach((order) => {
    list.appendChild(createOrderCard(order, session, openDetail));
  });
}

function renderOrderLists(session) {
  if (!session) {
    return;
  }

  const openDetail = (orderId, opener) => {
    openOrderDetail(orderId, session, opener);
  };

  renderOrderList(
    document.getElementById("orders-list"),
    document.getElementById("orders-empty"),
    obtenerPedidosComprador(session),
    session,
    openDetail
  );

  renderOrderList(
    document.getElementById("sales-list"),
    document.getElementById("sales-empty"),
    obtenerPedidosVendedor(session),
    session,
    openDetail
  );
}

function appendDetailRow(list, label, value, valueClass) {
  const term = document.createElement("dt");
  term.textContent = label;

  const detail = document.createElement("dd");
  detail.textContent = value;

  if (valueClass) {
    detail.className = valueClass;
  }

  list.append(term, detail);
}

function getFocusableElements(container) {
  const selector = [
    "button:not([disabled])",
    "[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    '[tabindex]:not([tabindex="-1"])'
  ].join(",");

  return Array.from(container.querySelectorAll(selector)).filter((element) => {
    return element.offsetParent !== null;
  });
}

function openOrderDetail(orderId, session, opener) {
  const modalContainer = document.getElementById("order-modal");

  if (!modalContainer) {
    return;
  }

  const currentSession = obtenerSesion();

  if (!currentSession || !session || currentSession.id !== session.id) {
    if (activeOrderModal) {
      activeOrderModal.close();
    }

    mostrarAviso(currentSession
      ? "Tu sesión ha cambiado. Vuelve a iniciar sesión."
      : "Tu sesión ha caducado. Inicia sesión de nuevo.");
    window.location.href = "inicioSesion.html";
    return;
  }

  session = currentSession;

  const initialOrder = obtenerPedidoVisible(orderId, session);

  if (!initialOrder) {
    if (activeOrderModal) {
      activeOrderModal.close();
    }

    mostrarAviso("Este pedido ya no está disponible.");
    return;
  }

  if (activeOrderModal) {
    activeOrderModal.close();
  }

  const overlay = document.createElement("div");
  overlay.className = "modal-fondo orders-modal-fondo";

  const dialog = document.createElement("div");
  dialog.className = "orders-dialog";
  dialog.setAttribute("role", "dialog");
  dialog.setAttribute("aria-modal", "true");
  dialog.setAttribute("aria-labelledby", "order-detail-title");

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "modal-cerrar";
  closeButton.setAttribute("aria-label", "Cerrar detalle del pedido");
  closeButton.textContent = "×";

  const detailStatus = document.createElement("p");
  detailStatus.className = "orders-detail-status";
  detailStatus.setAttribute("role", "status");
  detailStatus.setAttribute("aria-live", "polite");

  const uiState = { chatOpen: false };
  let titleElement = null;

  function announceDetail(text, isError) {
    detailStatus.textContent = text;

    if (!text) {
      detailStatus.className = "orders-detail-status";
      return;
    }

    detailStatus.className = "orders-detail-status " + (
      isError ? "orders-detail-status--error" : "orders-detail-status--success"
    );
  }

  function readCurrentOrder() {
    return obtenerPedidoVisible(orderId, session);
  }

  function close() {
    document.removeEventListener("keydown", handleKeydown);
    document.body.classList.remove("modal-abierto");
    overlay.remove();

    if (activeOrderModal && activeOrderModal.overlay === overlay) {
      activeOrderModal = null;
    }

    if (opener && typeof opener.focus === "function" && document.contains(opener)) {
      opener.focus();
      return;
    }

    const sameOrderButton = Array.from(document.querySelectorAll("[data-order-id]"))
      .find((button) => button.dataset.orderId === orderId);

    if (sameOrderButton) {
      sameOrderButton.focus();
      return;
    }

    const activeTab = document.querySelector('[role="tab"][aria-selected="true"]');

    if (activeTab) {
      activeTab.focus();
    }
  }

  function handleKeydown(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const focusable = getFocusableElements(dialog);

    if (focusable.length === 0) {
      event.preventDefault();

      if (titleElement) {
        titleElement.focus();
      }

      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;

    if (event.shiftKey) {
      if (active === first || active === titleElement || !dialog.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || active === titleElement || !dialog.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function createDeliveryPanel(order) {
    const section = document.createElement("section");
    section.className = "orders-delivery-panel";
    section.setAttribute("aria-labelledby", "order-delivery-title");

    const title = document.createElement("h3");
    title.id = "order-delivery-title";
    title.textContent = "Marcar como entregado";

    const help = document.createElement("p");
    help.className = "orders-delivery-help";
    help.textContent =
      "Introduce el código de 5 dígitos que te muestra el comprador para cerrar la venta.";

    const form = document.createElement("form");
    form.className = "orders-delivery-form";
    form.noValidate = true;

    const field = document.createElement("div");
    field.className = "campo orders-code-field";

    const label = document.createElement("label");
    label.htmlFor = "order-delivery-code";
    label.textContent = "Código de entrega";

    const input = document.createElement("input");
    input.id = "order-delivery-code";
    input.name = "code";
    input.type = "text";
    input.inputMode = "numeric";
    input.pattern = "[0-9]{5}";
    input.maxLength = 5;
    input.autocomplete = "one-time-code";
    input.setAttribute("aria-describedby", "order-delivery-help order-delivery-error");
    input.required = true;

    const fieldHelp = document.createElement("p");
    fieldHelp.className = "campo-ayuda";
    fieldHelp.id = "order-delivery-help";
    fieldHelp.textContent = "El código tiene exactamente 5 dígitos.";

    const error = document.createElement("p");
    error.className = "mensaje-formulario error orders-form-error";
    error.id = "order-delivery-error";
    error.setAttribute("role", "alert");
    error.setAttribute("aria-live", "assertive");

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.className = "boton boton-primario";
    submitButton.textContent = "Marcar como entregado";

    field.append(label, input, fieldHelp);
    form.append(field, error, submitButton);

    input.addEventListener("input", () => {
      input.classList.remove("campo-invalido");
      error.textContent = "";
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (submitButton.disabled) {
        return;
      }

      submitButton.disabled = true;
      input.classList.remove("campo-invalido");
      error.textContent = "";

      const result = entregarPedido(order.id, input.value.trim(), session);

      if (result.ok) {
        announceDetail(
          "Pedido marcado como Entregado. La conversación queda en sólo lectura."
        );
        renderOrderLists(session);
        render("title");
        return;
      }

      const message = ORDER_DELIVERY_ERRORS[result.reason]
        || "No se pudo marcar el pedido como entregado.";
      error.textContent = message;
      announceDetail(message, true);
      input.classList.add("campo-invalido");
      submitButton.disabled = false;

      if (result.reason === "invalid_state" || result.reason === "order_not_found") {
        renderOrderLists(session);
        render("title");
        return;
      }

      input.focus();
      input.select();
    });

    section.append(title, help, form);
    return section;
  }

  function createChatForm(order) {
    const form = document.createElement("form");
    form.className = "orders-chat-form";
    form.noValidate = true;

    const field = document.createElement("div");
    field.className = "campo orders-chat-field";

    const label = document.createElement("label");
    label.htmlFor = "order-chat-message";
    label.textContent = "Mensaje";

    const textarea = document.createElement("textarea");
    textarea.id = "order-chat-message";
    textarea.name = "message";
    textarea.rows = 3;
    textarea.setAttribute(
      "aria-describedby",
      "order-chat-help order-chat-count order-chat-error"
    );

    const help = document.createElement("p");
    help.className = "campo-ayuda";
    help.id = "order-chat-help";
    help.textContent = "Máximo 500 caracteres. Se muestra como texto plano.";

    const counter = document.createElement("p");
    counter.className = "campo-ayuda orders-chat-count";
    counter.id = "order-chat-count";

    const error = document.createElement("p");
    error.className = "mensaje-formulario error orders-form-error";
    error.id = "order-chat-error";
    error.setAttribute("role", "alert");
    error.setAttribute("aria-live", "assertive");

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.className = "boton boton-primario";
    submitButton.textContent = "Enviar mensaje";

    function updateCount() {
      const length = Array.from(textarea.value).length;
      counter.textContent = length + " / 500 caracteres";
      counter.classList.toggle("orders-chat-count--over", length > 500);
    }

    textarea.addEventListener("input", () => {
      textarea.classList.remove("campo-invalido");
      error.textContent = "";
      updateCount();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (submitButton.disabled) {
        return;
      }

      submitButton.disabled = true;
      textarea.classList.remove("campo-invalido");
      error.textContent = "";

      const result = enviarMensaje(order.id, textarea.value, session);

      if (result.ok) {
        announceDetail("Mensaje enviado.");
        render("chat-input");
        return;
      }

      const message = ORDER_CHAT_ERRORS[result.reason]
        || "No se pudo enviar el mensaje.";
      error.textContent = message;
      announceDetail(message, true);
      submitButton.disabled = false;

      if (result.reason === "invalid_state") {
        renderOrderLists(session);
        render("title");
        return;
      }

      if (result.reason === "order_not_found") {
        render("title");
        return;
      }

      textarea.classList.add("campo-invalido");
      textarea.focus();
    });

    updateCount();
    field.append(label, textarea, help, counter);
    form.append(field, error, submitButton);
    return form;
  }

  function createChatPanel(order) {
    const section = document.createElement("section");
    section.className = "orders-chat";
    section.id = "order-chat-panel";
    section.setAttribute("aria-labelledby", "order-chat-title");
    section.hidden = !uiState.chatOpen;

    const title = document.createElement("h3");
    title.id = "order-chat-title";
    title.textContent = "Conversación";

    if (!uiState.chatOpen) {
      section.appendChild(title);
      return section;
    }

    if (order.status !== "Pendiente") {
      const closed = document.createElement("p");
      closed.className = "orders-chat-closed";
      closed.textContent = order.status === "Entregado"
        ? "El pedido está Entregado. La conversación queda en sólo lectura."
        : "El pedido está Cancelado. La conversación queda en sólo lectura.";
      section.append(title, closed);
    } else {
      section.appendChild(title);
    }

    const history = document.createElement("div");
    history.className = "orders-chat-history";
    history.setAttribute("role", "log");
    history.setAttribute("aria-label", "Historial de mensajes del pedido");

    const messages = obtenerMensajesPedido(order.id, session);

    if (messages.length === 0) {
      const empty = document.createElement("p");
      empty.className = "orders-chat-empty";
      empty.textContent = "Todavía no hay mensajes en esta conversación.";
      history.appendChild(empty);
    } else {
      messages.forEach((message) => {
        const item = document.createElement("article");
        item.className = "orders-message" + (
          message.authorId === session.id ? " orders-message--own" : ""
        );

        const head = document.createElement("p");
        head.className = "orders-message-head";

        const author = document.createElement("strong");
        author.className = "orders-message-author";
        author.textContent = message.authorName;

        const time = document.createElement("time");
        time.className = "orders-message-time";
        time.dateTime = message.createdAt;
        time.textContent = formatearFechaHora(message.createdAt);

        const text = document.createElement("p");
        text.className = "orders-message-text";
        text.textContent = message.text;

        head.append(author, time);
        item.append(head, text);
        history.appendChild(item);
      });
    }

    section.appendChild(history);

    if (order.status === "Pendiente") {
      section.appendChild(createChatForm(order));
    }

    return section;
  }

  function createRatingNotice(text) {
    const notice = document.createElement("p");
    notice.className = "orders-notice orders-rating-notice";
    notice.textContent = text;
    return notice;
  }

  function createRatingSummary(valoracion) {
    const summary = document.createElement("div");
    summary.className = "orders-rating-summary";
    summary.id = "order-rating-summary";
    summary.tabIndex = -1;

    const etiqueta = formatearEtiquetaEstrellas(valoracion.estrellas)
      || "Valoración";
    summary.setAttribute("aria-label", "Tu valoración: " + etiqueta);

    const score = document.createElement("p");
    score.className = "orders-rating-score";
    score.appendChild(createRatingStars(valoracion.estrellas));

    const scoreText = document.createElement("span");
    scoreText.className = "orders-rating-score-text";
    scoreText.textContent = etiqueta;
    score.appendChild(scoreText);
    summary.appendChild(score);

    if (typeof valoracion.comentario === "string" && valoracion.comentario !== "") {
      const comment = document.createElement("p");
      comment.className = "orders-rating-comment-text";
      comment.textContent = valoracion.comentario;
      summary.appendChild(comment);
    }

    const meta = document.createElement("p");
    meta.className = "orders-rating-meta";

    const time = document.createElement("time");
    time.dateTime = valoracion.fecha;
    time.textContent = formatearFechaHora(valoracion.fecha);

    meta.append("Valorado el ", time);
    summary.appendChild(meta);

    return summary;
  }

  function createRatingForm(order) {
    const form = document.createElement("form");
    form.className = "orders-rating-form";
    form.noValidate = true;

    const fieldset = document.createElement("fieldset");
    fieldset.className = "orders-rating-fieldset";
    fieldset.setAttribute(
      "aria-describedby",
      "order-rating-help order-rating-error"
    );

    const legend = document.createElement("legend");
    legend.textContent = "Tu calificación";

    const help = document.createElement("p");
    help.className = "campo-ayuda orders-rating-help";
    help.id = "order-rating-help";
    help.textContent = "Elige de 1 a 5 estrellas. La calificación es obligatoria.";

    const options = document.createElement("div");
    options.className = "orders-rating-options";
    const starInputs = [];

    for (let estrellas = 1; estrellas <= 5; estrellas += 1) {
      const option = document.createElement("label");
      option.className = "orders-rating-option";

      const input = document.createElement("input");
      input.type = "radio";
      input.name = "order-rating-stars";
      input.id = "order-rating-star-" + estrellas;
      input.value = String(estrellas);
      input.className = "orders-rating-radio";
      input.setAttribute("aria-describedby", "order-rating-help order-rating-error");

      if (estrellas === 1) {
        input.required = true;
      }

      const stars = document.createElement("span");
      stars.className = "orders-rating-option-stars";
      stars.setAttribute("aria-hidden", "true");
      stars.textContent = "★".repeat(estrellas) + "☆".repeat(5 - estrellas);

      const text = document.createElement("span");
      text.className = "orders-rating-option-text";
      text.textContent = estrellas + (estrellas === 1 ? " estrella" : " estrellas");

      option.append(input, stars, text);
      options.appendChild(option);
      starInputs.push(input);
    }

    const selected = document.createElement("p");
    selected.className = "orders-rating-selected";
    selected.id = "order-rating-selected";
    selected.setAttribute("role", "status");
    selected.setAttribute("aria-live", "polite");
    selected.textContent = "Ninguna calificación seleccionada.";

    const commentField = document.createElement("div");
    commentField.className = "campo orders-rating-comment";

    const commentLabel = document.createElement("label");
    commentLabel.htmlFor = "order-rating-comment";
    commentLabel.textContent = "Comentario (opcional)";

    const textarea = document.createElement("textarea");
    textarea.id = "order-rating-comment";
    textarea.name = "comment";
    textarea.rows = 4;
    textarea.setAttribute(
      "aria-describedby",
      "order-rating-comment-help order-rating-comment-count order-rating-error"
    );

    const commentHelp = document.createElement("p");
    commentHelp.className = "campo-ayuda";
    commentHelp.id = "order-rating-comment-help";
    commentHelp.textContent = "Máximo 500 caracteres. Se muestra como texto plano.";

    const counter = document.createElement("p");
    counter.className = "campo-ayuda orders-rating-count";
    counter.id = "order-rating-comment-count";

    const error = document.createElement("p");
    error.className = "mensaje-formulario error orders-form-error orders-rating-error";
    error.id = "order-rating-error";
    error.setAttribute("role", "alert");
    error.setAttribute("aria-live", "assertive");

    const submitButton = document.createElement("button");
    submitButton.type = "submit";
    submitButton.className = "boton boton-primario orders-rating-submit";
    submitButton.textContent = "Enviar valoración";

    function updateCount() {
      const length = Array.from(textarea.value.trim()).length;
      counter.textContent = length + " / 500 caracteres";
      counter.classList.toggle("orders-rating-count--over", length > 500);
    }

    function clearRatingError() {
      error.textContent = "";
      textarea.classList.remove("campo-invalido");
      options.querySelectorAll(".orders-rating-option").forEach((option) => {
        option.classList.remove("orders-rating-option--invalid");
      });
    }

    function getCheckedStars() {
      return form.querySelector('input[name="order-rating-stars"]:checked');
    }

    options.addEventListener("change", () => {
      const checked = getCheckedStars();
      clearRatingError();
      selected.textContent = checked
        ? (formatearEtiquetaEstrellas(Number(checked.value))
          || "Calificación seleccionada.")
        : "Ninguna calificación seleccionada.";
    });

    textarea.addEventListener("input", () => {
      clearRatingError();
      updateCount();
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();

      if (submitButton.disabled) {
        return;
      }

      clearRatingError();
      submitButton.disabled = true;

      const checked = getCheckedStars();

      if (!checked) {
        options.querySelectorAll(".orders-rating-option").forEach((option) => {
          option.classList.add("orders-rating-option--invalid");
        });
        error.textContent = ORDER_RATING_ERRORS.invalid_stars;
        submitButton.disabled = false;
        starInputs[0].focus();
        return;
      }

      // El recorte y la validación de 500 caracteres los hace enviarValoracion.
      const estrellas = Number(checked.value);
      const result = enviarValoracion(order.id, estrellas, textarea.value, session);

      if (result.ok) {
        const etiqueta = formatearEtiquetaEstrellas(result.valoracion.estrellas)
          || "Valoración";
        announceDetail("Valoración enviada: " + etiqueta);
        actualizarContadorValoraciones();
        renderOrderLists(session);
        render("rating-summary");
        return;
      }

      const message = ORDER_RATING_ERRORS[result.reason]
        || "No se pudo guardar la valoración.";

      if (result.reason === "no_session") {
        close();
        mostrarAviso(message);
        window.location.href = "inicioSesion.html";
        return;
      }

      announceDetail(message, true);
      submitButton.disabled = false;

      if (result.reason === "order_not_found" || result.reason === "invalid_order") {
        close();
        mostrarAviso(message);
        return;
      }

      if (
        result.reason === "invalid_state" ||
        result.reason === "product_not_found" ||
        result.reason === "already_rated"
      ) {
        renderOrderLists(session);
        render("title");
        return;
      }

      if (result.reason === "invalid_stars") {
        options.querySelectorAll(".orders-rating-option").forEach((option) => {
          option.classList.add("orders-rating-option--invalid");
        });
        error.textContent = message;
        starInputs[0].focus();
        return;
      }

      if (result.reason === "invalid_comment") {
        textarea.classList.add("campo-invalido");
        error.textContent = message;
        textarea.focus();
        return;
      }

      error.textContent = message;
      submitButton.focus();
    });

    updateCount();
    commentField.append(commentLabel, textarea, commentHelp, counter);
    fieldset.append(legend, help, options, selected);
    form.append(fieldset, commentField, error, submitButton);
    return form;
  }

  function createRatingSection(order, producto) {
    if (!order || !session || order.buyerId !== session.id) {
      return null;
    }

    const valoracionesValidas = obtenerValoracionesValidas();
    const estado = obtenerEstadoValoracionPedido(
      order,
      producto,
      session,
      valoracionesValidas,
      leerUsuariosLegibles()
    );

    const section = document.createElement("section");
    section.className = "orders-rating";
    section.id = "order-rating";
    section.setAttribute("aria-labelledby", "order-rating-title");

    const title = document.createElement("h3");
    title.id = "order-rating-title";
    title.textContent = "Valoración del producto";
    section.appendChild(title);

    if (estado === "pendiente") {
      section.appendChild(createRatingNotice(
        "Podrás valorar este producto cuando el pedido se entregue."
      ));
      return section;
    }

    if (estado === "cancelado") {
      section.appendChild(createRatingNotice(
        "Este pedido no se puede valorar porque fue cancelado."
      ));
      return section;
    }

    // El vendedor inexistente muestra el mismo aviso que el producto eliminado (spec 004).
    if (estado === "producto_eliminado" || estado === "vendedor_inexistente") {
      section.appendChild(createRatingNotice(
        "No se puede valorar porque el producto ya no está disponible."
      ));
      return section;
    }

    if (estado === "valorada") {
      const valoracion = obtenerValoracionDePedido(order.id, valoracionesValidas);

      if (valoracion) {
        section.appendChild(createRatingSummary(valoracion));
      }

      return section;
    }

    if (estado === "sin_valorar") {
      const pending = document.createElement("p");
      pending.className = "orders-rating-pending";
      pending.textContent = "Sin valorar";
      section.append(pending, createRatingForm(order));
      return section;
    }

    section.appendChild(createRatingNotice("No se puede valorar este pedido."));
    return section;
  }

  function render(focusTarget) {
    const activeSession = obtenerSesion();

    if (!activeSession || activeSession.id !== session.id) {
      close();
      mostrarAviso(activeSession
        ? "Tu sesión ha cambiado. Vuelve a iniciar sesión."
        : "Tu sesión ha caducado. Inicia sesión de nuevo.");
      window.location.href = "inicioSesion.html";
      return;
    }

    session = activeSession;

    const order = readCurrentOrder();

    if (!order) {
      close();
      mostrarAviso("Este pedido ya no está disponible.");
      return;
    }

    const currentProduct = obtenerProductos().find((product) => {
      return Boolean(product) && product.id === order.product.id;
    }) || null;
    const productExists = Boolean(currentProduct);
    const other = getOrderOtherParty(order, session);
    const isBuyer = order.buyerId === session.id;
    const isSeller = order.sellerId === session.id;

    dialog.textContent = "";

    const header = document.createElement("div");
    header.className = "orders-dialog-head";

    const kicker = document.createElement("div");
    kicker.className = "orders-dialog-kicker";

    const category = document.createElement("span");
    category.className = "categoria";
    category.textContent = order.product.category;

    kicker.append(category, createStatusBadge(order));

    const title = document.createElement("h2");
    title.id = "order-detail-title";
    title.tabIndex = -1;
    title.textContent = "Pedido de " + order.product.name;
    titleElement = title;

    header.append(kicker, title);

    const body = document.createElement("div");
    body.className = "orders-dialog-body";
    body.appendChild(createProductMedia(order, "orders-dialog-media"));

    const detailList = document.createElement("dl");
    detailList.className = "orders-detail-list";

    appendDetailRow(detailList, "Producto", order.product.name);
    appendDetailRow(detailList, "Categoría", order.product.category);
    appendDetailRow(detailList, "Cantidad", formatQuantity(order.product.quantity));
    appendDetailRow(detailList, "Precio unitario", formatearPrecio(order.product.unitPrice));
    appendDetailRow(detailList, "Importe total", formatearPrecio(order.total));
    appendDetailRow(detailList, "Fecha de compra", formatearFechaHora(order.createdAt));
    appendDetailRow(detailList, other.label, other.name);

    if (isBuyer) {
      appendDetailRow(detailList, "Código de entrega", order.deliveryCode, "orders-code");
    }

    if (order.status === "Entregado") {
      appendDetailRow(detailList, "Fecha de entrega", formatearFechaHora(order.deliveredAt));
    } else if (order.status === "Cancelado") {
      appendDetailRow(detailList, "Fecha de cancelación", formatearFechaHora(order.cancelledAt));
    }

    body.appendChild(detailList);

    const notices = document.createElement("div");
    notices.className = "orders-notices";

    if (!productExists) {
      const missingProduct = document.createElement("p");
      missingProduct.className = "orders-notice orders-notice--warning";
      missingProduct.textContent =
        "El producto ya no está disponible. Se muestran los datos guardados en el pedido.";
      notices.appendChild(missingProduct);
    }

    if (order.status === "Cancelado") {
      const cancelledBy = order.cancelledBy === "buyer" ? "el comprador" : "el vendedor";
      const cancellation = document.createElement("p");
      cancellation.className = "orders-notice orders-notice--cancel";

      cancellation.textContent = "Cancelado por " + cancelledBy + ".";

      if (order.stockReturned) {
        cancellation.textContent += " Se devolvió el stock al producto.";
      } else {
        cancellation.textContent +=
          " No se devolvió stock porque el producto ya no estaba disponible.";
      }

      notices.appendChild(cancellation);
    }

    const actions = document.createElement("div");
    actions.className = "orders-dialog-actions";

    if (canCancelOrder(order, session)) {
      const cancelButton = document.createElement("button");
      cancelButton.type = "button";
      cancelButton.className = "boton boton-secundario orders-cancel-button";
      cancelButton.textContent = "Cancelar pedido";

      cancelButton.addEventListener("click", () => {
        if (cancelButton.disabled) {
          return;
        }

        cancelButton.disabled = true;
        const confirmed = window.confirm(
          "¿Seguro que quieres cancelar este pedido? Si el producto sigue disponible, " +
          "se devolverá el stock."
        );

        if (!confirmed) {
          cancelButton.disabled = false;
          return;
        }

        const result = cancelarPedido(order.id, session);

        if (result.ok) {
          announceDetail(result.legend + ". " + result.stockMessage);
          renderOrderLists(session);
          render("title");
          return;
        }

        const message = ORDER_CANCEL_ERRORS[result.reason]
          || "No se pudo cancelar el pedido.";
        announceDetail(message, true);
        cancelButton.disabled = false;

        if (result.reason === "invalid_state" || result.reason === "order_not_found") {
          renderOrderLists(session);
          render("title");
        }
      });

      actions.appendChild(cancelButton);
    }

    const chatButton = document.createElement("button");
    chatButton.type = "button";
    chatButton.className = "boton boton-secundario orders-chat-toggle";
    chatButton.textContent = uiState.chatOpen ? "Ocultar chat" : "Abrir chat";
    chatButton.setAttribute("aria-expanded", uiState.chatOpen ? "true" : "false");
    chatButton.setAttribute("aria-controls", "order-chat-panel");
    chatButton.addEventListener("click", () => {
      const activeSession = obtenerSesion();

      if (!activeSession || activeSession.id !== session.id) {
        close();
        mostrarAviso(activeSession
          ? "Tu sesión ha cambiado. Vuelve a iniciar sesión."
          : "Tu sesión ha caducado. Inicia sesión de nuevo.");
        window.location.href = "inicioSesion.html";
        return;
      }

      session = activeSession;

      if (!obtenerPedidoVisible(orderId, session)) {
        close();
        mostrarAviso("Este pedido ya no está disponible.");
        return;
      }

      uiState.chatOpen = !uiState.chatOpen;
      announceDetail(
        uiState.chatOpen ? "Conversación abierta." : "Conversación ocultada."
      );
      render("chat-toggle");
    });
    actions.appendChild(chatButton);

    const deliveryPanel = isSeller && order.status === "Pendiente"
      ? createDeliveryPanel(order)
      : null;
    const ratingSection = isBuyer
      ? createRatingSection(order, currentProduct)
      : null;
    const chatPanel = createChatPanel(order);

    dialog.append(closeButton, header, detailStatus, body, notices);

    if (deliveryPanel) {
      dialog.appendChild(deliveryPanel);
    }

    if (ratingSection) {
      dialog.appendChild(ratingSection);
    }

    dialog.append(actions, chatPanel);

    if (focusTarget === "rating-summary") {
      const ratingSummary = dialog.querySelector("#order-rating-summary");

      if (ratingSummary) {
        ratingSummary.focus();
        return;
      }
    }

    if (focusTarget === "chat-input") {
      const chatInput = dialog.querySelector("#order-chat-message");

      if (chatInput) {
        chatInput.focus();
        return;
      }
    } else if (focusTarget === "chat-toggle") {
      const chatToggle = dialog.querySelector(".orders-chat-toggle");

      if (chatToggle) {
        chatToggle.focus();
        return;
      }
    }

    title.focus();
  }

  closeButton.addEventListener("click", close);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) {
      close();
    }
  });

  overlay.appendChild(dialog);
  modalContainer.textContent = "";
  modalContainer.appendChild(overlay);
  document.body.classList.add("modal-abierto");
  document.addEventListener("keydown", handleKeydown);

  activeOrderModal = { overlay, close };
  render("title");
}

function renderReconciliationAlerts(session) {
  const container = document.getElementById("orders-alerts");

  if (!container || !session) {
    return;
  }

  container.textContent = "";

  const warnings = detectarInconsistencias();

  if (warnings.length === 0) {
    return;
  }

  const title = document.createElement("h2");
  title.className = "orders-alerts-title";
  title.textContent = "Avisos de revisión";
  container.appendChild(title);

  warnings.forEach((warning) => {
    const alert = document.createElement("div");
    alert.className = "orders-alert orders-alert--" + (
      warning.severity === "warning" ? "warning" : "info"
    );

    const message = document.createElement("p");
    message.textContent = warning.message;

    const discardButton = document.createElement("button");
    discardButton.type = "button";
    discardButton.className = "boton boton-secundario boton-pequeno";
    discardButton.textContent = "Descartar aviso";

    discardButton.addEventListener("click", () => {
      if (discardButton.disabled) {
        return;
      }

      const confirmed = window.confirm(
        "¿Descartar este aviso? No se corregirán ni borrarán pedidos ni stock automáticamente."
      );

      if (!confirmed) {
        return;
      }

      discardButton.disabled = true;

      if (!descartarMarcador(warning.markerId)) {
        discardButton.disabled = false;
        mostrarAviso("No se pudo descartar el aviso. Inténtalo de nuevo.");
        return;
      }

      alert.remove();

      if (!container.querySelector(".orders-alert")) {
        container.textContent = "";
      }

      mostrarAviso("Aviso descartado. Revisa el stock si la inconsistencia sigue presente.");
    });

    alert.append(message, discardButton);
    container.appendChild(alert);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  const session = obtenerSesion();

  if (session) {
    renderOrderLists(session);
    renderReconciliationAlerts(session);
  }

  const tablist = document.getElementById("orders-tabs");

  if (!tablist) {
    return;
  }

  const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));

  if (tabs.length === 0) {
    return;
  }

  const getPanel = (tab) => document.getElementById(tab.getAttribute("aria-controls"));

  const activateTab = (tab, moveFocus) => {
    if (!tab) {
      return;
    }

    activeTabId = tab.id;

    tabs.forEach((item) => {
      const isActive = item === tab;
      const panel = getPanel(item);

      item.classList.toggle("active", isActive);
      item.setAttribute("aria-selected", isActive ? "true" : "false");
      item.setAttribute("tabindex", isActive ? "0" : "-1");

      if (panel) {
        panel.hidden = !isActive;
      }
    });

    if (moveFocus) {
      tab.focus();
    }
  };

  const activateTabAt = (index) => {
    const nextIndex = (index + tabs.length) % tabs.length;
    activateTab(tabs[nextIndex], true);
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      activateTab(tab, true);
    });

    tab.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        activateTabAt(index - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        activateTabAt(index + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        activateTabAt(0);
      } else if (event.key === "End") {
        event.preventDefault();
        activateTabAt(tabs.length - 1);
      }
    });
  });

  const initialTab = tabs.find((tab) => tab.id === activeTabId)
    || tabs.find((tab) => tab.getAttribute("aria-selected") === "true")
    || tabs[0];

  activateTab(initialTab, false);
});
