# Project Overview — Luxury Jewelry E-Commerce

## 1. Executive Summary

This project establishes a production-ready luxury fine jewelry e-commerce platform tailored for the **Philippines** market (`PHP` / `₱`), combining quiet-luxury editorial presentation with practical modern commerce capabilities:

- **Minimalist Luxury Visual Identity**: Ivory, champagne, warm alabaster, obsidian charcoal typography, and muted brushed-gold accents designed to make jewelry photography the visual centerpiece.
- **Interactive Split-Screen Product Viewer**: Dual-pane browsing where customers inspect a high-resolution, zoomable selected piece and its gallery/specifications on the left while browsing, filtering, selecting, and adding items from a scrollable catalog on the right.
- **Independent Modular Virtual Try-On (VTO)**: Browser-native, privacy-first try-on powered by MediaPipe Tasks Vision, WebRTC, and HTML5 Canvas/WebGL supporting earrings, necklaces, rings, and bracelets across three modes (preconfigured model preview, customer photo upload, and live camera tracking).
- **Philippine Commerce & Secure Payments**: Full checkout powered by **PayMongo** (Visa/Mastercard, GCash, Maya, GrabPay, QR Ph, Direct Online Banking, BillEase) with integer centavos accounting, atomic PostgreSQL inventory reservation, verified webhook fulfillment, and zero card storage.
- **Full Operations & Admin Suite**: Role-protected administrative dashboard covering products, variants, VTO calibration, inventory ledger, order fulfillment, customer management, and sales analytics.

---

## 2. Target Market & Localization (Philippines)

| Dimension | Specification |
| --- | --- |
| **Primary Market** | Philippines (Metro Manila, Luzon, Visayas, Mindanao) |
| **Currency** | Philippine Peso (`PHP`, symbol `₱`) |
| **Monetary Representation** | Stored internally as `BIGINT` integer centavos (`₱12,500.00` = `1250000`) to eliminate floating-point errors and match PayMongo API requirements |
| **Display Formatting** | `Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })` (e.g., `₱24,800.00` or `₱24,800` on editorial cards with exact `.00` in cart/checkout/receipts) |
| **Address Model** | Structured Philippine address fields: Street Address, Barangay, City/Municipality, Province, Region, 4-digit Postal Code, plus PH mobile number (`+63 9XX XXX XXXX`) |
| **Shipping Tiers** | Configurable regional zones (Metro Manila, Greater Luzon, Visayas, Mindanao) with insured courier rates and configurable free-shipping threshold |
| **Taxation (Assumption)** | Prices displayed VAT-inclusive (standard Philippine retail practice; 12% VAT breakdown computed transparently on invoices/order summaries) |
| **Timezone** | `Asia/Manila` (UTC+8) for admin analytics bucketing, order timestamps display, and operational cutoffs; stored as `TIMESTAMPTZ` (UTC) in PostgreSQL |

---

## 3. Design System Direction (Quiet Luxury)

The visual design avoids clutter, heavy shadows, neon colors, and aggressive discount banners. Every surface prioritizes photographic clarity and tactile elegance.

### 3.1 Color Palette Tokens

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Primary Surface | `--surface-ivory` | `#FAF8F4` | Main page background |
| Elevated Surface | `--surface-alabaster` | `#FFFFFF` | Cards, modals, viewer left stage |
| Secondary Surface | `--surface-champagne` | `#F0E9DE` | Subtle band alternating sections, pills, hover surfaces |
| Border / Hairline | `--border-sand` | `#E2D9CB` | 1px refined dividers, input borders |
| Primary Ink | `--ink-obsidian` | `#24221F` | Headings, high-contrast body text |
| Secondary Ink | `--ink-taupe` | `#77736D` | Descriptions, metadata, captions |
| Accent Primary | `--accent-gold` | `#B69A63` | Primary accents, active states, subtle badges |
| Accent Hover | `--accent-gold-deep` | `#967C47` | Interactive hover/focus borders |
| Semantic Success | `--state-emerald` | `#2F5D50` | Paid status, in-stock, verified badge |
| Semantic Warning | `--state-amber` | `#9A6B2F` | Low stock, pending payment |
| Semantic Error | `--state-burgundy` | `#8C2D3B` | Out of stock, validation errors, failed payment |

### 3.2 Typography & Motion

- **Display / Editorial Serif**: `Cormorant Garamond` or `Playfair Display` via `next/font/google` for hero headlines, product titles, and section headers with refined tracking.
- **UI / Body Sans**: `Plus Jakarta Sans` or `Inter` via `next/font/google` for pricing, tabular numbers (`font-variant-numeric: tabular-nums`), navigation, forms, and admin tables.
- **Motion Language (Framer Motion)**: Restrained, physical transitions (220ms–400ms ease-out curves, subtle crossfades on split-screen product switches, smooth zoom lens transitions). Respect `prefers-reduced-motion` globally.

---

## 4. Functional Scope & Feature Matrix

| # | Requirement | Core Capabilities |
| --- | --- | --- |
| 1 | **Luxury Homepage** | Editorial hero, curated collections showcase, bestsellers strip, split-screen preview teaser, VTO invitation banner, craftsmanship/authenticity narrative |
| 2 | **Bestselling Products** | Curated flag + sales-backed bestseller showcase with quick variant preview and direct entry to split viewer or detail page |
| 3 | **Categories & Collections** | Hierarchical/flat categories (Earrings, Necklaces, Rings, Bracelets) and seasonal/capsule collections (Bridal, Heritage Gold, Everyday Fine) |
| 4 | **Search, Filtering & Sorting** | Full-text + trigram PostgreSQL search, filters (category, collection, metal/purity, gemstone, price range in PHP, VTO-enabled, in-stock), sorting (featured, newest, price asc/desc, bestsellers) |
| 5 | **Interactive Split-Screen Product Viewer** | Two-panel catalog experience: Left large preview with zoom, gallery, details, variant picker & VTO launcher; Right scrollable catalog with category filters, product cards, instant selection, and add-to-cart |
| 6 | **Virtual Try-On (4 Categories)** | Modular engine supporting face/earlobe tracking (earrings), neck/clavicle positioning (necklaces), hand/finger tracking (rings), and wrist tracking (bracelets) |
| 7 | **Three VTO Modes** | Preconfigured studio model preview, client-side personal photo upload, and real-time WebRTC live camera tracking with manual micro-adjustments |
| 8 | **Product Details & Variations** | Dedicated PDP (`/products/[slug]`) with metal/purity/size/length variations, live stock state, craftsmanship specs, care guide, high-res gallery, and VTO launch |
| 9 | **Shopping Cart & Wishlist** | Persistent cart slide-over & page with stock checks, guest localStorage + authenticated Supabase sync/merge on sign-in, wishlist heart toggle & saved page |
| 10 | **Secure PayMongo Checkout** | Hosted PayMongo Checkout Sessions supporting PH cards, e-wallets, QR Ph, online banking; server-side price/shipping calculation, atomic stock reservation, webhook verification |
| 11 | **Customer Accounts & Order History** | Supabase Auth (email/password + magic link option), profile, saved PH addresses, order history, shipment tracking, order detail receipts |
| 12 | **Complete Admin Dashboard** | Role-gated `/admin` portal for catalog CRUD, variant & image management, VTO overlay calibration, category/collection merchandising |
| 13 | **Inventory & Order Management** | Real-time stock & reserved quantities, immutable inventory movement ledger, low-stock alerts, order fulfillment status transitions, courier tracking entry, refund/cancellation restock |
| 14 | **Sales Analytics** | Revenue (PHP), order volume, average order value (AOV), payment method mix, top-selling products/categories, low-stock & conversion indicators (Asia/Manila time bucketing) |
| 15 | **Responsive Interfaces** | Tailored layouts for Desktop (1280px+), Tablet (768px–1279px), and Mobile (<768px), including adaptive split-screen viewer behavior |

---

## 5. Interactive Split-Screen Product Viewer Specification

The split-screen viewer (available as a flagship route `/viewer` or `/atelier` and optionally embedded as the primary `/shop` experience) is a signature product interaction:

### Desktop (`>= 1024px`) — Dual-Pane Fixed Viewport Layout

- **Left Panel (~52%–55% width, sticky/fixed within viewport)**:
  - High-resolution active jewelry stage on alabaster/ivory backdrop.
  - Interactive **image zoom** (hover magnifier lens on desktop + click-to-open high-res lightbox pinch-zoom).
  - Horizontal/vertical **thumbnail gallery** switching angle shots and variant-specific photos.
  - **Selected item panel**: title, collection/category tag, PHP price (`₱`), metal/purity & size variation selector, stock badge, concise craftsmanship specs, **"Try On Virtually"** CTA (if VTO-enabled), **"Add to Bag"** CTA, wishlist toggle, and **"View Full Details"** link to `/products/[slug]`.
- **Right Panel (~45%–48% width, independently scrollable)**:
  - Sticky filter bar: category tabs (`All`, `Earrings`, `Necklaces`, `Rings`, `Bracelets`), search input, sort dropdown, and quick filter drawer trigger.
  - Scrollable 2-column grid of refined **product cards** showing image, name, starting PHP price, VTO indicator icon, active selection border (`--accent-gold`), and direct quick **"Add to Bag"** action (using default or pre-selected variant).
  - Clicking a card updates the Left Panel immediately without full page reload, synchronizing `?product=<slug>` in the URL for deep-linking and browser history navigation.

### Tablet (`768px–1023px`) & Mobile (`< 768px`) Adaptation

- **Tablet**: 50/50 split maintained in landscape; stacked top-stage + bottom-grid in portrait.
- **Mobile**: Compact sticky/collapsible selected-piece preview stage at top (with expandable detail sheet & tap-to-zoom modal) paired with a scrollable catalog grid below so customers can compare pieces rapidly without losing context.

---

## 6. Documented Business Assumptions & Open Decisions

To prevent hidden assumptions during implementation, the following defaults are adopted across the architecture unless revised during plan approval:

| # | Area | Adopted Architectural Default | Decision Required Before Implementation? |
| --- | --- | --- | --- |
| A1 | **Store Brand Name** | Placeholder brand `Aurelia Atelier` configurable via `store_settings` and brand constants | Optional — can be finalized before Phase 1 UI styling |
| A2 | **Guest vs Authenticated Checkout** | Support **both** guest checkout (email + secure order lookup token) and authenticated checkout, merging guest cart into DB upon sign-in | **Confirm** — if account-only checkout is preferred, guest token logic can be omitted |
| A3 | **PayMongo Payment Methods** | Enable Cards (Visa/Mastercard), GCash, Maya, GrabPay, QR Ph, Direct Online Banking, and BillEase; dynamically filter methods exceeding PayMongo per-channel PHP limits (e.g., e-wallets capped at ₱100,000) | **Confirm** which channels are enabled on your PayMongo merchant account |
| A4 | **VAT & Receipts** | Storefront prices are **12% VAT-inclusive** (Philippine retail standard), with VAT breakdown shown in checkout/order records | **Confirm** if VAT-exclusive or non-VAT pricing applies |
| A5 | **Shipping Rates** | Configurable regional flat rates (Metro Manila, Luzon, Visayas, Mindanao) + free insured shipping above a configurable PHP threshold; no third-party live courier rate API in v1 (manual courier + tracking number entry in Admin) | **Confirm** if Lalamove/LBC/J&T API integration is needed later |
| A6 | **Stock Reservation Window** | Pending PayMongo checkout sessions reserve stock for **20 minutes** before automatic release via scheduled cleanup + checkout expiry | **Confirm** preferred hold duration (e.g., 15–30 minutes) |
| A7 | **Customer VTO Photos** | Customer-uploaded photos stay **100% client-side in browser memory** and are never transmitted to or stored on Supabase servers | **Confirm** — aligns with strict privacy & Philippine Data Privacy Act (RA 10173) |
| A8 | **Returns & Refunds** | Refunds initiated via PayMongo Dashboard or Admin action triggering PayMongo Refund API + `payment.refunded` webhook to update order state and optionally restock | **Confirm** whether admin UI should trigger PayMongo refunds directly in Phase 7 or track manual PayMongo dashboard refunds first |
| A9 | **Transactional Emails** | Order confirmation and shipping update emails via Resend (or Supabase/SMTP provider) triggered asynchronously after verified webhook / admin status change | **Confirm** preferred email provider (Resend recommended for Vercel) |
| A10 | **VTO Jewelry Assets** | Initial development uses verified studio-prepared transparent PNG/WebP jewelry assets and licensed/owned studio model portraits; admin can upload and calibrate additional products | Note: Production realism depends heavily on clean alpha-channel photography |

---

## 7. Planning Document Index

| Document | Scope |
| --- | --- |
| [SYSTEM_ARCHITECTURE.md](./SYSTEM_ARCHITECTURE.md) | Full software architecture, folder structure, PayMongo payment architecture, routing, component architecture, technical risks |
| [DATABASE_DESIGN.md](./DATABASE_DESIGN.md) | ERD, full PostgreSQL schema, atomic RPC transactions, storage buckets, and Row Level Security (RLS) policies |
| [SECURITY_PLAN.md](./SECURITY_PLAN.md) | Authentication, RBAC authorization, Zod validation, upload protection, webhook security, rate limiting, RA 10173 privacy, security checklist |
| [VIRTUAL_TRYON_PLAN.md](./VIRTUAL_TRYON_PLAN.md) | Independent modular VTO architecture, MediaPipe pipelines per jewelry type, 3 operating modes, calibration schema, rendering & degradation |
| [DEVELOPMENT_ROADMAP.md](./DEVELOPMENT_ROADMAP.md) | Phased delivery roadmap (Phases 0–8) with entry/exit gates and complete testing strategy |
| [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) | Vercel + Supabase + PayMongo environment setup, CI/CD, cron jobs, observability, rollback, and environment variable matrix |
| [AGENTS.md](../AGENTS.md) | Permanent repository engineering instructions, coding standards, architectural invariants, and security rules |
