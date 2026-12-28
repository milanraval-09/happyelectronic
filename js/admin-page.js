(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  let uploadedPhotos = [];
  let specRows = [];

  function switchTab(tabName) {
    const tabs = ["overview", "products", "add", "categories", "orders", "settings"];
    const target = tabs.includes(tabName) ? tabName : "overview";

    tabs.forEach((t) => {
      document.getElementById(`tab-${t}`).hidden = t !== target;
    });
    document.querySelectorAll("#adminTabs button").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tab === target);
    });

    if (target === "overview") renderOverview();
    if (target === "products") renderProductsTable();
    if (target === "add") refreshCategorySelects();
    if (target === "categories") renderCategoriesTab();
    if (target === "orders") renderOrdersTab();
    if (target === "settings") loadSettingsForm();
    updateStorageMeter();
  }

  function updateStorageMeter() {
    const usage = S.getStorageUsage();
    document.getElementById("storageText").textContent = `${usage.usedKB} KB / ~${usage.approxLimitKB} KB (${usage.pct}%)`;
    document.getElementById("storageBarFill").style.width = `${usage.pct}%`;
  }

  function refreshSubcategorySelect(selectedSub = "") {
    const catId = document.getElementById("pfCategory").value;
    const subSel = document.getElementById("pfSubcategory");
    if (!subSel) return;
    const subs = S.getSubcategories(catId);
    subSel.innerHTML = `<option value="">None / General</option>` + subs
      .map((s) => `<option value="${S.escapeHtml(s.id)}">${S.escapeHtml(s.name)}</option>`)
      .join("");
    if (selectedSub && subs.some((s) => s.id === selectedSub)) {
      subSel.value = selectedSub;
    } else {
      subSel.value = "";
    }
  }

  function refreshCategorySelects() {
    const cats = S.getCategories();
    const pfCat = document.getElementById("pfCategory");
    const prevPf = pfCat.value;
    const prevSub = document.getElementById("pfSubcategory")?.value || "";
    pfCat.innerHTML = cats
      .map((c) => `<option value="${S.escapeHtml(c.id)}">${S.escapeHtml(c.name)}</option>`)
      .join("");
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
    const orders = S.getOrders();
    const totalUnits = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
    const lowStock = products.filter((p) => p.stock > 0 && p.stock <= 3).length;
    const outStock = products.filter((p) => (Number(p.stock) || 0) === 0).length;

    document.getElementById("overviewStats").innerHTML = `
      <div class="stat-card"><small>Total Products</small><strong>${products.length}</strong></div>
      <div class="stat-card"><small>Stock Units</small><strong>${totalUnits}</strong></div>
      <div class="stat-card stat-card--warn"><small>Low Stock (&le;3)</small><strong>${lowStock}</strong></div>
      <div class="stat-card stat-card--danger"><small>Out of Stock</small><strong>${outStock}</strong></div>
      <div class="stat-card"><small>Categories</small><strong>${cats.length}</strong></div>
      <div class="stat-card"><small>Saved Orders</small><strong>${orders.length}</strong></div>
    `;

    const recentMount = document.getElementById("overviewRecentMount");
    if (products.length === 0) {
      recentMount.innerHTML = `
        <div class="empty-card" style="padding:2rem 1rem;">
          <h3>No products added yet</h3>
          <p>Click <strong>+ Add New Product</strong> above to upload your first product with photos, price, MRP, and stock.</p>
        </div>`;
      return;
    }
    recentMount.innerHTML = buildProductsTableHtml(products.slice(0, 5));
    bindTableActions(recentMount);
  }

  /* ==================== MANAGE PRODUCTS TABLE ==================== */
  function buildProductsTableHtml(list) {
    const settings = S.getSettings();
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
                      <button type="button" class="btn btn--outline btn--sm" data-stk-dec="${S.escapeHtml(p.id)}" aria-label="Decrease stock">&minus;</button>
                      <input type="number" min="0" value="${st.qty}" data-stk-input="${S.escapeHtml(p.id)}" aria-label="Stock for ${S.escapeHtml(p.name)}" />
                      <button type="button" class="btn btn--outline btn--sm" data-stk-inc="${S.escapeHtml(p.id)}" aria-label="Increase stock">+</button>
                    </div>
                  </td>
                  <td><span class="stock-pill stock-pill--${st.status}">${S.escapeHtml(st.label)}</span></td>
                  <td>
                    <div class="admin-row-actions">
                      <a href="product.html?id=${encodeURIComponent(p.id)}" class="btn btn--outline btn--sm" title="View Product">View</a>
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
      mount.innerHTML = `
        <div class="empty-card" style="padding:2rem 1rem;">
          <h3>No products found</h3>
          <p>Add a new product or clear your search filter.</p>
          <button type="button" class="btn btn--primary btn--sm" id="emptyAddBtn">+ Add Product</button>
        </div>`;
      document.getElementById("emptyAddBtn")?.addEventListener("click", () => {
        resetProductForm();
        switchTab("add");
      });
      return;
    }

    mount.innerHTML = buildProductsTableHtml(list);
    bindTableActions(mount);
  }

  function bindTableActions(root) {
    root.querySelectorAll("[data-stk-dec]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = S.getProductById(btn.dataset.stkDec);
        if (!p) return;
        S.updateProductStock(p.id, Math.max(0, (p.stock || 0) - 1));
        UI.toast(`Updated stock for "${p.name}"`);
        renderProductsTable();
        renderOverview();
      });
    });
    root.querySelectorAll("[data-stk-inc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = S.getProductById(btn.dataset.stkInc);
        if (!p) return;
        S.updateProductStock(p.id, (p.stock || 0) + 1);
        UI.toast(`Updated stock for "${p.name}"`);
        renderProductsTable();
        renderOverview();
      });
    });
    root.querySelectorAll("[data-stk-input]").forEach((inp) => {
      inp.addEventListener("change", () => {
        const p = S.getProductById(inp.dataset.stkInput);
        if (!p) return;
        S.updateProductStock(p.id, Math.max(0, Number(inp.value) || 0));
        UI.toast(`Stock saved for "${p.name}"`);
        renderProductsTable();
        renderOverview();
      });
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
          message: "This will permanently remove the product from your local store catalog.",
          confirmLabel: "Delete Product",
          danger: true
        });
        if (ok) {
          S.deleteProduct(p.id);
          UI.refreshCartBadge();
          UI.toast("Product deleted");
          renderProductsTable();
          renderOverview();
          updateStorageMeter();
        }
      });
    });
  }

  /* ==================== ADD / EDIT PRODUCT FORM ==================== */
  function renderPhotoPreviews() {
    const wrap = document.getElementById("photoPreviews");
    if (uploadedPhotos.length === 0) {
      wrap.innerHTML = "";
      return;
    }
    wrap.innerHTML = uploadedPhotos
      .map(
        (src, i) => `
        <div class="photo-thumb ${i === 0 ? "is-cover" : ""}">
          ${i === 0 ? `<span class="photo-thumb__tag">Cover</span>` : ""}
          <img src="${S.escapeHtml(src)}" alt="Preview ${i + 1}" />
          <div class="photo-thumb__btns">
            ${i > 0 ? `<button type="button" data-make-cover="${i}">Cover</button>` : ""}
            <button type="button" class="del" data-del-photo="${i}">Remove</button>
          </div>
        </div>`
      )
      .join("");

    wrap.querySelectorAll("[data-make-cover]").forEach((b) => {
      b.addEventListener("click", () => {
        const idx = Number(b.dataset.makeCover);
        const [item] = uploadedPhotos.splice(idx, 1);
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

    mount.querySelectorAll("[data-spec-k]").forEach((inp) => {
      inp.addEventListener("input", () => { specRows[Number(inp.dataset.specK)].k = inp.value; });
    });
    mount.querySelectorAll("[data-spec-v]").forEach((inp) => {
      inp.addEventListener("input", () => { specRows[Number(inp.dataset.specV)].v = inp.value; });
    });
    mount.querySelectorAll("[data-spec-del]").forEach((b) => {
      b.addEventListener("click", () => {
        specRows.splice(Number(b.dataset.specDel), 1);
        renderSpecRows();
      });
    });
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
    if (files.length === 0) return;

    let added = 0;
    for (const file of files) {
      try {
        const dataUrl = await S.compressImageFile(file, 960, 0.78);
        uploadedPhotos.push(dataUrl);
        added++;
      } catch (err) {
        UI.toast(err.message || "Could not process image", "error");
      }
    }
    if (added > 0) {
      renderPhotoPreviews();
      UI.toast(`Added ${added} photo(s)!`, "success");
    }
  }

  /* ==================== CATEGORIES & SUBCATEGORIES TAB ==================== */
  function renderCategoriesTab() {
    const cats = S.getCategories();
    const products = S.getProducts();
    document.getElementById("categoriesManageGrid").innerHTML = cats
      .map((c) => {
        const count = products.filter((p) => p.category === c.id).length;
        const subs = Array.isArray(c.subcategories) ? c.subcategories : [];
        const subsHtml = subs.length
          ? subs
              .map((s) => {
                const sCount = products.filter((p) => p.category === c.id && p.subcategory === s.id).length;
                return `<span class="sub-chip">${S.escapeHtml(s.name)}${sCount ? ` (${sCount})` : ""} <button type="button" data-del-sub="${S.escapeHtml(c.id)}|${S.escapeHtml(s.id)}" aria-label="Delete ${S.escapeHtml(s.name)}" ${sCount > 0 ? "disabled title='Remove products in this subcategory first'" : ""}>&times;</button></span>`;
              })
              .join("")
          : `<span style="font-size:0.78rem;color:var(--text-400);">No subcategories yet</span>`;

        return `
          <div class="cat-tree-card">
            <div class="cat-tree-card__head">
              <div>
                <strong>${S.escapeHtml(c.name)}</strong>
                <div style="font-size:0.76rem;color:var(--text-500);">${count} product(s) &bull; ${subs.length} subcategor${subs.length === 1 ? "y" : "ies"}</div>
              </div>
              <button type="button" class="btn btn--danger-outline btn--sm" data-del-cat="${S.escapeHtml(c.id)}" ${count > 0 ? "disabled title='Remove products in this category first'" : ""}>Delete</button>
            </div>
            <div class="sub-chip-list">${subsHtml}</div>
            <form class="sub-add-inline" data-add-sub-form="${S.escapeHtml(c.id)}">
              <input type="text" placeholder="Add subcategory..." required />
              <button type="submit" class="btn btn--outline btn--sm">+ Add</button>
            </form>
          </div>`;
      })
      .join("");

    document.querySelectorAll("[data-del-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        S.deleteCategory(btn.dataset.delCat);
        UI.renderHeader("admin");
        renderCategoriesTab();
        refreshCategorySelects();
        UI.toast("Category deleted");
      });
    });

    document.querySelectorAll("[data-del-sub]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [catId, subId] = btn.dataset.delSub.split("|");
        S.deleteSubcategory(catId, subId);
        renderCategoriesTab();
        refreshCategorySelects();
        UI.toast("Subcategory deleted");
      });
    });

    document.querySelectorAll("[data-add-sub-form]").forEach((form) => {
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const input = form.querySelector("input");
        const res = S.addSubcategory(form.dataset.addSubForm, input.value);
        if (res.ok) {
          UI.toast(`Added subcategory "${res.subcategory.name}"!`, "success");
          renderCategoriesTab();
          refreshCategorySelects();
        } else {
          UI.toast(res.error || "Could not add subcategory", "error");
        }
      });
    });
  }

  /* ==================== ORDERS TAB ==================== */
  function renderOrdersTab() {
    const orders = S.getOrders();
    const settings = S.getSettings();
    document.getElementById("adminOrderCount").textContent = `${orders.length} order(s)`;
    const mount = document.getElementById("adminOrdersMount");

    if (orders.length === 0) {
      mount.innerHTML = `<div class="empty-card" style="padding:2rem 1rem;"><h3>No orders logged yet</h3><p>Orders initiated from the Cart page will appear here.</p></div>`;
      return;
    }

    mount.innerHTML = orders
      .map((o) => {
        const dt = o.createdAt ? new Date(o.createdAt).toLocaleString("en-IN") : "";
        const itemsTxt = (o.items || []).map((i) => `${S.escapeHtml(i.name)} × ${i.qty}`).join(", ");
        return `
          <div class="order-card">
            <div class="order-card__head">
              <div>
                <strong>#${S.escapeHtml(o.id)}</strong> • ${S.escapeHtml(o.customer?.name || "Customer")}
                <div style="font-size:0.78rem;color:var(--text-500);">${S.escapeHtml(dt)} ${o.customer?.phone ? `• ${S.escapeHtml(o.customer.phone)}` : ""}</div>
              </div>
              <div style="display:flex;align-items:center;gap:0.5rem;">
                <strong>${S.escapeHtml(o.totals ? S.formatTotalsLabel(o.totals, settings) : "—")}</strong>
                <select data-order-status="${S.escapeHtml(o.id)}" style="padding:0.3rem 0.5rem;border:1px solid var(--border-strong);border-radius:6px;font-size:0.8rem;font-weight:600;">
                  ${["Sent via Email", "Confirmed", "Completed", "Cancelled"]
                    .map((s) => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`)
                    .join("")}
                </select>
              </div>
            </div>
            <div style="font-size:0.86rem;color:var(--text-700);">${itemsTxt}</div>
          </div>`;
      })
      .join("");

    mount.querySelectorAll("[data-order-status]").forEach((sel) => {
      sel.addEventListener("change", () => {
        S.updateOrderStatus(sel.dataset.orderStatus, sel.value);
        UI.toast("Order status updated", "success");
      });
    });
  }

  /* ==================== SETTINGS TAB ==================== */
  function loadSettingsForm() {
    const st = S.getSettings();
    document.getElementById("stStoreName").value = st.storeName || "";
    document.getElementById("stWeb3Key").value = st.web3formsAccessKey || "";
    document.getElementById("stPhone").value = st.phoneDisplay || "";
    document.getElementById("stEmail").value = st.email || "";
    document.getElementById("stStreet").value = st.streetAddress || "";
    document.getElementById("stLandmark").value = st.landmark || "";
    document.getElementById("stHours").value = st.openingHours || "";
  }

  /* ==================== BIND EVENTS ==================== */
  function bindEvents() {
    document.getElementById("adminTabs").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-tab]");
      if (!btn) return;
      if (btn.dataset.tab === "add" && !document.getElementById("pfId").value) {
        resetProductForm();
      }
      switchTab(btn.dataset.tab);
    });

    document.getElementById("ovAddBtn").addEventListener("click", () => { resetProductForm(); switchTab("add"); });
    document.getElementById("mgrAddBtn").addEventListener("click", () => { resetProductForm(); switchTab("add"); });
    document.getElementById("ovManageBtn").addEventListener("click", () => switchTab("products"));
    document.getElementById("ovViewAllProducts").addEventListener("click", () => switchTab("products"));
    document.getElementById("ovSettingsBtn").addEventListener("click", () => switchTab("settings"));
    document.getElementById("adminSearchInput").addEventListener("input", renderProductsTable);
    document.getElementById("adminCatFilter").addEventListener("change", renderProductsTable);

    // Backup Export / Import
    document.getElementById("exportBackupBtn").addEventListener("click", () => {
      const blob = new Blob([S.exportBackupJson()], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `happy-electronics-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      UI.toast("Backup JSON downloaded!", "success");
    });

    document.getElementById("importBackupInput").addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const res = S.importBackupJson(text);
      e.target.value = "";
      if (res.ok) {
        UI.toast(`Restored ${res.count} product(s)!`, "success");
        UI.renderHeader("admin");
        renderOverview();
        updateStorageMeter();
      } else {
        UI.toast(res.error || "Import failed", "error");
      }
    });

    // Dropzone & Photo Uploads
    const dz = document.getElementById("photoDropzone");
    const fileInput = document.getElementById("pfPhotoInput");
    dz.addEventListener("click", () => fileInput.click());
    dz.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInput.click(); } });
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("is-drag"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("is-drag"));
    dz.addEventListener("drop", (e) => {
      e.preventDefault();
      dz.classList.remove("is-drag");
      handleFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener("change", (e) => {
      handleFiles(e.target.files);
      e.target.value = "";
    });

    document.getElementById("addImageUrlBtn").addEventListener("click", () => {
      const inp = document.getElementById("pfImageUrlInput");
      const val = inp.value.trim();
      if (!val) return;
      uploadedPhotos.push(val);
      inp.value = "";
      renderPhotoPreviews();
      UI.toast("Photo link added!");
    });

    document.getElementById("addSpecRowBtn").addEventListener("click", () => {
      specRows.push({ k: "", v: "" });
      renderSpecRows();
    });

    document.getElementById("cancelEditBtn").addEventListener("click", () => {
      resetProductForm();
      switchTab("products");
    });
    document.getElementById("resetProductFormBtn").addEventListener("click", resetProductForm);

    document.getElementById("pfCategory").addEventListener("change", () => refreshSubcategorySelect(""));
    document.getElementById("jumpManageCatsBtn").addEventListener("click", () => switchTab("categories"));
    document.getElementById("quickAddSubBtn").addEventListener("click", () => {
      const catId = document.getElementById("pfCategory").value;
      const inp = document.getElementById("quickSubNameInput");
      const res = S.addSubcategory(catId, inp.value);
      if (res.ok) {
        inp.value = "";
        refreshSubcategorySelect(res.subcategory.id);
        UI.toast(`Added subcategory "${res.subcategory.name}"!`, "success");
      } else {
        UI.toast(res.error || "Could not add subcategory", "error");
      }
    });

    document.getElementById("productForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("pfName").value.trim();
      if (!name) {
        UI.toast("Please enter a product name.", "error");
        document.getElementById("pfName").focus();
        return;
      }

      const specs = {};
      specRows.forEach(({ k, v }) => {
        if (k.trim() && v.trim()) specs[k.trim()] = v.trim();
      });

      const isEdit = Boolean(document.getElementById("pfId").value);
      const res = S.upsertProduct({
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

      if (!res.ok) {
        UI.toast(res.error || "Could not save product", "error");
        return;
      }

      UI.toast(isEdit ? "Product updated!" : "Product added to your store!", "success");
      resetProductForm();
      updateStorageMeter();
      switchTab("products");
    });

    // Category add
    document.getElementById("addCategoryForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const name = document.getElementById("newCatName").value.trim();
      const desc = document.getElementById("newCatDesc").value.trim();
      const image = document.getElementById("newCatImage").value.trim() || "assets/images/about-showroom.jpg";
      const res = S.addCategory(name, desc, image);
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

    // Settings save
    document.getElementById("settingsForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const res = S.saveSettings({
        storeName: document.getElementById("stStoreName").value.trim() || "Happy Electronics",
        web3formsAccessKey: document.getElementById("stWeb3Key").value.trim(),
        phoneDisplay: document.getElementById("stPhone").value.trim(),
        email: document.getElementById("stEmail").value.trim(),
        streetAddress: document.getElementById("stStreet").value.trim(),
        landmark: document.getElementById("stLandmark").value.trim(),
        openingHours: document.getElementById("stHours").value.trim()
      });
      if (res.ok) {
        UI.renderHeader("admin");
        UI.renderFooter();
        UI.toast("Store settings saved!", "success");
      } else {
        UI.toast(res.error || "Could not save settings", "error");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    UI.renderHeader("admin");
    UI.renderFooter();
    refreshCategorySelects();
    bindEvents();

    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");
    if (editId) {
      loadProductForEdit(editId);
    } else {
      switchTab(params.get("tab") || "overview");
    }
  });
})();
