(() => {
  "use strict";

  const KEYS = {
    products: "kuika.products.v1",
    cart: "kuika.cart.v1",
    settings: "kuika.settings.v1"
  };
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const state = {
    products: readStore(KEYS.products, []),
    cart: readStore(KEYS.cart, []),
    settings: readStore(KEYS.settings, { whatsapp: "", shopee: "" }),
    filter: "all",
    query: "",
    toastTimer: null
  };

  function readStore(key, fallback) {
    try {
      const saved = localStorage.getItem(key);
      return saved ? JSON.parse(saved) : fallback;
    } catch (error) {
      console.error(`Não foi possível ler ${key} do armazenamento local.`, error);
      return fallback;
    }
  }

  function saveStore(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Não foi possível salvar ${key} no armazenamento local.`, error);
      showToast("Não foi possível salvar. O armazenamento do navegador pode estar cheio.", true);
      return false;
    }
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[char]);
  }

  function safeImageUrl(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function showToast(message, isError = false) {
    const toast = $("#toast");
    toast.textContent = message;
    toast.classList.toggle("error", isError);
    toast.classList.add("show");
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
  }

  function getProduct(id) {
    return state.products.find((product) => product.id === id);
  }

  function categoryName(category) {
    return category === "moto" ? "Peças para moto" : "Peças para bicicleta";
  }

  function filteredProducts() {
    const query = state.query.trim().toLocaleLowerCase("pt-BR");
    return state.products.filter((product) => {
      const matchesFilter = state.filter === "all" ||
        product.category === state.filter ||
        (state.filter === "promo" && Number(product.oldPrice) > Number(product.price));
      const haystack = `${product.name} ${product.description} ${categoryName(product.category)}`.toLocaleLowerCase("pt-BR");
      return matchesFilter && (!query || haystack.includes(query));
    });
  }

  function renderProducts() {
    const products = filteredProducts();
    const grid = $("#product-grid");
    $("#results-count").textContent = `${products.length} ${products.length === 1 ? "produto" : "produtos"}`;
    $("#empty-products").classList.toggle("visible", products.length === 0);
    if (products.length === 0 && state.products.length > 0) {
      $("#empty-products h3").textContent = "Nenhum produto encontrado";
      $("#empty-products p").textContent = "Não encontramos produtos para essa busca ou filtro. Ajuste os critérios e tente novamente.";
      $("#empty-action").href = "#produtos";
      $("#empty-action").innerHTML = 'Ver todos os produtos <span aria-hidden="true">→</span>';
    } else {
      $("#empty-products h3").textContent = "A vitrine está sendo preparada";
      $("#empty-products p").textContent = "Os produtos serão adicionados pela loja. Enquanto isso, peça ajuda para encontrar a peça que procura.";
      $("#empty-action").href = "#pedir-peca";
      $("#empty-action").innerHTML = 'Pedir uma peça <span aria-hidden="true">→</span>';
    }
    grid.innerHTML = products.map((product) => {
      const image = safeImageUrl(product.image);
      const onSale = Number(product.oldPrice) > Number(product.price);
      return `<article class="product-card">
        <div class="product-photo">
          ${image ? `<img src="${escapeHtml(image)}" alt="${escapeHtml(product.name)}" loading="lazy" data-fallback="true">` : '<span class="product-photo-placeholder" aria-hidden="true">✳</span>'}
          <span class="product-badge ${onSale ? "sale" : ""}">${onSale ? "Oferta" : escapeHtml(product.category === "moto" ? "Moto" : "Bike")}</span>
        </div>
        <div class="product-info">
          <p class="product-category">${escapeHtml(categoryName(product.category))}</p>
          <h3>${escapeHtml(product.name)}</h3>
          <p class="product-description">${escapeHtml(product.description)}</p>
          <div class="product-price-row"><span class="product-price">${money.format(Number(product.price))}</span>${onSale ? `<span class="product-old-price">${money.format(Number(product.oldPrice))}</span>` : ""}</div>
          <div class="product-bottom"><span class="stock-label">${product.stock === "" || product.stock == null ? "Consulte disponibilidade" : Number(product.stock) > 0 ? `${escapeHtml(product.stock)} em estoque` : "Indisponível"}</span><button class="add-cart" type="button" data-add="${escapeHtml(product.id)}" aria-label="Adicionar ${escapeHtml(product.name)} ao carrinho" ${product.stock !== "" && product.stock != null && Number(product.stock) < 1 ? "disabled" : ""}>+</button></div>
        </div>
      </article>`;
    }).join("");
    $$('img[data-fallback="true"]', grid).forEach((image) => {
      image.addEventListener("error", () => {
        const placeholder = document.createElement("span");
        placeholder.className = "product-photo-placeholder";
        placeholder.setAttribute("aria-hidden", "true");
        placeholder.textContent = "✳";
        image.replaceWith(placeholder);
      }, { once: true });
    });
    $("#moto-count").textContent = `${state.products.filter((product) => product.category === "moto").length} produtos`;
    $("#bike-count").textContent = `${state.products.filter((product) => product.category === "bike").length} produtos`;
    $("#products-heading").textContent = state.query ? "Resultados da busca" :
      state.filter === "moto" ? "Peças para motos" :
      state.filter === "bike" ? "Peças para bicicletas" :
      state.filter === "promo" ? "Ofertas especiais" : "Produtos em destaque";
    $$(".filter-chip").forEach((chip) => {
      const active = chip.dataset.filter === state.filter;
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", String(active));
    });
  }

  function renderCart() {
    const items = state.cart.map((item) => ({ ...item, product: getProduct(item.id) }))
      .filter((item) => item.product);
    if (items.length !== state.cart.length) {
      state.cart = items.map(({ id, quantity }) => ({ id, quantity }));
      saveStore(KEYS.cart, state.cart);
    }
    const count = items.reduce((total, item) => total + item.quantity, 0);
    const subtotal = items.reduce((total, item) => total + Number(item.product.price) * item.quantity, 0);
    $("#cart-count").textContent = String(count);
    $("#drawer-count").textContent = `(${count})`;
    $("#cart-items").innerHTML = items.map(({ id, quantity, product }) => {
      const image = safeImageUrl(product.image);
      return `<div class="cart-row">
        <div class="cart-thumb">${image ? `<img src="${escapeHtml(image)}" alt="" data-fallback="true">` : "✳"}</div>
        <div class="cart-row-info"><b>${escapeHtml(product.name)}</b><small>${money.format(Number(product.price))}</small>
          <div class="cart-controls"><button type="button" data-quantity="${escapeHtml(id)}" data-change="-1" aria-label="Diminuir quantidade">−</button><span>${quantity}</span><button type="button" data-quantity="${escapeHtml(id)}" data-change="1" aria-label="Aumentar quantidade">+</button></div>
        </div>
        <div class="cart-row-end"><b>${money.format(Number(product.price) * quantity)}</b><button class="remove-item" type="button" data-remove="${escapeHtml(id)}">Remover</button></div>
      </div>`;
    }).join("");
    $("#cart-empty").hidden = items.length > 0;
    $("#cart-summary").hidden = items.length === 0;
    $("#cart-subtotal").textContent = money.format(subtotal);
  }

  function renderInventory() {
    $("#inventory-count").textContent = String(state.products.length);
    $("#inventory-list").innerHTML = state.products.length
      ? state.products.map((product) => `<div class="inventory-row">
          <div class="inventory-row-info"><b>${escapeHtml(product.name)}</b><small>${escapeHtml(categoryName(product.category))} · ${money.format(Number(product.price))}</small></div>
          <div class="inventory-actions"><button type="button" data-edit="${escapeHtml(product.id)}">Editar</button><button class="delete-product" type="button" data-delete="${escapeHtml(product.id)}">Excluir</button></div>
        </div>`).join("")
      : '<p class="small-muted">Nenhum produto cadastrado.</p>';
  }

  function applyFilter(filter) {
    state.filter = filter;
    renderProducts();
  }

  function setWhatsAppLink(element, message) {
    const phone = String(state.settings.whatsapp || "").replace(/\D/g, "");
    if (phone.length < 10 || phone.length > 15) {
      element.href = "#";
      element.dataset.unconfigured = "true";
      element.removeAttribute("target");
      return;
    }
    element.href = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    element.target = "_blank";
    element.rel = "noopener noreferrer";
    delete element.dataset.unconfigured;
  }

  function openExternalLink(url) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
  }

  function renderSettings() {
    const phone = String(state.settings.whatsapp || "").replace(/\D/g, "");
    const shopee = safeImageUrl(state.settings.shopee || "");
    const whatsappMessage = "Olá! Gostaria de falar com a KUIKA MOTO E BIKE.";
    const contact = $("#contact-whatsapp");
    setWhatsAppLink(contact, whatsappMessage);
    contact.dataset.message = whatsappMessage;
    $("#shopee-link").href = shopee || "#";
    $("#shopee-link").target = shopee ? "_blank" : "";
    $("#shopee-link").rel = shopee ? "noopener noreferrer" : "";
    $("#contact-shopee").href = shopee || "#";
    $("#contact-shopee").target = shopee ? "_blank" : "";
    $("#contact-shopee").rel = shopee ? "noopener noreferrer" : "";
    const settingsForm = $("#settings-form");
    settingsForm.elements.whatsapp.value = phone;
    settingsForm.elements.shopee.value = state.settings.shopee || "";
  }

  function openCart() {
    $("#cart-drawer").classList.add("open");
    $("#cart-drawer").setAttribute("aria-hidden", "false");
    $("#drawer-backdrop").hidden = false;
    document.body.classList.add("drawer-open");
    $("#cart-close").focus();
  }

  function closeCart() {
    $("#cart-drawer").classList.remove("open");
    $("#cart-drawer").setAttribute("aria-hidden", "true");
    $("#drawer-backdrop").hidden = true;
    document.body.classList.remove("drawer-open");
    $("#cart-open").focus();
  }

  function addToCart(id) {
    const product = getProduct(id);
    if (!product) return;
    const item = state.cart.find((entry) => entry.id === id);
    const quantity = item ? item.quantity + 1 : 1;
    if (product.stock !== "" && product.stock != null && quantity > Number(product.stock)) {
      showToast("Quantidade indisponível em estoque.", true);
      return;
    }
    if (item) item.quantity = quantity;
    else state.cart.push({ id, quantity: 1 });
    if (!saveStore(KEYS.cart, state.cart)) return;
    renderCart();
    showToast("Produto adicionado ao carrinho.");
  }

  function changeQuantity(id, amount) {
    const item = state.cart.find((entry) => entry.id === id);
    const product = getProduct(id);
    if (!item || !product) return;
    const next = item.quantity + amount;
    if (next < 1) state.cart = state.cart.filter((entry) => entry.id !== id);
    else if (product.stock !== "" && product.stock != null && next > Number(product.stock)) {
      showToast("Quantidade indisponível em estoque.", true);
      return;
    } else item.quantity = next;
    if (!saveStore(KEYS.cart, state.cart)) return;
    renderCart();
  }

  function startProductEdit(product) {
    const form = $("#product-form");
    for (const field of ["id", "name", "category", "price", "oldPrice", "description", "image", "stock"]) {
      form.elements[field].value = product[field] ?? "";
    }
    $("#product-form-title").textContent = "Editar produto";
    $("#save-product").textContent = "Salvar alterações";
    $("#cancel-edit").hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    form.elements.name.focus({ preventScroll: true });
  }

  function resetProductForm() {
    $("#product-form").reset();
    $("#product-form").elements.id.value = "";
    $("#product-form-title").textContent = "Adicionar produto";
    $("#save-product").textContent = "Salvar produto";
    $("#cancel-edit").hidden = true;
  }

  function validProduct(data) {
    const price = Number(data.price);
    const oldPrice = data.oldPrice === "" ? null : Number(data.oldPrice);
    if (!data.name.trim() || !["moto", "bike"].includes(data.category) ||
      !data.description.trim() || !Number.isFinite(price) || price <= 0 ||
      (oldPrice !== null && (!Number.isFinite(oldPrice) || oldPrice <= price))) return false;
    if (data.image && !safeImageUrl(data.image)) return false;
    if (data.stock !== "" && (!Number.isInteger(Number(data.stock)) || Number(data.stock) < 0)) return false;
    return true;
  }

  function handleRequestSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const data = new FormData(form);
    const phone = String(state.settings.whatsapp || "").replace(/\D/g, "");
    if (phone.length < 10 || phone.length > 15) {
      $("#request-feedback").textContent = "A loja ainda não configurou o WhatsApp. Tente novamente mais tarde.";
      showToast("WhatsApp da loja ainda não configurado.", true);
      return;
    }
    const fields = [
      ["Nome", data.get("name")],
      ["WhatsApp para retorno", data.get("phone")],
      ["Tipo de veículo", data.get("vehicle")],
      ["Marca", data.get("brand")],
      ["Modelo/ano", data.get("model")],
      ["Peça desejada", data.get("part")],
      ["Detalhes adicionais", data.get("details") || "Não informado"]
    ];
    const message = `Olá! Gostaria de consultar uma peça com a KUIKA MOTO E BIKE.\n\n${fields.map(([label, value]) => `*${label}:* ${String(value).trim()}`).join("\n")}`;
    const photo = data.get("photo");
    const photoNote = photo && photo.size ? "\n\nA foto selecionada não é anexada automaticamente. Anexe-a manualmente nesta conversa." : "";
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(message + photoNote)}`;
    openExternalLink(url);
    $("#request-feedback").textContent = photo && photo.size
      ? "Solicitação preparada. Anexe a foto manualmente na conversa do WhatsApp."
      : "Solicitação preparada para abrir no WhatsApp.";
    form.reset();
    $("#photo-status").textContent = "JPG, PNG ou WEBP · até 5 MB · opcional";
  }

  function init() {
    $("#current-year").textContent = String(new Date().getFullYear());
    renderSettings();
    renderProducts();
    renderCart();
    renderInventory();

    $("#search-form").addEventListener("submit", (event) => {
      event.preventDefault();
      state.query = $("#search-input").value;
      renderProducts();
      $("#produtos").scrollIntoView({ behavior: "smooth" });
    });
    $("#search-input").addEventListener("input", (event) => {
      state.query = event.currentTarget.value;
      renderProducts();
    });
    $$(".filter-chip").forEach((button) => button.addEventListener("click", () => applyFilter(button.dataset.filter)));
    $$("[data-filter-link]").forEach((link) => link.addEventListener("click", () => {
      applyFilter(link.dataset.filterLink);
    }));
    $$("[data-category]").forEach((button) => button.addEventListener("click", () => {
      applyFilter(button.dataset.category);
      $("#produtos").scrollIntoView({ behavior: "smooth" });
    }));
    $("#clear-filter").addEventListener("click", () => {
      state.query = "";
      $("#search-input").value = "";
      applyFilter("all");
    });
    $("#empty-action").addEventListener("click", (event) => {
      if (!state.products.length) return;
      event.preventDefault();
      state.query = "";
      $("#search-input").value = "";
      applyFilter("all");
      $("#produtos").scrollIntoView({ behavior: "smooth" });
    });
    $("#product-grid").addEventListener("click", (event) => {
      const button = event.target.closest("[data-add]");
      if (button) addToCart(button.dataset.add);
    });

    $("#cart-open").addEventListener("click", openCart);
    $("#cart-close").addEventListener("click", closeCart);
    $("#drawer-backdrop").addEventListener("click", closeCart);
    $("#continue-shopping").addEventListener("click", () => {
      closeCart();
      $("#produtos").scrollIntoView({ behavior: "smooth" });
    });
    $("#cart-items").addEventListener("click", (event) => {
      const quantityButton = event.target.closest("[data-quantity]");
      const removeButton = event.target.closest("[data-remove]");
      if (quantityButton) changeQuantity(quantityButton.dataset.quantity, Number(quantityButton.dataset.change));
      if (removeButton) {
        state.cart = state.cart.filter((item) => item.id !== removeButton.dataset.remove);
        if (saveStore(KEYS.cart, state.cart)) renderCart();
      }
    });
    $("#checkout-button").addEventListener("click", () => {
      const phone = String(state.settings.whatsapp || "").replace(/\D/g, "");
      if (phone.length < 10 || phone.length > 15) {
        showToast("WhatsApp da loja ainda não configurado.", true);
        return;
      }
      const lines = state.cart.map(({ id, quantity }) => {
        const product = getProduct(id);
        return product ? `• ${product.name} — ${quantity}x ${money.format(Number(product.price))}` : "";
      }).filter(Boolean);
      const subtotal = state.cart.reduce((total, item) => {
        const product = getProduct(item.id);
        return total + (product ? Number(product.price) * item.quantity : 0);
      }, 0);
      const message = `Olá! Gostaria de consultar este pedido na KUIKA MOTO E BIKE:\n\n${lines.join("\n")}\n\n*Subtotal:* ${money.format(subtotal)}\nFrete e pagamento a combinar.`;
      openExternalLink(`https://wa.me/${phone}?text=${encodeURIComponent(message)}`);
    });

    $("#request-form").addEventListener("submit", handleRequestSubmit);
    $("#part-photo").addEventListener("change", (event) => {
      const file = event.currentTarget.files[0];
      const status = $("#photo-status");
      if (!file) {
        status.textContent = "JPG, PNG ou WEBP · até 5 MB · opcional";
        return;
      }
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024) {
        event.currentTarget.value = "";
        status.textContent = "Arquivo inválido. Escolha JPG, PNG ou WEBP de até 5 MB.";
        showToast("A foto precisa ser JPG, PNG ou WEBP e ter até 5 MB.", true);
        return;
      }
      status.textContent = `${file.name} · ${(file.size / 1024 / 1024).toFixed(2)} MB`;
    });

    const dialog = $("#manage-dialog");
    $("#manage-open").addEventListener("click", () => dialog.showModal());
    $("#manage-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    $$(".manage-tab").forEach((tab) => tab.addEventListener("click", () => {
      $$(".manage-tab").forEach((item) => {
        const active = item === tab;
        item.classList.toggle("active", active);
        item.setAttribute("aria-selected", String(active));
      });
      $$(".manage-panel").forEach((panel) => { panel.hidden = panel.id !== tab.dataset.panel; });
    }));
    $("#product-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form).entries());
      if (!validProduct(data)) {
        showToast("Confira os dados, a foto, o estoque e os preços do produto.", true);
        return;
      }
      const existing = data.id ? getProduct(data.id) : null;
      const product = {
        id: existing ? existing.id : `product-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: data.name.trim(),
        category: data.category,
        price: Number(data.price).toFixed(2),
        oldPrice: data.oldPrice === "" ? "" : Number(data.oldPrice).toFixed(2),
        description: data.description.trim(),
        image: data.image.trim(),
        stock: data.stock === "" ? "" : Number(data.stock)
      };
      const products = existing
        ? state.products.map((item) => item.id === existing.id ? product : item)
        : [...state.products, product];
      if (!saveStore(KEYS.products, products)) return;
      state.products = products;
      renderProducts();
      renderCart();
      renderInventory();
      resetProductForm();
      showToast(existing ? "Produto atualizado." : "Produto cadastrado.");
    });
    $("#cancel-edit").addEventListener("click", resetProductForm);
    $("#inventory-list").addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit]");
      const remove = event.target.closest("[data-delete]");
      if (edit) {
        const product = getProduct(edit.dataset.edit);
        if (product) startProductEdit(product);
      }
      if (remove) {
        const product = getProduct(remove.dataset.delete);
        if (!product || !window.confirm(`Excluir "${product.name}" da vitrine?`)) return;
        const products = state.products.filter((item) => item.id !== product.id);
        if (!saveStore(KEYS.products, products)) return;
        state.products = products;
        state.cart = state.cart.filter((item) => item.id !== product.id);
        saveStore(KEYS.cart, state.cart);
        renderProducts();
        renderCart();
        renderInventory();
        showToast("Produto removido.");
      }
    });
    $("#settings-form").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const whatsapp = form.elements.whatsapp.value.replace(/\D/g, "");
      const shopee = form.elements.shopee.value.trim();
      if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) {
        $("#settings-feedback").textContent = "Informe código do país, DDD e número (10 a 15 dígitos).";
        return;
      }
      if (shopee && !/^https:\/\/(www\.)?shopee\./i.test(shopee)) {
        $("#settings-feedback").textContent = "Informe um link HTTPS oficial da Shopee.";
        return;
      }
      const settings = { whatsapp, shopee };
      if (!saveStore(KEYS.settings, settings)) return;
      state.settings = settings;
      renderSettings();
      $("#settings-feedback").textContent = "Configurações salvas neste navegador.";
    });
    document.addEventListener("click", (event) => {
      const link = event.target.closest("[data-unconfigured]");
      if (link) {
        event.preventDefault();
        showToast("Configure o WhatsApp da loja na Área da loja.", true);
      }
      const shopeeLink = event.target.closest("#shopee-link, #contact-shopee");
      if (shopeeLink && !safeImageUrl(state.settings.shopee || "")) {
        event.preventDefault();
        showToast("Configure o link oficial da Shopee na Área da loja.", true);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && $("#cart-drawer").classList.contains("open")) closeCart();
    });
  }

  init();
})();
