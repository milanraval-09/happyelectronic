(() => {
  "use strict";

  const S = window.HEStore;
  const UI = window.HEUI;

  function initHeroCarousel() {
    const slides = Array.from(document.querySelectorAll(".hero-slide"));
    const dots = Array.from(document.querySelectorAll(".hero-dot"));
    if (slides.length <= 1) return;

    let index = 0;
    let timer = null;

    const show = (nextIdx) => {
      index = (nextIdx + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle("is-active", i === index));
      dots.forEach((d, i) => d.classList.toggle("is-active", i === index));
    };

    const restart = () => {
      if (timer) window.clearInterval(timer);
      timer = window.setInterval(() => show(index + 1), 6000);
    };

    document.getElementById("heroPrev")?.addEventListener("click", () => { show(index - 1); restart(); });
    document.getElementById("heroNext")?.addEventListener("click", () => { show(index + 1); restart(); });
    dots.forEach((d) => {
      d.addEventListener("click", () => { show(Number(d.dataset.goto)); restart(); });
    });

    restart();
  }

  function renderDeptCard(cat, count) {
    const isCover = String(cat.image || "").includes("about-showroom");
    return `
      <a href="products.html?category=${encodeURIComponent(cat.id)}" class="dept-card">
        <h3>${S.escapeHtml(cat.name)}</h3>
        <div class="dept-card__imgbox ${isCover ? "dept-card__imgbox--cover" : ""}">
          <img src="${S.escapeHtml(cat.image || "assets/images/about-showroom.jpg")}" alt="${S.escapeHtml(cat.name)}" loading="lazy" />
        </div>
        <p class="dept-card__desc">${S.escapeHtml(cat.description || "Browse items in this department.")}</p>
        <span class="dept-card__link">
          ${count > 0 ? `Shop ${count} ${count === 1 ? "item" : "items"}` : "Explore category"} ${UI.svgIcon("chevRight", 15)}
        </span>
      </a>`;
  }

  function renderHomeSections() {
    const categories = S.getCategories();
    const products = S.getProducts();
    const countFor = (catId) => products.filter((p) => p.category === catId).length;

    // Top 4 overlapping department cards
    document.getElementById("homePrimaryCards").innerHTML = categories
      .slice(0, 4)
      .map((cat) => renderDeptCard(cat, countFor(cat.id)))
      .join("");

    // Remaining or all categories grid
    document.getElementById("homeAllCategoriesGrid").innerHTML = categories
      .map((cat) => renderDeptCard(cat, countFor(cat.id)))
      .join("");

    // Dynamic Product Shelf OR Beginner Setup Banner
    const catalogWrap = document.getElementById("homeCatalogSection");
    if (products.length === 0) {
      catalogWrap.innerHTML = `
        <div class="setup-banner">
          <div class="setup-banner__icon" aria-hidden="true">${UI.svgIcon("box", 28)}</div>
          <div>
            <h2>Catalog Coming Soon</h2>
            <p>
              We are adding new small, medium, and large electronic &amp; electrical products to our Happy Electronics store. Check back soon or browse our departments above!
            </p>
          </div>
          <div class="setup-banner__actions">
            <a href="products.html" class="btn btn--primary btn--lg">Explore Catalog</a>
            <a href="#contact" class="btn btn--outline btn--lg">Contact Store</a>
          </div>
        </div>`;
    } else {
      const latest = products.slice(0, 8);
      const featured = products.filter((p) => p.featured);
      let html = "";

      if (featured.length > 0) {
        html += `
          <div class="shelf-card" style="margin-bottom:1.5rem;">
            <div class="shelf-head">
              <div>
                <h2>Featured Picks</h2>
                <p>Highlighted products from your Happy Electronics catalog</p>
              </div>
              <a href="products.html" class="link-sky">See all ${products.length} products &rarr;</a>
            </div>
            <div class="product-grid">${featured.slice(0, 4).map(UI.buildProductCardHtml).join("")}</div>
          </div>`;
      }

      html += `
        <div class="shelf-card">
          <div class="shelf-head">
            <div>
              <h2>Latest Products in Store</h2>
              <p>Showing ${latest.length} of ${products.length} added products</p>
            </div>
            <div style="display:flex;gap:0.65rem;align-items:center;">
              <a href="products.html" class="link-sky">Browse all &rarr;</a>
            </div>
          </div>
          <div class="product-grid">${latest.map(UI.buildProductCardHtml).join("")}</div>
        </div>`;

      const recent = S.getRecentlyViewed(4);
      if (recent.length > 0) {
        html += `
          <div class="shelf-card" style="margin-top:1.5rem;">
            <div class="shelf-head">
              <div>
                <h2>Recently Viewed</h2>
                <p>Pick up where you left off</p>
              </div>
              <a href="account.html#wishlist" class="link-sky">View Wishlist &rarr;</a>
            </div>
            <div class="product-grid">${recent.map(UI.buildProductCardHtml).join("")}</div>
          </div>`;
      }

      catalogWrap.innerHTML = html;
      UI.bindProductCardActions(catalogWrap);
    }

    // Contact Strip
    const settings = S.getSettings();
    const fullAddr = [settings.streetAddress, settings.landmark, settings.locationShort || "Palanpur, Gujarat, India", settings.pincode]
      .filter(Boolean)
      .join(", ");

    const contactEmail = S.getContactEmail(settings);
    const items = [
      { label: "Location", value: fullAddr, muted: !settings.streetAddress && !settings.landmark },
      { label: "Phone", value: settings.phoneDisplay || "Available in store", muted: !settings.phoneDisplay },
      {
        label: "Online Orders",
        value: contactEmail || "Secure Order Form",
        href: contactEmail ? `mailto:${contactEmail}` : "cart.html",
        muted: false
      },
      { label: "Opening Hours", value: settings.openingHours || "Visit store for timings", muted: !settings.openingHours }
    ];

    document.getElementById("homeContactStrip").innerHTML = items
      .map(
        (i) => `
        <div class="contact-mini ${i.muted ? "contact-mini--muted" : ""}">
          <small>${S.escapeHtml(i.label)}</small>
          ${i.href ? `<strong><a href="${S.escapeHtml(i.href)}" class="link-sky">${S.escapeHtml(i.value)}</a></strong>` : `<strong>${S.escapeHtml(i.value)}</strong>`}
        </div>`
      )
      .join("");
  }

  document.addEventListener("DOMContentLoaded", async () => {
    UI.renderHeader("home");
    UI.renderFooter();
    initHeroCarousel();
    renderHomeSections();
    await S.init();
    UI.renderHeader("home");
    UI.renderFooter();
    renderHomeSections();
  });
})();
