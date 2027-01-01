(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  function openZoomModal(src, alt) {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `
      <div class="modal modal--zoom" role="dialog" aria-modal="true">
        <button type="button" class="btn btn--outline btn--sm" style="position:absolute;top:0.75rem;right:0.75rem;" data-close-zoom>Close &times;</button>
        <img src="${S.escapeHtml(src)}" alt="${S.escapeHtml(alt)}" />
      </div>`;
    document.body.appendChild(backdrop);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.closest("[data-close-zoom]")) {
        backdrop.remove();
      }
    });
  }

  function renderPage() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const product = id ? S.getProductById(id) : null;
    const mount = document.getElementById("pdpMount");

    if (!product) {
      mount.innerHTML = `
        <div class="empty-card">
          <div class="empty-card__icon">${UI.svgIcon("box", 28)}</div>
          <h2>Product not found</h2>
          <p>This product may have been removed or the link is incomplete.</p>
          <div class="empty-card__actions">
            <a href="products.html" class="btn btn--primary">Browse Products</a>
            <a href="index.html" class="btn btn--outline">Back to Home</a>
          </div>
        </div>`;
      return;
    }

    const settings = S.getSettings();
    const cat = S.getCategoryById(product.category);
    const sub = product.subcategory ? S.getSubcategoryById(product.category, product.subcategory) : null;
    const stock = S.getStockInfo(product);
    const hasPrice = S.hasValidPrice(product);
    const disc = S.getDiscountPercent(product);
    const rawImages = Array.isArray(product.images) && product.images.length > 0
      ? product.images
      : ["assets/images/about-showroom.jpg"];
    const images = rawImages.map((src) => S.resolveAssetUrl(src));
    const specsEntries = product.specs ? Object.entries(product.specs).filter(([k, v]) => k && v) : [];

    document.title = `${product.name} — Happy Electronics`;
    document.getElementById("pdpBreadcrumbs").innerHTML = `
      <a href="index.html">Home</a>
      <span>/</span>
      <a href="products.html">Products</a>
      <span>/</span>
      <a href="products.html?category=${encodeURIComponent(cat.id)}">${S.escapeHtml(cat.name)}</a>
      ${sub ? `<span>/</span><a href="products.html?category=${encodeURIComponent(cat.id)}&subcategory=${encodeURIComponent(sub.id)}">${S.escapeHtml(sub.name)}</a>` : ""}
      <span>/</span>
      <span>${S.escapeHtml(product.name)}</span>
    `;

    const qtyOptions = [];
    const maxQty = Math.min(20, Math.max(1, stock.qty));
    for (let i = 1; i <= maxQty; i++) {
      qtyOptions.push(`<option value="${i}">${i}</option>`);
    }

    S.recordRecentlyViewed(product.id);
    const wishActive = S.isInWishlist(product.id);
    const priceDisplay = hasPrice
      ? S.formatMoney(product.price, settings)
      : S.escapeHtml(settings.priceOnRequestLabel || "Price on Request");

    mount.innerHTML = `
      <div class="pdp-card">
        <!-- Multi-photo Gallery -->
        <div>
          <div class="pdp-gallery__main" id="pdpMainImgWrap" title="Click to zoom">
            ${images.length > 1 ? `<button type="button" class="gal-nav gal-nav--prev" id="galPrev" aria-label="Previous photo">${UI.svgIcon("chevLeft", 18)}</button>` : ""}
            <img id="pdpMainImg" src="${S.escapeHtml(images[0])}" alt="${S.escapeHtml(product.name)}" />
            ${images.length > 1 ? `<button type="button" class="gal-nav gal-nav--next" id="galNext" aria-label="Next photo">${UI.svgIcon("chevRight", 18)}</button>` : ""}
          </div>
          ${
            images.length > 1
              ? `<div class="pdp-thumbs" id="pdpThumbs">
                  ${images
                    .map(
                      (src, i) => `
                    <button type="button" class="pdp-thumb ${i === 0 ? "is-active" : ""}" data-thumb-idx="${i}" aria-label="View photo ${i + 1}">
                      <img src="${S.escapeHtml(src)}" alt="${S.escapeHtml(product.name)} view ${i + 1}" />
                    </button>`
                    )
                    .join("")}
                </div>`
              : ""
          }
        </div>

        <!-- Product Info -->
        <div>
          <a href="products.html?category=${encodeURIComponent(cat.id)}" class="pdp-info__cat">${S.escapeHtml(cat.name)}</a>
          <h1 class="pdp-info__title">${S.escapeHtml(product.name)}</h1>
          <div class="pdp-info__meta">
            ${product.brand ? `<span><strong>Brand:</strong> ${S.escapeHtml(product.brand)}</span>` : ""}
            ${product.sku ? `<span><strong>SKU / Code:</strong> ${S.escapeHtml(product.sku)}</span>` : ""}
          </div>

          <div class="pdp-price-box">
            <div class="pdp-price">${priceDisplay}</div>
            ${
              hasPrice && typeof product.mrp === "number" && product.mrp > product.price
                ? `<div class="pdp-mrp-line">
                    <span>MRP: <span style="text-decoration:line-through;">${S.formatMoney(product.mrp, settings)}</span></span>
                    <span class="pcard__off">Save ${S.formatMoney(product.mrp - product.price, settings)} (${disc}% off)</span>
                  </div>`
                : ""
            }
          </div>

          ${
            product.description || product.shortDescription
              ? `<div class="pdp-desc">${S.escapeHtml(product.description || product.shortDescription)}</div>`
              : ""
          }

          ${
            specsEntries.length > 0
              ? `<h3 style="font-size:1rem;margin-bottom:0.55rem;">Specifications</h3>
                <table class="specs-table">
                  <tbody>
                    ${specsEntries.map(([k, v]) => `<tr><th>${S.escapeHtml(k)}</th><td>${S.escapeHtml(v)}</td></tr>`).join("")}
                  </tbody>
                </table>`
              : ""
          }
        </div>

        <!-- Amazon-style Buy Box -->
        <aside class="pdp-buybox">
          <div class="pdp-buybox__price">${priceDisplay}</div>
          <div class="pdp-buybox__stock is-${stock.status}">
            ${
              stock.qty === 0
                ? "Currently Out of Stock"
                : stock.status === "low"
                ? `Only ${stock.qty} left in stock`
                : `In Stock (${stock.qty} available)`
            }
          </div>

          <div class="pdp-buybox__qty">
            <label for="pdpQtySelect">Quantity</label>
            <select id="pdpQtySelect" ${stock.qty === 0 ? "disabled" : ""}>
              ${qtyOptions.join("")}
            </select>
          </div>

          <div class="pdp-buybox__btns">
            <button type="button" class="btn btn--sky btn--lg btn--block" id="pdpAddCartBtn" ${stock.qty === 0 ? "disabled" : ""}>
              ${UI.svgIcon("cart", 17)} Add to Cart
            </button>
            <button type="button" class="btn btn--primary btn--lg btn--block" id="pdpBuyNowBtn" ${stock.qty === 0 ? "disabled" : ""}>
              Buy Now
            </button>
            <button type="button" class="btn btn--email btn--block" id="pdpEmailBtn">
              ${UI.svgIcon("mail", 17)} Email Order
            </button>
            <button type="button" class="btn btn--outline btn--block pdp-wish-btn ${wishActive ? "is-active" : ""}" id="pdpWishBtn">
              ${UI.svgIcon("heart", 16)} <span>${wishActive ? "Saved in Wishlist" : "Save to Wishlist"}</span>
            </button>
          </div>

          <p class="pdp-buybox__note">
            Store pickup &amp; home delivery available at ${S.escapeHtml(settings.locationShort || "Palanpur, Gujarat, India")}. Orders are sent securely to the store.
          </p>
        </aside>
      </div>
    `;

    // Gallery Logic
    let activeImg = 0;
    const mainImg = document.getElementById("pdpMainImg");
    const setImg = (idx) => {
      activeImg = (idx + images.length) % images.length;
      mainImg.src = images[activeImg];
      document.querySelectorAll(".pdp-thumb").forEach((t, i) => t.classList.toggle("is-active", i === activeImg));
    };

    document.getElementById("galPrev")?.addEventListener("click", (e) => { e.stopPropagation(); setImg(activeImg - 1); });
    document.getElementById("galNext")?.addEventListener("click", (e) => { e.stopPropagation(); setImg(activeImg + 1); });
    document.getElementById("pdpThumbs")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-thumb-idx]");
      if (btn) setImg(Number(btn.dataset.thumbIdx));
    });
    document.getElementById("pdpMainImgWrap").addEventListener("click", (e) => {
      if (e.target.closest(".gal-nav")) return;
      openZoomModal(images[activeImg], product.name);
    });

    // Actions
    document.getElementById("pdpAddCartBtn").addEventListener("click", () => {
      const qty = Number(document.getElementById("pdpQtySelect").value) || 1;
      const res = S.addToCart(product.id, qty);
      if (res.ok) {
        UI.refreshCartBadge();
        UI.toast(res.limited ? "Added maximum available stock to cart" : `Added ${qty} item(s) to cart`, "success");
      } else {
        UI.toast(res.error || "Could not add to cart", "error");
      }
    });

    document.getElementById("pdpBuyNowBtn").addEventListener("click", () => {
      const qty = Number(document.getElementById("pdpQtySelect").value) || 1;
      const res = S.addToCart(product.id, qty);
      if (res.ok) {
        window.location.href = `cart.html?checkout=1&focus=${encodeURIComponent(product.id)}`;
      } else {
        UI.toast(res.error || "Could not start checkout", "error");
      }
    });

    document.getElementById("pdpEmailBtn").addEventListener("click", () => {
      const qty = Number(document.getElementById("pdpQtySelect").value) || 1;
      UI.openEmailOrderModal({ items: [{ id: product.id, qty }] });
    });

    document.getElementById("pdpWishBtn").addEventListener("click", async () => {
      const res = await S.toggleWishlistAsync(product.id);
      const b = document.getElementById("pdpWishBtn");
      b.classList.toggle("is-active", res.saved);
      b.querySelector("span").textContent = res.saved ? "Saved in Wishlist" : "Save to Wishlist";
      UI.toast(res.saved ? "Saved to Wishlist!" : "Removed from Wishlist", res.saved ? "success" : "info");
    });

    // Related Products
    const related = S.getProducts().filter((p) => p.category === product.category && p.id !== product.id).slice(0, 4);
    if (related.length > 0) {
      document.getElementById("relatedSection").hidden = false;
      document.getElementById("relatedMoreLink").href = `products.html?category=${encodeURIComponent(cat.id)}`;
      const rGrid = document.getElementById("relatedGrid");
      rGrid.innerHTML = related.map(UI.buildProductCardHtml).join("");
      UI.bindProductCardActions(rGrid);
    }

    // Recently Viewed Products
    const recent = S.getRecentlyViewed(4, product.id);
    if (recent.length > 0) {
      const sec = document.createElement("section");
      sec.className = "home-section";
      sec.innerHTML = `
        <div class="shelf-card">
          <div class="shelf-head">
            <div><h2>Recently Viewed</h2><p>Products you checked recently</p></div>
            <a href="products.html" class="link-sky">Browse all &rarr;</a>
          </div>
          <div class="product-grid" id="pdpRecentGrid">${recent.map(UI.buildProductCardHtml).join("")}</div>
        </div>`;
      document.getElementById("pdpMount").parentElement.appendChild(sec);
      UI.bindProductCardActions(sec.querySelector("#pdpRecentGrid"));
    }
  }

  document.addEventListener("DOMContentLoaded", async () => {
    UI.renderHeader("products");
    UI.renderFooter();
    await S.init();
    UI.renderHeader("products");
    UI.renderFooter();
    renderPage();
  });
})();
