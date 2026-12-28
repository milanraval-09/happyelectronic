(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  function renderOrders() {
    const orders = S.getOrders();
    const settings = S.getSettings();
    document.getElementById("orderCountLabel").textContent = `${orders.length} ${orders.length === 1 ? "order" : "orders"}`;
    const mount = document.getElementById("ordersListMount");

    if (orders.length === 0) {
      mount.innerHTML = `
        <div class="empty-card">
          <div class="empty-card__icon">${UI.svgIcon("box", 26)}</div>
          <h3>No orders placed yet</h3>
          <p>When you place an order through Email checkout in this browser, it will appear here for easy reference.</p>
          <a href="products.html" class="btn btn--primary btn--sm">Start Shopping</a>
        </div>`;
      return;
    }

    mount.innerHTML = orders
      .map((o) => {
        const dt = o.createdAt ? new Date(o.createdAt).toLocaleString("en-IN") : "";
        const totalLabel = o.totals ? S.formatTotalsLabel(o.totals, settings) : "—";
        const itemsHtml = (o.items || [])
          .map(
            (i) =>
              `<div>• ${S.escapeHtml(i.name)} &times; ${i.qty} ${
                typeof i.price === "number" ? `(${S.formatMoney(i.price * i.qty, settings)})` : "(Price on Request)"
              }</div>`
          )
          .join("");
        const payMethod = o.paymentMethod || "";
        const payStatus = o.paymentStatus || "";
        return `
          <div class="order-card">
            <div class="order-card__head">
              <div>
                <strong>Order #${S.escapeHtml(o.id)}</strong>
                <div style="font-size:0.78rem;color:var(--text-500);">${S.escapeHtml(dt)}</div>
              </div>
              <div style="text-align:right;">
                <span class="status-badge ${o.status === "Completed" ? "status-badge--done" : ""}">${S.escapeHtml(o.status)}</span>
                <div style="font-weight:700;margin-top:0.2rem;">${S.escapeHtml(totalLabel)}</div>
              </div>
            </div>
            <div class="order-card__items">${itemsHtml}</div>
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;margin-top:0.5rem;font-size:0.78rem;color:var(--text-500);">
              ${o.preference ? `<span>Preference: <strong>${S.escapeHtml(o.preference)}</strong></span>` : ""}
              ${payMethod ? `<span>&bull; Payment: <strong>${S.escapeHtml(payMethod)}</strong>${payStatus ? ` (${S.escapeHtml(payStatus)})` : ""}</span>` : ""}
              ${o.utrNumber ? `<span>&bull; UTR: <strong>${S.escapeHtml(o.utrNumber)}</strong></span>` : ""}
            </div>
          </div>`;
      })
      .join("");
  }

  document.addEventListener("DOMContentLoaded", async () => {
    UI.renderHeader("account");
    UI.renderFooter();
    await S.init();
    UI.renderHeader("account");
    UI.renderFooter();

    const acc = S.getAccount();
    document.getElementById("accName").value = acc.name || "";
    document.getElementById("accPhone").value = acc.phone || "";
    document.getElementById("accArea").value = acc.area || "";
    document.getElementById("accAddress").value = acc.address || "";

    document.getElementById("accountForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = S.saveAccount({
        name: document.getElementById("accName").value,
        phone: document.getElementById("accPhone").value,
        area: document.getElementById("accArea").value,
        address: document.getElementById("accAddress").value
      });
      if (res.ok) {
        UI.renderHeader("account");
        UI.toast("Profile saved!", "success");
      } else {
        UI.toast(res.error || "Could not save profile", "error");
      }
    });

    renderOrders();
  });
})();
