import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

(() => {
  "use strict";

  const KEYS = {
    cart: "kuika.cart.v1"
  };
  const config = window.KUIKA_SUPABASE_CONFIG || {};
  const isConfigured = /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(config.url || "") &&
    typeof config.publishableKey === "string" &&
    config.publishableKey.length > 20 &&
    !config.publishableKey.startsWith("YOUR_");
  const supabase = isConfigured ? createClient(config.url, config.publishableKey) : null;
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const categories = {
    moto: { label: "Peças para moto", badge: "Moto", count: "#moto-count" },
    bike: { label: "Peças para bicicleta", badge: "Bike", count: "#bike-count" },
    motosserra: { label: "Peças para motosserra", badge: "Motosserra", count: "#motosserra-count" },
    rocadeira: { label: "Peças para roçadeira", badge: "Roçadeira", count: "#rocadeira-count" }
  };
  const state = {
    products: [],
    cart: readStore(KEYS.cart, []),
    settings: { whatsapp: "", shopee: "" },
    user: null,
    profile: null,
    filter: "all",
    query: "",
    toastTimer: null,
    passwordRecoveryPending: false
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
    return categories[category]?.label || "Peças";
  }

  function filteredProducts() {
    const query = state.query.trim().toLocaleLowerCase("pt-BR");
    return state.products.filter((product) => product.active !== false).filter((product) => {
      const matchesFilter = state.filter === "all" ||
        product.category === state.filter ||
        (state.filter === "promo" && Number(product.oldPrice) > Number(product.price));
      const haystack = `${product.name} ${product.description} ${categoryName(product.category)}`.toLocaleLowerCase("pt-BR");
      return matchesFilter && (!query || haystack.includes(query));
    });
  }

  function renderProducts() {
    const products = filteredProducts();
    const activeProducts = state.products.filter((product) => product.active !== false);
    const grid = $("#product-grid");
    $("#results-count").textContent = `${products.length} ${products.length === 1 ? "produto" : "produtos"}`;
    $("#empty-products").classList.toggle("visible", products.length === 0);
    if (products.length === 0 && activeProducts.length > 0) {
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
          <span class="product-badge ${onSale ? "sale" : ""}">${onSale ? "Oferta" : escapeHtml(categories[product.category]?.badge || "Peça")}</span>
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
    Object.entries(categories).forEach(([category, details]) => {
      $(details.count).textContent = `${activeProducts.filter((product) => product.category === category).length} produtos`;
    });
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
      .filter((item) => item.product && item.product.active !== false);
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
    const inventory = $("#inventory-list");
    if (!inventory) return;
    inventory.innerHTML = state.products.length
      ? state.products.map((product) => `<div class="inventory-row">
          <div class="inventory-row-info"><b>${escapeHtml(product.name)}</b><small>${escapeHtml(categoryName(product.category))} · ${money.format(Number(product.price))} · Estoque: ${product.stock == null ? "não informado" : escapeHtml(product.stock)} · ${product.active ? "publicado" : "oculto"}</small></div>
          ${state.profile?.role === "owner" ? `<div class="inventory-actions"><button type="button" data-edit="${escapeHtml(product.id)}">Editar</button><button class="delete-product" type="button" data-delete="${escapeHtml(product.id)}">Excluir</button></div>` : ""}
        </div>`).join("")
      : '<p class="small-muted">Nenhum produto cadastrado.</p>';
  }

  function renderStaffSession() {
    const signedIn = Boolean(state.profile);
    const isOwner = state.profile?.role === "owner";
    $("#login-form").hidden = signedIn;
    $("#staff-dashboard").hidden = !signedIn;
    $("#owner-tools").hidden = !isOwner;
    $("#staff-readonly").hidden = !signedIn || isOwner;
    if (signedIn) {
      $("#staff-name").textContent = state.profile.username;
      $("#staff-role").textContent = isOwner ? "Dono — publicação e estoque" : "Funcionário — somente consulta";
    }
    renderInventory();
  }

  function productFromRow(row) {
    return {
      id: row.id,
      name: row.name,
      category: row.category,
      description: row.description,
      price: Number(row.price),
      oldPrice: row.old_price == null ? "" : Number(row.old_price),
      stock: row.stock,
      image: row.image_url || "",
      active: row.active
    };
  }

  async function refreshStore() {
    if (!supabase) {
      renderSettings();
      renderProducts();
      renderCart();
      renderInventory();
      return;
    }
    const [productsResult, settingsResult] = await Promise.all([
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("store_settings").select("whatsapp,shopee").eq("id", "store").maybeSingle()
    ]);
    if (productsResult.error) throw productsResult.error;
    if (settingsResult.error) throw settingsResult.error;
    state.products = productsResult.data.map(productFromRow);
    state.settings = settingsResult.data || { whatsapp: "", shopee: "" };
    const availableIds = new Set(state.products.map((product) => product.id));
    state.cart = state.cart.filter((item) => availableIds.has(item.id));
    saveStore(KEYS.cart, state.cart);
    renderSettings();
    renderProducts();
    renderCart();
    renderInventory();
  }

  async function loadStaffProfile(user) {
    const { data, error } = await supabase
      .from("staff_profiles")
      .select("username,role")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error) throw error;
    if (!data || !["owner", "staff"].includes(data.role)) {
      await supabase.auth.signOut();
      state.user = null;
      state.profile = null;
      renderStaffSession();
      throw new Error("Esta conta não está cadastrada como dono ou funcionário.");
    }
    state.user = user;
    state.profile = data;
    renderStaffSession();
    await refreshStore();
  }

  async function signIn(event) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const button = $("#login-submit");
    const feedback = $("#login-feedback");
    button.disabled = true;
    feedback.textContent = "";
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: form.elements.email.value.trim(),
        password: form.elements.password.value
      });
      if (error) throw error;
      await loadStaffProfile(data.user);
      form.reset();
    } catch (error) {
      console.error("Falha ao entrar na área da equipe.", error);
      feedback.textContent = error.message || "Não foi possível autenticar. Verifique o e-mail e a senha.";
    } finally {
      button.disabled = false;
    }
  }

  async function sendPasswordRecovery() {
    if (!supabase) return;
    const form = $("#login-form");
    const email = form.elements.email.value.trim();
    const feedback = $("#login-feedback");
    const button = $("#forgot-password");
    feedback.textContent = "";
    if (!email) {
      feedback.textContent = "Informe seu e-mail para receber o link de recuperação.";
      form.elements.email.focus();
      return;
    }

    button.disabled = true;
    try {
      const redirectTo = new URL(window.location.href);
      redirectTo.hash = "";
      redirectTo.search = "";
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: redirectTo.toString()
      });
      if (error) throw error;
      feedback.textContent = "Se houver uma conta com esse e-mail, enviaremos um link. Confira também o spam.";
    } catch (error) {
      console.error("Falha ao enviar o link de recuperação de senha.", error);
      feedback.textContent = error.message || "Não foi possível enviar o link de recuperação.";
    } finally {
      button.disabled = false;
    }
  }

  async function saveNewPassword(event) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const feedback = $("#password-recovery-feedback");
    const button = $("#password-recovery-submit");
    const password = form.elements.password.value;
    feedback.textContent = "";
    if (password !== form.elements.confirmPassword.value) {
      feedback.textContent = "As senhas não conferem.";
      return;
    }

    button.disabled = true;
    try {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      if (!data.user) throw new Error("Não foi possível validar a recuperação. Solicite um novo link.");
      state.passwordRecoveryPending = false;
      form.reset();
      form.hidden = true;
      $("#login-form").hidden = false;
      try {
        await loadStaffProfile(data.user);
        showToast("Senha atualizada.");
      } catch (profileError) {
        console.error("Senha atualizada, mas não foi possível abrir a área da equipe.", profileError);
        $("#login-feedback").textContent = "Senha atualizada. Entre com a nova senha.";
      }
    } catch (error) {
      console.error("Falha ao atualizar a senha da equipe.", error);
      feedback.textContent = error.message || "Não foi possível atualizar a senha. Solicite um novo link.";
    } finally {
      button.disabled = false;
    }
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error("Falha ao encerrar a sessão da equipe.", error);
      showToast("Não foi possível encerrar a sessão.", true);
      return;
    }
    state.user = null;
    state.profile = null;
    renderStaffSession();
    try {
      await refreshStore();
    } catch (refreshError) {
      console.error("Falha ao recarregar a vitrine pública após sair.", refreshError);
      showToast("Sessão encerrada, mas a vitrine não pôde ser atualizada.", true);
    }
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
    if (settingsForm) {
      settingsForm.elements.whatsapp.value = phone;
      settingsForm.elements.shopee.value = state.settings.shopee || "";
    }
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
    form.elements.active.checked = product.active;
    $("#product-form-title").textContent = "Editar peça";
    $("#save-product").textContent = "Salvar alterações";
    $("#cancel-edit").hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "start" });
    form.elements.name.focus({ preventScroll: true });
  }

  function resetProductForm() {
    $("#product-form").reset();
    $("#product-form").elements.id.value = "";
    $("#product-form-title").textContent = "Publicar peça";
    $("#save-product").textContent = "Publicar peça";
    $("#cancel-edit").hidden = true;
  }

  function validProduct(data) {
    const price = Number(data.price);
    const oldPrice = data.oldPrice === "" ? null : Number(data.oldPrice);
    if (!data.name.trim() || !Object.prototype.hasOwnProperty.call(categories, data.category) ||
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

  async function init() {
    $("#current-year").textContent = String(new Date().getFullYear());
    $("#backend-warning").hidden = isConfigured;
    $("#login-submit").disabled = !isConfigured;
    renderSettings();
    renderProducts();
    renderCart();
    renderInventory();
    renderStaffSession();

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

    const dialog = $("#staff-dialog");
    $("#manage-open").addEventListener("click", () => dialog.showModal());
    $("#manage-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
    $("#login-form").addEventListener("submit", signIn);
    $("#forgot-password").addEventListener("click", sendPasswordRecovery);
    $("#password-recovery-form").addEventListener("submit", saveNewPassword);
    $("#logout-button").addEventListener("click", signOut);
    $("#refresh-inventory").addEventListener("click", async () => {
      try {
        await refreshStore();
        showToast("Estoque atualizado.");
      } catch (error) {
        console.error("Falha ao atualizar o estoque.", error);
        showToast("Não foi possível atualizar o estoque.", true);
      }
    });
    $("#product-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (!form.reportValidity()) return;
      const data = Object.fromEntries(new FormData(form).entries());
      if (!validProduct(data)) {
        showToast("Confira os dados, a foto, o estoque e os preços do produto.", true);
        return;
      }
      if (state.profile?.role !== "owner" || !supabase) {
        showToast("Somente o dono pode publicar ou editar peças.", true);
        return;
      }
      const existing = data.id ? getProduct(data.id) : null;
      const product = {
        name: data.name.trim(),
        category: data.category,
        price: Number(data.price),
        old_price: data.oldPrice === "" ? null : Number(data.oldPrice),
        description: data.description.trim(),
        image_url: data.image.trim() || null,
        stock: data.stock === "" ? null : Number(data.stock),
        active: form.elements.active.checked,
        updated_at: new Date().toISOString()
      };
      const submit = $("#save-product");
      submit.disabled = true;
      try {
        const request = existing
          ? supabase.from("products").update(product).eq("id", existing.id).select("id").single()
          : supabase.from("products").insert(product).select("id").single();
        const { error } = await request;
        if (error) throw error;
        await refreshStore();
        resetProductForm();
        showToast(existing ? "Peça atualizada." : "Peça publicada.");
      } catch (error) {
        console.error("Falha ao salvar a peça no catálogo.", error);
        showToast("Não foi possível salvar. Verifique a conexão e a permissão de dono.", true);
      } finally {
        submit.disabled = false;
      }
    });
    $("#cancel-edit").addEventListener("click", resetProductForm);
    $("#inventory-list").addEventListener("click", async (event) => {
      const edit = event.target.closest("[data-edit]");
      const remove = event.target.closest("[data-delete]");
      if (edit) {
        const product = getProduct(edit.dataset.edit);
        if (product) startProductEdit(product);
      }
      if (remove) {
        const product = getProduct(remove.dataset.delete);
        if (!product || !window.confirm(`Excluir "${product.name}" da vitrine?`)) return;
        if (state.profile?.role !== "owner" || !supabase) {
          showToast("Somente o dono pode excluir peças.", true);
          return;
        }
        try {
          const { error } = await supabase.from("products").delete().eq("id", product.id).select("id").single();
          if (error) throw error;
          await refreshStore();
          showToast("Peça excluída.");
        } catch (error) {
          console.error("Falha ao excluir a peça.", error);
          showToast("Não foi possível excluir a peça.", true);
        }
      }
    });
    $("#settings-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      if (state.profile?.role !== "owner" || !supabase) {
        showToast("Somente o dono pode alterar os contatos da loja.", true);
        return;
      }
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
      try {
        const { error } = await supabase.from("store_settings").upsert({
          id: "store",
          whatsapp,
          shopee,
          updated_at: new Date().toISOString()
        }).select("id").single();
        if (error) throw error;
        state.settings = { whatsapp, shopee };
        renderSettings();
        $("#settings-feedback").textContent = "Contatos da loja atualizados.";
      } catch (error) {
        console.error("Falha ao salvar os contatos da loja.", error);
        $("#settings-feedback").textContent = "Não foi possível salvar. Verifique a conexão e as permissões do dono.";
      }
    });
    if (supabase) {
      supabase.auth.onAuthStateChange((event, session) => {
        if (event === "SIGNED_OUT" && !session && state.profile) {
          state.user = null;
          state.profile = null;
          renderStaffSession();
        }
        if (event === "PASSWORD_RECOVERY") {
          state.passwordRecoveryPending = true;
          state.user = null;
          state.profile = null;
          renderStaffSession();
          $("#login-form").hidden = true;
          $("#password-recovery-form").hidden = false;
          const dialog = $("#staff-dialog");
          if (!dialog.open) dialog.showModal();
        }
      });
      try {
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (data.session && !state.passwordRecoveryPending) await loadStaffProfile(data.session.user);
        else await refreshStore();
      } catch (error) {
        console.error("Falha ao inicializar o catálogo ou a sessão.", error);
        showToast("Não foi possível conectar ao catálogo da loja.", true);
      }
    } else {
      renderSettings();
      renderProducts();
    }
    document.addEventListener("click", (event) => {
      const link = event.target.closest("[data-unconfigured]");
      if (link) {
        event.preventDefault();
        showToast("O WhatsApp da loja ainda não está disponível.", true);
      }
      const shopeeLink = event.target.closest("#shopee-link, #contact-shopee");
      if (shopeeLink && !safeImageUrl(state.settings.shopee || "")) {
        event.preventDefault();
        showToast("O link da Shopee ainda não está disponível.", true);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && $("#cart-drawer").classList.contains("open")) closeCart();
    });
  }

  void init();
})();
