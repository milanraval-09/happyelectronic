/**
 * =============================================================================
 * HAPPY ELECTRONICS — DATA STORE & LOCALSTORAGE LAYER
 * =============================================================================
 * Manages:
 * - Products (add, edit, delete, stock updates, multiple uploaded photos)
 * - Categories (default + custom user categories)
 * - Shopping Cart (add, qty update, remove, clear, totals)
 * - Account Profile (customer name, phone, address for faster checkout)
 * - Order History (logs email orders initiated in this browser)
 * - Store Settings (contact email, phone, address, hours)
 * - Client-side image compression for safe localStorage photo storage
 * - JSON Backup Export & Restore
 *
 * NOTE: Initial product catalog intentionally starts EMPTY ([]) so zero
 * fake products, fake prices, or fake customer reviews are ever shown.
 */

(() => {
  "use strict";

  const KEYS = {
    products: "he_products_v2",
    categories: "he_categories_v3",
    legacyCategories: "he_categories_v2",
    cart: "he_cart_v2",
    account: "he_account_v2",
    orders: "he_orders_v2",
    settings: "he_settings_v2"
  };

  function safeParse(raw, fallback) {
    try {
      const parsed = JSON.parse(raw);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return safeParse(raw, fallback);
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (err) {
      const isQuota =
        err &&
        (err.name === "QuotaExceededError" ||
          err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
          err.code === 22 ||
          err.code === 1014);
      return {
        ok: false,
        error: isQuota
          ? "Browser storage is full. Try removing old/large product photos or export a backup first."
          : "Could not save changes to browser storage."
      };
    }
  }

  function slugify(text) {
    return String(text || "")
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item";
  }

  function makeId(prefix = "prod") {
    return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ==================== SETTINGS ==================== */
  function getSettings() {
    const defaults = window.DEFAULT_STORE_CONFIG || {};
    const saved = readJson(KEYS.settings, {});
    return { ...defaults, ...(saved && typeof saved === "object" ? saved : {}) };
  }

  function saveSettings(partial) {
    const current = getSettings();
    const next = { ...current, ...partial };
    return writeJson(KEYS.settings, next);
  }

  function getWeb3FormsKey(settings = getSettings()) {
    return String(settings.web3formsAccessKey || "").trim();
  }

  function getContactEmail(settings = getSettings()) {
    return String(settings.email || "").trim();
  }

  function buildMailtoUrl({ subject = "", body = "" } = {}) {
    const recipient = getContactEmail();
    if (!recipient) return "";
    const params = [];
    if (subject) params.push(`subject=${encodeURIComponent(subject)}`);
    if (body) params.push(`body=${encodeURIComponent(body)}`);
    return `mailto:${recipient}${params.length ? `?${params.join("&")}` : ""}`;
  }

  async function sendOrderViaWeb3Forms({
    orderId = "",
    subject = "",
    customer = {},
    preference = "Store Pickup",
    note = "",
    totals = {},
    message = "",
    botcheck = false
  } = {}) {
    if (botcheck) {
      return { ok: true, spamBlocked: true };
    }
    const settings = getSettings();
    const accessKey = getWeb3FormsKey(settings);
    if (!accessKey) {
      return { ok: false, error: "Web3Forms access key is not configured in Admin → Store Settings." };
    }

    const payload = {
      access_key: accessKey,
      subject: subject || `New Order ${orderId ? `#${orderId} ` : ""}— ${settings.storeName || "Happy Electronics"}`,
      from_name: `${settings.storeName || "Happy Electronics"} Website`,
      order_id: orderId || "-",
      customer_name: customer.name || "-",
      customer_phone: customer.phone || "-",
      order_option: preference,
      delivery_address: customer.address || customer.area || "-",
      customer_note: note || "-",
      total_quantity: String(totals.totalUnits ?? "-"),
      total_amount: formatTotalsLabel(totals, settings),
      message
    };

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success !== false) {
        return { ok: true, data };
      }
      return { ok: false, error: data.message || "Could not send order email. Please try again." };
    } catch {
      return { ok: false, error: "Network error while sending order. Please check internet connection and try again." };
    }
  }

  /* ==================== CATEGORIES & SUBCATEGORIES ==================== */
  function normalizeCategory(cat) {
    return {
      id: cat.id || slugify(cat.name),
      name: String(cat.name || "").trim(),
      description: String(cat.description || "").trim(),
      image: String(cat.image || "assets/images/about-showroom.jpg").trim() || "assets/images/about-showroom.jpg",
      subcategories: Array.isArray(cat.subcategories)
        ? cat.subcategories
            .filter((s) => s && (s.name || typeof s === "string"))
            .map((s) =>
              typeof s === "string"
                ? { id: slugify(s), name: s.trim() }
                : { id: s.id || slugify(s.name), name: String(s.name || "").trim() }
            )
        : []
    };
  }

  function getCategories() {
    const saved = readJson(KEYS.categories, null);
    if (Array.isArray(saved) && saved.length > 0) {
      return saved.map(normalizeCategory);
    }

    const defaults = Array.isArray(window.DEFAULT_CATEGORIES)
      ? window.DEFAULT_CATEGORIES.map(normalizeCategory)
      : [];

    // Preserve any custom categories created earlier in he_categories_v2
    const legacy = readJson(KEYS.legacyCategories, []);
    if (Array.isArray(legacy) && legacy.length > 0) {
      const legacyCustomIds = new Set([
        "air-conditioners", "refrigerators", "washing-machines", "air-coolers",
        "power-stabilizers", "electronics-accessories", "home-kitchen", "mobile-audio"
      ]);
      legacy.forEach((lc) => {
        if (lc && lc.id && !legacyCustomIds.has(lc.id) && !defaults.some((d) => d.id === lc.id)) {
          defaults.push(normalizeCategory(lc));
        }
      });
    }
    return defaults;
  }

  function saveCategories(list) {
    return writeJson(KEYS.categories, list.map(normalizeCategory));
  }

  function addCategory(name, description = "", image = "assets/images/about-showroom.jpg") {
    const cleanName = String(name || "").trim();
    if (!cleanName) return { ok: false, error: "Category name is required." };
    const list = getCategories();
    const id = slugify(cleanName);
    if (list.some((c) => c.id === id)) {
      return { ok: false, error: "A category with this name already exists." };
    }
    const cat = normalizeCategory({ id, name: cleanName, description, image, subcategories: [] });
    list.push(cat);
    const res = saveCategories(list);
    return res.ok ? { ok: true, category: cat } : res;
  }

  function deleteCategory(id) {
    const list = getCategories().filter((c) => c.id !== id);
    return saveCategories(list);
  }

  function getCategoryById(id) {
    const cat = getCategories().find((c) => c.id === id);
    return cat || {
      id: id || "uncategorized",
      name: id || "Uncategorized",
      description: "",
      image: "assets/images/about-showroom.jpg",
      subcategories: []
    };
  }

  function getSubcategories(categoryId) {
    const cat = getCategories().find((c) => c.id === categoryId);
    return cat && Array.isArray(cat.subcategories) ? cat.subcategories : [];
  }

  function getSubcategoryById(categoryId, subcategoryId) {
    if (!subcategoryId) return null;
    return getSubcategories(categoryId).find((s) => s.id === subcategoryId) || null;
  }

  function addSubcategory(categoryId, subName) {
    const cleanName = String(subName || "").trim();
    if (!cleanName) return { ok: false, error: "Subcategory name is required." };
    const list = getCategories();
    const cat = list.find((c) => c.id === categoryId);
    if (!cat) return { ok: false, error: "Parent category not found." };
    const subId = slugify(cleanName);
    if (cat.subcategories.some((s) => s.id === subId)) {
      return { ok: false, error: "This subcategory already exists under the selected category." };
    }
    const sub = { id: subId, name: cleanName };
    cat.subcategories.push(sub);
    const res = saveCategories(list);
    return res.ok ? { ok: true, subcategory: sub } : res;
  }

  function deleteSubcategory(categoryId, subcategoryId) {
    const list = getCategories();
    const cat = list.find((c) => c.id === categoryId);
    if (!cat) return { ok: false, error: "Parent category not found." };
    cat.subcategories = cat.subcategories.filter((s) => s.id !== subcategoryId);
    return saveCategories(list);
  }

  /* ==================== PRODUCTS ==================== */
  function normalizeProduct(raw) {
    const now = new Date().toISOString();
    const images = Array.isArray(raw.images)
      ? raw.images.filter((s) => typeof s === "string" && s.trim())
      : raw.image
      ? [raw.image]
      : [];

    const priceNum =
      raw.price === "" || raw.price === null || raw.price === undefined
        ? null
        : Number(raw.price);
    const mrpNum =
      raw.mrp === "" || raw.mrp === null || raw.mrp === undefined
        ? null
        : Number(raw.mrp);
    const stockNum =
      raw.stock === "" || raw.stock === null || raw.stock === undefined
        ? 0
        : Math.max(0, Math.floor(Number(raw.stock) || 0));

    return {
      id: raw.id || makeId("prod"),
      name: String(raw.name || "").trim(),
      brand: String(raw.brand || "").trim(),
      sku: String(raw.sku || "").trim(),
      category: String(raw.category || "").trim() || "other-electronics-products",
      subcategory: String(raw.subcategory || "").trim(),
      price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null,
      mrp: Number.isFinite(mrpNum) && mrpNum > 0 ? mrpNum : null,
      stock: stockNum,
      shortDescription: String(raw.shortDescription || "").trim(),
      description: String(raw.description || "").trim(),
      specs: raw.specs && typeof raw.specs === "object" ? raw.specs : {},
      images,
      featured: Boolean(raw.featured),
      createdAt: raw.createdAt || now,
      updatedAt: now
    };
  }

  function getProducts() {
    const saved = readJson(KEYS.products, []);
    return Array.isArray(saved) ? saved : [];
  }

  function getProductById(id) {
    return getProducts().find((p) => p.id === id) || null;
  }

  function saveProducts(list) {
    return writeJson(KEYS.products, list);
  }

  function upsertProduct(data) {
    const normalized = normalizeProduct(data);
    if (!normalized.name) return { ok: false, error: "Product name is required." };

    const list = getProducts();
    const existingIdx = list.findIndex((p) => p.id === normalized.id);
    if (existingIdx >= 0) {
      normalized.createdAt = list[existingIdx].createdAt || normalized.createdAt;
      list[existingIdx] = normalized;
    } else {
      list.unshift(normalized);
    }

    const res = saveProducts(list);
    return res.ok ? { ok: true, product: normalized } : res;
  }

  function deleteProduct(id) {
    const list = getProducts().filter((p) => p.id !== id);
    const res = saveProducts(list);
    if (res.ok) {
      // Remove from cart too
      const cart = getCart().filter((item) => item.id !== id);
      writeJson(KEYS.cart, cart);
    }
    return res;
  }

  function updateProductStock(id, newStock) {
    const list = getProducts();
    const item = list.find((p) => p.id === id);
    if (!item) return { ok: false, error: "Product not found." };
    item.stock = Math.max(0, Math.floor(Number(newStock) || 0));
    item.updatedAt = new Date().toISOString();
    const res = saveProducts(list);
    return res.ok ? { ok: true, product: item } : res;
  }

  function getProductCover(product) {
    if (product && Array.isArray(product.images) && product.images.length > 0) {
      return product.images[0];
    }
    return "assets/images/about-showroom.jpg";
  }

  function hasValidPrice(product) {
    return product && typeof product.price === "number" && Number.isFinite(product.price) && product.price > 0;
  }

  function formatMoney(amount, settings = getSettings()) {
    const symbol = settings.currencySymbol || "₹";
    const locale = settings.currencyLocale || "en-IN";
    try {
      return symbol + Number(amount).toLocaleString(locale, { maximumFractionDigits: 0 });
    } catch {
      return symbol + Math.round(Number(amount));
    }
  }

  function getDiscountPercent(product) {
    if (hasValidPrice(product) && typeof product.mrp === "number" && product.mrp > product.price) {
      return Math.round(((product.mrp - product.price) / product.mrp) * 100);
    }
    return 0;
  }

  function getStockInfo(product) {
    const qty = Math.max(0, Math.floor(Number(product?.stock) || 0));
    if (qty === 0) return { label: "Out of Stock", status: "out", qty: 0 };
    if (qty <= 3) return { label: `Only ${qty} left`, status: "low", qty };
    return { label: "In Stock", status: "in", qty };
  }

  /* ==================== CART ==================== */
  function getCart() {
    const raw = readJson(KEYS.cart, []);
    if (!Array.isArray(raw)) return [];
    const products = getProducts();
    return raw
      .filter((item) => item && typeof item.id === "string" && Number(item.qty) > 0)
      .filter((item) => products.some((p) => p.id === item.id))
      .map((item) => {
        const prod = products.find((p) => p.id === item.id);
        const maxQty = prod && prod.stock > 0 ? prod.stock : 99;
        return { id: item.id, qty: Math.max(1, Math.min(maxQty, Math.floor(Number(item.qty)))) };
      });
  }

  function getCartCount() {
    return getCart().reduce((sum, i) => sum + i.qty, 0);
  }

  function addToCart(productId, qty = 1) {
    const product = getProductById(productId);
    if (!product) return { ok: false, error: "Product not found." };
    if (product.stock <= 0) return { ok: false, error: "This product is currently out of stock." };

    const list = getCart();
    const existing = list.find((i) => i.id === productId);
    const addQty = Math.max(1, Math.floor(Number(qty) || 1));

    if (existing) {
      if (existing.qty + addQty > product.stock) {
        existing.qty = product.stock;
        const res = writeJson(KEYS.cart, list);
        return res.ok
          ? { ok: true, limited: true, qty: existing.qty, count: getCartCount() }
          : res;
      }
      existing.qty += addQty;
    } else {
      list.push({ id: productId, qty: Math.min(product.stock, addQty) });
    }

    const res = writeJson(KEYS.cart, list);
    return res.ok ? { ok: true, count: getCartCount() } : res;
  }

  function setCartQty(productId, qty) {
    const product = getProductById(productId);
    const list = getCart();
    const idx = list.findIndex((i) => i.id === productId);
    if (idx === -1) return { ok: false, error: "Item not in cart." };

    const next = Math.floor(Number(qty) || 0);
    if (next <= 0) {
      list.splice(idx, 1);
    } else {
      const max = product && product.stock > 0 ? product.stock : 99;
      list[idx].qty = Math.min(max, next);
    }
    const res = writeJson(KEYS.cart, list);
    return res.ok ? { ok: true, count: getCartCount() } : res;
  }

  function removeFromCart(productId) {
    const list = getCart().filter((i) => i.id !== productId);
    const res = writeJson(KEYS.cart, list);
    return res.ok ? { ok: true, count: getCartCount() } : res;
  }

  function clearCart() {
    return writeJson(KEYS.cart, []);
  }

  function computeTotals(items = getCart()) {
    let pricedSubtotal = 0;
    let mrpTotal = 0;
    let savings = 0;
    let pricedUnits = 0;
    let requestUnits = 0;
    let totalUnits = 0;

    items.forEach(({ id, qty }) => {
      const p = getProductById(id);
      if (!p) return;
      totalUnits += qty;
      if (hasValidPrice(p)) {
        pricedSubtotal += p.price * qty;
        pricedUnits += qty;
        const unitMrp = typeof p.mrp === "number" && p.mrp > p.price ? p.mrp : p.price;
        mrpTotal += unitMrp * qty;
        savings += (unitMrp - p.price) * qty;
      } else {
        requestUnits += qty;
      }
    });

    return { pricedSubtotal, mrpTotal, savings, pricedUnits, requestUnits, totalUnits };
  }

  function formatTotalsLabel(totals, settings = getSettings()) {
    if (totals.totalUnits === 0) return "—";
    if (totals.pricedUnits > 0 && totals.requestUnits === 0) {
      return formatMoney(totals.pricedSubtotal, settings);
    }
    if (totals.pricedUnits > 0 && totals.requestUnits > 0) {
      return `${formatMoney(totals.pricedSubtotal, settings)} + ${totals.requestUnits} item(s) on request`;
    }
    return settings.priceOnRequestLabel || "Price on Request";
  }

  /* ==================== ACCOUNT ==================== */
  function getAccount() {
    return readJson(KEYS.account, { name: "", phone: "", area: "", address: "" });
  }

  function saveAccount(data) {
    const clean = {
      name: String(data.name || "").trim(),
      phone: String(data.phone || "").trim(),
      area: String(data.area || "").trim(),
      address: String(data.address || "").trim()
    };
    return writeJson(KEYS.account, clean);
  }

  /* ==================== ORDERS ==================== */
  function getOrders() {
    const list = readJson(KEYS.orders, []);
    return Array.isArray(list) ? list : [];
  }

  function recordOrder(orderData) {
    const list = getOrders();
    const order = {
      id: "HE-" + Date.now().toString(36).toUpperCase().slice(-6),
      createdAt: new Date().toISOString(),
      status: "Sent via Email",
      items: orderData.items || [],
      totals: orderData.totals || {},
      customer: orderData.customer || {},
      preference: orderData.preference || "Store Pickup",
      note: orderData.note || "",
      message: orderData.message || ""
    };
    list.unshift(order);
    const res = writeJson(KEYS.orders, list.slice(0, 50));
    return res.ok ? { ok: true, order } : res;
  }

  function updateOrderStatus(orderId, status) {
    const list = getOrders();
    const order = list.find((o) => o.id === orderId);
    if (!order) return { ok: false };
    order.status = status;
    return writeJson(KEYS.orders, list);
  }

  /* ==================== IMAGE COMPRESSION ==================== */
  function compressImageFile(file, maxDimension = 960, quality = 0.78) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Please choose a valid image file (JPG, PNG, or WebP)."));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Could not decode image file."));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) {
              height = Math.round((height * maxDimension) / width);
              width = maxDimension;
            } else {
              width = Math.round((width * maxDimension) / height);
              height = maxDimension;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          try {
            const dataUrl = canvas.toDataURL("image/jpeg", quality);
            resolve(dataUrl);
          } catch (err) {
            reject(err);
          }
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ==================== STORAGE USAGE & BACKUP ==================== */
  function getStorageUsage() {
    let bytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k);
        bytes += (k.length + (v ? v.length : 0)) * 2;
      }
    } catch {
      return { usedKB: 0, approxLimitKB: 5120, pct: 0 };
    }
    const usedKB = Math.round(bytes / 1024);
    const approxLimitKB = 5120;
    return {
      usedKB,
      approxLimitKB,
      pct: Math.min(100, Math.round((usedKB / approxLimitKB) * 100))
    };
  }

  function exportBackupJson() {
    return JSON.stringify(
      {
        app: "Happy Electronics",
        version: 2,
        exportedAt: new Date().toISOString(),
        settings: getSettings(),
        categories: getCategories(),
        products: getProducts(),
        orders: getOrders()
      },
      null,
      2
    );
  }

  function importBackupJson(jsonText) {
    try {
      const data = JSON.parse(jsonText);
      if (!data || !Array.isArray(data.products)) {
        return { ok: false, error: "Invalid backup file format." };
      }
      if (Array.isArray(data.categories) && data.categories.length > 0) {
        const r1 = saveCategories(data.categories);
        if (!r1.ok) return r1;
      }
      const r2 = saveProducts(data.products.map(normalizeProduct));
      if (!r2.ok) return r2;
      if (data.settings && typeof data.settings === "object") {
        saveSettings(data.settings);
      }
      if (Array.isArray(data.orders)) {
        writeJson(KEYS.orders, data.orders);
      }
      return { ok: true, count: data.products.length };
    } catch {
      return { ok: false, error: "Could not parse JSON backup file." };
    }
  }

  window.HEStore = {
    KEYS,
    escapeHtml,
    slugify,
    makeId,
    getSettings,
    saveSettings,
    getWeb3FormsKey,
    getContactEmail,
    buildMailtoUrl,
    sendOrderViaWeb3Forms,
    getCategories,
    saveCategories,
    addCategory,
    deleteCategory,
    getCategoryById,
    getSubcategories,
    getSubcategoryById,
    addSubcategory,
    deleteSubcategory,
    getProducts,
    getProductById,
    upsertProduct,
    deleteProduct,
    updateProductStock,
    getProductCover,
    hasValidPrice,
    formatMoney,
    getDiscountPercent,
    getStockInfo,
    getCart,
    getCartCount,
    addToCart,
    setCartQty,
    removeFromCart,
    clearCart,
    computeTotals,
    formatTotalsLabel,
    getAccount,
    saveAccount,
    getOrders,
    recordOrder,
    updateOrderStatus,
    compressImageFile,
    getStorageUsage,
    exportBackupJson,
    importBackupJson
  };
})();
