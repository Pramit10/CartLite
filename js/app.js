(function () {
  const STORAGE_KEY = "cartlite_cart_v1";
  const FREE_SHIPPING_THRESHOLD = 2000;
  const SHIPPING_FEE = 99;
  const GST_RATE = 0.18;
  const WHATSAPP_NUMBER = "919999999999"; // Replace with demo/business number

  const products = window.CARTLITE_PRODUCTS || [];
  let state = {
    category: "All",
    query: "",
    sort: "featured",
    cart: loadCart()
  };

  // DOM References
  const grid = document.getElementById("productGrid");
  const searchInput = document.getElementById("searchInput");
  const categoryFilters = document.getElementById("categoryFilters");
  const sortSelect = document.getElementById("sortSelect");
  const cartToggleBtn = document.getElementById("cartToggleBtn");
  const closeCartBtn = document.getElementById("closeCartBtn");
  const drawerOverlay = document.getElementById("drawerOverlay");
  const cartDrawer = document.getElementById("cartDrawer");
  const cartBadge = document.getElementById("cartBadge");
  const cartItemsEl = document.getElementById("cartItems");
  const shippingNotice = document.getElementById("shippingNotice");
  const subtotalVal = document.getElementById("subtotalVal");
  const taxVal = document.getElementById("taxVal");
  const shippingVal = document.getElementById("shippingVal");
  const totalVal = document.getElementById("totalVal");
  const clearCartBtn = document.getElementById("clearCartBtn");
  const openCheckoutBtn = document.getElementById("openCheckoutBtn");
  const checkoutModal = document.getElementById("checkoutModal");
  const closeModalBtn = document.getElementById("closeModalBtn");
  const checkoutForm = document.getElementById("checkoutForm");
  const customerName = document.getElementById("customerName");
  const customerNote = document.getElementById("customerNote");
  const orderPreview = document.getElementById("orderPreview");
  const copyOrderBtn = document.getElementById("copyOrderBtn");
  const printOrderBtn = document.getElementById("printOrderBtn");
  const copyStatus = document.getElementById("copyStatus");

  function formatINR(amount) {
    return "₹" + Math.round(amount).toLocaleString("en-IN");
  }

  function loadCart() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cart));
  }

  function getFilteredProducts() {
    const q = state.query.trim().toLowerCase();
    const list = products.filter((item) => {
      const matchesCat = state.category === "All" || item.category === state.category;
      const matchesQuery =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });

    if (state.sort === "price-asc") list.sort((a, b) => a.price - b.price);
    if (state.sort === "price-desc") list.sort((a, b) => b.price - a.price);
    return list;
  }

  function renderProducts() {
    const list = getFilteredProducts();
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state">No products match your search.</div>`;
      return;
    }

    grid.innerHTML = list
      .map(
        (p) => `
        <article class="card">
          <div class="card-visual" aria-hidden="true">${p.icon}</div>
          <div class="card-body">
            <span class="card-cat">${p.category}</span>
            <h3 class="card-title">${p.name}</h3>
            <p class="card-desc">${p.description}</p>
            <div class="card-footer">
              <span class="price">${formatINR(p.price)}</span>
              <button class="btn primary" data-add-id="${p.id}">Add to Cart</button>
            </div>
          </div>
        </article>`
      )
      .join("");
  }

  function calculateTotals() {
    const subtotal = state.cart.reduce((sum, entry) => {
      const prod = products.find((p) => p.id === entry.id);
      return sum + (prod ? prod.price * entry.qty : 0);
    }, 0);
    const tax = subtotal * GST_RATE;
    const shipping = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
    return { subtotal, tax, shipping, total: subtotal + tax + shipping };
  }

  function renderCart() {
    const totalCount = state.cart.reduce((sum, i) => sum + i.qty, 0);
    cartBadge.textContent = String(totalCount);

    const { subtotal, tax, shipping, total } = calculateTotals();
    subtotalVal.textContent = formatINR(subtotal);
    taxVal.textContent = formatINR(tax);
    shippingVal.textContent = shipping === 0 ? "Free" : formatINR(shipping);
    totalVal.textContent = formatINR(total);

    if (subtotal === 0) {
      shippingNotice.textContent = `Free shipping on orders of ${formatINR(FREE_SHIPPING_THRESHOLD)} or more.`;
    } else if (subtotal < FREE_SHIPPING_THRESHOLD) {
      shippingNotice.textContent = `Add ${formatINR(FREE_SHIPPING_THRESHOLD - subtotal)} more for free shipping.`;
    } else {
      shippingNotice.textContent = "Unlocked: Free shipping applied!";
    }

    openCheckoutBtn.disabled = state.cart.length === 0;
    clearCartBtn.disabled = state.cart.length === 0;

    if (!state.cart.length) {
      cartItemsEl.innerHTML = `<div class="empty-state">Your cart is empty.</div>`;
      return;
    }

    cartItemsEl.innerHTML = state.cart
      .map((entry) => {
        const p = products.find((item) => item.id === entry.id);
        if (!p) return "";
        return `
          <div class="cart-item">
            <div>
              <strong>${p.name}</strong>
              <div style="font-size:0.84rem;color:#475569">${formatINR(p.price)} each</div>
            </div>
            <div class="qty-controls">
              <button class="qty-btn" data-qty-id="${p.id}" data-delta="-1" aria-label="Decrease quantity">-</button>
              <span>${entry.qty}</span>
              <button class="qty-btn" data-qty-id="${p.id}" data-delta="1" aria-label="Increase quantity">+</button>
            </div>
          </div>`;
      })
      .join("");
  }

  function addToCart(productId) {
    const existing = state.cart.find((i) => i.id === productId);
    if (existing) existing.qty += 1;
    else state.cart.push({ id: productId, qty: 1 });
    saveCart();
    renderCart();
  }

  function updateQty(productId, delta) {
    const existing = state.cart.find((i) => i.id === productId);
    if (!existing) return;
    existing.qty += delta;
    if (existing.qty <= 0) {
      state.cart = state.cart.filter((i) => i.id !== productId);
    }
    saveCart();
    renderCart();
  }

  let currentOrderId = "";

  function buildOrderText() {
    const { subtotal, tax, shipping, total } = calculateTotals();
    const orderDate = new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
    const name = customerName.value.trim() || "Customer";
    const note = customerNote.value.trim();
    const lines = state.cart.map((entry) => {
      const p = products.find((item) => item.id === entry.id);
      return `- ${p.name} x${entry.qty} = ${formatINR(p.price * entry.qty)}`;
    });

    return [
      `CartLite Order Request`,
      `Order ID: ${currentOrderId}`,
      `Date: ${orderDate}`,
      `Customer: ${name}`,
      note ? `Note: ${note}` : null,
      ``,
      `Items:`,
      ...lines,
      ``,
      `Subtotal: ${formatINR(subtotal)}`,
      `GST (18%): ${formatINR(tax)}`,
      `Shipping: ${shipping === 0 ? "Free" : formatINR(shipping)}`,
      `Grand Total: ${formatINR(total)}`
    ]
      .filter((line) => line !== null)
      .join("\n");
  }

  function toggleDrawer(open) {
    cartDrawer.classList.toggle("open", open);
    drawerOverlay.classList.toggle("hidden", !open);
  }

  function toggleModal(open) {
    checkoutModal.classList.toggle("hidden", !open);
    copyStatus.textContent = "";
    if (open) {
      currentOrderId = "CL-" + Math.floor(1000 + Math.random() * 9000);
      orderPreview.textContent = buildOrderText();
    }
  }

  // Event Listeners
  searchInput.addEventListener("input", (e) => {
    state.query = e.target.value;
    renderProducts();
  });

  categoryFilters.addEventListener("click", (e) => {
    const btn = e.target.closest(".pill");
    if (!btn) return;
    categoryFilters.querySelectorAll(".pill").forEach((el) => el.classList.remove("active"));
    btn.classList.add("active");
    state.category = btn.dataset.category;
    renderProducts();
  });

  sortSelect.addEventListener("change", (e) => {
    state.sort = e.target.value;
    renderProducts();
  });

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-add-id]");
    if (!btn) return;
    addToCart(btn.dataset.addId);
    const original = btn.textContent;
    btn.textContent = "Added ✓";
    btn.disabled = true;
    setTimeout(() => {
      btn.textContent = original;
      btn.disabled = false;
    }, 700);
  });

  cartItemsEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-qty-id]");
    if (!btn) return;
    updateQty(btn.dataset.qtyId, Number(btn.dataset.delta));
  });

  cartToggleBtn.addEventListener("click", () => toggleDrawer(true));
  closeCartBtn.addEventListener("click", () => toggleDrawer(false));
  drawerOverlay.addEventListener("click", () => toggleDrawer(false));

  clearCartBtn.addEventListener("click", () => {
    state.cart = [];
    saveCart();
    renderCart();
  });

  openCheckoutBtn.addEventListener("click", () => {
    toggleDrawer(false);
    toggleModal(true);
  });

  closeModalBtn.addEventListener("click", () => toggleModal(false));
  customerName.addEventListener("input", () => (orderPreview.textContent = buildOrderText()));
  customerNote.addEventListener("input", () => (orderPreview.textContent = buildOrderText()));

  checkoutForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const message = encodeURIComponent(buildOrderText());
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`, "_blank", "noopener");
  });

  copyOrderBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(buildOrderText());
      copyStatus.textContent = "Order summary copied to clipboard.";
    } catch {
      copyStatus.textContent = "Copy failed — select text from the box above.";
    }
  });

  printOrderBtn.addEventListener("click", () => window.print());

  // Initial render
  renderProducts();
  renderCart();
})();