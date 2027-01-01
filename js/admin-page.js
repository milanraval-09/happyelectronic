/**
 * =============================================================================
 * HAPPY ELECTRONICS — PRIVATE ADMIN PANEL (SUPABASE AUTH + LIVE CLOUD CRUD)
 * =============================================================================
 * Protected by real Supabase Auth login + PostgreSQL Row Level Security (RLS).
 * Even if someone knows the /admin/ URL, they cannot read orders or modify
 * products, categories, photos, or settings without signing in as Admin.
 */

(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  let uploadedPhotos = [];
  let specRows = [];
  let isUploading = false;

  function showApp(session) {
    const loginGate = document.getElementById("adminLoginGate");
    const appWrap = document.getElementById("adminAppWrap");
    if (session && session.user) {
      loginGate.hidden = true;
      appWrap.hidden = false;
      document.getElementById("adminUserLabel").textContent = session.user.email || "Admin";
      const status = S.getSyncStatus();
      const badge = document.getElementById("adminSyncBadge");
      const notice = document.getElementById("dbSetupNotice");
      if (status.ready) {
        badge.textContent = "Live Cloud Connected";
        badge.className = "stock-pill stock-pill--in";
        notice.hidden = true;
      } else {
        badge.textContent = "Setup Needed";
        badge.className = "stock-pill stock-pill--low";
        document.getElementById("dbSetupNoticeText").textContent = status.error || "Run supabase-setup.sql inside Supabase SQL Editor once.";
        notice.hidden = false;
      }
    } else {
      loginGate.hidden = false;
      appWrap.hidden = true;
    }
  }

  async function switchTab(tabName) {
    const tabs = ["overview", "products", "add", "categories", "orders", "settings"];
    const target = tabs.includes(tabName) ? tabName : "overview";
    tabs.forEach((t) => { document.getElementById(`tab-${t}`).hidden = t !== target; });
    document.querySelectorAll("#adminTabs button").forEach((b) => b.classList.toggle("is-active", b.dataset.tab === target));

    if (target === "overview") renderOverview();
    if (target === "products") renderProductsTable();
    if (target === "add") refreshCategorySelects();
    if (target === "categories") renderCategoriesTab();
    if (target === "orders") {
      document.getElementById("adminOrdersMount").innerHTML = `<p style="color:var(--text-500);">Loading live orders...</p>`;
      await S.fetchAdminOrdersAsync();
      renderOrdersTab();
    }
    if (target === "settings") loadSettingsForm();
  }

  function refreshSubcategorySelect(selectedSub = "") {
    const catId = document.getElementById("pfCategory").value;
    const subSel = document.getElementById("pfSubcategory");
    if (!subSel) return;
    const subs = S.getSubcategories(catId);
    subSel.innerHTML = `<option value="">None / General</option>` + subs
      .map((s) => `<option value="${S.escapeHtml(s.id)}">${S.escapeHtml(s.name)}</option>`)
      .join("");
    subSel.value = selectedSub && subs.some((s) => s.id === selectedSub) ? selectedSub : "";
  }

  function refreshCategorySelects() {
    const cats = S.getCategories();
    const pfCat = document.getElementById("pfCategory");
    const prevPf = pfCat.value;
    const prevSub = document.getElementById("pfSubcategory")?.value || "";
    pfCat.innerHTML = cats.map((c) => `<option value="${S.escapeHtml(c.id)}">${S.escapeHtml(c.name)}</option>`).join("");
    if (prevPf && cats.some((c) => c.id === prevPf)) pfCat.value = prevPf;
    refreshSubcategorySelect(prevSub);

    const filterCat = document.getElementById("adminCatFilter");
    const prevFilter = filterCat.value || "all";
    filterCat.innerHTML = `<option value="all">All Categories</option>` + cats
      .map((c) => `<option value="${S.escapeHtml(c.id)}">${S.escapeHtml(c.name)}</option>`)
      .join("");
    filterCat.value = prevFilter;
  }

  /* ==================== OVERVIEW ==================== */
  function renderOverview() {
    const products = S.getProducts();
    const cats = S.getCategories();
    const orders = S.getAdminOrders();
    const totalUnits = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 3).length;
    const outStock = products.filter((p) => (Number(p.stock) || 0) === 0).length;

    document.getElementById("overviewStats").innerHTML = `
      <div class="stat-card"><small>Total Products</small><strong>${products.length}</strong></div>
      <div class="stat-card"><small>Stock Units</small><strong>${totalUnits}</strong></div>
      <div class="stat-card stat-card--warn"><small>Low Stock (&le;3)</small><strong>${lowStock}</strong></div>
      <div class="stat-card stat-card--danger"><small>Out of Stock</small><strong>${outStock}</strong></div>
      <div class="stat-card"><small>Categories</small><strong>${cats.length}</strong></div>
      <div class="stat-card"><small>Live Orders</small><strong>${orders.length}</strong></div>
    `;

    const recentMount = document.getElementById("overviewRecentMount");
    if (products.length === 0) {
      recentMount.innerHTML = `
        <div class="empty-card" style="padding:2rem 1rem;">
          <h3>No products yet</h3>
          <p>Click <strong>+ Add New Product</strong> to add your first live product to Supabase.</p>
        </div>`;
      return;
    }
    recentMount.innerHTML = buildProductsTableHtml(products.slice(0, 5));
    bindTableActions(recentMount);
  }

  /* ==================== MANAGE PRODUCTS TABLE ==================== */
  function buildProductsTableHtml(list) {
    const settings = S.getSettings();
    const base = window.HE_BASE_PATH || "";
    return `
      <div class="admin-table-wrap">
        <table class="admin-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Price / MRP</th>
              <th>Stock Quantity</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list
              .map((p) => {
                const cat = S.getCategoryById(p.category);
                const sub = p.subcategory ? S.getSubcategoryById(p.category, p.subcategory) : null;
                const st = S.getStockInfo(p);
                const cover = S.getProductCover(p);
                const priceTxt = S.hasValidPrice(p)
                  ? `<strong>${S.formatMoney(p.price, settings)}</strong>${
                      typeof p.mrp === "number" && p.mrp > p.price
                        ? `<div style="font-size:0.75rem;color:var(--text-400);text-decoration:line-through;">${S.formatMoney(p.mrp, settings)}</div>`
                        : ""
                    }`
                  : `<span style="color:var(--sky-600);font-weight:600;font-size:0.82rem;">Price on Request</span>`;
                return `
                <tr>
                  <td>
                    <div class="admin-prod-cell">
                      <img src="${S.escapeHtml(cover)}" alt="" />
                      <div>
                        <strong>${S.escapeHtml(p.name)}</strong>
                        <div style="font-size:0.76rem;color:var(--text-500);">
                          ${p.brand ? S.escapeHtml(p.brand) : ""}${p.sku ? ` • ${S.escapeHtml(p.sku)}` : ""} • ${(p.images || []).length} photo(s)
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div>${S.escapeHtml(cat.name)}</div>
                    ${sub ? `<div style="font-size:0.76rem;color:var(--sky-600);font-weight:600;">&rsaquo; ${S.escapeHtml(sub.name)}</div>` : ""}
                  </td>
                  <td>${priceTxt}</td>
                  <td>
                    <div class="admin-inline-stock">
                      <button type="button" class="btn btn--outline btn--sm" data-stk-dec="${S.escapeHtml(p.id)}">&minus;</button>
                      <input type="number" min="0" value="${st.qty}" data-stk-input="${S.escapeHtml(p.id)}" />
                      <button type="button" class="btn btn--outline btn--sm" data-stk-inc="${S.escapeHtml(p.id)}">+</button>
                    </div>
                  </td>
                  <td><span class="stock-pill stock-pill--${st.status}">${S.escapeHtml(st.label)}</span></td>
                  <td>
                    <div class="admin-row-actions">
                      <a href="${base}product.html?id=${encodeURIComponent(p.id)}" target="_blank" rel="noopener noreferrer" class="btn btn--outline btn--sm">View</a>
                      <button type="button" class="btn btn--outline btn--sm" data-edit-prod="${S.escapeHtml(p.id)}">Edit</button>
                      <button type="button" class="btn btn--danger-outline btn--sm" data-del-prod="${S.escapeHtml(p.id)}">Delete</button>
                    </div>
                  </td>
                </tr>`;
              })
              .join("")}
          </tbody>
        </table>
      </div>`;
  }

  function renderProductsTable() {
    refreshCategorySelects();
    const q = (document.getElementById("adminSearchInput").value || "").trim().toLowerCase();
    const cat = document.getElementById("adminCatFilter").value || "all";
    const list = S.getProducts().filter((p) => {
      if (cat !== "all" && p.category !== cat) return false;
      if (q) {
        const hay = `${p.name} ${p.brand || ""} ${p.sku || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const mount = document.getElementById("adminProductsMount");
    if (list.length === 0) {
      mount.innerHTML = `<div class="empty-card" style="padding:2rem 1rem;"><h3>No products found</h3><p>Add a new product or clear your search filter.</p></div>`;
      return;
    }
    mount.innerHTML = buildProductsTableHtml(list);
    bindTableActions(mount);
  }

  function bindTableActions(root) {
    const saveStock = async (id, nextQty) => {
      const res = await S.updateProductStockAsync(id, nextQty);
      if (res.ok) {
        UI.toast("Stock updated live!", "success");
        renderProductsTable();
        renderOverview();
      } else {
        UI.toast(res.error || "Failed to update stock", "error");
      }
    };

    root.querySelectorAll("[data-stk-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = S.getProductById(btn.dataset.stkDec);
        if (p) saveStock(p.id, Math.max(0, (p.stock || 0) - 1));
      });
    });
    root.querySelectorAll("[data-stk-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = S.getProductById(btn.dataset.stkInc);
        if (p) saveStock(p.id, (p.stock || 0) + 1);
      });
    });
    root.querySelectorAll("[data-stk-input]").forEach((inp) => {
      inp.addEventListener("change", () => saveStock(inp.dataset.stkInput, Math.max(0, Number(inp.value) || 0)));
    });
    root.querySelectorAll("[data-edit-prod]").forEach((btn) => {
      btn.addEventListener("click", () => loadProductForEdit(btn.dataset.editProd));
    });
    root.querySelectorAll("[data-del-prod]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const p = S.getProductById(btn.dataset.delProd);
        if (!p) return;
        const ok = await UI.showConfirmModal({
          title: `Delete "${p.name}"?`,
          message: "This will permanently remove the product from the live customer store.",
          confirmLabel: "Delete Product",
          danger: true
        });
        if (ok) {
          const res = await S.deleteProductAsync(p.id);
          if (res.ok) {
            UI.toast("Product deleted", "success");
            renderProductsTable();
            renderOverview();
          } else {
            UI.toast(res.error || "Could not delete product", "error");
          }
        }
      });
    });
  }

  /* ==================== ADD / EDIT PRODUCT ==================== */
  function renderPhotoPreviews() {
    const wrap = document.getElementById("photoPreviews");
    if (uploadedPhotos.length === 0) { wrap.innerHTML = ""; return; }
    wrap.innerHTML = uploadedPhotos
      .map(
        (src, i) => `
        <div class="photo-thumb ${i === 0 ? "is-cover" : ""}">
          ${i === 0 ? `<span class="photo-thumb__tag">Cover</span>` : ""}
          <img src="${S.escapeHtml(S.resolveAssetUrl(src))}" alt="Preview ${i + 1}" />
          <div class="photo-thumb__btns">
            ${i > 0 ? `<button type="button" data-make-cover="${i}">Cover</button>` : ""}
            <button type="button" class="del" data-del-photo="${i}">Remove</button>
          </div>
        </div>`
      )
      .join("");

    wrap.querySelectorAll("[data-make-cover]").forEach((b) => {
      b.addEventListener("click", () => {
        const [item] = uploadedPhotos.splice(Number(b.dataset.makeCover), 1);
        uploadedPhotos.unshift(item);
        renderPhotoPreviews();
      });
    });
    wrap.querySelectorAll("[data-del-photo]").forEach((b) => {
      b.addEventListener("click", () => {
        uploadedPhotos.splice(Number(b.dataset.delPhoto), 1);
        renderPhotoPreviews();
      });
    });
  }

  function renderSpecRows() {
    const mount = document.getElementById("specRowsMount");
    mount.innerHTML = specRows
      .map(
        (row, i) => `
        <div class="spec-editor-row">
          <input type="text" placeholder="Feature name (e.g. Warranty)" value="${S.escapeHtml(row.k)}" data-spec-k="${i}" style="padding:0.52rem 0.7rem;border:1.5px solid var(--border);border-radius:var(--radius-sm);" />
          <input type="text" placeholder="Value (e.g. 1 Year)" value="${S.escapeHtml(row.v)}" data-spec-v="${i}" style="padding:0.52rem 0.7rem;border:1.5px solid var(--border);border-radius:var(--radius-sm);" />
          <button type="button" class="btn btn--danger-outline btn--sm" data-spec-del="${i}">&times;</button>
        </div>`
      )
      .join("");
    mount.querySelectorAll("[data-spec-k]").forEach((inp) => inp.addEventListener("input", () => { specRows[Number(inp.dataset.specK)].k = inp.value; }));
    mount.querySelectorAll("[data-spec-v]").forEach((inp) => inp.addEventListener("input", () => { specRows[Number(inp.dataset.specV)].v = inp.value; }));
    mount.querySelectorAll("[data-spec-del]").forEach((b) => b.addEventListener("click", () => { specRows.splice(Number(b.dataset.specDel), 1); renderSpecRows(); }));
  }

  function resetProductForm() {
    document.getElementById("pfId").value = "";
    document.getElementById("productForm").reset();
    document.getElementById("pfStock").value = "1";
    document.getElementById("productFormTitle").textContent = "Add New Product";
    document.getElementById("saveProductBtn").textContent = "Save Product";
    document.getElementById("cancelEditBtn").hidden = true;
    document.getElementById("navAddBtn").textContent = "+ Add Product";
    uploadedPhotos = [];
    specRows = [];
    renderPhotoPreviews();
    renderSpecRows();
    refreshSubcategorySelect("");
  }

  function loadProductForEdit(id) {
    const p = S.getProductById(id);
    if (!p) return;
    refreshCategorySelects();
    document.getElementById("pfId").value = p.id;
    document.getElementById("pfName").value = p.name || "";
    document.getElementById("pfBrand").value = p.brand || "";
    document.getElementById("pfCategory").value = p.category || "";
    refreshSubcategorySelect(p.subcategory || "");
    document.getElementById("pfSku").value = p.sku || "";
    document.getElementById("pfStock").value = String(p.stock ?? 0);
    document.getElementById("pfPrice").value = p.price !== null && p.price !== undefined ? String(p.price) : "";
    document.getElementById("pfMrp").value = p.mrp !== null && p.mrp !== undefined ? String(p.mrp) : "";
    document.getElementById("pfFeatured").checked = Boolean(p.featured);
    document.getElementById("pfShortDesc").value = p.shortDescription || "";
    document.getElementById("pfDesc").value = p.description || "";
    uploadedPhotos = Array.isArray(p.images) ? [...p.images] : [];
    specRows = p.specs ? Object.entries(p.specs).map(([k, v]) => ({ k, v })) : [];

    document.getElementById("productFormTitle").textContent = `Edit Product: ${p.name}`;
    document.getElementById("saveProductBtn").textContent = "Update Product";
    document.getElementById("cancelEditBtn").hidden = false;
    document.getElementById("navAddBtn").textContent = "Editing Product";
    renderPhotoPreviews();
    renderSpecRows();
    switchTab("add");
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0 || isUploading) return;
    isUploading = true;
    const dzText = document.getElementById("dropzoneText");
    const origText = dzText.textContent;
    dzText.textContent = `Uploading ${files.length} photo(s) to cloud...`;

    let added = 0;
    for (const file of files) {
      const res = await S.uploadProductImageAsync(file);
      if (res.ok) {
        uploadedPhotos.push(res.url);
        added++;
      } else {
        UI.toast(res.error || "Photo upload failed", "error");
      }
    }
    dzText.textContent = origText;
    isUploading = false;
    if (added > 0) {
      renderPhotoPreviews();
      UI.toast(`Uploaded ${added} photo(s) to cloud!`, "success");
    }
  }

  /* ==================== CATEGORIES TAB ==================== */
  function renderCategoriesTab() {
    const cats = S.getCategories();
    const products = S.getProducts();
    document.getElementById("categoriesManageGrid").innerHTML = cats
      .map((c) => {
        const count = products.filter((p) => p.category === c.id).length;
        const subs = Array.isArray(c.subcategories) ? c.subcategories : [];
        const subsHtml = subs.length
          ? subs.map((s) => {
              const sCount = products.filter((p) => p.category === c.id && p.subcategory === s.id).length;
              return `<span class="sub-chip">${S.escapeHtml(s.name)}${sCount ? ` (${sCount})` : ""} <button type="button" data-del-sub="${S.escapeHtml(c.id)}|${S.escapeHtml(s.id)}" ${sCount > 0 ? "disabled" : ""}>&times;</button></span>`;
            }).join("")
          : `<span style="font-size:0.78rem;color:var(--text-400);">No subcategories yet</span>`;

        return `
          <div class="cat-tree-card">
            <div class="cat-tree-card__head">
              <div>
                <strong>${S.escapeHtml(c.name)}</strong>
                <div style="font-size:0.76rem;color:var(--text-500);">${count} product(s) &bull; ${subs.length} subcategor${subs.length === 1 ? "y" : "ies"}</div>
              </div>
              <button type="button" class="btn btn--danger-outline btn--sm" data-del-cat="${S.escapeHtml(c.id)}" ${count > 0 ? "disabled" : ""}>Delete</button>
            </div>
            <div class="sub-chip-list">${subsHtml}</div>
            <form class="sub-add-inline" data-add-sub-form="${S.escapeHtml(c.id)}">
              <input type="text" placeholder="Add subcategory..." required />
              <button type="submit" class="btn btn--outline btn--sm">+ Add</button>
            </form>
          </div>`;
      }).join("");

    document.querySelectorAll("[data-del-cat]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const res = await S.deleteCategoryAsync(btn.dataset.delCat);
        if (res.ok) { UI.renderHeader("admin"); renderCategoriesTab(); refreshCategorySelects(); UI.toast("Category deleted"); }
        else UI.toast(res.error || "Could not delete category", "error");
      });
    });

    document.querySelectorAll("[data-del-sub]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const [catId, subId] = btn.dataset.delSub.split("|");
        const res = await S.deleteSubcategoryAsync(catId, subId);
        if (res.ok) { renderCategoriesTab(); refreshCategorySelects(); UI.toast("Subcategory deleted"); }
        else UI.toast(res.error || "Could not delete subcategory", "error");
      });
    });

    document.querySelectorAll("[data-add-sub-form]").forEach((form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const input = form.querySelector("input");
        const res = await S.addSubcategoryAsync(form.dataset.addSubForm, input.value);
        if (res.ok) { UI.toast(`Added "${res.subcategory.name}"!`, "success"); renderCategoriesTab(); refreshCategorySelects(); }
        else UI.toast(res.error || "Could not add subcategory", "error");
      });
    });
  }

  /* ==================== ORDERS TAB ==================== */
  function renderOrdersTab() {
    const orders = S.getAdminOrders();
    const settings = S.getSettings();
    document.getElementById("adminOrderCount").textContent = `${orders.length} order(s)`;
    const mount = document.getElementById("adminOrdersMount");
    if (orders.length === 0) {
      mount.innerHTML = `<div class="empty-card" style="padding:2rem 1rem;"><h3>No customer orders yet</h3><p>Orders submitted on the storefront appear here live.</p></div>`;
      return;
    }

    mount.innerHTML = orders
      .map((o) => {
        const dt = o.createdAt ? new Date(o.createdAt).toLocaleString("en-IN") : "";
        const itemsTxt = (o.items || []).map((i) => `${S.escapeHtml(i.name)} × ${i.qty}`).join(", ");
        const payMethod = o.paymentMethod || "COD / Pay at Store";
        const payStatus = o.paymentStatus || (payMethod === "Direct UPI QR" ? "Pending Verification" : "COD Pending");
        const tStatus = o.trackingStatus || "Order Placed";
        const isUpiPending = payMethod === "Direct UPI QR" && payStatus === "Pending Verification";
        const payBadgeCls =
          payStatus === "Paid (Verified)"
            ? "pay-badge--verified"
            : payStatus === "Pending Verification"
            ? "pay-badge--pending"
            : payStatus === "Refunded"
            ? "pay-badge--refunded"
            : "pay-badge--unpaid";

        return `
          <div class="order-card">
            <div class="order-card__head">
              <div>
                <strong>#${S.escapeHtml(o.id)}</strong> • ${S.escapeHtml(o.customer?.name || "Customer")}
                <div style="font-size:0.78rem;color:var(--text-500);">${S.escapeHtml(dt)} ${o.customer?.phone ? `• ${S.escapeHtml(o.customer.phone)}` : ""}</div>
                ${o.customer?.address ? `<div style="font-size:0.78rem;color:var(--text-700);">Address: ${S.escapeHtml(o.customer.address)} (${S.escapeHtml(o.preference || "")})</div>` : `<div style="font-size:0.78rem;color:var(--text-500);">${S.escapeHtml(o.preference || "")}</div>`}
              </div>
              <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;justify-content:flex-end;">
                <strong>${S.escapeHtml(o.totals ? S.formatTotalsLabel(o.totals, settings) : "—")}</strong>
                <button type="button" class="btn btn--outline btn--sm" data-admin-inv="${S.escapeHtml(o.id)}">${UI.svgIcon("printer", 14)} Invoice</button>
                <select data-order-status="${S.escapeHtml(o.id)}" aria-label="Order status" style="padding:0.3rem 0.5rem;border:1px solid var(--border-strong);border-radius:6px;font-size:0.8rem;font-weight:600;">
                  ${["New Order", "Payment Pending Verification", "Sent via Email", "Confirmed", "Completed", "Cancelled"]
                    .map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`)
                    .join("")}
                </select>
              </div>
            </div>
            <div style="font-size:0.86rem;color:var(--text-700);margin-bottom:0.55rem;">${itemsTxt}</div>
            <div class="order-pay-bar">
              <div style="display:flex;align-items:center;gap:0.45rem;flex-wrap:wrap;">
                <span class="pay-badge pay-badge--method">${S.escapeHtml(payMethod)}</span>
                <span class="pay-badge ${payBadgeCls}">${S.escapeHtml(payStatus)}</span>
                ${o.utrNumber ? `<span class="pay-utr">UTR: <strong>${S.escapeHtml(o.utrNumber)}</strong></span>` : ""}
              </div>
              <div style="display:flex;align-items:center;gap:0.55rem;flex-wrap:wrap;">
                <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.76rem;font-weight:600;color:var(--text-500);">
                  Tracking:
                  <select data-track-status="${S.escapeHtml(o.id)}" aria-label="Tracking status" style="padding:0.25rem 0.45rem;border:1px solid var(--border-strong);border-radius:6px;font-size:0.78rem;font-weight:600;background:#fff;">
                    ${["Order Placed", "Payment Verified", "Packed", "Out for Delivery", "Delivered", "Cancelled"]
                      .map((s) => `<option value="${s}" ${tStatus === s ? "selected" : ""}>${s}</option>`)
                      .join("")}
                  </select>
                </label>
                <label style="display:inline-flex;align-items:center;gap:0.35rem;font-size:0.76rem;font-weight:600;color:var(--text-500);">
                  Payment:
                  <select data-pay-status="${S.escapeHtml(o.id)}" aria-label="Payment status" style="padding:0.25rem 0.45rem;border:1px solid var(--border-strong);border-radius:6px;font-size:0.78rem;font-weight:600;background:#fff;">
                    ${["Pending Verification", "Paid (Verified)", "COD Pending", "Unpaid", "Awaiting Final Price", "Refunded"]
                      .map((s) => `<option value="${s}" ${payStatus === s ? "selected" : ""}>${s}</option>`)
                      .join("")}
                  </select>
                </label>
              </div>
            </div>
            ${isUpiPending ? `<div class="order-verify-tip">Verify UTR / amount inside your Bank, GPay or PhonePe app before marking <strong>Paid (Verified)</strong> and dispatching.</div>` : ""}
          </div>`;
      }).join("");

    mount.querySelectorAll("[data-order-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const res = await S.updateOrderStatusAsync(sel.dataset.orderStatus, sel.value);
        UI.toast(res.ok ? "Order status updated!" : res.error || "Update failed", res.ok ? "success" : "error");
      });
    });

    mount.querySelectorAll("[data-pay-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const res = await S.updateOrderPaymentStatusAsync(sel.dataset.payStatus, sel.value);
        if (res.ok) {
          UI.toast("Payment status updated!", "success");
          renderOrdersTab();
        } else {
          UI.toast(res.error || "Could not update payment status", "error");
        }
      });
    });

    mount.querySelectorAll("[data-track-status]").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const res = await S.updateOrderTrackingAsync(sel.dataset.trackStatus, sel.value);
        UI.toast(res.ok ? "Tracking status updated!" : res.error || "Update failed", res.ok ? "success" : "error");
      });
    });

    mount.querySelectorAll("[data-admin-inv]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const ord = S.getAdminOrders().find((x) => x.id === btn.dataset.adminInv);
        if (ord) UI.openInvoiceModal(ord);
      });
    });
  }

  /* ==================== SETTINGS TAB ==================== */
  function renderQrPreview(url) {
    const box = document.getElementById("stUpiQrPreview");
    const remBtn = document.getElementById("removeQrBtn");
    const clean = String(url || "").trim();
    if (clean) {
      box.innerHTML = `<img src="${S.escapeHtml(S.resolveAssetUrl(clean))}" alt="UPI QR preview" />`;
      remBtn.hidden = false;
    } else {
      box.innerHTML = `<span class="hint">No QR uploaded</span>`;
      remBtn.hidden = true;
    }
  }

  function loadSettingsForm() {
    const st = S.getSettings();
    document.getElementById("stStoreName").value = st.storeName || "";
    document.getElementById("stAnnouncement").value = st.announcementText || "";
    document.getElementById("stPhone").value = st.phoneDisplay || "";
    document.getElementById("stEmail").value = st.email || "";
    document.getElementById("stStreet").value = st.streetAddress || "";
    document.getElementById("stLandmark").value = st.landmark || "";
    document.getElementById("stHours").value = st.openingHours || "";
    document.getElementById("stEnableUpi").checked = st.enableUpi !== false;
    document.getElementById("stEnableCod").checked = st.enableCod !== false;
    document.getElementById("stUpiId").value = st.upiId || "";
    document.getElementById("stUpiPayee").value = st.upiPayeeName || st.storeName || "Happy Electronics";
    document.getElementById("stUpiQrUrl").value = st.upiQrUrl || "";
    document.getElementById("stPaymentNote").value = st.paymentInstructions || "";
    renderQrPreview(st.upiQrUrl || "");
  }

  /* ==================== EVENTS ==================== */
  function bindEvents() {
    // Login form
    document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("loginEmail").value.trim();
      const password = document.getElementById("loginPassword").value;
      const errBox = document.getElementById("loginErrorBox");
      const btn = document.getElementById("loginSubmitBtn");

      errBox.hidden = true;
      btn.disabled = true;
      btn.textContent = "Signing in...";

      const res = await S.signInAdmin(email, password);
      btn.disabled = false;
      btn.textContent = "Sign In to Admin";

      if (!res.ok) {
        errBox.textContent = res.error || "Invalid login credentials.";
        errBox.hidden = false;
        return;
      }

      const isAdmin = await S.amIAdminAsync();
      if (!isAdmin) {
        await S.signOutAdmin();
        errBox.textContent = "Access denied. This account is a customer account, not an Admin account.";
        errBox.hidden = false;
        return;
      }

      await S.init(true);
      await S.fetchAdminOrdersAsync();
      showApp(res.session);
      refreshCategorySelects();
      switchTab("overview");
      UI.toast("Welcome back, Admin!", "success");
    });

    document.getElementById("adminSignOutBtn").addEventListener("click", async () => {
      await S.signOutAdmin();
      showApp(null);
      UI.toast("Signed out safely");
    });

    document.getElementById("refreshCloudBtn").addEventListener("click", async () => {
      await S.init(true);
      await S.fetchAdminOrdersAsync();
      renderOverview();
      UI.renderHeader("admin");
      UI.toast("Live cloud data refreshed!", "success");
    });

    document.getElementById("adminTabs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tab]");
      if (!btn) return;
      if (btn.dataset.tab === "add" && !document.getElementById("pfId").value) resetProductForm();
      switchTab(btn.dataset.tab);
    });

    document.getElementById("ovAddBtn").addEventListener("click", () => { resetProductForm(); switchTab("add"); });
    document.getElementById("mgrAddBtn").addEventListener("click", () => { resetProductForm(); switchTab("add"); });
    document.getElementById("ovManageBtn").addEventListener("click", () => switchTab("products"));
    document.getElementById("ovViewAllProducts").addEventListener("click", () => switchTab("products"));
    document.getElementById("ovOrdersBtn").addEventListener("click", () => switchTab("orders"));
    document.getElementById("ovSettingsBtn").addEventListener("click", () => switchTab("settings"));
    document.getElementById("adminSearchInput").addEventListener("input", renderProductsTable);
    document.getElementById("adminCatFilter").addEventListener("change", renderProductsTable);

    document.getElementById("exportBackupBtn").addEventListener("click", () => {
      const blob = new Blob([S.exportBackupJson()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `happy-electronics-cloud-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      UI.toast("Backup JSON downloaded!", "success");
    });

    // Dropzone & Photo Uploads
    const dz = document.getElementById("photoDropzone");
    const fileInput = document.getElementById("pfPhotoInput");
    dz.addEventListener("click", () => fileInput.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("is-drag"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("is-drag"));
    dz.addEventListener("drop", (e) => { e.preventDefault(); dz.classList.remove("is-drag"); handleFiles(e.dataTransfer.files); });
    fileInput.addEventListener("change", (e) => { handleFiles(e.target.files); e.target.value = ""; });

    document.getElementById("addImageUrlBtn").addEventListener("click", () => {
      const inp = document.getElementById("pfImageUrlInput");
      const val = inp.value.trim();
      if (!val) return;
      if (!S.isSafeImageUrl(val)) {
        UI.toast("Only valid https:// or assets/ image links are allowed.", "error");
        return;
      }
      uploadedPhotos.push(val);
      inp.value = "";
      renderPhotoPreviews();
      UI.toast("Photo link added!");
    });

    document.getElementById("addSpecRowBtn").addEventListener("click", () => { specRows.push({ k: "", v: "" }); renderSpecRows(); });
    document.getElementById("cancelEditBtn").addEventListener("click", () => { resetProductForm(); switchTab("products"); });
    document.getElementById("resetProductFormBtn").addEventListener("click", resetProductForm);
    document.getElementById("pfCategory").addEventListener("change", () => refreshSubcategorySelect(""));
    document.getElementById("jumpManageCatsBtn").addEventListener("click", () => switchTab("categories"));

    document.getElementById("quickAddSubBtn").addEventListener("click", async () => {
      const catId = document.getElementById("pfCategory").value;
      const inp = document.getElementById("quickSubNameInput");
      const res = await S.addSubcategoryAsync(catId, inp.value);
      if (res.ok) { inp.value = ""; refreshSubcategorySelect(res.subcategory.id); UI.toast(`Added "${res.subcategory.name}"!`, "success"); }
      else UI.toast(res.error || "Could not add subcategory", "error");
    });

    document.getElementById("productForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (isUploading) { UI.toast("Please wait for photos to finish uploading."); return; }
      const name = document.getElementById("pfName").value.trim();
      if (!name) { UI.toast("Please enter a product name.", "error"); document.getElementById("pfName").focus(); return; }

      const specs = {};
      specRows.forEach(({ k, v }) => { if (k.trim() && v.trim()) specs[k.trim()] = v.trim(); });

      const btn = document.getElementById("saveProductBtn");
      const isEdit = Boolean(document.getElementById("pfId").value);
      btn.disabled = true;
      btn.textContent = "Saving to cloud...";

      const res = await S.upsertProductAsync({
        id: document.getElementById("pfId").value || undefined,
        name,
        brand: document.getElementById("pfBrand").value,
        category: document.getElementById("pfCategory").value,
        subcategory: document.getElementById("pfSubcategory").value,
        sku: document.getElementById("pfSku").value,
        stock: document.getElementById("pfStock").value,
        price: document.getElementById("pfPrice").value,
        mrp: document.getElementById("pfMrp").value,
        featured: document.getElementById("pfFeatured").checked,
        shortDescription: document.getElementById("pfShortDesc").value,
        description: document.getElementById("pfDesc").value,
        specs,
        images: uploadedPhotos
      });

      btn.disabled = false;
      btn.textContent = isEdit ? "Update Product" : "Save Product";

      if (!res.ok) { UI.toast(res.error || "Could not save product", "error"); return; }
      UI.toast(isEdit ? "Product updated live!" : "Product added live to store!", "success");
      resetProductForm();
      switchTab("products");
    });

    document.getElementById("addCategoryForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const res = await S.addCategoryAsync(
        document.getElementById("newCatName").value.trim(),
        document.getElementById("newCatDesc").value.trim(),
        document.getElementById("newCatImage").value.trim() || "assets/images/about-showroom.jpg"
      );
      if (res.ok) {
        document.getElementById("addCategoryForm").reset();
        UI.renderHeader("admin");
        renderCategoriesTab();
        refreshCategorySelects();
        UI.toast(`Added category "${res.category.name}"!`, "success");
      } else {
        UI.toast(res.error || "Could not add category", "error");
      }
    });

    // QR Photo Upload in Store Settings
    const qrBtn = document.getElementById("uploadQrBtn");
    const qrInput = document.getElementById("stUpiQrFile");
    const qrUrlInp = document.getElementById("stUpiQrUrl");
    const qrRemBtn = document.getElementById("removeQrBtn");

    qrBtn.addEventListener("click", () => qrInput.click());
    qrInput.addEventListener("change", async () => {
      const file = qrInput.files?.[0];
      qrInput.value = "";
      if (!file) return;
      qrBtn.disabled = true;
      qrBtn.textContent = "Uploading QR...";
      const res = await S.uploadQrImageAsync(file);
      qrBtn.disabled = false;
      qrBtn.textContent = "Upload QR Photo";
      if (res.ok) {
        qrUrlInp.value = res.url;
        renderQrPreview(res.url);
        UI.toast("QR uploaded! Click 'Save Store Settings' to go live.", "success");
      } else {
        UI.toast(res.error || "QR upload failed", "error");
      }
    });
    qrUrlInp.addEventListener("input", () => renderQrPreview(qrUrlInp.value));
    qrRemBtn.addEventListener("click", () => {
      qrUrlInp.value = "";
      renderQrPreview("");
    });

    document.getElementById("settingsForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const qrVal = document.getElementById("stUpiQrUrl").value.trim();
      if (qrVal && !S.isSafeImageUrl(qrVal)) {
        UI.toast("QR image URL must be an https:// link or uploaded photo.", "error");
        return;
      }
      const res = await S.saveSettingsAsync({
        storeName: document.getElementById("stStoreName").value.trim() || "Happy Electronics",
        announcementText: document.getElementById("stAnnouncement").value.trim(),
        phoneDisplay: document.getElementById("stPhone").value.trim(),
        email: document.getElementById("stEmail").value.trim(),
        streetAddress: document.getElementById("stStreet").value.trim(),
        landmark: document.getElementById("stLandmark").value.trim(),
        openingHours: document.getElementById("stHours").value.trim(),
        enableUpi: document.getElementById("stEnableUpi").checked,
        enableCod: document.getElementById("stEnableCod").checked,
        upiId: document.getElementById("stUpiId").value.trim(),
        upiPayeeName: document.getElementById("stUpiPayee").value.trim() || "Happy Electronics",
        upiQrUrl: qrVal,
        paymentInstructions: document.getElementById("stPaymentNote").value.trim()
      });
      if (res.ok) { UI.renderHeader("admin"); UI.renderFooter(); UI.toast("Store & payment settings saved live!", "success"); }
      else UI.toast(res.error || "Could not save settings", "error");
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    UI.renderHeader("admin");
    UI.renderFooter();
    bindEvents();
    await S.init();
    UI.renderHeader("admin");
    UI.renderFooter();

    const session = await S.getSession();
    if (session && (await S.amIAdminAsync())) {
      await S.fetchAdminOrdersAsync();
      showApp(session);
      refreshCategorySelects();
      switchTab(new URLSearchParams(window.location.search).get("tab") || "overview");
    } else {
      if (session) await S.signOutAdmin();
      showApp(null);
    }
  });
})();
