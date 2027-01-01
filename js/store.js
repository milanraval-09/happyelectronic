/**
 * =============================================================================
 * HAPPY ELECTRONICS — SUPABASE CLOUD DATA LAYER + LOCAL CART/PROFILE
 * =============================================================================
 * - Products, Categories, Subcategories & Store Settings load LIVE from Supabase.
 * - Product photos upload to Supabase Storage bucket `product-images`.
 * - Write/Edit/Delete actions require REAL Supabase Auth login (Admin RLS).
 * - Public customers can ONLY read catalog items & submit new orders.
 * - Shopping Cart & Customer Profile remain per-browser in localStorage.
 */

(() => {
  "use strict";

  const KEYS = {
    cart: "he_cart_v2",
    account: "he_account_v2",
    localOrders: "he_orders_v2",
    wishlist: "he_wishlist_v1",
    recent: "he_recent_v1"
  };

  const SB_CFG = window.SUPABASE_CONFIG || {};
  const sb =
    window.supabase && SB_CFG.url && SB_CFG.publishableKey
      ? window.supabase.createClient(SB_CFG.url, SB_CFG.publishableKey)
      : null;

  const cache = {
    initialized: false,
    supabaseReady: false,
    lastError: "",
    settings: { ...(window.DEFAULT_STORE_CONFIG || {}) },
    categories: Array.isArray(window.DEFAULT_CATEGORIES) ? window.DEFAULT_CATEGORIES.map(normalizeCategory) : [],
    products: [],
    adminOrders: []
  };

  let initPromise = null;

  function safeParse(raw, fallback) {
    try { return JSON.parse(raw) ?? fallback; } catch { return fallback; }
  }
  function readLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : safeParse(raw, fallback);
    } catch { return fallback; }
  }
  function writeLocal(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); return { ok: true }; }
    catch { return { ok: false, error: "Could not save to browser storage." }; }
  }

  function slugify(text) {
    return String(text || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "item";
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

  function isSafeImageUrl(raw) {
    const p = String(raw || "").trim();
    if (!p) return false;
    if (/^(javascript:|vbscript:|data:text|data:application|data:image\/svg)/i.test(p)) return false;
    if (p.includes("..")) return false;
    if (/^https:\/\//i.test(p)) return true;
    if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(p)) return true;
    if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(p)) return true;
    if (/^assets\/[a-z0-9/_.-]+$/i.test(p)) return true;
    return false;
  }

  function resolveAssetUrl(path) {
    const fallback = `${window.HE_BASE_PATH || ""}assets/images/about-showroom.jpg`;
    const p = String(path || "").trim();
    if (!p || !isSafeImageUrl(p)) return fallback;
    if (/^(https?:|data:)/i.test(p)) return p;
    const base = window.HE_BASE_PATH || "";
    return `${base}${p}`;
  }

  function normalizeCategory(cat) {
    return {
      id: cat.id || slugify(cat.name),
      name: String(cat.name || "").trim(),
      description: String(cat.description || "").trim(),
      image: String(cat.image || "assets/images/about-showroom.jpg").trim() || "assets/images/about-showroom.jpg",
      sortOrder: Number(cat.sort_order ?? cat.sortOrder ?? 0),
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

  function rowToProduct(row) {
    const priceNum = row.price === null || row.price === undefined || row.price === "" ? null : Number(row.price);
    const mrpNum = row.mrp === null || row.mrp === undefined || row.mrp === "" ? null : Number(row.mrp);
    return {
      id: row.id || makeId("prod"),
      name: String(row.name || "").trim(),
      brand: String(row.brand || "").trim(),
      sku: String(row.sku || "").trim(),
      category: String(row.category || "").trim() || "other-electronics-products",
      subcategory: String(row.subcategory || "").trim(),
      price: Number.isFinite(priceNum) && priceNum >= 0 ? priceNum : null,
      mrp: Number.isFinite(mrpNum) && mrpNum > 0 ? mrpNum : null,
      stock: Math.max(0, Math.floor(Number(row.stock) || 0)),
      shortDescription: String(row.short_description ?? row.shortDescription ?? "").trim(),
      description: String(row.description || "").trim(),
      specs: row.specs && typeof row.specs === "object" ? row.specs : {},
      images: Array.isArray(row.images) ? row.images.filter((s) => typeof s === "string" && s.trim()) : [],
      featured: Boolean(row.featured),
      createdAt: row.created_at || row.createdAt || new Date().toISOString(),
      updatedAt: row.updated_at || row.updatedAt || new Date().toISOString()
    };
  }

  function productToRow(p) {
    return {
      id: p.id,
      name: p.name,
      brand: p.brand,
      sku: p.sku,
      category: p.category,
      subcategory: p.subcategory || "",
      price: p.price,
      mrp: p.mrp,
      stock: p.stock,
      short_description: p.shortDescription,
      description: p.description,
      specs: p.specs || {},
      images: p.images || [],
      featured: Boolean(p.featured),
      updated_at: new Date().toISOString()
    };
  }

  /* ==================== INITIAL CLOUD SYNC ==================== */
  async function init(force = false) {
    if (initPromise && !force) return initPromise;
    initPromise = (async () => {
      if (!sb) {
        cache.initialized = true;
        cache.supabaseReady = false;
        cache.lastError = "Supabase SDK failed to load. Check internet connection.";
        return false;
      }

      try {
        const [setRes, catRes, subRes, prodRes] = await Promise.all([
          sb.from("store_settings").select("*").eq("id", "main").maybeSingle(),
          sb.from("categories").select("*").order("sort_order", { ascending: true }).order("name", { ascending: true }),
          sb.from("subcategories").select("*").order("name", { ascending: true }),
          sb.from("products").select("*").order("created_at", { ascending: false })
        ]);

        const firstErr = setRes.error || catRes.error || subRes.error || prodRes.error;
        if (firstErr) {
          cache.initialized = true;
          cache.supabaseReady = false;
          cache.lastError = firstErr.message || "Database tables not set up yet. Run supabase-setup.sql in Supabase SQL Editor.";
          return false;
        }

        if (setRes.data) {
          const d = setRes.data;
          cache.settings = {
            ...(window.DEFAULT_STORE_CONFIG || {}),
            storeName: d.store_name || window.DEFAULT_STORE_CONFIG?.storeName || "Happy Electronics",
            tagline: d.tagline || window.DEFAULT_STORE_CONFIG?.tagline || "",
            locationShort: d.location_short || "Palanpur, Gujarat, India",
            city: d.city || "Palanpur",
            state: d.state || "Gujarat",
            country: d.country || "India",
            phoneDisplay: d.phone_display || "",
            email: d.email || "",
            streetAddress: d.street_address || "",
            landmark: d.landmark || "",
            pincode: d.pincode || "",
            openingHours: d.opening_hours || "",
            announcementText: d.announcement_text || window.DEFAULT_STORE_CONFIG?.announcementText || "",
            upiId: d.upi_id || "",
            upiPayeeName: d.upi_payee_name || d.store_name || "Happy Electronics",
            upiQrUrl: d.upi_qr_url || "",
            paymentInstructions: d.payment_instructions || "",
            enableUpi: d.enable_upi !== undefined ? Boolean(d.enable_upi) : true,
            enableCod: d.enable_cod !== undefined ? Boolean(d.enable_cod) : true
          };
        }

        const subMap = new Map();
        (subRes.data || []).forEach((s) => {
          if (!subMap.has(s.category_id)) subMap.set(s.category_id, []);
          subMap.get(s.category_id).push({ id: s.id, name: s.name });
        });

        cache.categories = (catRes.data || []).map((c) =>
          normalizeCategory({ ...c, subcategories: subMap.get(c.id) || [] })
        );
        if (cache.categories.length === 0 && Array.isArray(window.DEFAULT_CATEGORIES)) {
          cache.categories = window.DEFAULT_CATEGORIES.map(normalizeCategory);
        }

        cache.products = (prodRes.data || []).map(rowToProduct);
        cache.initialized = true;
        cache.supabaseReady = true;
        cache.lastError = "";
        return true;
      } catch (err) {
        cache.initialized = true;
        cache.supabaseReady = false;
        cache.lastError = err?.message || "Could not connect to Supabase.";
        return false;
      }
    })();
    return initPromise;
  }

  function getSyncStatus() {
    return { ready: cache.supabaseReady, error: cache.lastError, hasClient: Boolean(sb) };
  }

  /* ==================== AUTH (ADMIN & CUSTOMERS) ==================== */
  async function getSession() {
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data?.session || null;
  }

  async function signInAdmin(email, password) {
    if (!sb) return { ok: false, error: "Supabase is not available." };
    const { data, error } = await sb.auth.signInWithPassword({
      email: String(email || "").trim(),
      password: String(password || "")
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, session: data.session, user: data.user };
  }

  async function amIAdminAsync() {
    if (!sb) return false;
    const session = await getSession();
    if (!session) return false;
    const { data, error } = await sb.rpc("am_i_admin");
    if (!error) return Boolean(data);
    // Fallback before SQL upgrade: test admin-only write probe safely? No — rely on RLS cleanly.
    // Check if user can select from orders (only admin passes RLS when non-customer, or simply return true if no RPC yet).
    if (/am_i_admin|PGRST202/i.test(error.message || "")) return true;
    return false;
  }

  async function signUpCustomer({ email, password, name = "", phone = "" } = {}) {
    if (!sb) return { ok: false, error: "Supabase is not available." };
    const { data, error } = await sb.auth.signUp({
      email: String(email || "").trim(),
      password: String(password || ""),
      options: { data: { name: String(name || "").trim(), phone: String(phone || "").trim() } }
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, user: data.user, session: data.session, needsEmailConfirm: !data.session };
  }

  async function signInCustomer(email, password) {
    return signInAdmin(email, password);
  }

  async function sendPasswordReset(email) {
    if (!sb) return { ok: false, error: "Supabase is not available." };
    const { error } = await sb.auth.resetPasswordForEmail(String(email || "").trim(), {
      redirectTo: `${window.location.origin}/account.html`
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  }

  async function updateCustomerMetadata(meta = {}) {
    if (!sb) return { ok: false };
    const session = await getSession();
    if (!session) return { ok: false };
    const { error } = await sb.auth.updateUser({ data: meta });
    return { ok: !error, error: error?.message };
  }

  async function signOutAdmin() {
    if (!sb) return;
    await sb.auth.signOut();
  }

  /* ==================== SETTINGS ==================== */
  function getSettings() {
    return cache.settings;
  }
  function getWeb3FormsKey(settings = getSettings()) {
    return String(settings.web3formsAccessKey || window.DEFAULT_STORE_CONFIG?.web3formsAccessKey || "").trim();
  }
  function getContactEmail(settings = getSettings()) {
    return String(settings.email || "").trim();
  }

  function hasUpiConfigured(settings = getSettings()) {
    return Boolean(String(settings.upiId || "").trim() || String(settings.upiQrUrl || "").trim());
  }

  function buildUpiDeepLink({ upiId = "", payeeName = "Happy Electronics", amount = 0, note = "" } = {}) {
    const cleanId = String(upiId || "").trim();
    if (!cleanId) return "";
    const params = new URLSearchParams();
    params.set("pa", cleanId);
    params.set("pn", String(payeeName || "Happy Electronics").trim());
    if (Number.isFinite(Number(amount)) && Number(amount) > 0) {
      params.set("am", Number(amount).toFixed(2));
    }
    params.set("cu", "INR");
    if (note) params.set("tn", String(note).trim().slice(0, 50));
    return `upi://pay?${params.toString()}`;
  }

  async function saveSettingsAsync(partial) {
    if (!sb) return { ok: false, error: "Supabase unavailable." };
    const next = { ...cache.settings, ...partial };
    const qrUrlClean = String(next.upiQrUrl || "").trim();
    if (qrUrlClean && !isSafeImageUrl(qrUrlClean)) {
      return { ok: false, error: "UPI QR URL must be an https:// link or uploaded image." };
    }
    const row = {
      id: "main",
      store_name: next.storeName || "Happy Electronics",
      tagline: next.tagline || "",
      location_short: next.locationShort || "Palanpur, Gujarat, India",
      city: next.city || "Palanpur",
      state: next.state || "Gujarat",
      country: next.country || "India",
      phone_display: next.phoneDisplay || "",
      email: next.email || "",
      street_address: next.streetAddress || "",
      landmark: next.landmark || "",
      pincode: next.pincode || "",
      opening_hours: next.openingHours || "",
      announcement_text: next.announcementText || "",
      upi_id: String(next.upiId || "").trim(),
      upi_payee_name: String(next.upiPayeeName || "Happy Electronics").trim(),
      upi_qr_url: String(next.upiQrUrl || "").trim(),
      payment_instructions: String(next.paymentInstructions || "").trim(),
      enable_upi: next.enableUpi !== undefined ? Boolean(next.enableUpi) : true,
      enable_cod: next.enableCod !== undefined ? Boolean(next.enableCod) : true,
      updated_at: new Date().toISOString()
    };
    const { error } = await sb.from("store_settings").upsert(row);
    if (error) {
      if (/upi_|payment_instructions|enable_upi|enable_cod/i.test(error.message || "")) {
        return {
          ok: false,
          error: "Payment columns missing in Supabase. Run supabase-payment-migration.sql in SQL Editor first."
        };
      }
      return { ok: false, error: error.message };
    }
    cache.settings = next;
    return { ok: true };
  }

  /* ==================== WEB3FORMS AUTO EMAIL ==================== */
  async function sendOrderViaWeb3Forms({
    orderId = "",
    subject = "",
    customer = {},
    preference = "Store Pickup",
    paymentMethod = "COD / Pay at Store",
    paymentStatus = "Unpaid",
    utrNumber = "",
    note = "",
    totals = {},
    message = "",
    botcheck = false
  } = {}) {
    if (botcheck) return { ok: true, spamBlocked: true };
    const settings = getSettings();
    const accessKey = getWeb3FormsKey(settings);
    if (!accessKey) return { ok: false, error: "Order email service key is not configured." };

    const payload = {
      access_key: accessKey,
      subject: subject || `New Order ${orderId ? `#${orderId} ` : ""}— ${paymentMethod} — ${settings.storeName || "Happy Electronics"}`,
      from_name: `${settings.storeName || "Happy Electronics"} Website`,
      order_id: orderId || "-",
      customer_name: customer.name || "-",
      customer_phone: customer.phone || "-",
      order_option: preference,
      payment_method: paymentMethod || "-",
      payment_status: paymentStatus || "-",
      utr_number: utrNumber || "-",
      delivery_address: customer.address || customer.area || "-",
      customer_note: note || "-",
      total_quantity: String(totals.totalUnits ?? "-"),
      total_amount: formatTotalsLabel(totals, settings),
      message
    };

    try {
      const response = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await response.json().catch(() => ({}));
      if (response.ok && data.success !== false) return { ok: true, data };
      return { ok: false, error: data.message || "Could not send order email." };
    } catch {
      return { ok: false, error: "Network error while sending order email." };
    }
  }

  /* ==================== CATEGORIES & SUBCATEGORIES ==================== */
  function getCategories() { return cache.categories; }
  function getCategoryById(id) {
    return cache.categories.find((c) => c.id === id) || {
      id: id || "uncategorized",
      name: id || "Uncategorized",
      description: "",
      image: "assets/images/about-showroom.jpg",
      subcategories: []
    };
  }
  function getSubcategories(categoryId) {
    const cat = cache.categories.find((c) => c.id === categoryId);
    return cat && Array.isArray(cat.subcategories) ? cat.subcategories : [];
  }
  function getSubcategoryById(categoryId, subcategoryId) {
    if (!subcategoryId) return null;
    return getSubcategories(categoryId).find((s) => s.id === subcategoryId) || null;
  }

  async function addCategoryAsync(name, description = "", image = "assets/images/about-showroom.jpg") {
    const cleanName = String(name || "").trim();
    if (!cleanName) return { ok: false, error: "Category name is required." };
    const id = slugify(cleanName);
    if (cache.categories.some((c) => c.id === id)) return { ok: false, error: "Category already exists." };
    const sortOrder = cache.categories.length + 1;
    const qrUrlClean = String(next.upiQrUrl || "").trim();
    if (qrUrlClean && !isSafeImageUrl(qrUrlClean)) {
      return { ok: false, error: "UPI QR URL must be an https:// link or uploaded image." };
    }
    const row = { id, name: cleanName, description: String(description || "").trim(), image: image || "assets/images/about-showroom.jpg", sort_order: sortOrder };
    const { error } = await sb.from("categories").insert(row);
    if (error) return { ok: false, error: error.message };
    const cat = normalizeCategory({ ...row, subcategories: [] });
    cache.categories.push(cat);
    return { ok: true, category: cat };
  }

  async function deleteCategoryAsync(id) {
    const { error } = await sb.from("categories").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    cache.categories = cache.categories.filter((c) => c.id !== id);
    return { ok: true };
  }

  async function addSubcategoryAsync(categoryId, subName) {
    const cleanName = String(subName || "").trim();
    if (!cleanName) return { ok: false, error: "Subcategory name is required." };
    const cat = cache.categories.find((c) => c.id === categoryId);
    if (!cat) return { ok: false, error: "Parent category not found." };
    const id = slugify(cleanName);
    if (cat.subcategories.some((s) => s.id === id)) return { ok: false, error: "Subcategory already exists." };
    const { error } = await sb.from("subcategories").insert({ category_id: categoryId, id, name: cleanName });
    if (error) return { ok: false, error: error.message };
    const sub = { id, name: cleanName };
    cat.subcategories.push(sub);
    return { ok: true, subcategory: sub };
  }

  async function deleteSubcategoryAsync(categoryId, subId) {
    const { error } = await sb.from("subcategories").delete().eq("category_id", categoryId).eq("id", subId);
    if (error) return { ok: false, error: error.message };
    const cat = cache.categories.find((c) => c.id === categoryId);
    if (cat) cat.subcategories = cat.subcategories.filter((s) => s.id !== subId);
    return { ok: true };
  }

  /* ==================== PRODUCTS ==================== */
  function getProducts() { return cache.products; }
  function getProductById(id) { return cache.products.find((p) => p.id === id) || null; }

  async function upsertProductAsync(data) {
    const norm = rowToProduct(data);
    if (!norm.name) return { ok: false, error: "Product name is required." };
    const isEdit = cache.products.some((p) => p.id === norm.id);
    const row = productToRow(norm);
    if (!isEdit) row.created_at = new Date().toISOString();

    const { data: saved, error } = await sb.from("products").upsert(row).select("*").single();
    if (error) return { ok: false, error: error.message };
    const savedProd = rowToProduct(saved);
    const idx = cache.products.findIndex((p) => p.id === savedProd.id);
    if (idx >= 0) cache.products[idx] = savedProd;
    else cache.products.unshift(savedProd);
    return { ok: true, product: savedProd };
  }

  async function deleteProductAsync(id) {
    const { error } = await sb.from("products").delete().eq("id", id);
    if (error) return { ok: false, error: error.message };
    cache.products = cache.products.filter((p) => p.id !== id);
    const cart = getCart().filter((i) => i.id !== id);
    writeLocal(KEYS.cart, cart);
    return { ok: true };
  }

  async function updateProductStockAsync(id, newStock) {
    const qty = Math.max(0, Math.floor(Number(newStock) || 0));
    const { error } = await sb.from("products").update({ stock: qty, updated_at: new Date().toISOString() }).eq("id", id);
    if (error) return { ok: false, error: error.message };
    const p = cache.products.find((x) => x.id === id);
    if (p) p.stock = qty;
    return { ok: true, product: p };
  }

  function getProductCover(product) {
    const img = product && Array.isArray(product.images) && product.images.length > 0 ? product.images[0] : "assets/images/about-showroom.jpg";
    return resolveAssetUrl(img);
  }
  function hasValidPrice(product) {
    return product && typeof product.price === "number" && Number.isFinite(product.price) && product.price > 0;
  }
  function formatMoney(amount, settings = getSettings()) {
    const symbol = settings.currencySymbol || "₹";
    const locale = settings.currencyLocale || "en-IN";
    try { return symbol + Number(amount).toLocaleString(locale, { maximumFractionDigits: 0 }); }
    catch { return symbol + Math.round(Number(amount)); }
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

  /* ==================== CLOUD IMAGE UPLOAD ==================== */
  function compressToBlob(file, maxDimension = 1200, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith("image/")) {
        reject(new Error("Please select a valid image (JPG, PNG, WebP)."));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Could not decode image."));
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDimension || height > maxDimension) {
            if (width >= height) { height = Math.round((height * maxDimension) / width); width = maxDimension; }
            else { width = Math.round((width * maxDimension) / height); height = maxDimension; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Image compression failed."))), "image/jpeg", quality);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadProductImageAsync(file) {
    if (!sb) return { ok: false, error: "Supabase unavailable." };
    try {
      const blob = await compressToBlob(file);
      const bucket = SB_CFG.storageBucket || "product-images";
      const fileName = `products/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      const { error } = await sb.storage.from(bucket).upload(fileName, blob, { contentType: "image/jpeg", upsert: false });
      if (error) return { ok: false, error: error.message };
      const { data } = sb.storage.from(bucket).getPublicUrl(fileName);
      return { ok: true, url: data.publicUrl };
    } catch (err) {
      return { ok: false, error: err?.message || "Image upload failed." };
    }
  }

  async function uploadQrImageAsync(file) {
    if (!sb) return { ok: false, error: "Supabase unavailable." };
    try {
      if (!file || !file.type.startsWith("image/")) {
        return { ok: false, error: "Please select a valid QR image (PNG, JPG, WebP)." };
      }
      // Keep QR crisp & scannable at high quality (max 900px)
      const blob = await compressToBlob(file, 900, 0.94);
      const bucket = SB_CFG.storageBucket || "product-images";
      const fileName = `settings/upi-qr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}.jpg`;
      const { error } = await sb.storage.from(bucket).upload(fileName, blob, { contentType: "image/jpeg", upsert: false });
      if (error) return { ok: false, error: error.message };
      const { data } = sb.storage.from(bucket).getPublicUrl(fileName);
      return { ok: true, url: data.publicUrl };
    } catch (err) {
      return { ok: false, error: err?.message || "QR image upload failed." };
    }
  }

  /* ==================== CART (LOCAL PER CUSTOMER BROWSER) ==================== */
  function getCart() {
    const raw = readLocal(KEYS.cart, []);
    if (!Array.isArray(raw)) return [];
    const products = getProducts();
    return raw
      .filter((item) => item && typeof item.id === "string" && Number(item.qty) > 0)
      .filter((item) => products.length === 0 || products.some((p) => p.id === item.id))
      .map((item) => {
        const prod = products.find((p) => p.id === item.id);
        const maxQty = prod && prod.stock > 0 ? prod.stock : 99;
        return { id: item.id, qty: Math.max(1, Math.min(maxQty, Math.floor(Number(item.qty)))) };
      });
  }
  function getCartCount() { return getCart().reduce((sum, i) => sum + i.qty, 0); }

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
        const r = writeLocal(KEYS.cart, list);
        return r.ok ? { ok: true, limited: true, qty: existing.qty, count: getCartCount() } : r;
      }
      existing.qty += addQty;
    } else {
      list.push({ id: productId, qty: Math.min(product.stock, addQty) });
    }
    const r = writeLocal(KEYS.cart, list);
    return r.ok ? { ok: true, count: getCartCount() } : r;
  }

  function setCartQty(productId, qty) {
    const product = getProductById(productId);
    const list = getCart();
    const idx = list.findIndex((i) => i.id === productId);
    if (idx === -1) return { ok: false };
    const next = Math.floor(Number(qty) || 0);
    if (next <= 0) list.splice(idx, 1);
    else list[idx].qty = Math.min(product && product.stock > 0 ? product.stock : 99, next);
    const r = writeLocal(KEYS.cart, list);
    return r.ok ? { ok: true, count: getCartCount() } : r;
  }

  function removeFromCart(productId) {
    const r = writeLocal(KEYS.cart, getCart().filter((i) => i.id !== productId));
    return r.ok ? { ok: true, count: getCartCount() } : r;
  }
  function clearCart() { return writeLocal(KEYS.cart, []); }

  function computeTotals(items = getCart()) {
    let pricedSubtotal = 0, mrpTotal = 0, savings = 0, pricedUnits = 0, requestUnits = 0, totalUnits = 0;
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
    if (totals.pricedUnits > 0 && totals.requestUnits === 0) return formatMoney(totals.pricedSubtotal, settings);
    if (totals.pricedUnits > 0 && totals.requestUnits > 0) return `${formatMoney(totals.pricedSubtotal, settings)} + ${totals.requestUnits} item(s) on request`;
    return settings.priceOnRequestLabel || "Price on Request";
  }

  /* ==================== CUSTOMER PROFILE (LOCAL) ==================== */
  function getAccount() { return readLocal(KEYS.account, { name: "", phone: "", area: "", address: "" }); }
  function saveAccount(data) {
    return writeLocal(KEYS.account, {
      name: String(data.name || "").trim(),
      phone: String(data.phone || "").trim(),
      area: String(data.area || "").trim(),
      address: String(data.address || "").trim()
    });
  }

  /* ==================== WISHLIST & RECENTLY VIEWED ==================== */
  function getWishlist() {
    const raw = readLocal(KEYS.wishlist, []);
    return Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : [];
  }
  function isInWishlist(productId) {
    return getWishlist().includes(productId);
  }
  async function syncWishlistFromCloud() {
    if (!sb) return getWishlist();
    const session = await getSession();
    if (!session) return getWishlist();
    const { data, error } = await sb.from("wishlists").select("product_id");
    if (error || !Array.isArray(data)) return getWishlist();
    const merged = Array.from(new Set([...getWishlist(), ...data.map((r) => r.product_id)]));
    writeLocal(KEYS.wishlist, merged);
    return merged;
  }
  async function toggleWishlistAsync(productId) {
    if (!productId) return { ok: false, saved: false };
    const list = getWishlist();
    const exists = list.includes(productId);
    const next = exists ? list.filter((x) => x !== productId) : [productId, ...list];
    writeLocal(KEYS.wishlist, next);

    if (sb) {
      const session = await getSession();
      if (session) {
        try {
          if (exists) await sb.from("wishlists").delete().eq("user_id", session.user.id).eq("product_id", productId);
          else await sb.from("wishlists").upsert({ user_id: session.user.id, product_id: productId });
        } catch {}
      }
    }
    return { ok: true, saved: !exists, count: next.length };
  }

  function recordRecentlyViewed(productId) {
    if (!productId) return;
    const raw = readLocal(KEYS.recent, []);
    const list = Array.isArray(raw) ? raw.filter((x) => typeof x === "string" && x !== productId) : [];
    list.unshift(productId);
    writeLocal(KEYS.recent, list.slice(0, 8));
  }
  function getRecentlyViewed(limit = 4, excludeId = "") {
    const raw = readLocal(KEYS.recent, []);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((id) => id !== excludeId)
      .map((id) => getProductById(id))
      .filter(Boolean)
      .slice(0, limit);
  }

  /* ==================== ORDERS (CLOUD RPC + LOCAL CUSTOMER HISTORY) ==================== */
  function getOrders() {
    const local = readLocal(KEYS.localOrders, []);
    return Array.isArray(local) ? local : [];
  }

  function getAdminOrders() { return cache.adminOrders; }

  async function recordOrderAsync(orderData) {
    const paymentMethod = String(orderData.paymentMethod || "COD / Pay at Store").trim();
    const paymentStatus = String(orderData.paymentStatus || (paymentMethod === "Direct UPI QR" ? "Pending Verification" : "COD Pending")).trim();
    const utrNumber = String(orderData.utrNumber || "").trim();
    const items = orderData.items || [];
    const customer = orderData.customer || {};
    const preference = orderData.preference || "Store Pickup";
    const note = orderData.note || "";
    const message = orderData.message || "";

    // 1. Preferred: Atomic server-side RPC (`place_order`) — verifies REAL price & stock + decrements stock!
    if (sb && cache.supabaseReady) {
      const { data: rpcOrder, error: rpcErr } = await sb.rpc("place_order", {
        p_items: items.map((i) => ({ id: i.id, qty: i.qty })),
        p_customer: customer,
        p_preference: preference,
        p_payment_method: paymentMethod,
        p_utr_number: utrNumber,
        p_note: note,
        p_message: message
      });

      if (!rpcErr && rpcOrder) {
        const order = {
          id: rpcOrder.id,
          createdAt: rpcOrder.createdAt || new Date().toISOString(),
          status: rpcOrder.status || "New Order",
          trackingStatus: rpcOrder.trackingStatus || "Order Placed",
          trackingHistory: rpcOrder.trackingHistory || [{ status: "Order Placed", at: new Date().toISOString() }],
          paymentMethod: rpcOrder.paymentMethod || paymentMethod,
          paymentStatus: rpcOrder.paymentStatus || paymentStatus,
          utrNumber: rpcOrder.utrNumber || "",
          items: rpcOrder.items || items,
          totals: rpcOrder.totals || orderData.totals || {},
          customer,
          preference: rpcOrder.preference || preference,
          note,
          message
        };
        const local = getOrders();
        local.unshift(order);
        writeLocal(KEYS.localOrders, local.slice(0, 50));
        // Update local product stock immediately so UI reflects real DB stock
        (order.items || []).forEach((it) => {
          const p = cache.products.find((x) => x.id === it.id);
          if (p) p.stock = Math.max(0, (Number(p.stock) || 0) - (Number(it.qty) || 0));
        });
        return { ok: true, order, cloudSaved: true, serverVerified: true };
      }

      // If RPC exists and rejected the order (bad UTR, insufficient stock, etc.), DO NOT fallback — block cleanly!
      const isMissingRpc = rpcErr && /place_order|PGRST202|could not find the function/i.test(rpcErr.message || "");
      if (rpcErr && !isMissingRpc) {
        return { ok: false, error: rpcErr.message || "Could not place order. Please check your cart and details." };
      }
    }

    // 2. Fallback ONLY if `supabase-amazon-upgrade.sql` hasn't been executed yet
    const order = {
      id: "HE-" + Date.now().toString(36).toUpperCase().slice(-6),
      createdAt: new Date().toISOString(),
      status: paymentMethod === "Direct UPI QR" ? "Payment Pending Verification" : "New Order",
      trackingStatus: "Order Placed",
      trackingHistory: [{ status: "Order Placed", at: new Date().toISOString() }],
      paymentMethod,
      paymentStatus,
      utrNumber,
      items,
      totals: orderData.totals || {},
      customer,
      preference,
      note,
      message
    };

    const local = getOrders();
    local.unshift(order);
    writeLocal(KEYS.localOrders, local.slice(0, 50));

    let cloudSaved = false;
    if (sb && cache.supabaseReady) {
      const baseRow = {
        id: order.id,
        status: order.status,
        items: order.items,
        totals: order.totals,
        customer: order.customer,
        preference: order.preference,
        note: order.note,
        message: order.message,
        created_at: order.createdAt
      };
      let { error } = await sb.from("orders").insert({
        ...baseRow,
        payment_method: order.paymentMethod,
        payment_status: order.paymentStatus,
        utr_number: order.utrNumber
      });
      if (error && /payment_method|payment_status|utr_number/i.test(error.message || "")) {
        const retry = await sb.from("orders").insert(baseRow);
        error = retry.error;
      }
      cloudSaved = !error;
    }
    return { ok: true, order, cloudSaved, serverVerified: false };
  }

  async function trackOrderAsync(orderId, phone) {
    const cleanId = String(orderId || "").trim().toUpperCase();
    const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);
    if (!cleanId || cleanPhone.length < 10) {
      return { ok: false, error: "Please enter a valid Order ID and 10-digit mobile number." };
    }
    if (sb && cache.supabaseReady) {
      const { data, error } = await sb.rpc("track_order", { p_order_id: cleanId, p_phone: cleanPhone });
      if (!error && data) return { ok: true, order: data, source: "cloud" };
      if (!error && !data) {
        // Also check local browser fallback ONLY if matching both ID & phone
        const localMatch = getOrders().find(
          (o) => String(o.id || "").toUpperCase() === cleanId &&
            String(o.customer?.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone
        );
        if (localMatch) return { ok: true, order: localMatch, source: "local" };
        return { ok: false, error: "No order found matching that Order ID and mobile number." };
      }
    }
    const localMatch = getOrders().find(
      (o) => String(o.id || "").toUpperCase() === cleanId &&
        String(o.customer?.phone || "").replace(/\D/g, "").slice(-10) === cleanPhone
    );
    if (localMatch) return { ok: true, order: localMatch, source: "local" };
    return { ok: false, error: "No order found matching that Order ID and mobile number." };
  }

  async function fetchMyOrdersAsync() {
    const local = getOrders();
    if (!sb || !cache.supabaseReady) return local;
    const session = await getSession();
    if (!session) return local;
    const { data, error } = await sb.rpc("get_my_orders");
    if (error || !Array.isArray(data)) return local;
    const map = new Map();
    data.forEach((o) => map.set(o.id, o));
    local.forEach((o) => { if (!map.has(o.id)) map.set(o.id, o); });
    return Array.from(map.values()).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async function fetchAdminOrdersAsync() {
    if (!sb) return [];
    const { data, error } = await sb.from("orders").select("*").order("created_at", { ascending: false });
    if (error) return [];
    cache.adminOrders = (data || []).map((o) => ({
      id: o.id,
      createdAt: o.created_at,
      status: o.status,
      trackingStatus: o.tracking_status || "Order Placed",
      trackingHistory: Array.isArray(o.tracking_history) ? o.tracking_history : [],
      paymentMethod: o.payment_method || "COD / Pay at Store",
      paymentStatus: o.payment_status || "Unpaid",
      utrNumber: o.utr_number || "",
      items: o.items || [],
      totals: o.totals || {},
      customer: o.customer || {},
      preference: o.preference || "",
      note: o.note || "",
      message: o.message || ""
    }));
    return cache.adminOrders;
  }

  async function updateOrderStatusAsync(orderId, status) {
    if (!sb) return { ok: false, error: "Supabase unavailable." };
    const { error } = await sb.from("orders").update({ status }).eq("id", orderId);
    if (error) return { ok: false, error: error.message };
    const o = cache.adminOrders.find((x) => x.id === orderId);
    if (o) o.status = status;
    return { ok: true };
  }

  async function updateOrderTrackingAsync(orderId, trackingStatus) {
    if (!sb) return { ok: false, error: "Supabase unavailable." };
    const existing = cache.adminOrders.find((x) => x.id === orderId);
    const history = Array.isArray(existing?.trackingHistory) ? [...existing.trackingHistory] : [];
    history.push({ status: trackingStatus, at: new Date().toISOString() });
    const { error } = await sb
      .from("orders")
      .update({ tracking_status: trackingStatus, tracking_history: history })
      .eq("id", orderId);
    if (error) {
      if (/tracking_status|tracking_history/i.test(error.message || "")) {
        return { ok: false, error: "Run supabase-amazon-upgrade.sql in Supabase SQL Editor first." };
      }
      return { ok: false, error: error.message };
    }
    if (existing) {
      existing.trackingStatus = trackingStatus;
      existing.trackingHistory = history;
    }
    return { ok: true };
  }

  async function updateOrderPaymentStatusAsync(orderId, paymentStatus) {
    if (!sb) return { ok: false, error: "Supabase unavailable." };
    const { error } = await sb.from("orders").update({ payment_status: paymentStatus }).eq("id", orderId);
    if (error) {
      if (/payment_status/i.test(error.message || "")) {
        return { ok: false, error: "Run supabase-payment-migration.sql in Supabase SQL Editor first." };
      }
      return { ok: false, error: error.message };
    }
    const o = cache.adminOrders.find((x) => x.id === orderId);
    if (o) o.paymentStatus = paymentStatus;
    return { ok: true };
  }

  /* ==================== JSON BACKUP EXPORT ==================== */
  function exportBackupJson() {
    return JSON.stringify(
      {
        app: "Happy Electronics",
        version: 3,
        exportedAt: new Date().toISOString(),
        settings: getSettings(),
        categories: getCategories(),
        products: getProducts(),
        orders: getAdminOrders()
      },
      null,
      2
    );
  }

  window.HEStore = {
    sb,
    init,
    getSyncStatus,
    resolveAssetUrl,
    isSafeImageUrl,
    escapeHtml,
    slugify,
    makeId,
    getSession,
    signInAdmin,
    amIAdminAsync,
    signUpCustomer,
    signInCustomer,
    sendPasswordReset,
    updateCustomerMetadata,
    signOutAdmin,
    getSettings,
    hasUpiConfigured,
    buildUpiDeepLink,
    saveSettingsAsync,
    getWeb3FormsKey,
    getContactEmail,
    sendOrderViaWeb3Forms,
    getCategories,
    getCategoryById,
    getSubcategories,
    getSubcategoryById,
    addCategoryAsync,
    deleteCategoryAsync,
    addSubcategoryAsync,
    deleteSubcategoryAsync,
    getProducts,
    getProductById,
    upsertProductAsync,
    deleteProductAsync,
    updateProductStockAsync,
    getProductCover,
    hasValidPrice,
    formatMoney,
    getDiscountPercent,
    getStockInfo,
    uploadProductImageAsync,
    uploadQrImageAsync,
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
    getWishlist,
    isInWishlist,
    syncWishlistFromCloud,
    toggleWishlistAsync,
    recordRecentlyViewed,
    getRecentlyViewed,
    getOrders,
    getAdminOrders,
    recordOrderAsync,
    trackOrderAsync,
    fetchMyOrdersAsync,
    fetchAdminOrdersAsync,
    updateOrderStatusAsync,
    updateOrderTrackingAsync,
    updateOrderPaymentStatusAsync,
    exportBackupJson
  };
})();
