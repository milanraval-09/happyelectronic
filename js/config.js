/**
 * =============================================================================
 * HAPPY ELECTRONICS — PUBLIC STORE & SUPABASE CONFIGURATION
 * =============================================================================
 * NOTE:
 * - Only PUBLIC frontend keys live here (Project URL, Publishable Key, Web3Forms Key).
 * - NEVER put database passwords or secret/service_role keys in this file!
 * - Real write/edit/delete security is enforced by Supabase Row Level Security (RLS).
 * - Do NOT enter fake phone numbers, fake products, fake prices, or fake reviews.
 */

window.SUPABASE_CONFIG = {
  url: "https://wypuvyxlxdrupgbfjaxf.supabase.co",
  publishableKey: "sb_publishable_ObgJQEOs5ixmNfoSLk6tGQ__fqt0SFi",
  storageBucket: "product-images"
};

window.DEFAULT_STORE_CONFIG = {
  storeName: "Happy Electronics",
  tagline: "Electronics, Appliances & Everyday Essentials",
  locationShort: "Palanpur, Gujarat, India",
  city: "Palanpur",
  state: "Gujarat",
  country: "India",

  /**
   * Automatic Order Email Delivery (Web3Forms — keeps real email hidden)
   */
  web3formsAccessKey: "6be4d5f6-bb5a-4dba-9242-1880783187a2",

  /**
   * Optional Public Store Contact Details (editable inside private Admin Panel)
   */
  phoneDisplay: "",
  email: "",
  streetAddress: "",
  landmark: "",
  pincode: "",
  openingHours: "",

  /**
   * Direct UPI QR & COD Payment Settings (configure live in Admin Panel)
   * Leave upiId & upiQrUrl blank until you enter your real business UPI details.
   */
  upiId: "",
  upiPayeeName: "Happy Electronics",
  upiQrUrl: "",
  paymentInstructions: "",
  enableUpi: true,
  enableCod: true,

  currencySymbol: "₹",
  currencyLocale: "en-IN",
  priceOnRequestLabel: "Price on Request",
  announcementText: "Welcome to Happy Electronics, Palanpur — Shop Small, Medium & Large Electronics & Electricals"
};

/**
 * Fallback starter categories used only before Supabase tables are initialized.
 * Once `supabase-setup.sql` is run, categories & subcategories load live from Supabase.
 */
window.DEFAULT_CATEGORIES = [
  {
    id: "ac-accessories-spare-parts",
    name: "AC Accessories and Spare Parts",
    description: "Copper pipes, capacitors, drain hoses, insulation, PCB parts & AC spares.",
    image: "assets/images/acc-stabilizer.jpg",
    subcategories: [
      { id: "ac-capacitors-relays", name: "Capacitors & Relays" },
      { id: "ac-copper-piping", name: "Copper Piping & Insulation" },
      { id: "ac-drain-hose", name: "Drain Pipes & Hoses" },
      { id: "ac-motors-fans", name: "Motors & Fan Blades" },
      { id: "ac-stabilizers", name: "AC Stabilizers" }
    ]
  },
  {
    id: "ac-remotes-stands",
    name: "AC Remotes and AC Stands",
    description: "Universal & model-specific AC remotes, outdoor mounting stands & brackets.",
    image: "assets/images/ac-split.jpg",
    subcategories: [
      { id: "ac-remotes", name: "AC Remotes" },
      { id: "ac-outdoor-stands", name: "Outdoor Wall Stands" },
      { id: "ac-floor-stands", name: "Floor Stands & Brackets" },
      { id: "ac-covers", name: "AC Covers & Filters" }
    ]
  },
  {
    id: "electrical-fittings",
    name: "Electrical Fittings and Accessories",
    description: "MCBs, distribution boxes, holders, conduits, LED battens & fittings.",
    image: "assets/images/acc-extension.jpg",
    subcategories: [
      { id: "mcb-db-boxes", name: "MCBs & Distribution Boxes" },
      { id: "lamp-holders-ceiling-rose", name: "Holders & Ceiling Roses" },
      { id: "conduit-pipes-boxes", name: "Conduits & Junction Boxes" },
      { id: "led-fittings", name: "LED Lights & Fittings" }
    ]
  },
  {
    id: "wires-switches-plugs-sockets",
    name: "Wires, Switches, Plugs and Sockets",
    description: "House wires, modular switches, multi-plugs, sockets & extension boards.",
    image: "assets/images/acc-extension.jpg",
    subcategories: [
      { id: "electrical-wires-cables", name: "Wires & Cables" },
      { id: "modular-switches", name: "Modular Switches & Plates" },
      { id: "plugs-sockets", name: "Plugs & Sockets" },
      { id: "extension-boards", name: "Extension Boards & Surge Guards" }
    ]
  },
  {
    id: "electronics-spare-parts",
    name: "Electronics Spare Parts",
    description: "Replacement parts, adapters, fuses, thermostats, belts & repair spares.",
    image: "assets/images/about-showroom.jpg",
    subcategories: [
      { id: "power-adapters-boards", name: "Power Boards & Adapters" },
      { id: "fuses-connectors", name: "Fuses & Connectors" },
      { id: "appliance-spares", name: "Appliance Spare Parts" },
      { id: "sensors-thermostats", name: "Sensors & Thermostats" }
    ]
  },
  {
    id: "computer-mobile-accessories",
    name: "Computer and Mobile Accessories",
    description: "Chargers, USB cables, keyboards, mice, audio accessories & HDMI cables.",
    image: "assets/images/about-showroom.jpg",
    subcategories: [
      { id: "mobile-chargers-cables", name: "Mobile Chargers & Cables" },
      { id: "audio-earphones", name: "Earphones & Speakers" },
      { id: "computer-peripherals", name: "Keyboards, Mice & Hubs" },
      { id: "hdmi-networking", name: "HDMI & Networking Cables" }
    ]
  },
  {
    id: "home-electronics",
    name: "Home Electronics",
    description: "Small, medium and large home appliances, cooling, laundry & kitchen gear.",
    image: "assets/images/fridge-side-by-side.jpg",
    subcategories: [
      { id: "cooling-appliances", name: "ACs & Air Coolers" },
      { id: "refrigerators-freezers", name: "Refrigerators & Freezers" },
      { id: "washing-machines", name: "Washing Machines" },
      { id: "kitchen-small-appliances", name: "Kitchen & Small Appliances" },
      { id: "tv-home-entertainment", name: "TVs & Home Entertainment" }
    ]
  },
  {
    id: "tools-installation-materials",
    name: "Tools and Installation Materials",
    description: "Hand tools, multimeters, insulation tapes, screws, fasteners & sealants.",
    image: "assets/images/ac-window.jpg",
    subcategories: [
      { id: "hand-tools", name: "Hand Tools & Drivers" },
      { id: "testers-multimeters", name: "Testers & Multimeters" },
      { id: "tapes-sealants", name: "Insulation Tapes & Sealants" },
      { id: "fasteners-anchors", name: "Screws, Clamps & Fasteners" }
    ]
  },
  {
    id: "other-electronics-products",
    name: "Other Electronics Products",
    description: "General electronics, utility gadgets, batteries & miscellaneous items.",
    image: "assets/images/washer-front-load.jpg",
    subcategories: [
      { id: "batteries-cells", name: "Batteries & Cells" },
      { id: "utility-gadgets", name: "Utility Gadgets" },
      { id: "misc-items", name: "Miscellaneous Items" }
    ]
  }
];
