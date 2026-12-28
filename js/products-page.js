(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  const params = new URLSearchParams(window.location.search);
  const state = {
    category: params.get("category") || "all",
    subcategory: params.get("subcategory") || "all",
    q: params.get("q") || "",
    minPrice: null,
    maxPrice: null,
    inStockOnly: false,
    sort: "newest"
  };

  function syncUrl() {
    const next = new URLSearchParams();
    if (state.category && state.category !== "all") next.set("category", state.category);
    if (state.subcategory && state.subcategory !== "all") next.set("subcategory", state.subcategory);
    if (state.q.trim()) next.set("q", state.q.trim());
    const qs = next.toString();
    window.history.replaceState({}, "", qs ? `products.html?${qs}` : "products.html");
  }

  function renderCategorySidebar() {
    const products = S.getProducts();
    const cats = S.getCategories();
    const wrap = document.getElementById("filterCategoryList");

    const rows = [
      { id: "all", name: "All Categories", count: products.length },
      ...cats.map((c) => ({
        id: c.id,
        name: c.name,
        count: products.filter((p) => p.category === c.id).length
      }))
    ];

    wrap.innerHTML = rows
      .map(
        (r) => `
        <button type="button" class="filter-cat-btn ${state.category === r.id ? "is-active" : ""}" data-cat="${S.escapeHtml(r.id)}">
          <span>${S.escapeHtml(r.name)}</span>
          <span class="cnt">${r.count}</span>
        </button>`
      )
      .join("");

    // Subcategory sidebar when a specific category with subcategories is selected
    const subGroup = document.getElementById("filterSubcategoryGroup");
    const subList = document.getElementById("filterSubcategoryList");
    const subs = state.category !== "all" ? S.getSubcategories(state.category) : [];
    if (subs.length === 0) {
      subGroup.hidden = true;
      subList.innerHTML = "";
    } else {
      subGroup.hidden = false;
      const catProds = products.filter((p) => p.category === state.category);
      const subRows = [
        { id: "all", name: "All in Category", count: catProds.length },
        ...subs.map((s) => ({
          id: s.id,
          name: s.name,
          count: catProds.filter((p) => p.subcategory === s.id).length
        }))
      ];
      subList.innerHTML = subRows
        .map(
          (r) => `
          <button type="button" class="filter-cat-btn ${state.subcategory === r.id ? "is-active" : ""}" data-subcat="${S.escapeHtml(r.id)}">
            <span>${S.escapeHtml(r.name)}</span>
            <span class="cnt">${r.count}</span>
          </button>`
        )
        .join("");
    }
  }

  function getFiltered() {
    const q = state.q.trim().toLowerCase();
    let list = S.getProducts().filter((p) => {
      if (state.category !== "all" && p.category !== state.category) return false;
      if (state.subcategory !== "all" && p.subcategory !== state.subcategory) return false;
      if (state.inStockOnly && (Number(p.stock) || 0) <= 0) return false;
      if (state.minPrice !== null) {
        if (!S.hasValidPrice(p) || p.price < state.minPrice) return false;
      }
      if (state.maxPrice !== null) {
        if (!S.hasValidPrice(p) || p.price > state.maxPrice) return false;
      }
      if (q) {
        const cat = S.getCategoryById(p.category).name;
        const sub = p.subcategory ? S.getSubcategoryById(p.category, p.subcategory)?.name || "" : "";
        const specsText = p.specs ? Object.entries(p.specs).map(([k, v]) => `${k} ${v}`).join(" ") : "";
        const hay = `${p.name} ${p.brand || ""} ${p.sku || ""} ${p.shortDescription || ""} ${p.description || ""} ${cat} ${sub} ${specsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === "price-asc") {
      list = [...list].sort((a, b) => (S.hasValidPrice(a) ? a.price : Infinity) - (S.hasValidPrice(b) ? b.price : Infinity));
    } else if (state.sort === "price-desc") {
      list = [...list].sort((a, b) => (S.hasValidPrice(b) ? b.price : -1) - (S.hasValidPrice(a) ? a.price : -1));
    } else if (state.sort === "name-asc") {
      list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    } else if (state.sort === "stock-desc") {
      list = [...list].sort((a, b) => (b.stock || 0) - (a.stock || 0));
    } else {
      list = [...list].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    }
    return list;
  }

  function renderChips() {
    const chips = [];
    if (state.category !== "all") {
      chips.push({ label: `Category: ${S.getCategoryById(state.category).name}`, key: "category" });
    }
    if (state.subcategory !== "all" && state.category !== "all") {
      const sub = S.getSubcategoryById(state.category, state.subcategory);
      if (sub) chips.push({ label: `Subcategory: ${sub.name}`, key: "subcategory" });
    }
    if (state.q.trim()) chips.push({ label: `Search: "${state.q.trim()}"`, key: "q" });
    if (state.minPrice !== null) chips.push({ label: `Min ₹${state.minPrice}`, key: "minPrice" });
    if (state.maxPrice !== null) chips.push({ label: `Max ₹${state.maxPrice}`, key: "maxPrice" });
    if (state.inStockOnly) chips.push({ label: "In Stock Only", key: "inStockOnly" });

    document.getElementById("activeChips").innerHTML = chips
      .map((c) => `<span class="chip">${S.escapeHtml(c.label)} <button type="button" data-clear-chip="${c.key}" aria-label="Remove filter">&times;</button></span>`)
      .join("");
  }

  function render() {
    renderCategorySidebar();
    renderChips();

    const allProducts = S.getProducts();
    const list = getFiltered();
    const catName = state.category === "all" ? "All Products" : S.getCategoryById(state.category).name;

    document.getElementById("crumbCurrent").textContent = catName;
    document.getElementById("listingTitle").textContent = state.q.trim() ? `Results for "${state.q.trim()}"` : catName;
    document.getElementById("listingCount").textContent = `${list.length} ${list.length === 1 ? "product" : "products"}`;

    const grid = document.getElementById("listingGrid");
    const empty = document.getElementById("listingEmptyMount");

    if (allProducts.length === 0) {
      grid.innerHTML = "";
      empty.innerHTML = `
        <div class="empty-card">
          <div class="empty-card__icon">${UI.svgIcon("box", 28)}</div>
          <h2>No products added yet</h2>
          <p>This store starts with an empty catalog so no fake products or fake prices are displayed. Add your real products (with photos, MRP, selling price, description &amp; stock) from the Admin Dashboard.</p>
          <div class="empty-card__actions">
            <a href="admin.html?tab=add" class="btn btn--primary">${UI.svgIcon("plus", 15)} Add Your First Product</a>
            <a href="index.html" class="btn btn--outline">Back to Home</a>
          </div>
        </div>`;
      return;
    }

    if (list.length === 0) {
      grid.innerHTML = "";
      empty.innerHTML = `
        <div class="empty-card">
          <div class="empty-card__icon">${UI.svgIcon("search", 26)}</div>
          <h3>No matching products found</h3>
          <p>Try removing some filters or searching with a different keyword.</p>
          <div class="empty-card__actions">
            <button type="button" class="btn btn--primary" id="emptyResetBtn">Clear All Filters</button>
          </div>
        </div>`;
      document.getElementById("emptyResetBtn").addEventListener("click", resetAll);
      return;
    }

    empty.innerHTML = "";
    grid.innerHTML = list.map(UI.buildProductCardHtml).join("");
  }

  function resetAll() {
    state.category = "all";
    state.subcategory = "all";
    state.q = "";
    state.minPrice = null;
    state.maxPrice = null;
    state.inStockOnly = false;
    state.sort = "newest";
    document.getElementById("minPriceInput").value = "";
    document.getElementById("maxPriceInput").value = "";
    document.getElementById("inStockOnlyToggle").checked = false;
    document.getElementById("sortSelect").value = "newest";
    const globalInput = document.getElementById("globalSearchInput");
    const globalCat = document.getElementById("globalSearchCat");
    if (globalInput) globalInput.value = "";
    if (globalCat) globalCat.value = "all";
    syncUrl();
    render();
  }

  function bindEvents() {
    document.getElementById("filterCategoryList").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat;
      state.subcategory = "all";
      syncUrl();
      render();
      document.getElementById("filterPanel").classList.remove("is-open");
    });

    document.getElementById("filterSubcategoryList").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-subcat]");
      if (!btn) return;
      state.subcategory = btn.dataset.subcat;
      syncUrl();
      render();
      document.getElementById("filterPanel").classList.remove("is-open");
    });

    document.getElementById("applyPriceBtn").addEventListener("click", () => {
      const minRaw = document.getElementById("minPriceInput").value;
      const maxRaw = document.getElementById("maxPriceInput").value;
      state.minPrice = minRaw === "" ? null : Number(minRaw);
      state.maxPrice = maxRaw === "" ? null : Number(maxRaw);
      render();
    });

    document.getElementById("inStockOnlyToggle").addEventListener("change", (e) => {
      state.inStockOnly = e.target.checked;
      render();
    });

    document.getElementById("sortSelect").addEventListener("change", (e) => {
      state.sort = e.target.value;
      render();
    });

    document.getElementById("clearAllFiltersBtn").addEventListener("click", resetAll);

    document.getElementById("activeChips").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-clear-chip]");
      if (!btn) return;
      const key = btn.dataset.clearChip;
      if (key === "category") { state.category = "all"; state.subcategory = "all"; }
      if (key === "subcategory") state.subcategory = "all";
      if (key === "q") {
        state.q = "";
        const gi = document.getElementById("globalSearchInput");
        if (gi) gi.value = "";
      }
      if (key === "minPrice") { state.minPrice = null; document.getElementById("minPriceInput").value = ""; }
      if (key === "maxPrice") { state.maxPrice = null; document.getElementById("maxPriceInput").value = ""; }
      if (key === "inStockOnly") { state.inStockOnly = false; document.getElementById("inStockOnlyToggle").checked = false; }
      syncUrl();
      render();
    });

    document.getElementById("mobileFilterToggle").addEventListener("click", () => {
      document.getElementById("filterPanel").classList.toggle("is-open");
    });

    UI.bindProductCardActions(document.getElementById("listingGrid"));
  }

  document.addEventListener("DOMContentLoaded", () => {
    UI.renderHeader("products");
    UI.renderFooter();
    bindEvents();
    render();
  });
})();
