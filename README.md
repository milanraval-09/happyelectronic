# Happy Electronics — Online Shopping Storefront

A complete, responsive, Amazon-inspired **E-Commerce Shopping Website** under your own brand **HAPPY ELECTRONICS**, built with pure **HTML, CSS, and JavaScript** — zero paid services, zero paid APIs, and **zero fake products, fake prices, or fake customer reviews**.

## Pages Included

- **`index.html`** — Homepage with hero slider, department cards, dynamic product shelves, About Us, and Contact Us
- **`products.html`** — Product Listing page with live search, category sidebar, price range filter, in-stock filter, and sorting
- **`product.html`** — Product Details page with multi-photo gallery, click-to-zoom, specifications table, live stock indicator, quantity selector, Add to Cart, Buy Now, and related products
- **`cart.html`** — Full Shopping Cart & WhatsApp Checkout page with quantity steppers, MRP savings calculation, formatted order preview, and Copy Message fallback
- **`account.html`** — Customer Profile (saved delivery details) and local Order History
- **`admin.html`** — Beginner-friendly **Admin Dashboard**:
  - **Overview** — Live product, stock unit, low-stock, out-of-stock, category & order counts + JSON Export/Import backup
  - **Manage Products** — Search, filter, inline stock `−`/`+` updates, Edit, View, and Delete
  - **Add / Edit Product** — Upload **multiple photos** (drag & drop with auto-compression), set cover photo, enter name, brand, SKU, category, selling price, MRP, stock, short/full descriptions, and custom specs
  - **Categories** — Add or remove custom categories for any small or large product
  - **Orders Log** — Track WhatsApp orders initiated from this browser and update status
  - **Store Settings** — Update your WhatsApp number, phone, email, address, landmark, and opening hours right from the browser

## Folder Structure

```
Happy Electronic/
├── index.html
├── products.html
├── product.html
├── cart.html
├── account.html
├── admin.html
├── css/
│   └── styles.css
├── js/
│   ├── config.js          (default store settings & flexible categories)
│   ├── store.js           (localStorage data layer, image compressor, backup/restore)
│   ├── ui.js              (shared header, search, sub-nav, mobile drawer, footer, toasts)
│   ├── home.js
│   ├── products-page.js
│   ├── product-page.js
│   ├── cart-page.js
│   ├── account-page.js
│   └── admin-page.js
├── assets/
│   └── images/            (local category & showroom visuals)
└── README.md
```

## Quick Start for Beginners

1. Open **`index.html`** in your browser (or run a local server).
2. Click **Admin** in the top bar (or open **`admin.html`**).
3. Go to **Store Settings** to replace `YOUR_WHATSAPP_NUMBER` with your real **WhatsApp number** (country code + digits only, no `+` or spaces) and shop details.
4. Go to **+ Add Product** to upload your own product photos, set selling price & MRP, choose any category, enter stock quantity, and click **Save Product**.
5. Everything is saved automatically in your browser's `localStorage`. Use **Export Backup (JSON)** in the Admin Overview anytime to save a backup file!

> **Note:** While the WhatsApp number remains `"YOUR_WHATSAPP_NUMBER"`, checkout safely previews and copies the order message instead of sending to a fake phone number.
