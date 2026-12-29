(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  let authMode = "signin";
  let loadedOrders = [];

  function syncAuthUI(session) {
    const signedOut = document.getElementById("custSignedOutView");
    const signedIn = document.getElementById("custSignedInView");
    const badge = document.getElementById("custAuthBadge");
    if (session && session.user) {
      signedOut.hidden = true;
      signedIn.hidden = false;
      document.getElementById("custSignedInEmail").textContent = session.user.email || "";
      badge.textContent = "Verified";
      badge.className = "status-badge status-badge--done";
      const meta = session.user.user_metadata || {};
      const acc = S.getAccount();
      if (!acc.name && meta.name) document.getElementById("accName").value = meta.name;
      if (!acc.phone && meta.phone) document.getElementById("accPhone").value = meta.phone;
      if (!acc.address && meta.address) document.getElementById("accAddress").value = meta.address;
    } else {
      signedOut.hidden = false;
      signedIn.hidden = true;
      badge.textContent = "Guest";
      badge.className = "status-badge";
    }
  }

  async function renderOrders() {
    loadedOrders = await S.fetchMyOrdersAsync();
    const settings = S.getSettings();
    document.getElementById("orderCountLabel").textContent = `${loadedOrders.length} ${loadedOrders.length === 1 ? "order" : "orders"}`;
    const mount = document.getElementById("ordersListMount");

    if (loadedOrders.length === 0) {
      mount.innerHTML = `
        <div class="empty-card">
          <div class="empty-card__icon">${UI.svgIcon("box", 26)}</div>
          <h3>No orders placed yet</h3>
          <p>Place an order to track it here and print your Happy Electronics invoice anytime.</p>
          <a href="products.html" class="btn btn--primary btn--sm">Start Shopping</a>
        </div>`;
      return;
    }

    mount.innerHTML = loadedOrders
      .map((o, idx) => {
        const dt = o.createdAt ? new Date(o.createdAt).toLocaleString("en-IN") : "";
        const totalLabel = o.totals ? S.formatTotalsLabel(o.totals, settings) : "—";
        const itemsHtml = (o.items || [])
          .map(
            (i) =>
              `<div>&bull; ${S.escapeHtml(i.name)} &times; ${Number(i.qty) || 1} ${
                typeof i.price === "number" ? `(${S.formatMoney(i.price * (Number(i.qty) || 1), settings)})` : "(Price on Request)"
              }</div>`
          )
          .join("");
        const payMethod = o.paymentMethod || "";
        const payStatus = o.paymentStatus || "";
        const tStatus = o.trackingStatus || "Order Placed";
        const phone = o.customer?.phone || "";
        return `
          <div class="order-card">
            <div class="order-card__head">
              <div>
                <strong>Order #${S.escapeHtml(o.id)}</strong>
                <div style="font-size:0.78rem;color:var(--text-500);">${S.escapeHtml(dt)}</div>
              </div>
              <div style="text-align:right;">
                <span class="status-badge ${tStatus === "Delivered" || o.status === "Completed" ? "status-badge--done" : ""}">${S.escapeHtml(tStatus)}</span>
                <div style="font-weight:700;margin-top:0.2rem;">${S.escapeHtml(totalLabel)}</div>
              </div>
            </div>
            <div class="order-card__items">${itemsHtml}</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;justify-content:space-between;margin-top:0.65rem;padding-top:0.55rem;border-top:1px dashed var(--border-strong);">
              <div style="font-size:0.78rem;color:var(--text-500);display:flex;flex-wrap:wrap;gap:0.4rem;">
                ${o.preference ? `<span>${S.escapeHtml(o.preference)}</span>` : ""}
                ${payMethod ? `<span>&bull; <strong>${S.escapeHtml(payMethod)}</strong>${payStatus ? ` (${S.escapeHtml(payStatus)})` : ""}</span>` : ""}
                ${o.utrNumber ? `<span>&bull; UTR: <strong>${S.escapeHtml(o.utrNumber)}</strong></span>` : ""}
              </div>
              <div style="display:flex;gap:0.4rem;flex-wrap:wrap;">
                <a href="track.html?id=${encodeURIComponent(o.id)}${phone ? `&phone=${encodeURIComponent(phone)}` : ""}" class="btn btn--outline btn--sm">${UI.svgIcon("truck", 14)} Track</a>
                <button type="button" class="btn btn--outline btn--sm" data-inv-idx="${idx}">${UI.svgIcon("printer", 14)} Invoice</button>
              </div>
            </div>
          </div>`;
      })
      .join("");

    mount.querySelectorAll("[data-inv-idx]").forEach((btn) => {
      btn.addEventListener("click", () => UI.openInvoiceModal(loadedOrders[Number(btn.dataset.invIdx)]));
    });
  }

  function renderWishlist() {
    const ids = S.getWishlist();
    const products = ids.map((id) => S.getProductById(id)).filter(Boolean);
    document.getElementById("wishlistCountLabel").textContent = `${products.length} ${products.length === 1 ? "item" : "items"}`;
    const mount = document.getElementById("wishlistMount");

    if (products.length === 0) {
      mount.innerHTML = `
        <div class="empty-card" style="padding:2rem 1rem;">
          <div class="empty-card__icon">${UI.svgIcon("heart", 24)}</div>
          <h3>No saved items yet</h3>
          <p>Tap the heart icon on any product to save it here for later.</p>
          <a href="products.html" class="btn btn--outline btn--sm">Explore Products</a>
        </div>`;
      return;
    }

    const settings = S.getSettings();
    mount.innerHTML = `<div class="wishlist-grid">${products
      .map((p) => {
        const priceTxt = S.hasValidPrice(p) ? S.formatMoney(p.price, settings) : (settings.priceOnRequestLabel || "Price on Request");
        return `
          <div class="wishlist-item">
            <a href="product.html?id=${encodeURIComponent(p.id)}" class="wishlist-item__img">
              <img src="${S.escapeHtml(S.getProductCover(p))}" alt="${S.escapeHtml(p.name)}" />
            </a>
            <div style="min-width:0;flex:1;">
              <a href="product.html?id=${encodeURIComponent(p.id)}" class="wishlist-item__title">${S.escapeHtml(p.name)}</a>
              <div style="font-weight:800;color:var(--navy-900);font-size:0.95rem;margin-top:0.2rem;">${S.escapeHtml(priceTxt)}</div>
              <div style="display:flex;gap:0.45rem;margin-top:0.5rem;flex-wrap:wrap;">
                <button type="button" class="btn btn--primary btn--sm" data-wl-cart="${S.escapeHtml(p.id)}" ${p.stock <= 0 ? "disabled" : ""}>Add to Cart</button>
                <button type="button" class="btn btn--danger-outline btn--sm" data-wl-rem="${S.escapeHtml(p.id)}">Remove</button>
              </div>
            </div>
          </div>`;
      })
      .join("")}</div>`;

    mount.querySelectorAll("[data-wl-cart]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const r = S.addToCart(btn.dataset.wlCart, 1);
        if (r.ok) { UI.refreshCartBadge(); UI.toast("Added to cart!", "success"); }
        else UI.toast(r.error || "Out of stock", "error");
      });
    });
    mount.querySelectorAll("[data-wl-rem]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        await S.toggleWishlistAsync(btn.dataset.wlRem);
        renderWishlist();
        UI.toast("Removed from wishlist");
      });
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    UI.renderHeader("account");
    UI.renderFooter();
    await S.init();
    await S.syncWishlistFromCloud();
    const session = await S.getSession();
    UI.renderHeader("account");
    UI.renderFooter();

    const acc = S.getAccount();
    document.getElementById("accName").value = acc.name || "";
    document.getElementById("accPhone").value = acc.phone || "";
    document.getElementById("accArea").value = acc.area || "";
    document.getElementById("accAddress").value = acc.address || "";
    syncAuthUI(session);

    // Auth tabs
    document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        authMode = btn.dataset.authTab;
        document.querySelectorAll("[data-auth-tab]").forEach((b) => b.classList.toggle("is-active", b === btn));
        document.getElementById("custSignupNameWrap").hidden = authMode !== "signup";
        document.getElementById("custAuthSubmitBtn").textContent = authMode === "signup" ? "Create Account" : "Sign In";
        document.getElementById("custAuthError").hidden = true;
        document.getElementById("custAuthSuccess").hidden = true;
      });
    });

    document.getElementById("custAuthForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("custAuthEmail").value.trim();
      const pass = document.getElementById("custAuthPass").value;
      const errBox = document.getElementById("custAuthError");
      const okBox = document.getElementById("custAuthSuccess");
      const btn = document.getElementById("custAuthSubmitBtn");
      errBox.hidden = true;
      okBox.hidden = true;
      if (!email || pass.length < 6) {
        errBox.textContent = "Enter a valid email and password (at least 6 characters).";
        errBox.hidden = false;
        return;
      }
      btn.disabled = true;
      btn.textContent = "Please wait...";
      const res = authMode === "signup"
        ? await S.signUpCustomer({ email, password: pass, name: document.getElementById("custAuthName").value.trim() })
        : await S.signInCustomer(email, pass);
      btn.disabled = false;
      btn.textContent = authMode === "signup" ? "Create Account" : "Sign In";

      if (!res.ok) { errBox.textContent = res.error || "Authentication failed."; errBox.hidden = false; return; }
      if (authMode === "signup" && res.needsEmailConfirm) {
        okBox.textContent = "Account created! Please check your email inbox to confirm your email, then sign in.";
        okBox.hidden = false;
        return;
      }
      await S.syncWishlistFromCloud();
      syncAuthUI(res.session);
      await renderOrders();
      renderWishlist();
      UI.toast(authMode === "signup" ? "Account created!" : "Signed in!", "success");
    });

    document.getElementById("custForgotBtn").addEventListener("click", async () => {
      const email = document.getElementById("custAuthEmail").value.trim();
      const errBox = document.getElementById("custAuthError");
      const okBox = document.getElementById("custAuthSuccess");
      if (!email) { errBox.textContent = "Enter your email above first."; errBox.hidden = false; return; }
      const res = await S.sendPasswordReset(email);
      if (res.ok) { errBox.hidden = true; okBox.textContent = "Password reset link sent to your email."; okBox.hidden = false; }
      else { errBox.textContent = res.error || "Could not send reset email."; errBox.hidden = false; }
    });

    document.getElementById("custSignOutBtn").addEventListener("click", async () => {
      await S.signOutAdmin();
      syncAuthUI(null);
      await renderOrders();
      UI.toast("Signed out safely");
    });

    document.getElementById("accountForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById("accName").value.trim(),
        phone: document.getElementById("accPhone").value.trim(),
        area: document.getElementById("accArea").value.trim(),
        address: document.getElementById("accAddress").value.trim()
      };
      const res = S.saveAccount(payload);
      await S.updateCustomerMetadata(payload);
      if (res.ok) { UI.renderHeader("account"); UI.toast("Details saved!", "success"); }
      else UI.toast(res.error || "Could not save profile", "error");
    });

    await renderOrders();
    renderWishlist();
  });
})();
