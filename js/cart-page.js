(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  function renderCart() {
    const mount = document.getElementById("cartPageMount");
    const cart = S.getCart();
    const settings = S.getSettings();
    const account = S.getAccount();

    if (cart.length === 0) {
      mount.innerHTML = `
        <div class="empty-card">
          <div class="empty-card__icon">${UI.svgIcon("cart", 30)}</div>
          <h2>Your Shopping Cart is Empty</h2>
          <p>Browse your Happy Electronics catalog and add items to calculate totals and send an order via Email.</p>
          <div class="empty-card__actions">
            <a href="products.html" class="btn btn--primary">Browse Products</a>
            <a href="index.html" class="btn btn--outline">Back to Home</a>
          </div>
        </div>`;
      return;
    }

    const totals = S.computeTotals(cart);
    const allowCod = settings.enableCod !== false;
    const allowUpi = settings.enableUpi !== false;
    const upiConfigured = S.hasUpiConfigured(settings);
    const defaultPay = allowCod ? "COD" : allowUpi && upiConfigured ? "UPI" : "COD";

    const rowsHtml = cart
      .map(({ id, qty }) => {
        const p = S.getProductById(id);
        if (!p) return "";
        const cover = S.getProductCover(p);
        const cat = S.getCategoryById(p.category);
        const stock = S.getStockInfo(p);
        const linePrice = S.hasValidPrice(p)
          ? S.formatMoney(p.price * qty, settings)
          : S.escapeHtml(settings.priceOnRequestLabel || "Price on Request");
        const unitLabel = S.hasValidPrice(p)
          ? `${S.formatMoney(p.price, settings)} each`
          : settings.priceOnRequestLabel || "Price on Request";

        return `
        <div class="cart-row">
          <a href="product.html?id=${encodeURIComponent(p.id)}">
            <img src="${S.escapeHtml(cover)}" alt="${S.escapeHtml(p.name)}" class="cart-row__img" />
          </a>
          <div>
            <a href="product.html?id=${encodeURIComponent(p.id)}" class="cart-row__title">${S.escapeHtml(p.name)}</a>
            <div class="cart-row__meta">
              ${S.escapeHtml(cat.name)} &bull; ${S.escapeHtml(unitLabel)} &bull;
              <span class="stock-pill stock-pill--${stock.status}">${S.escapeHtml(stock.label)}</span>
            </div>
            <div class="cart-row__controls">
              <div class="qty-stepper" aria-label="Quantity">
                <button type="button" data-dec="${S.escapeHtml(p.id)}" aria-label="Decrease">&minus;</button>
                <span>${qty}</span>
                <button type="button" data-inc="${S.escapeHtml(p.id)}" aria-label="Increase" ${stock.qty > 0 && qty >= stock.qty ? "disabled" : ""}>+</button>
              </div>
              <button type="button" class="btn btn--danger-outline btn--sm" data-rem="${S.escapeHtml(p.id)}">Remove</button>
            </div>
          </div>
          <div class="cart-row__line-price">${linePrice}</div>
        </div>`;
      })
      .join("");

    mount.innerHTML = `
      <div class="cart-layout">
        <!-- Items Panel -->
        <section class="panel">
          <div class="panel__head">
            <h1>Shopping Cart (${totals.totalUnits} ${totals.totalUnits === 1 ? "item" : "items"})</h1>
            <button type="button" class="btn btn--outline btn--sm" id="clearCartBtn">Clear Cart</button>
          </div>
          <div>${rowsHtml}</div>
        </section>

        <!-- Summary & Email Checkout Panel -->
        <aside class="panel" style="position:sticky;top:120px;">
          <div class="panel__head">
            <h2>Order Summary &amp; Checkout</h2>
          </div>

          <div class="summary-row">
            <span>Total Units</span>
            <strong>${totals.totalUnits}</strong>
          </div>
          ${
            totals.pricedUnits > 0
              ? `<div class="summary-row">
                  <span>MRP Value</span>
                  <span>${S.formatMoney(totals.mrpTotal, settings)}</span>
                </div>`
              : ""
          }
          ${
            totals.savings > 0
              ? `<div class="summary-row summary-row--save">
                  <span>Your Savings</span>
                  <span>&minus; ${S.formatMoney(totals.savings, settings)}</span>
                </div>`
              : ""
          }
          <div class="summary-row summary-row--total">
            <span>Subtotal</span>
            <span>${S.formatTotalsLabel(totals, settings)}</span>
          </div>

          <form id="checkoutForm" style="margin-top:0.9rem;" novalidate>
            <input type="checkbox" name="botcheck" id="coBotcheck" tabindex="-1" autocomplete="off" style="display:none;" />
            <div class="form-group">
              <label for="coName">Customer Name <span class="req">*</span></label>
              <input type="text" id="coName" value="${S.escapeHtml(account.name || "")}" placeholder="Enter your full name" required />
            </div>
            <div class="form-group">
              <label for="coPhone">Phone Number <span class="req">*</span></label>
              <input type="tel" id="coPhone" value="${S.escapeHtml(account.phone || "")}" placeholder="Enter your mobile number" required />
            </div>

            <div class="form-group">
              <label>Order Option <span class="req">*</span></label>
              <div class="fulfillment-toggle" id="coPrefToggle" role="radiogroup" aria-label="Delivery or Pickup option">
                <label class="fulfillment-opt is-selected">
                  <input type="radio" name="coPref" value="Store Pickup" checked />
                  <span>Store Pickup</span>
                </label>
                <label class="fulfillment-opt">
                  <input type="radio" name="coPref" value="Home Delivery" />
                  <span>Home Delivery</span>
                </label>
              </div>
            </div>

            <div class="form-group">
              <label for="coAddress" id="coAddressLabel">Delivery Address <span style="font-weight:400;color:var(--text-500);">(optional for Store Pickup)</span></label>
              <textarea id="coAddress" rows="2" placeholder="House/flat no., street, area, landmark, city">${S.escapeHtml([account.address, account.area].filter(Boolean).join(", "))}</textarea>
            </div>

            <div class="form-group">
              <label>Payment Method <span class="req">*</span></label>
              <div class="fulfillment-toggle" id="coPayToggle" role="radiogroup" aria-label="Payment method">
                ${
                  allowCod
                    ? `<label class="fulfillment-opt ${defaultPay === "COD" ? "is-selected" : ""}">
                        <input type="radio" name="coPay" value="COD" ${defaultPay === "COD" ? "checked" : ""} />
                        <span id="coCodLabel">Pay at Store</span>
                      </label>`
                    : ""
                }
                ${
                  allowUpi
                    ? `<label class="fulfillment-opt ${defaultPay === "UPI" ? "is-selected" : ""}">
                        <input type="radio" name="coPay" value="UPI" ${defaultPay === "UPI" ? "checked" : ""} />
                        <span>Direct UPI QR</span>
                      </label>`
                    : ""
                }
              </div>
            </div>
            <div id="coUpiMount"></div>

            <div class="form-group">
              <label for="coNote">Note (optional)</label>
              <input type="text" id="coNote" placeholder="Any delivery time or product note..." />
            </div>

            <div class="form-error-box" id="coErrorBox" role="alert" hidden></div>

            <div style="font-size:0.74rem;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--text-500);">Order Summary Preview</div>
            <pre class="wa-preview-box" id="coPreview"></pre>

            <div style="display:grid;gap:0.55rem;">
              <button type="submit" class="btn btn--email btn--lg btn--block" id="coSendBtn">
                ${UI.svgIcon("mail", 18)} Place Order
              </button>
              <button type="button" class="btn btn--outline btn--block" id="coCopyBtn">Copy Order Message</button>
            </div>

            <div id="coReadyMount"></div>
          </form>
        </aside>
      </div>
    `;

    const getSelectedPref = () => {
      const checked = document.querySelector('input[name="coPref"]:checked');
      return checked ? checked.value : "Store Pickup";
    };

    const getSelectedPay = () => {
      const checked = document.querySelector('input[name="coPay"]:checked');
      return checked ? checked.value : defaultPay;
    };

    const getPayMeta = () => {
      const isUpi = getSelectedPay() === "UPI";
      const isDelivery = getSelectedPref() === "Home Delivery";
      const hasExactAmount = totals.pricedUnits > 0 && totals.requestUnits === 0 && totals.pricedSubtotal > 0;
      const utrEl = document.getElementById("coUtr");
      const utr = utrEl ? utrEl.value.replace(/\s+/g, "") : "";
      if (isUpi) {
        return {
          isUpi: true,
          method: "Direct UPI QR",
          status: !upiConfigured
            ? "Unpaid"
            : hasExactAmount
            ? "Pending Verification"
            : "Awaiting Final Price",
          utr,
          needsUtr: upiConfigured && hasExactAmount,
          upiBlocked: !upiConfigured
        };
      }
      return {
        isUpi: false,
        method: isDelivery ? "Cash on Delivery (COD)" : "Pay at Store",
        status: isDelivery ? "COD Pending" : "Unpaid (Pay at Store)",
        utr: "",
        needsUtr: false,
        upiBlocked: false
      };
    };

    const preview = document.getElementById("coPreview");
    const errorBox = document.getElementById("coErrorBox");
    const readyMount = document.getElementById("coReadyMount");
    const upiMount = document.getElementById("coUpiMount");

    const buildCurrentMsg = () => {
      const pref = getSelectedPref();
      const locationSuffix = settings.city ? ` — ${settings.city}` : "";
      const pay = getPayMeta();
      return UI.buildOrderMessage({
        items: S.getCart(),
        customer: {
          name: document.getElementById("coName").value.trim(),
          phone: document.getElementById("coPhone").value.trim(),
          address: document.getElementById("coAddress").value.trim()
        },
        preference: `${pref}${locationSuffix}`,
        paymentMethod: pay.method,
        paymentStatus: pay.status,
        utrNumber: pay.utr,
        note: document.getElementById("coNote").value.trim()
      });
    };

    const bindUpiCardEvents = () => {
      upiMount.querySelectorAll("[data-copy-upi]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const ok = await UI.copyText(btn.dataset.copyUpi);
          UI.toast(ok ? "UPI ID copied!" : "Copy failed", ok ? "success" : "error");
        });
      });
      upiMount.querySelectorAll("[data-zoom-qr]").forEach((img) => {
        img.addEventListener("click", () => UI.openImageZoom(img.dataset.zoomQr, "Official UPI QR Code"));
      });
      const utrInp = document.getElementById("coUtr");
      if (utrInp) {
        utrInp.addEventListener("input", () => {
          errorBox.hidden = true;
          preview.textContent = buildCurrentMsg();
        });
      }
    };

    const syncPayUI = () => {
      const codLbl = document.getElementById("coCodLabel");
      if (codLbl) codLbl.textContent = getSelectedPref() === "Home Delivery" ? "Cash on Delivery" : "Pay at Store";
      document.querySelectorAll("#coPayToggle .fulfillment-opt").forEach((lbl) => {
        lbl.classList.toggle("is-selected", lbl.querySelector("input").checked);
      });
      if (getSelectedPay() === "UPI") {
        const prevUtr = document.getElementById("coUtr")?.value || "";
        upiMount.innerHTML = UI.buildUpiPaymentPanelHtml({
          totals,
          settings,
          prefix: "co",
          utrValue: prevUtr
        });
        bindUpiCardEvents();
      } else {
        upiMount.innerHTML = "";
      }
      preview.textContent = buildCurrentMsg();
    };

    const syncPrefUI = () => {
      const pref = getSelectedPref();
      const isDelivery = pref === "Home Delivery";
      document.querySelectorAll("#coPrefToggle .fulfillment-opt").forEach((lbl) => {
        lbl.classList.toggle("is-selected", lbl.querySelector("input").checked);
      });
      document.getElementById("coAddressLabel").innerHTML = isDelivery
        ? `Delivery Address <span class="req">*</span>`
        : `Delivery Address <span style="font-weight:400;color:var(--text-500);">(optional for Store Pickup)</span>`;
      syncPayUI();
    };

    syncPrefUI();

    ["coName", "coPhone", "coAddress", "coNote"].forEach((id) => {
      document.getElementById(id).addEventListener("input", () => {
        errorBox.hidden = true;
        preview.textContent = buildCurrentMsg();
      });
    });

    document.querySelectorAll('input[name="coPref"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        errorBox.hidden = true;
        syncPrefUI();
      });
    });

    document.querySelectorAll('input[name="coPay"]').forEach((radio) => {
      radio.addEventListener("change", () => {
        errorBox.hidden = true;
        syncPayUI();
      });
    });

    // Qty & Remove bindings
    mount.querySelectorAll("[data-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cur = S.getCart().find((i) => i.id === btn.dataset.dec);
        if (cur) { S.setCartQty(cur.id, cur.qty - 1); UI.refreshCartBadge(); renderCart(); }
      });
    });
    mount.querySelectorAll("[data-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cur = S.getCart().find((i) => i.id === btn.dataset.inc);
        if (cur) { S.setCartQty(cur.id, cur.qty + 1); UI.refreshCartBadge(); renderCart(); }
      });
    });
    mount.querySelectorAll("[data-rem]").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.removeFromCart(btn.dataset.rem);
        UI.refreshCartBadge();
        UI.toast("Removed from cart");
        renderCart();
      });
    });

    document.getElementById("clearCartBtn").addEventListener("click", async () => {
      const ok = await UI.showConfirmModal({
        title: "Clear shopping cart?",
        message: "Remove all items from your shopping cart?",
        confirmLabel: "Clear Cart",
        danger: true
      });
      if (ok) {
        S.clearCart();
        UI.refreshCartBadge();
        renderCart();
      }
    });

    document.getElementById("coCopyBtn").addEventListener("click", async () => {
      const ok = await UI.copyText(buildCurrentMsg());
      UI.toast(ok ? "Order message copied!" : "Copy failed — select and copy manually.", ok ? "success" : "error");
    });

    document.getElementById("checkoutForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("coName").value.trim();
      const phone = document.getElementById("coPhone").value.trim();
      const address = document.getElementById("coAddress").value.trim();
      const pref = getSelectedPref();
      const note = document.getElementById("coNote").value.trim();
      const pay = getPayMeta();

      const phoneDigits = phone.replace(/\D/g, "");
      if (!name) {
        errorBox.textContent = "Please enter your name.";
        errorBox.hidden = false;
        document.getElementById("coName").focus();
        return;
      }
      if (phoneDigits.length < 10) {
        errorBox.textContent = "Please enter a valid phone number (at least 10 digits).";
        errorBox.hidden = false;
        document.getElementById("coPhone").focus();
        return;
      }
      if (pref === "Home Delivery" && !address) {
        errorBox.textContent = "Please enter your delivery address for Home Delivery.";
        errorBox.hidden = false;
        document.getElementById("coAddress").focus();
        return;
      }
      if (pay.upiBlocked) {
        errorBox.textContent = "Direct UPI QR is not configured yet. Please select Cash on Delivery / Pay at Store.";
        errorBox.hidden = false;
        return;
      }
      if (pay.needsUtr && !/^\d{12}$/.test(pay.utr)) {
        errorBox.textContent = "Please enter a valid 12-digit UPI UTR / Transaction Reference Number after paying.";
        errorBox.hidden = false;
        document.getElementById("coUtr")?.focus();
        return;
      }

      errorBox.hidden = true;
      const sendBtn = document.getElementById("coSendBtn");
      const botcheck = document.getElementById("coBotcheck").checked;
      sendBtn.disabled = true;
      sendBtn.innerHTML = `${UI.svgIcon("mail", 18)} Placing Order...`;

      const message = buildCurrentMsg();
      const currentItems = S.getCart().map(({ id, qty }) => {
        const p = S.getProductById(id);
        return {
          id,
          name: p ? p.name : "Product",
          qty,
          price: p && S.hasValidPrice(p) ? p.price : null
        };
      });
      const customer = { name, phone, address };
      S.saveAccount({ ...S.getAccount(), name, phone, address, area: "" });

      const orderRes = await S.recordOrderAsync({
        items: currentItems,
        totals,
        customer,
        preference: pref,
        paymentMethod: pay.method,
        paymentStatus: pay.status,
        utrNumber: pay.utr,
        note,
        message
      });

      if (!orderRes.ok) {
        sendBtn.disabled = false;
        sendBtn.innerHTML = `${UI.svgIcon("mail", 18)} Place Order`;
        errorBox.textContent = orderRes.error || "Order rejected by server verification. Please check stock and details.";
        errorBox.hidden = false;
        UI.toast("Could not place order", "error");
        return;
      }

      const sendRes = await S.sendOrderViaWeb3Forms({
        orderId: orderRes.order?.id || "",
        customer,
        preference: pref,
        paymentMethod: orderRes.order?.paymentMethod || pay.method,
        paymentStatus: orderRes.order?.paymentStatus || pay.status,
        utrNumber: orderRes.order?.utrNumber || pay.utr,
        note,
        totals: orderRes.order?.totals || totals,
        message,
        botcheck
      });

      sendBtn.disabled = false;
      sendBtn.innerHTML = `${UI.svgIcon("mail", 18)} Place Order`;

      if (sendRes.ok) {
        const oid = orderRes.order?.id || "";
        readyMount.innerHTML = `
          <div class="wa-ready-box">
            <strong>Order #${S.escapeHtml(oid)} placed successfully!</strong>
            <span>Payment: <strong>${S.escapeHtml(orderRes.order?.paymentMethod || pay.method)}</strong>${orderRes.order?.utrNumber ? ` &bull; UTR: <strong>${S.escapeHtml(orderRes.order.utrNumber)}</strong>` : ""}</span>
            <span>${
              pay.isUpi
                ? `Our shop will verify your payment in our bank/UPI app and confirm your order on ${S.escapeHtml(phone)}.`
                : `Your order has been sent securely to Happy Electronics. We will contact you on ${S.escapeHtml(phone)} to confirm.`
            }</span>
            <div style="display:flex;gap:0.5rem;flex-wrap:wrap;margin-top:0.25rem;">
              <a href="track.html?id=${encodeURIComponent(oid)}&phone=${encodeURIComponent(phone)}" class="btn btn--primary btn--sm">${UI.svgIcon("truck", 14)} Track Order</a>
              <button type="button" class="btn btn--outline btn--sm" id="coInvoiceBtn">${UI.svgIcon("printer", 14)} Invoice / PDF</button>
              <button type="button" class="btn btn--outline btn--sm" id="coClearAfterSend">Clear Cart</button>
            </div>
          </div>`;
        document.getElementById("coInvoiceBtn")?.addEventListener("click", () => UI.openInvoiceModal(orderRes.order));
        document.getElementById("coClearAfterSend")?.addEventListener("click", () => {
          S.clearCart();
          UI.refreshCartBadge();
          renderCart();
        });
        UI.toast("Order placed successfully!", "success");
      } else {
        errorBox.textContent = sendRes.error || "Could not send order email. Please try again or use Copy Order Message.";
        errorBox.hidden = false;
        UI.toast("Could not send order email", "error");
      }
    });

    if (new URLSearchParams(window.location.search).get("checkout") === "1") {
      document.getElementById("coName")?.focus();
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    UI.renderHeader("cart");
    UI.renderFooter();
    await S.init();
    UI.renderHeader("cart");
    UI.renderFooter();
    renderCart();
  });
})();
