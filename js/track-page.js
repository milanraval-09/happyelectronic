(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  const STEPS = ["Order Placed", "Payment Verified", "Packed", "Out for Delivery", "Delivered"];

  function renderOrderResult(order) {
    const mount = document.getElementById("trResultMount");
    const settings = S.getSettings();
    const tStatus = order.trackingStatus || "Order Placed";
    const isCancelled = tStatus === "Cancelled" || order.status === "Cancelled";
    const activeIdx = Math.max(0, STEPS.indexOf(tStatus));
    const dt = order.createdAt ? new Date(order.createdAt).toLocaleString("en-IN") : "";

    const stepperHtml = isCancelled
      ? `<div class="form-error-box" style="margin-block:0.85rem;">This order has been cancelled. Contact Happy Electronics for details.</div>`
      : `<div class="track-stepper" role="list" aria-label="Order progress">
          ${STEPS.map((label, i) => {
            const cls = i < activeIdx ? "is-done" : i === activeIdx ? "is-active" : "";
            return `
              <div class="track-step ${cls}" role="listitem">
                <div class="track-step__dot">${i < activeIdx ? UI.svgIcon("check", 14) : i + 1}</div>
                <span>${S.escapeHtml(label)}</span>
              </div>`;
          }).join("")}
        </div>`;

    const itemsHtml = (order.items || [])
      .map(
        (i) => `<div>&bull; ${S.escapeHtml(i.name)} &times; ${Number(i.qty) || 1} ${typeof i.price === "number" ? `(${S.formatMoney(i.price * (Number(i.qty) || 1), settings)})` : "(Price on Request)"}</div>`
      )
      .join("");

    mount.innerHTML = `
      <div class="track-result-card">
        <div class="order-card__head">
          <div>
            <h2 style="font-size:1.25rem;">Order #${S.escapeHtml(order.id)}</h2>
            <div style="font-size:0.82rem;color:var(--text-500);">Placed ${S.escapeHtml(dt)} &bull; ${S.escapeHtml(order.preference || "Store Pickup")}</div>
          </div>
          <div style="display:flex;gap:0.5rem;align-items:center;flex-wrap:wrap;">
            <strong style="font-size:1.1rem;">${S.escapeHtml(order.totals ? S.formatTotalsLabel(order.totals, settings) : "—")}</strong>
            <button type="button" class="btn btn--outline btn--sm" id="trInvoiceBtn">${UI.svgIcon("printer", 15)} Invoice / PDF</button>
          </div>
        </div>

        ${stepperHtml}

        <div class="track-meta-grid">
          <div>
            <small>Payment Method</small>
            <strong>${S.escapeHtml(order.paymentMethod || "COD / Pay at Store")}</strong>
          </div>
          <div>
            <small>Payment Status</small>
            <strong>${S.escapeHtml(order.paymentStatus || "Unpaid")}</strong>
          </div>
          ${order.utrNumber ? `<div><small>UPI UTR / Ref</small><strong>${S.escapeHtml(order.utrNumber)}</strong></div>` : ""}
        </div>

        <div style="margin-top:0.85rem;padding-top:0.85rem;border-top:1px solid var(--border);">
          <div style="font-size:0.78rem;font-weight:700;text-transform:uppercase;color:var(--text-500);margin-bottom:0.35rem;">Items in Order</div>
          <div class="order-card__items">${itemsHtml}</div>
        </div>
      </div>`;

    document.getElementById("trInvoiceBtn")?.addEventListener("click", () => UI.openInvoiceModal(order));
  }

  document.addEventListener("DOMContentLoaded", async () => {
    UI.renderHeader("track");
    UI.renderFooter();
    await S.init();
    UI.renderHeader("track");
    UI.renderFooter();

    const params = new URLSearchParams(window.location.search);
    const idInp = document.getElementById("trOrderId");
    const phInp = document.getElementById("trPhone");
    const errBox = document.getElementById("trErrorBox");
    const btn = document.getElementById("trSubmitBtn");

    if (params.get("id")) idInp.value = params.get("id");
    if (params.get("phone")) phInp.value = params.get("phone");

    const doLookup = async () => {
      errBox.hidden = true;
      document.getElementById("trResultMount").innerHTML = "";
      btn.disabled = true;
      btn.textContent = "Checking...";
      const res = await S.trackOrderAsync(idInp.value, phInp.value);
      btn.disabled = false;
      btn.textContent = "Track Order";
      if (!res.ok) {
        errBox.textContent = res.error;
        errBox.hidden = false;
        return;
      }
      renderOrderResult(res.order);
    };

    document.getElementById("trackOrderForm").addEventListener("submit", (e) => {
      e.preventDefault();
      doLookup();
    });

    if (idInp.value && phInp.value) doLookup();
  });
})();
