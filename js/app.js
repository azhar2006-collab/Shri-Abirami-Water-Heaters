/**
 * Shri Abirami Enterprises — Global App Runtime
 * Handles navigation drawer, cart persistence, quick view modal, product comparison,
 * global search, region/buyer-mode preferences, and homepage interactive sections.
 */

(function () {
  "use strict";

  const STORAGE_KEYS = {
    CART: "abirami_cart_v1",
    COMPARE: "abirami_compare_v1",
    REGION: "abirami_region_v1",
    MODE: "abirami_buyer_mode_v1"
  };

  const FALLBACK_SVG =
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240"><rect width="320" height="240" fill="#FAF9F7"/><rect x="108" y="42" width="104" height="142" rx="18" fill="#FFFFFF" stroke="#CFC8BC" stroke-width="4"/><circle cx="160" cy="100" r="22" fill="#FDF0EE" stroke="#C93326" stroke-width="4"/><text x="160" y="212" text-anchor="middle" font-family="sans-serif" font-size="14" font-weight="700" fill="#2E130E">Shri Abirami Appliance</text></svg>'
    );

  const state = {
    cart: loadJson(STORAGE_KEYS.CART, []),
    compare: loadJson(STORAGE_KEYS.COMPARE, []),
    region: localStorage.getItem(STORAGE_KEYS.REGION) || "tn",
    buyerMode: localStorage.getItem(STORAGE_KEYS.MODE) || "retail",
    heroSlideIdx: 0,
    qvProduct: null,
    qvVariantIdx: 0,
    qvQty: 1
  };

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(state.cart));
    localStorage.setItem(STORAGE_KEYS.COMPARE, JSON.stringify(state.compare));
    localStorage.setItem(STORAGE_KEYS.REGION, state.region);
    localStorage.setItem(STORAGE_KEYS.MODE, state.buyerMode);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatPrice(num) {
    return "₹" + Number(num || 0).toLocaleString("en-IN");
  }

  function findProductById(id) {
    const base = window.ABIRAMI_PRODUCTS.find((p) => p.id === id);
    if (base) return base;
    const expanded = window.getExpandedCatalogItems ? window.getExpandedCatalogItems() : [];
    return expanded.find((p) => p.id === id) || null;
  }

  function handleImgError(img) {
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = "1";
    img.src = FALLBACK_SVG;
  }

  // Expose safe fallback globally for inline HTML onerror if needed
  window.__abiramiImgFallback = handleImgError;

  /* ========================================================================
     Mount Shared Overlays (Mobile Drawer, Cart, Quick View, Compare, Search)
     ======================================================================== */

  function mountOverlays() {
    const root = document.getElementById("app-overlays");
    if (!root) return;

    root.innerHTML = `
      <div class="drawer-backdrop" id="drawer-backdrop"></div>

      <!-- Mobile Navigation Drawer -->
      <aside class="mobile-drawer" id="mobile-drawer" aria-label="Mobile Navigation">
        <div class="mobile-drawer__head">
          <strong style="font-family: var(--font-display); font-size: 1.15rem; color: var(--bg-espresso);">Abirami<span style="color: var(--brand-primary);">®</span> Menu</strong>
          <button type="button" class="circle-btn" id="close-mobile-menu-btn" aria-label="Close menu">✕</button>
        </div>
        <div class="mobile-drawer__body">
          <a class="mobile-nav-link" href="index.html">Home</a>
          <a class="mobile-nav-link" href="shop.html">All Products (51)</a>
          <a class="mobile-nav-link" href="shop.html?category=instant-water-heater">Hot Star &amp; SUN Geysers</a>
          <a class="mobile-nav-link" href="shop.html?category=switch-mcb-model">1L Instant Running Geysers</a>
          <a class="mobile-nav-link" href="shop.html?category=floating-water-heater-big">Floating Water Heaters</a>
          <a class="mobile-nav-link" href="shop.html?category=bucket-water-heater">20L Bucket Heaters</a>
          <a class="mobile-nav-link" href="shop.html?category=car-washer">WN-5000 Car Washer</a>
          <a class="mobile-nav-link" href="iso.html">ISO 9001:2015 Certificate</a>
          <a class="mobile-nav-link" href="about.html">About Us (Est. 1996)</a>
          <a class="mobile-nav-link" href="contact.html">Contact &amp; B2B Quote</a>
          <a class="mobile-nav-link" href="policies.html">Shipping, Returns &amp; Warranty</a>
        </div>
        <div class="mobile-drawer__foot">
          <a href="https://wa.me/919994450500" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">WhatsApp +91 99944 50500</a>
          <a href="tel:+919843150500" class="btn btn-outline btn-sm">Call +91 98431 50500</a>
        </div>
      </aside>

      <!-- Cart Slide-Over Drawer -->
      <aside class="cart-drawer" id="cart-drawer" aria-label="Shopping Cart">
        <div class="cart-drawer__head">
          <div>
            <h3 style="margin: 0; font-size: 1.15rem;">Your Cart (<span id="cart-drawer-count">0</span>)</h3>
            <div id="cart-buyer-badge" style="font-size: 0.76rem; color: var(--brand-primary); font-weight: 700;"></div>
          </div>
          <button type="button" class="circle-btn" id="close-cart-btn" aria-label="Close cart">✕</button>
        </div>
        <div class="cart-drawer__body" id="cart-drawer-body"></div>
        <div class="cart-drawer__foot" id="cart-drawer-foot"></div>
      </aside>

      <!-- Quick View Modal -->
      <div class="modal-overlay" id="quickview-modal" role="dialog" aria-modal="true" aria-labelledby="qv-title">
        <div class="modal-card">
          <div class="modal-head">
            <span id="qv-category-label" style="font-size: 0.8rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--brand-primary);">Product Details</span>
            <button type="button" class="circle-btn" data-close-modal="quickview-modal" aria-label="Close modal">✕</button>
          </div>
          <div class="modal-body" id="quickview-modal-body"></div>
        </div>
      </div>

      <!-- Compare Modal -->
      <div class="modal-overlay" id="compare-modal" role="dialog" aria-modal="true" aria-labelledby="compare-modal-title">
        <div class="modal-card">
          <div class="modal-head">
            <h3 id="compare-modal-title" style="margin: 0;">Side-by-Side Specification Comparison</h3>
            <div style="display: flex; gap: 0.5rem; align-items: center;">
              <button type="button" class="btn btn-ghost btn-sm" id="clear-compare-btn">Clear All</button>
              <button type="button" class="circle-btn" data-close-modal="compare-modal" aria-label="Close comparison">✕</button>
            </div>
          </div>
          <div class="modal-body" id="compare-modal-body"></div>
        </div>
      </div>

      <!-- Global Search Modal -->
      <div class="modal-overlay" id="search-modal" role="dialog" aria-modal="true" aria-labelledby="search-modal-title">
        <div class="modal-card">
          <div class="modal-head">
            <h3 id="search-modal-title" style="margin: 0;">Search Shri Abirami Catalog</h3>
            <button type="button" class="circle-btn" data-close-modal="search-modal" aria-label="Close search">✕</button>
          </div>
          <div class="modal-body">
            <input type="search" id="global-search-input" class="form-input" placeholder="Search by model, SKU (ABH004), color, 160 Bar, MCB, 3L, Bucket..." autocomplete="off" />
            <div id="global-search-results" style="margin-top: 1rem; display: flex; flex-direction: column; gap: 0.65rem; max-height: 55vh; overflow-y: auto;"></div>
          </div>
        </div>
      </div>

      <!-- Order Inquiry Checkout Modal -->
      <div class="modal-overlay" id="checkout-modal" role="dialog" aria-modal="true" aria-labelledby="checkout-modal-title">
        <div class="modal-card modal-card--sm">
          <div class="modal-head">
            <h3 id="checkout-modal-title" style="margin: 0;">Complete Order / Dispatch Request</h3>
            <button type="button" class="circle-btn" data-close-modal="checkout-modal" aria-label="Close checkout">✕</button>
          </div>
          <div class="modal-body" id="checkout-modal-body"></div>
        </div>
      </div>

      <!-- Sticky Compare Tray -->
      <div class="compare-tray" id="compare-tray">
        <div style="font-size: 0.86rem; font-weight: 600;">
          <span id="compare-tray-text">0 products selected to compare</span>
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <button type="button" class="btn btn-outline-light btn-sm" id="tray-clear-compare">Clear</button>
          <button type="button" class="btn btn-primary btn-sm" id="tray-open-compare">Compare Now</button>
        </div>
      </div>

      <!-- Floating WhatsApp Assist -->
      <a class="whatsapp-float" href="https://wa.me/919994450500?text=Hello%20Shri%20Abirami%20Enterprises%2C%20I%20would%20like%20assistance%20with%20your%20products." target="_blank" rel="noopener" aria-label="Chat on WhatsApp">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <span class="whatsapp-float__text">WhatsApp Order / Support</span>
      </a>

      <!-- Toast Stack -->
      <div class="toast-stack" id="toast-stack" aria-live="polite"></div>
    `;
  }

  function showToast(message) {
    const stack = document.getElementById("toast-stack");
    if (!stack) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    stack.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(16px)";
      toast.style.transition = "all 0.2s ease";
      setTimeout(() => toast.remove(), 220);
    }, 2600);
  }

  /* ========================================================================
     Region & Buyer Mode Synchronization
     ======================================================================== */

  function syncGlobalControls() {
    const regionSelect = document.getElementById("global-region-select");
    const modeBtn = document.getElementById("global-buyer-mode-btn");
    const modeLabel = document.getElementById("global-buyer-mode-label");
    const heroRegionNote = document.getElementById("hero-stage-region-note");

    if (regionSelect) {
      regionSelect.value = state.region;
    }

    if (modeBtn && modeLabel) {
      const isB2B = state.buyerMode === "b2b";
      modeBtn.classList.toggle("is-b2b", isB2B);
      modeLabel.textContent = isB2B ? "B2B / Reseller Mode" : "Retail Buyer";
    }

    if (heroRegionNote && window.ABIRAMI_SITE) {
      const rInfo = window.ABIRAMI_SITE.shippingRates[state.region] || window.ABIRAMI_SITE.shippingRates.tn;
      heroRegionNote.textContent = `${rInfo.label}: ${rInfo.days} (${rInfo.carrier})`;
    }
  }

  /* ========================================================================
     Drawer & Modal Open / Close Helpers
     ======================================================================== */

  function openDrawer(drawerId) {
    closeAllOverlays(false);
    document.getElementById("drawer-backdrop")?.classList.add("is-open");
    document.getElementById(drawerId)?.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function openModal(modalId) {
    closeAllOverlays(false);
    document.getElementById(modalId)?.classList.add("is-open");
    document.body.style.overflow = "hidden";
  }

  function closeAllOverlays(restoreScroll = true) {
    document.getElementById("drawer-backdrop")?.classList.remove("is-open");
    document.getElementById("mobile-drawer")?.classList.remove("is-open");
    document.getElementById("cart-drawer")?.classList.remove("is-open");
    document.getElementById("shop-sidebar")?.classList.remove("is-mobile-open");
    document.querySelectorAll(".modal-overlay").forEach((m) => m.classList.remove("is-open"));
    if (restoreScroll) {
      document.body.style.overflow = "";
    }
  }

  /* ========================================================================
     Cart Logic & Rendering
     ======================================================================== */

  function addProductToCart(productId, variantIdx = 0, qty = 1) {
    const product = findProductById(productId);
    if (!product) return;
    const variant = product.variants[variantIdx] || product.variants[0];
    const cartKey = `${product.parentId || product.id}__${variant.id}`;

    const existing = state.cart.find((item) => item.key === cartKey);
    if (existing) {
      existing.qty += qty;
    } else {
      state.cart.push({
        key: cartKey,
        productId: product.parentId || product.id,
        variantId: variant.id,
        name: product.shortName || product.name,
        fullName: product.name,
        color: variant.color,
        model: variant.model,
        sku: variant.sku,
        price: variant.price,
        image: variant.image,
        qty: qty
      });
    }

    saveState();
    renderCart();
    updateHeaderBadges();
    showToast(`Added ${product.shortName || product.name} (${variant.color}) to cart`);
  }

  function updateCartQty(key, delta) {
    const idx = state.cart.findIndex((i) => i.key === key);
    if (idx === -1) return;
    state.cart[idx].qty += delta;
    if (state.cart[idx].qty <= 0) {
      state.cart.splice(idx, 1);
    }
    saveState();
    renderCart();
    updateHeaderBadges();
  }

  function removeCartItem(key) {
    state.cart = state.cart.filter((i) => i.key !== key);
    saveState();
    renderCart();
    updateHeaderBadges();
  }

  function getCartTotals() {
    const totalQty = state.cart.reduce((sum, i) => sum + i.qty, 0);
    const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
    return { totalQty, subtotal };
  }

  function buildWhatsAppOrderText(customerInfo = null) {
    const regionObj = window.ABIRAMI_SITE.shippingRates[state.region] || window.ABIRAMI_SITE.shippingRates.tn;
    const { subtotal, totalQty } = getCartTotals();
    const lines = [
      `Hello Shri Abirami Enterprises,`,
      `I would like to place an order / request dispatch details:`,
      ``,
      `*Buyer Mode:* ${state.buyerMode === "b2b" ? "B2B / Reseller Bulk" : "Retail Customer"}`,
      `*Delivery Region:* ${regionObj.label} (${regionObj.days})`,
      ``
    ];

    state.cart.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.fullName} — ${item.model} (${item.color}) [SKU: ${item.sku}] × ${item.qty} = ${formatPrice(item.price * item.qty)}`);
    });

    lines.push(``);
    lines.push(`*Total Units:* ${totalQty}`);
    lines.push(`*Product Subtotal:* ${formatPrice(subtotal)}`);

    if (customerInfo) {
      lines.push(``);
      lines.push(`*Customer Name:* ${customerInfo.name}`);
      lines.push(`*Phone:* ${customerInfo.phone}`);
      lines.push(`*Address:* ${customerInfo.address}`);
      if (customerInfo.gstin) lines.push(`*GSTIN:* ${customerInfo.gstin}`);
    }

    return encodeURIComponent(lines.join("\n"));
  }

  function renderCart() {
    const body = document.getElementById("cart-drawer-body");
    const foot = document.getElementById("cart-drawer-foot");
    const countEl = document.getElementById("cart-drawer-count");
    const buyerBadge = document.getElementById("cart-buyer-badge");
    if (!body || !foot) return;

    const { totalQty, subtotal } = getCartTotals();
    if (countEl) countEl.textContent = String(totalQty);
    if (buyerBadge) {
      const rInfo = window.ABIRAMI_SITE.shippingRates[state.region] || window.ABIRAMI_SITE.shippingRates.tn;
      buyerBadge.textContent = `${state.buyerMode === "b2b" ? "B2B Bulk Inquiry Mode" : "Retail Order"} • ${rInfo.label}`;
    }

    if (state.cart.length === 0) {
      body.innerHTML = `
        <div style="text-align: center; padding: 3rem 1rem; color: var(--text-muted);">
          <p style="font-weight: 600; color: var(--text-main); margin-bottom: 0.4rem;">Your cart is empty</p>
          <p style="font-size: 0.88rem; margin-bottom: 1.25rem;">Browse our water heaters, floating heaters, 20L buckets, or WN-5000 car washer to add items.</p>
          <a href="shop.html" class="btn btn-primary btn-sm">Browse Catalog</a>
        </div>
      `;
      foot.innerHTML = "";
      return;
    }

    body.innerHTML = state.cart
      .map(
        (item) => `
      <div class="cart-item">
        <img class="cart-item__img" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" onerror="window.__abiramiImgFallback(this)" />
        <div class="cart-item__info">
          <div class="cart-item__title">${escapeHtml(item.name)}</div>
          <div class="cart-item__meta">${escapeHtml(item.model)} • ${escapeHtml(item.color)} • SKU: ${escapeHtml(item.sku)}</div>
          <div class="cart-item__bottom">
            <div class="qty-stepper">
              <button type="button" data-cart-dec="${escapeHtml(item.key)}" aria-label="Decrease quantity">−</button>
              <span>${item.qty}</span>
              <button type="button" data-cart-inc="${escapeHtml(item.key)}" aria-label="Increase quantity">+</button>
            </div>
            <div style="display: flex; align-items: center; gap: 0.65rem;">
              <strong style="font-family: var(--font-display); font-size: 0.96rem;">${formatPrice(item.price * item.qty)}</strong>
              <button type="button" data-cart-del="${escapeHtml(item.key)}" style="border: none; background: transparent; color: var(--text-muted); font-size: 0.85rem;" aria-label="Remove item">✕</button>
            </div>
          </div>
        </div>
      </div>
    `
      )
      .join("");

    const rInfo = window.ABIRAMI_SITE.shippingRates[state.region] || window.ABIRAMI_SITE.shippingRates.tn;
    const waUrl = `https://wa.me/${window.ABIRAMI_SITE.contact.whatsappNumber}?text=${buildWhatsAppOrderText()}`;

    foot.innerHTML = `
      <div style="display: flex; justify-content: space-between; font-size: 0.84rem; color: var(--text-secondary);">
        <span>Delivery Estimate (${escapeHtml(rInfo.label)}):</span>
        <strong>${escapeHtml(rInfo.days)}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; align-items: baseline;">
        <span style="font-weight: 600;">Product Subtotal:</span>
        <strong style="font-family: var(--font-display); font-size: 1.35rem; color: var(--brand-primary);">${formatPrice(subtotal)}</strong>
      </div>
      <div style="font-size: 0.76rem; color: var(--text-muted);">
        Dispatch via ${escapeHtml(rInfo.carrier)}. Confirm courier/freight rate directly on WhatsApp or via order form.
      </div>
      <div style="display: grid; grid-template-columns: 1fr; gap: 0.5rem;">
        <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-whatsapp">Order via WhatsApp (${totalQty} items)</a>
        <button type="button" id="open-checkout-modal-btn" class="btn btn-primary">Submit Order / B2B Request</button>
      </div>
    `;
  }

  function updateHeaderBadges() {
    const { totalQty } = getCartTotals();
    const cartBadge = document.getElementById("header-cart-count");
    const cmpBadge = document.getElementById("header-compare-count");
    const cmpTray = document.getElementById("compare-tray");
    const cmpText = document.getElementById("compare-tray-text");

    if (cartBadge) cartBadge.textContent = String(totalQty);
    if (cmpBadge) cmpBadge.textContent = String(state.compare.length);

    if (cmpTray && cmpText) {
      cmpTray.classList.toggle("is-visible", state.compare.length > 0);
      cmpText.textContent = `${state.compare.length} of 3 products selected to compare`;
    }
  }

  /* ========================================================================
     Product Card Component (Shared between Home & Shop)
     ======================================================================== */

  function renderProductCard(product) {
    const card = document.createElement("article");
    card.className = "product-card";
    card.dataset.productId = product.id;

    let activeIdx = 0;
    const defaultVariant = product.displayVariant || product.variants[0];
    if (defaultVariant) {
      const found = product.variants.findIndex((v) => v.id === defaultVariant.id);
      if (found >= 0) activeIdx = found;
    }

    const baseId = product.parentId || product.id;
    const isCompared = state.compare.includes(baseId);
    const activeVariant = product.variants[activeIdx] || product.variants[0];

    // Unique colors & models for interactive controls on grouped cards
    const uniqueColors = [];
    const seenColor = new Set();
    product.variants.forEach((v, idx) => {
      if (!seenColor.has(v.color)) {
        seenColor.add(v.color);
        uniqueColors.push({ color: v.color, idx });
      }
    });

    const uniqueModels = [];
    const seenModel = new Set();
    product.variants.forEach((v) => {
      if (!seenModel.has(v.model)) {
        seenModel.add(v.model);
        uniqueModels.push(v.model);
      }
    });

    const swatchesHtml =
      uniqueColors.length > 1
        ? `<div class="swatch-row">
            ${uniqueColors
              .map(({ color, idx }) => {
                const hex = window.ABIRAMI_COLOR_HEX[color] || "#888888";
                const activeClass = activeVariant.color === color ? "is-active" : "";
                return `<button type="button" class="swatch-btn ${activeClass}" data-swatch-color="${escapeHtml(color)}" data-swatch-idx="${idx}" style="background-color: ${hex};" title="${escapeHtml(color)}" aria-label="Select ${escapeHtml(color)} finish"></button>`;
              })
              .join("")}
            <span class="swatch-label" data-card-color-label>${escapeHtml(activeVariant.color)}</span>
          </div>`
        : `<div style="font-size: 0.78rem; color: var(--text-muted);">Finish: <strong>${escapeHtml(activeVariant.color)}</strong></div>`;

    const modelHtml =
      uniqueModels.length > 1
        ? `<div class="model-mini-row">
            ${uniqueModels
              .map(
                (m) =>
                  `<button type="button" class="model-mini-btn ${activeVariant.model === m ? "is-active" : ""}" data-card-model="${escapeHtml(m)}">${escapeHtml(m)}</button>`
              )
              .join("")}
          </div>`
        : "";

    card.innerHTML = `
      <div class="product-card__media">
        ${product.badge ? `<span class="product-card__badge">${escapeHtml(product.badge)}</span>` : ""}
        <button type="button" class="product-card__compare-btn ${isCompared ? "is-selected" : ""}" data-toggle-compare="${escapeHtml(baseId)}" aria-label="Toggle compare">
          ${isCompared ? "✓ Comparing" : "+ Compare"}
        </button>
        <img data-card-img data-open-qv src="${escapeHtml(activeVariant.image)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="window.__abiramiImgFallback(this)" />
      </div>
      <div class="product-card__body">
        <div class="product-card__meta">
          <span>${escapeHtml(product.subCategory || product.categoryLabel)}</span>
          <span class="product-card__sku" data-card-sku>${escapeHtml(activeVariant.sku)}</span>
        </div>
        <h3 class="product-card__title" data-open-qv>${escapeHtml(product.name)}</h3>
        <div class="product-card__specs">
          <span class="spec-chip">${escapeHtml(product.power)}</span>
          <span class="spec-chip">${escapeHtml(product.capacity)}</span>
          <span class="spec-chip">${escapeHtml(product.safetyLevel)}</span>
        </div>
        ${modelHtml}
        ${swatchesHtml}
        <div class="product-card__foot">
          <div class="product-card__price-wrap">
            <span class="product-card__price" data-card-price>${formatPrice(activeVariant.price)}</span>
            <span class="product-card__tax-note">${state.buyerMode === "b2b" ? "B2B bulk pricing eligible" : "Incl. warranty card"}</span>
          </div>
          <div class="product-card__actions">
            <button type="button" class="btn btn-outline btn-sm" data-open-qv>View</button>
            <button type="button" class="btn btn-primary btn-sm" data-card-add>Add</button>
          </div>
        </div>
      </div>
    `;

    let selectedColor = activeVariant.color;
    let selectedModel = activeVariant.model;

    function syncCardVariant() {
      let matchIdx = product.variants.findIndex(
        (v) => v.color === selectedColor && v.model === selectedModel
      );
      if (matchIdx === -1) {
        matchIdx = product.variants.findIndex((v) => v.color === selectedColor);
      }
      if (matchIdx === -1) matchIdx = 0;
      activeIdx = matchIdx;
      const v = product.variants[activeIdx];
      selectedColor = v.color;
      selectedModel = v.model;

      const imgEl = card.querySelector("[data-card-img]");
      const skuEl = card.querySelector("[data-card-sku]");
      const priceEl = card.querySelector("[data-card-price]");
      const colorLbl = card.querySelector("[data-card-color-label]");

      if (imgEl) {
        delete imgEl.dataset.fallbackApplied;
        imgEl.src = v.image;
      }
      if (skuEl) skuEl.textContent = v.sku;
      if (priceEl) priceEl.textContent = formatPrice(v.price);
      if (colorLbl) colorLbl.textContent = v.color;

      card.querySelectorAll("[data-swatch-color]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.swatchColor === selectedColor);
      });
      card.querySelectorAll("[data-card-model]").forEach((b) => {
        b.classList.toggle("is-active", b.dataset.cardModel === selectedModel);
      });
    }

    card.querySelectorAll("[data-swatch-color]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectedColor = btn.dataset.swatchColor;
        syncCardVariant();
      });
    });

    card.querySelectorAll("[data-card-model]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        selectedModel = btn.dataset.cardModel;
        syncCardVariant();
      });
    });

    card.querySelectorAll("[data-open-qv]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("[data-toggle-compare]")) return;
        openQuickView(product.id, activeIdx);
      });
    });

    card.querySelector("[data-card-add]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      addProductToCart(product.id, activeIdx, 1);
    });

    card.querySelector("[data-toggle-compare]")?.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleCompare(baseId);
    });

    return card;
  }

  /* ========================================================================
     Quick View Modal
     ======================================================================== */

  function openQuickView(productId, initialVariantIdx = 0) {
    const product = findProductById(productId);
    if (!product) return;

    state.qvProduct = product;
    state.qvVariantIdx = initialVariantIdx;
    state.qvQty = 1;

    renderQuickViewBody();
    openModal("quickview-modal");
  }

  function renderQuickViewBody() {
    const product = state.qvProduct;
    const body = document.getElementById("quickview-modal-body");
    const catLabel = document.getElementById("qv-category-label");
    if (!product || !body) return;

    const variant = product.variants[state.qvVariantIdx] || product.variants[0];
    if (catLabel) catLabel.textContent = product.categoryLabel;

    // Collect unique gallery URLs starting with active variant image
    const gallerySet = new Set([variant.image, ...(product.gallery || []), ...product.variants.map((v) => v.image)]);
    const gallery = Array.from(gallerySet).filter(Boolean);

    const uniqueColors = [];
    const seenC = new Set();
    product.variants.forEach((v) => {
      if (!seenC.has(v.color)) {
        seenC.add(v.color);
        uniqueColors.push(v.color);
      }
    });

    const uniqueModels = [];
    const seenM = new Set();
    product.variants.forEach((v) => {
      if (!seenM.has(v.model)) {
        seenM.add(v.model);
        uniqueModels.push(v.model);
      }
    });

    const specsRows = Object.entries(product.specs || {})
      .map(
        ([k, v]) => `
        <div class="spec-kv-row">
          <dt>${escapeHtml(k)}</dt>
          <dd>${escapeHtml(v)}</dd>
        </div>`
      )
      .join("");

    const boxList = (product.boxContents || [])
      .map((item) => `<li style="font-size: 0.85rem; color: var(--text-secondary);">✓ ${escapeHtml(item)}</li>`)
      .join("");

    const waText = encodeURIComponent(
      `Hello Shri Abirami Enterprises, I want to order:\n*Product:* ${product.name}\n*Variant:* ${variant.model} (${variant.color})\n*SKU:* ${variant.sku}\n*Qty:* ${state.qvQty}\n*Price:* ${formatPrice(variant.price * state.qvQty)}`
    );

    body.innerHTML = `
      <div class="quickview-grid">
        <div>
          <div class="qv-stage">
            <img id="qv-main-img" src="${escapeHtml(variant.image)}" alt="${escapeHtml(product.name)}" onerror="window.__abiramiImgFallback(this)" />
          </div>
          <div class="qv-thumbs">
            ${gallery
              .slice(0, 6)
              .map(
                (src, i) => `
              <button type="button" class="qv-thumb ${src === variant.image && i === 0 ? "is-active" : ""}" data-qv-thumb="${escapeHtml(src)}">
                <img src="${escapeHtml(src)}" alt="Preview" onerror="window.__abiramiImgFallback(this)" />
              </button>`
              )
              .join("")}
          </div>
          ${
            boxList
              ? `<div style="margin-top: 1.1rem; background: var(--bg-page); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0.85rem;">
                  <div style="font-size: 0.78rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 0.4rem;">What's in the Box</div>
                  <ul style="display: flex; flex-direction: column; gap: 0.25rem;">${boxList}</ul>
                </div>`
              : ""
          }
        </div>

        <div style="display: flex; flex-direction: column; gap: 0.8rem;">
          <div style="font-size: 0.78rem; font-weight: 700; color: var(--text-muted);">SKU: ${escapeHtml(variant.sku)} • ${escapeHtml(product.series)}</div>
          <h2 id="qv-title" style="font-size: 1.4rem; margin: 0;">${escapeHtml(product.name)}</h2>
          <div style="display: flex; align-items: baseline; gap: 0.75rem;">
            <span style="font-family: var(--font-display); font-size: 1.65rem; font-weight: 800; color: var(--brand-primary);">${formatPrice(variant.price)}</span>
            <span style="font-size: 0.82rem; color: var(--success); font-weight: 600;">In Stock • Coimbatore Dispatch</span>
          </div>
          <p style="font-size: 0.92rem; color: var(--text-secondary); margin: 0;">${escapeHtml(product.description)}</p>

          ${
            uniqueModels.length > 1
              ? `<div>
                  <div style="font-size: 0.8rem; font-weight: 700; margin-bottom: 0.35rem;">Safety Model: <span style="color: var(--brand-primary);">${escapeHtml(variant.model)}</span></div>
                  <div class="model-mini-row">
                    ${uniqueModels
                      .map(
                        (m) =>
                          `<button type="button" class="model-mini-btn ${variant.model === m ? "is-active" : ""}" data-qv-model="${escapeHtml(m)}">${escapeHtml(m)}</button>`
                      )
                      .join("")}
                  </div>
                </div>`
              : ""
          }

          ${
            uniqueColors.length > 1
              ? `<div>
                  <div style="font-size: 0.8rem; font-weight: 700; margin-bottom: 0.35rem;">Finish / Color: <span style="color: var(--brand-primary);">${escapeHtml(variant.color)}</span></div>
                  <div class="swatch-row">
                    ${uniqueColors
                      .map((c) => {
                        const hex = window.ABIRAMI_COLOR_HEX[c] || "#888";
                        return `<button type="button" class="swatch-btn ${variant.color === c ? "is-active" : ""}" data-qv-color="${escapeHtml(c)}" style="background-color: ${hex};" title="${escapeHtml(c)}"></button>`;
                      })
                      .join("")}
                  </div>
                </div>`
              : ""
          }

          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 0.65rem; padding-top: 0.35rem;">
            <div class="qty-stepper" style="height: 42px;">
              <button type="button" id="qv-qty-dec" style="height: 40px; width: 34px;">−</button>
              <span id="qv-qty-val">${state.qvQty}</span>
              <button type="button" id="qv-qty-inc" style="height: 40px; width: 34px;">+</button>
            </div>
            <button type="button" id="qv-add-btn" class="btn btn-primary" style="flex: 1;">Add to Cart — ${formatPrice(variant.price * state.qvQty)}</button>
            <a href="https://wa.me/${window.ABIRAMI_SITE.contact.whatsappNumber}?text=${waText}" target="_blank" rel="noopener" class="btn btn-whatsapp">WhatsApp Order</a>
          </div>

          <dl class="spec-kv-list">${specsRows}</dl>
        </div>
      </div>
    `;

    body.querySelectorAll("[data-qv-thumb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mainImg = document.getElementById("qv-main-img");
        if (mainImg) {
          delete mainImg.dataset.fallbackApplied;
          mainImg.src = btn.dataset.qvThumb;
        }
        body.querySelectorAll(".qv-thumb").forEach((t) => t.classList.remove("is-active"));
        btn.classList.add("is-active");
      });
    });

    body.querySelectorAll("[data-qv-color]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetColor = btn.dataset.qvColor;
        const currentModel = variant.model;
        let idx = product.variants.findIndex((v) => v.color === targetColor && v.model === currentModel);
        if (idx === -1) idx = product.variants.findIndex((v) => v.color === targetColor);
        if (idx >= 0) {
          state.qvVariantIdx = idx;
          renderQuickViewBody();
        }
      });
    });

    body.querySelectorAll("[data-qv-model]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetModel = btn.dataset.qvModel;
        const currentColor = variant.color;
        let idx = product.variants.findIndex((v) => v.model === targetModel && v.color === currentColor);
        if (idx === -1) idx = product.variants.findIndex((v) => v.model === targetModel);
        if (idx >= 0) {
          state.qvVariantIdx = idx;
          renderQuickViewBody();
        }
      });
    });

    document.getElementById("qv-qty-dec")?.addEventListener("click", () => {
      state.qvQty = Math.max(1, state.qvQty - 1);
      renderQuickViewBody();
    });

    document.getElementById("qv-qty-inc")?.addEventListener("click", () => {
      state.qvQty += 1;
      renderQuickViewBody();
    });

    document.getElementById("qv-add-btn")?.addEventListener("click", () => {
      addProductToCart(product.id, state.qvVariantIdx, state.qvQty);
      closeAllOverlays();
      openDrawer("cart-drawer");
    });
  }

  /* ========================================================================
     Comparison Logic & Modal
     ======================================================================== */

  function toggleCompare(baseProductId) {
    const idx = state.compare.indexOf(baseProductId);
    if (idx >= 0) {
      state.compare.splice(idx, 1);
      showToast("Removed from comparison");
    } else {
      if (state.compare.length >= 3) {
        showToast("Compare up to 3 appliances at once. Clear one to add another.");
        return;
      }
      state.compare.push(baseProductId);
      showToast("Added to comparison tray");
    }
    saveState();
    updateHeaderBadges();
    document.querySelectorAll(`[data-toggle-compare="${baseProductId}"]`).forEach((btn) => {
      const active = state.compare.includes(baseProductId);
      btn.classList.toggle("is-selected", active);
      btn.textContent = active ? "✓ Comparing" : "+ Compare";
    });
  }

  function renderCompareModal() {
    const body = document.getElementById("compare-modal-body");
    if (!body) return;

    if (state.compare.length === 0) {
      body.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem;">
          <p style="color: var(--text-secondary); margin-bottom: 1rem;">Click <strong>+ Compare</strong> on any 2 or 3 products to compare power, plug type, safety architecture, and price side by side.</p>
          <a href="shop.html" class="btn btn-primary btn-sm">Browse Catalog</a>
        </div>
      `;
      return;
    }

    const items = state.compare.map((id) => window.ABIRAMI_PRODUCTS.find((p) => p.id === id)).filter(Boolean);
    const rows = [
      { label: "Starting Price", fn: (p) => `<strong>${formatPrice(p.price)}</strong>` },
      { label: "Category", fn: (p) => escapeHtml(p.categoryLabel) },
      { label: "Power Rating", fn: (p) => escapeHtml(p.power) },
      { label: "Capacity / Flow", fn: (p) => escapeHtml(p.capacity) },
      { label: "Voltage / Pressure", fn: (p) => `${escapeHtml(p.voltage)} • ${escapeHtml(p.pressure)}` },
      { label: "Plug / Wiring", fn: (p) => escapeHtml(p.plugType) },
      { label: "Safety Architecture", fn: (p) => escapeHtml(p.safetyLevel) },
      { label: "Colors / Options", fn: (p) => `${p.variants.length} configuration(s)` }
    ];

    body.innerHTML = `
      <div class="table-scroll">
        <table class="compare-table" style="min-width: 600px;">
          <thead>
            <tr>
              <th>Specification</th>
              ${items
                .map(
                  (p) => `
                <th>
                  <div style="display: flex; align-items: center; gap: 0.5rem;">
                    <img src="${escapeHtml(p.variants[0].image)}" alt="" style="width: 38px; height: 38px; object-fit: contain; background: #FFF; border-radius: 6px; padding: 2px;" onerror="window.__abiramiImgFallback(this)" />
                    <span>${escapeHtml(p.shortName)}</span>
                  </div>
                </th>`
                )
                .join("")}
            </tr>
          </thead>
          <tbody>
            ${rows
              .map(
                (r) => `
              <tr>
                <td><strong>${r.label}</strong></td>
                ${items.map((p) => `<td>${r.fn(p)}</td>`).join("")}
              </tr>`
              )
              .join("")}
            <tr>
              <td><strong>Actions</strong></td>
              ${items
                .map(
                  (p) => `
                <td>
                  <div style="display: flex; gap: 0.4rem;">
                    <button type="button" class="btn btn-primary btn-sm" onclick="window.AbiramiApp.addProductToCart('${escapeHtml(p.id)}', 0)">Add</button>
                    <button type="button" class="btn btn-outline btn-sm" onclick="window.AbiramiApp.openQuickView('${escapeHtml(p.id)}')">Specs</button>
                  </div>
                </td>`
                )
                .join("")}
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  /* ========================================================================
     Global Search Modal & Checkout Modal
     ======================================================================== */

  function renderSearchResults(query) {
    const container = document.getElementById("global-search-results");
    if (!container) return;
    const q = query.trim().toLowerCase();

    const pool = window.ABIRAMI_PRODUCTS;
    const matches = q
      ? pool.filter((p) => {
          const blob = [p.name, p.sku, p.categoryLabel, p.power, p.capacity, p.safetyLevel, ...p.variants.map((v) => `${v.color} ${v.model} ${v.sku}`)].join(" ").toLowerCase();
          return blob.includes(q);
        })
      : pool.slice(0, 6);

    if (matches.length === 0) {
      container.innerHTML = `<div style="padding: 1.5rem; text-align: center; color: var(--text-muted);">No matching products found for "${escapeHtml(query)}". Try "3L", "MCB", "Floating", "Bucket", or "Car Washer".</div>`;
      return;
    }

    container.innerHTML = matches
      .map(
        (p) => `
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.85rem; padding: 0.65rem 0.85rem; border: 1px solid var(--border); border-radius: var(--radius-sm); background: var(--bg-page);">
        <div style="display: flex; align-items: center; gap: 0.8rem; min-width: 0;">
          <img src="${escapeHtml(p.variants[0].image)}" alt="" style="width: 52px; height: 52px; object-fit: contain; background: #FFF; border-radius: 6px; padding: 3px; border: 1px solid var(--border); flex-shrink: 0;" onerror="window.__abiramiImgFallback(this)" />
          <div style="min-width: 0;">
            <div style="font-weight: 700; font-size: 0.92rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(p.name)}</div>
            <div style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(p.power)} • ${escapeHtml(p.capacity)} • ${p.variants.length} variant(s)</div>
          </div>
        </div>
        <div style="display: flex; align-items: center; gap: 0.5rem; flex-shrink: 0;">
          <strong style="color: var(--brand-primary);">${formatPrice(p.price)}</strong>
          <button type="button" class="btn btn-outline btn-sm" onclick="window.AbiramiApp.openQuickView('${escapeHtml(p.id)}')">View</button>
        </div>
      </div>`
      )
      .join("");
  }

  function openCheckoutModal() {
    const body = document.getElementById("checkout-modal-body");
    if (!body) return;
    const { totalQty, subtotal } = getCartTotals();
    const rInfo = window.ABIRAMI_SITE.shippingRates[state.region] || window.ABIRAMI_SITE.shippingRates.tn;

    body.innerHTML = `
      <form id="checkout-inquiry-form" style="display: flex; flex-direction: column; gap: 0.85rem;">
        <div style="background: var(--bg-page); border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0.85rem; font-size: 0.86rem;">
          <strong>Order Summary:</strong> ${totalQty} item(s) • Subtotal <strong>${formatPrice(subtotal)}</strong><br />
          <span style="color: var(--text-secondary);">Delivery Region: ${escapeHtml(rInfo.label)} (${escapeHtml(rInfo.days)})</span>
        </div>
        <div>
          <label style="display: block; font-size: 0.82rem; font-weight: 600; margin-bottom: 0.25rem;">Full Name *</label>
          <input id="chk-name" type="text" class="form-input" required placeholder="Customer or business name" />
        </div>
        <div>
          <label style="display: block; font-size: 0.82rem; font-weight: 600; margin-bottom: 0.25rem;">Phone / WhatsApp Number *</label>
          <input id="chk-phone" type="tel" class="form-input" required placeholder="+91 98..." />
        </div>
        <div>
          <label style="display: block; font-size: 0.82rem; font-weight: 600; margin-bottom: 0.25rem;">Delivery Address &amp; Pincode *</label>
          <textarea id="chk-addr" rows="2" class="form-textarea" required placeholder="Door No, Street, City, State, Pincode"></textarea>
        </div>
        <div>
          <label style="display: block; font-size: 0.82rem; font-weight: 600; margin-bottom: 0.25rem;">GSTIN (Optional for B2B Tax Invoice)</label>
          <input id="chk-gst" type="text" class="form-input" placeholder="e.g. 33XXXXX0000X1Z5" />
        </div>
        <button type="submit" class="btn btn-whatsapp">Confirm &amp; Send Order on WhatsApp</button>
        <div id="chk-success-msg" style="display: none; background: var(--success-bg); color: var(--success); padding: 0.75rem; border-radius: var(--radius-sm); font-size: 0.85rem; font-weight: 600;"></div>
      </form>
    `;

    openModal("checkout-modal");

    document.getElementById("checkout-inquiry-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const info = {
        name: document.getElementById("chk-name").value.trim(),
        phone: document.getElementById("chk-phone").value.trim(),
        address: document.getElementById("chk-addr").value.trim(),
        gstin: document.getElementById("chk-gst").value.trim()
      };
      const url = `https://wa.me/${window.ABIRAMI_SITE.contact.whatsappNumber}?text=${buildWhatsAppOrderText(info)}`;
      window.open(url, "_blank", "noopener");
      const msgBox = document.getElementById("chk-success-msg");
      if (msgBox) {
        msgBox.style.display = "block";
        msgBox.textContent = "WhatsApp order summary generated! Our Coimbatore dispatch team will confirm courier/freight charges shortly.";
      }
    });
  }

  /* ========================================================================
     Homepage Hero Carousel & Tabbed Product Grid
     ======================================================================== */

  function initHomePage() {
    if (document.body.dataset.page !== "home") return;

    const spotlightIds = ["hot-star-3l", "switch-mcb-model", "bucket-20l", "car-washer-wn5000"];
    const spotlightProducts = spotlightIds.map((id) => findProductById(id)).filter(Boolean);

    const imgEl = document.getElementById("hero-stage-img");
    const titleEl = document.getElementById("hero-stage-title");
    const tagEl = document.getElementById("hero-stage-tag");
    const specsEl = document.getElementById("hero-stage-specs");
    const priceEl = document.getElementById("hero-stage-price");
    const dotsEl = document.getElementById("hero-stage-dots");

    function renderHeroSlide() {
      const p = spotlightProducts[state.heroSlideIdx];
      if (!p || !imgEl) return;
      const v = p.variants[0];
      delete imgEl.dataset.fallbackApplied;
      imgEl.src = v.image;
      imgEl.alt = p.name;
      if (titleEl) titleEl.textContent = p.name;
      if (tagEl) tagEl.textContent = p.badge || p.categoryLabel;
      if (priceEl) priceEl.textContent = formatPrice(v.price);
      if (specsEl) {
        specsEl.innerHTML = [p.capacity, p.power, p.safetyLevel]
          .map((s) => `<span class="spec-chip">${escapeHtml(s)}</span>`)
          .join("");
      }
      if (dotsEl) {
        dotsEl.innerHTML = spotlightProducts
          .map(
            (_, i) =>
              `<button type="button" class="stage-dot ${i === state.heroSlideIdx ? "is-active" : ""}" data-hero-dot="${i}" aria-label="Slide ${i + 1}"></button>`
          )
          .join("");
        dotsEl.querySelectorAll("[data-hero-dot]").forEach((dot) => {
          dot.addEventListener("click", () => {
            state.heroSlideIdx = Number(dot.dataset.heroDot);
            renderHeroSlide();
          });
        });
      }
    }

    if (spotlightProducts.length) {
      renderHeroSlide();
      document.getElementById("hero-prev-btn")?.addEventListener("click", () => {
        state.heroSlideIdx = (state.heroSlideIdx - 1 + spotlightProducts.length) % spotlightProducts.length;
        renderHeroSlide();
      });
      document.getElementById("hero-next-btn")?.addEventListener("click", () => {
        state.heroSlideIdx = (state.heroSlideIdx + 1) % spotlightProducts.length;
        renderHeroSlide();
      });
      document.getElementById("hero-qv-btn")?.addEventListener("click", () => {
        openQuickView(spotlightProducts[state.heroSlideIdx].id, 0);
      });
      document.getElementById("hero-stage-media")?.addEventListener("click", () => {
        openQuickView(spotlightProducts[state.heroSlideIdx].id, 0);
      });
      document.getElementById("hero-add-btn")?.addEventListener("click", () => {
        addProductToCart(spotlightProducts[state.heroSlideIdx].id, 0, 1);
      });
    }

    // Homepage Catalog Preview Tabs
    const grid = document.getElementById("home-product-grid");
    const tabs = document.querySelectorAll("#home-catalog-tabs [data-filter]");

    function renderHomeGrid(filterKey) {
      if (!grid) return;
      let items = [];
      if (filterKey === "featured") {
        items = window.ABIRAMI_PRODUCTS.filter((p) => p.featured);
      } else if (filterKey === "running") {
        items = window.ABIRAMI_PRODUCTS.filter((p) =>
          ["switch-mcb-model", "mcb-model", "switch-model", "reset-model", "water-heater"].includes(p.category)
        );
      } else if (filterKey === "hotstar") {
        items = window.ABIRAMI_PRODUCTS.filter((p) => p.category === "instant-water-heater");
      } else if (filterKey === "portable") {
        items = window.ABIRAMI_PRODUCTS.filter((p) =>
          ["floating-water-heater-big", "floating-water-heater-medium", "bucket-water-heater"].includes(p.category)
        );
      } else if (filterKey === "washer") {
        items = window.ABIRAMI_PRODUCTS.filter((p) => p.category === "car-washer");
      }

      grid.innerHTML = "";
      items.forEach((p) => grid.appendChild(renderProductCard(p)));
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        tabs.forEach((t) => t.classList.remove("is-active"));
        tab.classList.add("is-active");
        renderHomeGrid(tab.dataset.filter);
      });
    });

    renderHomeGrid("featured");
  }

  /* ========================================================================
     Event Binding & Initialization
     ======================================================================== */

  function bindGlobalEvents() {
    document.getElementById("global-region-select")?.addEventListener("change", (e) => {
      state.region = e.target.value;
      saveState();
      syncGlobalControls();
      renderCart();
      const rInfo = window.ABIRAMI_SITE.shippingRates[state.region];
      if (rInfo) showToast(`Delivery region set to ${rInfo.label}`);
    });

    document.getElementById("global-buyer-mode-btn")?.addEventListener("click", () => {
      state.buyerMode = state.buyerMode === "retail" ? "b2b" : "retail";
      saveState();
      syncGlobalControls();
      renderCart();
      showToast(state.buyerMode === "b2b" ? "Switched to B2B / Reseller Mode" : "Switched to Retail Buyer Mode");
    });

    document.getElementById("open-mobile-menu-btn")?.addEventListener("click", () => openDrawer("mobile-drawer"));
    document.getElementById("close-mobile-menu-btn")?.addEventListener("click", () => closeAllOverlays());
    document.getElementById("open-cart-btn")?.addEventListener("click", () => {
      renderCart();
      openDrawer("cart-drawer");
    });
    document.getElementById("close-cart-btn")?.addEventListener("click", () => closeAllOverlays());
    document.getElementById("drawer-backdrop")?.addEventListener("click", () => closeAllOverlays());

    document.getElementById("open-search-btn")?.addEventListener("click", () => {
      openModal("search-modal");
      renderSearchResults("");
      setTimeout(() => document.getElementById("global-search-input")?.focus(), 80);
    });

    document.getElementById("global-search-input")?.addEventListener("input", (e) => {
      renderSearchResults(e.target.value);
    });

    const openCompareHandler = () => {
      renderCompareModal();
      openModal("compare-modal");
    };
    document.getElementById("open-compare-btn")?.addEventListener("click", openCompareHandler);
    document.getElementById("tray-open-compare")?.addEventListener("click", openCompareHandler);

    const clearCompareHandler = () => {
      state.compare = [];
      saveState();
      updateHeaderBadges();
      renderCompareModal();
      document.querySelectorAll("[data-toggle-compare]").forEach((btn) => {
        btn.classList.remove("is-selected");
        btn.textContent = "+ Compare";
      });
    };
    document.getElementById("clear-compare-btn")?.addEventListener("click", clearCompareHandler);
    document.getElementById("tray-clear-compare")?.addEventListener("click", clearCompareHandler);

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeAllOverlays());
    });

    document.querySelectorAll(".modal-overlay").forEach((overlay) => {
      overlay.addEventListener("click", (e) => {
        if (e.target === overlay) closeAllOverlays();
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeAllOverlays();
    });

    // Delegated cart drawer clicks
    document.getElementById("cart-drawer")?.addEventListener("click", (e) => {
      const dec = e.target.closest("[data-cart-dec]");
      const inc = e.target.closest("[data-cart-inc]");
      const del = e.target.closest("[data-cart-del]");
      const chk = e.target.closest("#open-checkout-modal-btn");
      if (dec) updateCartQty(dec.dataset.cartDec, -1);
      if (inc) updateCartQty(inc.dataset.cartInc, 1);
      if (del) removeCartItem(del.dataset.cartDel);
      if (chk) openCheckoutModal();
    });
  }

  function initPreloader() {
    const preloader = document.getElementById("site-preloader");
    if (!preloader) return;

    document.body.style.overflow = "hidden";
    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const holdMs = prefersReduced ? 400 : 1350;
    const slideMs = prefersReduced ? 220 : 680;

    setTimeout(() => {
      preloader.classList.add("is-leaving");
      document.body.style.overflow = "";
      setTimeout(() => {
        preloader.classList.add("is-done");
      }, slideMs);
    }, holdMs);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initPreloader();
    mountOverlays();
    syncGlobalControls();
    bindGlobalEvents();
    renderCart();
    updateHeaderBadges();
    initHomePage();
  });

  window.AbiramiApp = {
    addProductToCart,
    openQuickView,
    renderProductCard,
    formatPrice,
    toggleCompare,
    showToast,
    openModal,
    closeAllOverlays,
    getState: () => state
  };
})();
