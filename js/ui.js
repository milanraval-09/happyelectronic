/**
 * =============================================================================
 * HAPPY ELECTRONICS — SHARED UI COMPONENTS (HEADER, SUBNAV, FOOTER, MODALS)
 * =============================================================================
 * Renders consistent Amazon-inspired navigation, search bar, Account dropdown,
 * live Cart counter, mobile drawer, footer, toast notifications, and reusable
 * Email order helper across every page.
 */

(() => {
  "use strict";

  const S = window.HEStore;

  function logoSvg(dark = false) {
    const bg = dark ? "#163567" : "url(#heGradGlobal)";
    return `
      <svg class="brand__mark" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        ${
          dark
            ? ""
            : `<defs><linearGradient id="heGradGlobal" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#0f2f5f"/><stop offset="100%" stop-color="#0284c7"/></linearGradient></defs>`
        }
        <rect x="2" y="2" width="44" height="44" rx="12" fill="${bg}"/>
        <path d="M26 11L15 26h8l-1 11 11-15h-8l1-11z" fill="#38bdf8"/>
        <path d="M13 33c3.2 4.2 7.2 6 11 6s7.8-1.8 11-6" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`;
  }

  function svgIcon(name, size = 18) {
    const attrs = `width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"`;
    const map = {
      search: `<svg ${attrs}><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`,
      cart: `<svg ${attrs}><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>`,
      user: `<svg ${attrs}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
      pin: `<svg ${attrs}><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
      menu: `<svg ${attrs}><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
      x: `<svg ${attrs}><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
      mail: `<svg ${attrs}><rect x="2" y="4" width="20" height="16" rx="2"/><polyline points="22,6 12,13 2,6"/></svg>`,
      settings: `<svg ${attrs}><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`,
      box: `<svg ${attrs}><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
      plus: `<svg ${attrs}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`,
      trash: `<svg ${attrs}><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>`,
      edit: `<svg ${attrs}><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
      chevRight: `<svg ${attrs}><polyline points="9 18 15 12 9 6"/></svg>`,
      chevLeft: `<svg ${attrs}><polyline points="15 18 9 12 15 6"/></svg>`,
      check: `<svg ${attrs}><polyline points="20 6 9 17 4 12"/></svg>`,
      arrowUp: `<svg ${attrs}><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>`
    };
    return map[name] || "";
  }

  function renderHeader(activePage = "home") {
    const mount = document.getElementById("siteHeaderMount");
    if (!mount) return;

    const settings = S.getSettings();
    const categories = S.getCategories();
    const account = S.getAccount();
    const cartCount = S.getCartCount();
    const params = new URLSearchParams(window.location.search);
    const currentQ = params.get("q") || "";
    const currentCat = params.get("category") || "all";

    const helloName = account.name ? account.name.split(/\s+/)[0] : "Sign In / Profile";

    mount.innerHTML = `
      <header class="amz-header" id="top">
        <div class="amz-header__main container-wide">
          <!-- Brand Logo -->
          <a href="index.html" class="brand brand--light" aria-label="Happy Electronics Home">
            ${logoSvg(true)}
            <div class="brand__text">
              <span class="brand__name">HAPPY <span class="brand__accent">ELECTRONICS</span></span>
              <span class="brand__sub">${S.escapeHtml(settings.city || "Palanpur")}, ${S.escapeHtml(settings.state || "Gujarat")}</span>
            </div>
          </a>

          <!-- Delivery / Store Location -->
          <a href="index.html#contact" class="hdr-loc" aria-label="Store location">
            <span class="hdr-loc__icon">${svgIcon("pin", 16)}</span>
            <span class="hdr-loc__text">
              <small>Delivering to / Store</small>
              <strong>${S.escapeHtml(settings.city || "Palanpur")}, ${S.escapeHtml(settings.state || "Gujarat")}</strong>
            </span>
          </a>

          <!-- Amazon-Style Search Bar -->
          <form class="hdr-search" id="globalSearchForm" action="products.html" method="get" role="search">
            <select class="hdr-search__select" id="globalSearchCat" name="category" aria-label="Select category">
              <option value="all" ${currentCat === "all" ? "selected" : ""}>All</option>
              ${categories
                .map(
                  (c) =>
                    `<option value="${S.escapeHtml(c.id)}" ${currentCat === c.id ? "selected" : ""}>${S.escapeHtml(c.name)}</option>`
                )
                .join("")}
            </select>
            <input
              type="search"
              class="hdr-search__input"
              id="globalSearchInput"
              name="q"
              value="${S.escapeHtml(currentQ)}"
              placeholder="Search Happy Electronics products..."
              autocomplete="off"
              aria-label="Search products"
            />
            <button type="submit" class="hdr-search__btn" aria-label="Search">
              ${svgIcon("search", 20)}
            </button>
          </form>

          <!-- Right Actions -->
          <div class="hdr-actions">
            <!-- Account Dropdown -->
            <div class="hdr-account-wrap">
              <a href="account.html" class="hdr-tool ${activePage === "account" ? "is-active" : ""}" id="accountLinkBtn">
                <small>Hello, ${S.escapeHtml(helloName)}</small>
                <strong>${svgIcon("user", 15)} <span>Account</span></strong>
              </a>
              <div class="hdr-dropdown" role="menu">
                <a href="account.html" role="menuitem">My Profile &amp; Address</a>
                <a href="account.html#orders" role="menuitem">My Orders</a>
                <a href="cart.html" role="menuitem">Shopping Cart (${cartCount})</a>
                <div class="hdr-dropdown__sep"></div>
                <a href="admin.html" role="menuitem" class="hdr-dropdown__admin">
                  ${svgIcon("settings", 14)} Admin Dashboard
                </a>
              </div>
            </div>

            <!-- Orders / Admin shortcut -->
            <a href="admin.html" class="hdr-tool hdr-tool--admin ${activePage === "admin" ? "is-active" : ""}">
              <small>Manage Store</small>
              <strong>${svgIcon("box", 15)} <span>Admin</span></strong>
            </a>

            <!-- Cart -->
            <a href="cart.html" class="hdr-cart ${activePage === "cart" ? "is-active" : ""}" aria-label="Shopping Cart">
              <span class="hdr-cart__icon">
                ${svgIcon("cart", 24)}
                <span class="hdr-cart__badge" id="globalCartBadge">${cartCount}</span>
              </span>
              <span class="hdr-cart__label">Cart</span>
            </a>

            <!-- Mobile Hamburger -->
            <button type="button" class="hdr-menu-btn" id="globalMenuBtn" aria-label="Open menu" aria-expanded="false">
              ${svgIcon("menu", 22)}
            </button>
          </div>
        </div>

        <!-- Secondary Sub-Nav Bar -->
        <nav class="amz-subnav" aria-label="Main navigation">
          <div class="container-wide amz-subnav__inner">
            <a href="index.html" class="subnav-link ${activePage === "home" ? "is-active" : ""}">Home</a>
            <a href="products.html" class="subnav-link ${activePage === "products" ? "is-active" : ""}">All Products</a>
            ${categories
              .slice(0, 3)
              .map(
                (c) =>
                  `<a href="products.html?category=${encodeURIComponent(c.id)}" class="subnav-link ${
                    activePage === "products" && currentCat === c.id ? "is-active" : ""
                  }">${S.escapeHtml(c.name)}</a>`
              )
              .join("")}
            <a href="index.html#about" class="subnav-link">About</a>
            <a href="index.html#contact" class="subnav-link">Contact</a>
            <a href="admin.html" class="subnav-link subnav-link--highlight">Admin Panel</a>
          </div>
        </nav>

        <!-- Mobile Slide Drawer -->
        <div class="mob-drawer-backdrop" id="mobDrawerBackdrop" hidden></div>
        <aside class="mob-drawer" id="mobDrawer" aria-label="Mobile navigation" hidden>
          <div class="mob-drawer__head">
            <div class="brand brand--light">
              ${logoSvg(true)}
              <div class="brand__text">
                <span class="brand__name">HAPPY <span class="brand__accent">ELECTRONICS</span></span>
                <span class="brand__sub">${S.escapeHtml(settings.city || "Palanpur")}</span>
              </div>
            </div>
            <button type="button" class="mob-drawer__close" id="mobDrawerClose" aria-label="Close menu">
              ${svgIcon("x", 20)}
            </button>
          </div>
          <div class="mob-drawer__body">
            <div class="mob-drawer__section">
              <div class="mob-drawer__label">Navigation</div>
              <a href="index.html">Home</a>
              <a href="products.html">All Products</a>
              <a href="cart.html">Shopping Cart (${cartCount})</a>
              <a href="account.html">My Account &amp; Orders</a>
              <a href="admin.html" class="is-admin">Admin Dashboard (Manage Products)</a>
            </div>
            <div class="mob-drawer__section">
              <div class="mob-drawer__label">Shop by Category</div>
              ${categories
                .map((c) => `<a href="products.html?category=${encodeURIComponent(c.id)}">${S.escapeHtml(c.name)}</a>`)
                .join("")}
            </div>
            <div class="mob-drawer__section">
              <div class="mob-drawer__label">Store</div>
              <a href="index.html#about">About Us</a>
              <a href="index.html#contact">Contact Us</a>
            </div>
          </div>
        </aside>
      </header>
    `;

    // Mobile drawer bindings
    const menuBtn = document.getElementById("globalMenuBtn");
    const closeBtn = document.getElementById("mobDrawerClose");
    const drawer = document.getElementById("mobDrawer");
    const backdrop = document.getElementById("mobDrawerBackdrop");

    const toggleDrawer = (open) => {
      drawer.hidden = !open;
      backdrop.hidden = !open;
      menuBtn.setAttribute("aria-expanded", String(open));
      document.body.classList.toggle("no-scroll", open);
    };

    menuBtn.addEventListener("click", () => toggleDrawer(true));
    closeBtn.addEventListener("click", () => toggleDrawer(false));
    backdrop.addEventListener("click", () => toggleDrawer(false));
  }

  function refreshCartBadge() {
    const badge = document.getElementById("globalCartBadge");
    if (!badge) return;
    badge.textContent = String(S.getCartCount());
    badge.classList.remove("pulse");
    void badge.offsetWidth;
    badge.classList.add("pulse");
    window.setTimeout(() => badge.classList.remove("pulse"), 250);
  }

  function renderFooter() {
    const mount = document.getElementById("siteFooterMount");
    if (!mount) return;
    const settings = S.getSettings();
    const categories = S.getCategories();

    mount.innerHTML = `
      <footer class="amz-footer">
        <a href="#top" class="footer-top-btn">
          ${svgIcon("arrowUp", 15)} Back to top
        </a>
        <div class="container footer-grid">
          <div class="footer-brand">
            <a href="index.html" class="brand brand--light">
              ${logoSvg(true)}
              <div class="brand__text">
                <span class="brand__name">HAPPY <span class="brand__accent">ELECTRONICS</span></span>
                <span class="brand__sub">${S.escapeHtml(settings.locationShort || "Palanpur, Gujarat, India")}</span>
              </div>
            </a>
            <p class="footer-brand__text">
              Your independent online storefront for small and large electronics, home appliances, and everyday accessories — managed locally in ${S.escapeHtml(settings.city || "Palanpur")}, ${S.escapeHtml(settings.state || "Gujarat")}.
            </p>
          </div>

          <div class="footer-col">
            <h4>Shop Categories</h4>
            <ul>
              ${categories
                .slice(0, 6)
                .map(
                  (c) => `<li><a href="products.html?category=${encodeURIComponent(c.id)}">${S.escapeHtml(c.name)}</a></li>`
                )
                .join("")}
            </ul>
          </div>

          <div class="footer-col">
            <h4>Quick Links</h4>
            <ul>
              <li><a href="index.html">Home</a></li>
              <li><a href="products.html">All Products</a></li>
              <li><a href="cart.html">Shopping Cart</a></li>
              <li><a href="account.html">My Account &amp; Orders</a></li>
              <li><a href="admin.html">Admin Dashboard</a></li>
            </ul>
          </div>

          <div class="footer-col">
            <h4>Store Contact</h4>
            <ul class="footer-contact-list">
              <li><strong>Location:</strong> ${S.escapeHtml(settings.locationShort || "Palanpur, Gujarat, India")}</li>
              ${settings.streetAddress ? `<li>${S.escapeHtml(settings.streetAddress)}${settings.landmark ? `, ${S.escapeHtml(settings.landmark)}` : ""}</li>` : ""}
              ${
                settings.phoneDisplay
                  ? `<li><strong>Phone:</strong> ${S.escapeHtml(settings.phoneDisplay)}</li>`
                  : `<li class="footer-muted">Phone: Set in Admin &rarr; Store Settings</li>`
              }
              ${
                S.getContactEmail(settings)
                  ? `<li><strong>Email:</strong> <a href="mailto:${S.escapeHtml(S.getContactEmail(settings))}">${S.escapeHtml(S.getContactEmail(settings))}</a></li>`
                  : `<li class="footer-muted">Order Email: Protected (use online order form)</li>`
              }
              ${settings.openingHours ? `<li><strong>Hours:</strong> ${S.escapeHtml(settings.openingHours)}</li>` : ""}
            </ul>
          </div>
        </div>
        <div class="footer-bottom">
          <div class="container footer-bottom__inner">
            <p>&copy; ${new Date().getFullYear()} ${S.escapeHtml(settings.storeName || "Happy Electronics")}, ${S.escapeHtml(settings.locationShort || "Palanpur, Gujarat, India")}.</p>
            <p>Original brand storefront. Demo data saved locally in your browser.</p>
          </div>
        </div>
      </footer>
    `;
  }

  /* ==================== PRODUCT CARD BUILDER ==================== */
  function buildProductCardHtml(product) {
    const settings = S.getSettings();
    const cat = S.getCategoryById(product.category);
    const sub = product.subcategory ? S.getSubcategoryById(product.category, product.subcategory) : null;
    const catLabel = sub ? `${cat.name} › ${sub.name}` : cat.name;
    const cover = S.getProductCover(product);
    const stock = S.getStockInfo(product);
    const disc = S.getDiscountPercent(product);
    const hasPrice = S.hasValidPrice(product);

    let priceHtml = "";
    if (hasPrice) {
      priceHtml = `<span class="pcard__price">${S.formatMoney(product.price, settings)}</span>`;
      if (typeof product.mrp === "number" && product.mrp > product.price) {
        priceHtml += `<span class="pcard__mrp">${S.formatMoney(product.mrp, settings)}</span>`;
      }
      if (disc > 0) {
        priceHtml += `<span class="pcard__off">${disc}% off</span>`;
      }
    } else {
      priceHtml = `<span class="pcard__price-req">${S.escapeHtml(settings.priceOnRequestLabel || "Price on Request")}</span>`;
    }

    const photoCountBadge =
      Array.isArray(product.images) && product.images.length > 1
        ? `<span class="pcard__photo-count">${product.images.length} photos</span>`
        : "";

    return `
      <article class="pcard" data-product-card="${S.escapeHtml(product.id)}">
        <a href="product.html?id=${encodeURIComponent(product.id)}" class="pcard__media">
          ${disc > 0 ? `<span class="pcard__badge pcard__badge--deal">-${disc}%</span>` : ""}
          ${photoCountBadge}
          <img src="${S.escapeHtml(cover)}" alt="${S.escapeHtml(product.name)}" loading="lazy" />
        </a>
        <div class="pcard__body">
          <div class="pcard__cat-row">
            <span class="pcard__cat" title="${S.escapeHtml(catLabel)}">${S.escapeHtml(catLabel)}</span>
            <span class="stock-pill stock-pill--${stock.status}">${S.escapeHtml(stock.label)}</span>
          </div>
          <a href="product.html?id=${encodeURIComponent(product.id)}" class="pcard__title">${S.escapeHtml(product.name)}</a>
          ${product.brand ? `<span class="pcard__brand">${S.escapeHtml(product.brand)}</span>` : ""}
          <p class="pcard__desc">${S.escapeHtml(product.shortDescription || product.description || "")}</p>
          <div class="pcard__price-row">${priceHtml}</div>
          <div class="pcard__actions">
            <button type="button" class="btn btn--outline btn--sm" data-quick-add="${S.escapeHtml(product.id)}" ${stock.qty === 0 ? "disabled" : ""}>
              ${svgIcon("cart", 14)} Add to Cart
            </button>
            <button type="button" class="btn btn--primary btn--sm" data-quick-buy="${S.escapeHtml(product.id)}" ${stock.qty === 0 ? "disabled" : ""}>
              Buy Now
            </button>
          </div>
          <button type="button" class="btn btn--email btn--sm btn--block pcard__wa-btn" data-quick-email="${S.escapeHtml(product.id)}">
            ${svgIcon("mail", 14)} Email Order
          </button>
        </div>
      </article>`;
  }

  function bindProductCardActions(root = document) {
    root.addEventListener("click", (e) => {
      const addBtn = e.target.closest("[data-quick-add]");
      if (addBtn) {
        const res = S.addToCart(addBtn.dataset.quickAdd, 1);
        if (res.ok) {
          refreshCartBadge();
          toast(res.limited ? "Added max available stock to cart" : "Added to cart");
        } else {
          toast(res.error || "Could not add to cart", "error");
        }
        return;
      }

      const buyBtn = e.target.closest("[data-quick-buy]");
      if (buyBtn) {
        const id = buyBtn.dataset.quickBuy;
        const res = S.addToCart(id, 1);
        if (res.ok) {
          window.location.href = `cart.html?checkout=1&focus=${encodeURIComponent(id)}`;
        } else {
          toast(res.error || "Could not start checkout", "error");
        }
        return;
      }

      const emailBtn = e.target.closest("[data-quick-email]");
      if (emailBtn) {
        openEmailOrderModal({ items: [{ id: emailBtn.dataset.quickEmail, qty: 1 }] });
      }
    });
  }

  /* ==================== TOAST & COPY & CONFIRM ==================== */
  function toast(message, type = "info") {
    let region = document.getElementById("toastRegion");
    if (!region) {
      region = document.createElement("div");
      region.id = "toastRegion";
      region.className = "toast-region";
      region.setAttribute("aria-live", "polite");
      document.body.appendChild(region);
    }
    const el = document.createElement("div");
    el.className = `toast ${type === "error" ? "toast--error" : type === "success" ? "toast--success" : ""}`;
    el.textContent = message;
    region.appendChild(el);
    window.setTimeout(() => {
      el.classList.add("is-leaving");
      window.setTimeout(() => el.remove(), 220);
    }, 2600);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    }
  }

  function showConfirmModal({ title, message, confirmLabel = "Confirm", danger = false }) {
    return new Promise((resolve) => {
      const backdrop = document.createElement("div");
      backdrop.className = "modal-backdrop";
      backdrop.innerHTML = `
        <div class="modal modal--sm" role="dialog" aria-modal="true">
          <div class="modal__body">
            <h3 class="modal__title">${S.escapeHtml(title)}</h3>
            <p class="modal__text">${S.escapeHtml(message)}</p>
            <div class="modal__actions">
              <button type="button" class="btn btn--outline" data-ans="cancel">Cancel</button>
              <button type="button" class="btn ${danger ? "btn--danger" : "btn--primary"}" data-ans="ok">${S.escapeHtml(confirmLabel)}</button>
            </div>
          </div>
        </div>`;
      document.body.appendChild(backdrop);

      const close = (val) => {
        backdrop.remove();
        resolve(val);
      };

      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) close(false);
        const btn = e.target.closest("[data-ans]");
        if (btn) close(btn.dataset.ans === "ok");
      });
    });
  }

  /* ==================== ORDER MESSAGE BUILDER ==================== */
  function buildOrderMessage({ items, customer = {}, preference = "Store Pickup — Palanpur", note = "" }) {
    const settings = S.getSettings();
    const totals = S.computeTotals(items);
    const lines = [
      `Hello ${settings.storeName || "Happy Electronics"} (${settings.locationShort || "Palanpur, Gujarat, India"}),`,
      "",
      "I would like to place an order:",
      ""
    ];

    items.forEach(({ id, qty }, idx) => {
      const p = S.getProductById(id);
      if (!p) return;
      const unitPrice = S.hasValidPrice(p)
        ? S.formatMoney(p.price, settings)
        : settings.priceOnRequestLabel || "Price on Request";
      const lineTotal = S.hasValidPrice(p)
        ? S.formatMoney(p.price * qty, settings)
        : settings.priceOnRequestLabel || "Price on Request";
      lines.push(`${idx + 1}. Product: ${p.name}`);
      lines.push(`   Price: ${unitPrice} | Qty: ${qty} | Total: ${lineTotal}`);
    });

    lines.push("");
    lines.push(`Total Quantity: ${totals.totalUnits}`);
    lines.push(`Total Amount: ${S.formatTotalsLabel(totals, settings)}`);
    lines.push("");
    lines.push("Customer Details:");
    lines.push(`Name: ${customer.name || "-"}`);
    lines.push(`Phone: ${customer.phone || "-"}`);
    lines.push(`Address / Area: ${[customer.address, customer.area].filter(Boolean).join(", ") || "-"}`);
    lines.push(`Preference: ${preference}`);
    if (note) lines.push(`Note: ${note}`);
    lines.push("");
    lines.push("Please confirm availability and final delivery/pickup details. Thank you!");
    return lines.join("\n");
  }

  /* ==================== SECURE EMAIL ORDER MODAL (WEB3FORMS) ==================== */
  function openEmailOrderModal({ items = [], title = "Email Order" } = {}) {
    const validItems = items
      .map((i) => ({ id: i.id, qty: Math.max(1, Math.floor(Number(i.qty) || 1)) }))
      .filter((i) => S.getProductById(i.id));
    if (validItems.length === 0) {
      toast("Product not found.", "error");
      return;
    }

    const settings = S.getSettings();
    const account = S.getAccount();
    const singleProd = validItems.length === 1 ? S.getProductById(validItems[0].id) : null;
    const maxSingleQty = singleProd && singleProd.stock > 0 ? Math.min(99, singleProd.stock) : 20;

    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `
      <div class="modal modal--wa" role="dialog" aria-modal="true" aria-labelledby="emQuickTitle">
        <div class="modal__body">
          <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:0.85rem;">
            <div>
              <h3 class="modal__title" id="emQuickTitle" style="margin-bottom:0.18rem;">${S.escapeHtml(title)}</h3>
              <p style="font-size:0.84rem;color:var(--text-500);">
                ${singleProd ? S.escapeHtml(singleProd.name) : `${validItems.length} item(s)`} — Sent securely directly to store inbox
              </p>
            </div>
            <button type="button" class="btn btn--outline btn--sm" data-em-close aria-label="Close">&times;</button>
          </div>

          <form id="quickEmailOrderForm" novalidate>
            <input type="checkbox" name="botcheck" id="emBotcheck" tabindex="-1" autocomplete="off" style="display:none;" />

            <div class="wa-qty-bar">
              <div>
                <strong>Quantity</strong>
                <div style="font-size:0.78rem;color:var(--text-500);" id="emModalTotalLine"></div>
              </div>
              <div class="qty-stepper" aria-label="Quantity">
                <button type="button" id="emQtyDec" aria-label="Decrease">&minus;</button>
                <span id="emQtyVal">${validItems[0].qty}</span>
                <button type="button" id="emQtyInc" aria-label="Increase">+</button>
              </div>
            </div>

            <div class="form-grid">
              <div class="form-group">
                <label for="emCustName">Customer Name <span class="req">*</span></label>
                <input type="text" id="emCustName" value="${S.escapeHtml(account.name || "")}" placeholder="Enter your full name" required />
              </div>
              <div class="form-group">
                <label for="emCustPhone">Phone Number <span class="req">*</span></label>
                <input type="tel" id="emCustPhone" value="${S.escapeHtml(account.phone || "")}" placeholder="Enter your mobile number" required />
              </div>
            </div>

            <div class="form-group">
              <label>Order Option <span class="req">*</span></label>
              <div class="fulfillment-toggle" id="emPrefToggle" role="radiogroup" aria-label="Delivery or Pickup option">
                <label class="fulfillment-opt is-selected">
                  <input type="radio" name="emCustPref" value="Store Pickup" checked />
                  <span>Store Pickup</span>
                </label>
                <label class="fulfillment-opt">
                  <input type="radio" name="emCustPref" value="Home Delivery" />
                  <span>Home Delivery</span>
                </label>
              </div>
            </div>

            <div class="form-group">
              <label for="emCustAddr" id="emCustAddrLabel">Delivery Address <span style="font-weight:400;color:var(--text-500);">(optional for Store Pickup)</span></label>
              <input type="text" id="emCustAddr" value="${S.escapeHtml([account.address, account.area].filter(Boolean).join(", "))}" placeholder="House/flat no., street, area, landmark" />
            </div>

            <div class="form-group">
              <label for="emCustNote">Note (optional)</label>
              <input type="text" id="emCustNote" placeholder="Any delivery time or product note..." />
            </div>

            <div class="form-error-box" id="emModalError" role="alert" hidden></div>
            <div id="emModalResult"></div>

            <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:0.65rem;margin-top:0.5rem;">
              <button type="submit" class="btn btn--email btn--lg" id="emSendBtn">
                ${svgIcon("mail", 17)} Send Order
              </button>
              <button type="button" class="btn btn--outline btn--lg" id="emCopyBtn">Copy Details</button>
            </div>
          </form>
        </div>
      </div>`;

    document.body.appendChild(backdrop);
    document.body.classList.add("no-scroll");

    const close = () => {
      backdrop.remove();
      document.body.classList.remove("no-scroll");
      document.removeEventListener("keydown", onEsc);
    };
    const onEsc = (e) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onEsc);

    const getPref = () => backdrop.querySelector('input[name="emCustPref"]:checked')?.value || "Store Pickup";
    const errorEl = backdrop.querySelector("#emModalError");
    const resultEl = backdrop.querySelector("#emModalResult");
    const sendBtn = backdrop.querySelector("#emSendBtn");

    const syncTotal = () => {
      const totals = S.computeTotals(validItems);
      backdrop.querySelector("#emModalTotalLine").textContent = `Total: ${S.formatTotalsLabel(totals, settings)}`;
      backdrop.querySelector("#emQtyVal").textContent = String(validItems[0].qty);
    };

    const syncPrefUI = () => {
      const isDelivery = getPref() === "Home Delivery";
      backdrop.querySelectorAll("#emPrefToggle .fulfillment-opt").forEach((lbl) => {
        lbl.classList.toggle("is-selected", lbl.querySelector("input").checked);
      });
      backdrop.querySelector("#emCustAddrLabel").innerHTML = isDelivery
        ? `Delivery Address <span class="req">*</span>`
        : `Delivery Address <span style="font-weight:400;color:var(--text-500);">(optional for Store Pickup)</span>`;
    };

    const getCustomer = () => ({
      name: backdrop.querySelector("#emCustName").value.trim(),
      phone: backdrop.querySelector("#emCustPhone").value.trim(),
      address: backdrop.querySelector("#emCustAddr").value.trim()
    });

    const getMessage = () => {
      const locationSuffix = settings.city ? ` — ${settings.city}` : "";
      return buildOrderMessage({
        items: validItems,
        customer: getCustomer(),
        preference: `${getPref()}${locationSuffix}`,
        note: backdrop.querySelector("#emCustNote").value.trim()
      });
    };

    syncPrefUI();
    syncTotal();

    backdrop.querySelector("#emQtyDec").addEventListener("click", () => {
      validItems[0].qty = Math.max(1, validItems[0].qty - 1);
      syncTotal();
    });
    backdrop.querySelector("#emQtyInc").addEventListener("click", () => {
      validItems[0].qty = Math.min(maxSingleQty, validItems[0].qty + 1);
      syncTotal();
    });
    backdrop.querySelectorAll('input[name="emCustPref"]').forEach((r) => {
      r.addEventListener("change", () => { errorEl.hidden = true; syncPrefUI(); });
    });
    backdrop.querySelector("#emCopyBtn").addEventListener("click", async () => {
      const ok = await copyText(getMessage());
      toast(ok ? "Order details copied!" : "Could not copy.", ok ? "success" : "error");
    });

    backdrop.querySelector("#quickEmailOrderForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const customer = getCustomer();
      const pref = getPref();
      const note = backdrop.querySelector("#emCustNote").value.trim();
      const botcheck = backdrop.querySelector("#emBotcheck").checked;

      if (!customer.name) {
        errorEl.textContent = "Please enter your name.";
        errorEl.hidden = false;
        backdrop.querySelector("#emCustName").focus();
        return;
      }
      if (customer.phone.replace(/\D/g, "").length < 10) {
        errorEl.textContent = "Please enter a valid phone number (at least 10 digits).";
        errorEl.hidden = false;
        backdrop.querySelector("#emCustPhone").focus();
        return;
      }
      if (pref === "Home Delivery" && !customer.address) {
        errorEl.textContent = "Please enter your delivery address for Home Delivery.";
        errorEl.hidden = false;
        backdrop.querySelector("#emCustAddr").focus();
        return;
      }

      errorEl.hidden = true;
      sendBtn.disabled = true;
      sendBtn.innerHTML = `${svgIcon("mail", 17)} Sending...`;

      const message = getMessage();
      const totals = S.computeTotals(validItems);
      S.saveAccount({ ...S.getAccount(), ...customer, area: "" });
      const orderRes = S.recordOrder({
        items: validItems.map(({ id, qty }) => {
          const p = S.getProductById(id);
          return { id, name: p ? p.name : "Product", qty, price: p && S.hasValidPrice(p) ? p.price : null };
        }),
        totals,
        customer,
        preference: pref,
        note,
        message
      });

      const sendRes = await S.sendOrderViaWeb3Forms({
        orderId: orderRes.order?.id || "",
        customer,
        preference: pref,
        note,
        totals,
        message,
        botcheck
      });

      sendBtn.disabled = false;
      sendBtn.innerHTML = `${svgIcon("mail", 17)} Send Order`;

      if (sendRes.ok) {
        resultEl.innerHTML = `
          <div class="wa-ready-box" style="margin-bottom:0.65rem;">
            <strong>Order #${S.escapeHtml(orderRes.order?.id || "")} sent successfully!</strong>
            <span>Happy Electronics has received your order details by email and will contact you shortly.</span>
          </div>`;
        toast("Order sent successfully!", "success");
      } else {
        S.updateOrderStatus(orderRes.order?.id, "Send Failed — Retry");
        errorEl.textContent = sendRes.error || "Could not send order. Please try again or click Copy Details.";
        errorEl.hidden = false;
      }
    });

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.closest("[data-em-close]")) close();
    });
  }

  window.HEUI = {
    svgIcon,
    renderHeader,
    renderFooter,
    refreshCartBadge,
    buildProductCardHtml,
    bindProductCardActions,
    toast,
    copyText,
    showConfirmModal,
    buildOrderMessage,
    openEmailOrderModal
  };
})();
