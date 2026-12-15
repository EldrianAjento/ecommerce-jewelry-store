# System Architecture — Luxury Jewelry E-Commerce

## 1. High-Level Software Architecture

The platform uses a **modular monolith on Next.js App Router (deployed to Vercel)** paired with **Supabase (PostgreSQL, Auth, Storage)**, **PayMongo (Hosted Checkout & Webhooks)**, and a **100% browser-resident Virtual Try-On (VTO) engine** powered by MediaPipe Tasks Vision and WebRTC.

```mermaid
flowchart TB
    subgraph Client["Browser Client (Desktop / Tablet / Mobile)"]
        UI["Next.js React UI\n(Tailwind + shadcn/ui + Framer Motion)"]
        Split["Split-Screen Product Viewer\n(Client Interactive Shell)"]
        VTO["Modular Virtual Try-On Engine\n(MediaPipe WASM/GPU + WebRTC + Canvas/WebGL)"]
        LocalState["Guest Cart / VTO Photo Buffer\n(LocalStorage / In-Memory ObjectURL)"]
    end

    subgraph Edge["Vercel Edge & Middleware"]
        MW["Next.js Middleware\n(Supabase Session Refresh, Admin Gate, Security Headers)"]
        RL["Rate Limiter\n(Upstash Redis Sliding Window)"]
    end

    subgraph Server["Next.js App Router Server (Node.js Runtime)"]
        RSC["Server Components\n(Storefront, Catalog, PDP, Account, Admin)"]
        SA["Server Actions\n(Cart Sync, Wishlist, Profile, Admin CRUD)"]
        API["Route Handlers\n(/api/checkout, /api/webhooks/paymongo, /api/cron/*, /api/vto/*)"]
        Zod["Zod Validation & Domain Services"]
    end

    subgraph Supabase["Supabase Platform"]
        Auth["Supabase Auth\n(JWT + HTTP-Only Cookies)"]
        DB[("PostgreSQL + RLS\n+ Atomic RPC Transactions")]
        Storage["Supabase Storage\n(Product Media, VTO Assets, Preset Models)"]
    end

    subgraph External["External Services"]
        PayMongo["PayMongo API\n(Checkout Sessions + Webhooks)"]
        Email["Transactional Email\n(Resend)"]
    end

    UI --> MW
    Split --> MW
    VTO -. "Loads public transparent assets &\nWASM/task models only" .-> Storage
    MW --> RL
    RL --> RSC
    RL --> SA
    RL --> API
    RSC --> DB
    SA --> Zod --> DB
    API --> Zod
    API --> DB
    API <--> PayMongo
    PayMongo -- "Signed Webhook\n(HMAC-SHA256)" --> API
    SA <--> Storage
    MW <--> Auth
    API --> Email
```

### Key Architectural Principles

1. **Server-First Rendering (RSC by Default)**: Catalog listings, collections, product details, and initial split-screen catalog payloads render on the server for SEO, fast First Contentful Paint (FCP), and minimal client JavaScript. Client Components are isolated to interactive leaves (split-screen selection & zoom, cart drawer, filters, VTO canvas, admin forms).
2. **Database as Source of Truth for Money & Stock**: Pricing, shipping fees, VAT breakdown, order totals, and stock availability are always recomputed server-side from PostgreSQL. Client-submitted prices are never accepted.
3. **Zero Card Handling (PCI-DSS SAQ-A)**: Customers pay on PayMongo's hosted Checkout Session page. The application never collects, touches, or stores PAN, CVV, or card expiration data.
4. **Strict Module Isolation for VTO**: The Virtual Try-On engine lives in an independent module (`src/lib/vto/`) with zero imports from cart, checkout, or database modules. It communicates with storefront UI solely through typed props and callbacks.
5. **Dual-Layer Access Control**: Every protected mutation checks authentication and role in Next.js server code **and** is enforced again by PostgreSQL Row Level Security (RLS).

---

## 2. Recommended Folder Structure

```text
jewelry-store/
├── AGENTS.md                          # Permanent AI/developer rules & doc pointers
├── docs/                              # Architecture, DB, Security, VTO, Roadmap, Deploy
├── public/
│   ├── fonts/                         # Optional self-hosted fallbacks
│   ├── images/                        # Static brand marks, placeholder silhouettes
│   └── mediapipe/                     # Optional self-hosted WASM/task assets (or pinned CDN)
├── supabase/
│   ├── config.toml                    # Local Supabase CLI config
│   ├── migrations/                    # Timestamped SQL migrations (schema, RLS, RPCs, indexes)
│   └── seed.sql                       # Deterministic luxury catalog & preset VTO seed data
├── src/
│   ├── middleware.ts                  # Session refresh, /admin & /account route guards
│   ├── app/
│   │   ├── layout.tsx                 # Root layout (fonts, theme, toast, Cart/Auth providers)
│   │   ├── globals.css                # Tailwind v4/v3 + ivory/champagne/gold CSS variables
│   │   ├── (storefront)/              # Public luxury storefront route group
│   │   │   ├── layout.tsx             # Editorial header, cart drawer, footer
│   │   │   ├── page.tsx               # Luxury homepage
│   │   │   ├── viewer/page.tsx        # Flagship interactive split-screen product viewer
│   │   │   ├── shop/page.tsx          # Full filterable/sortable catalog
│   │   │   ├── categories/[slug]/page.tsx
│   │   │   ├── collections/[slug]/page.tsx
│   │   │   ├── products/[slug]/page.tsx
│   │   │   ├── try-on/page.tsx        # Standalone Virtual Try-On studio
│   │   │   ├── cart/page.tsx
│   │   │   ├── wishlist/page.tsx
│   │   │   ├── checkout/page.tsx
│   │   │   ├── checkout/success/page.tsx
│   │   │   ├── checkout/cancel/page.tsx
│   │   │   ├── orders/track/page.tsx  # Guest & customer order lookup
│   │   │   └── (info)/                # /about, /care-guide, /privacy, /terms
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── auth/callback/route.ts # Supabase PKCE OAuth/email callback
│   │   ├── account/                   # Customer portal (auth required)
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx               # Account overview
│   │   │   ├── orders/page.tsx
│   │   │   ├── orders/[id]/page.tsx
│   │   │   ├── addresses/page.tsx
│   │   │   └── profile/page.tsx
│   │   ├── admin/                     # Admin portal (role='admin' required)
│   │   │   ├── layout.tsx             # Admin sidebar + server role assertion
│   │   │   ├── page.tsx               # Analytics & KPI overview
│   │   │   ├── products/page.tsx
│   │   │   ├── products/new/page.tsx
│   │   │   ├── products/[id]/edit/page.tsx
│   │   │   ├── products/[id]/vto/page.tsx   # VTO overlay calibration UI
│   │   │   ├── categories/page.tsx
│   │   │   ├── collections/page.tsx
│   │   │   ├── inventory/page.tsx     # Stock ledger & low-stock management
│   │   │   ├── orders/page.tsx
│   │   │   ├── orders/[id]/page.tsx
│   │   │   ├── customers/page.tsx
│   │   │   ├── analytics/page.tsx
│   │   │   └── settings/page.tsx      # Shipping zones & store settings
│   │   └── api/
│   │       ├── health/route.ts
│   │       ├── checkout/session/route.ts         # Create order + PayMongo checkout
│   │       ├── webhooks/paymongo/route.ts        # Verified PayMongo webhook handler
│   │       ├── cron/release-reservations/route.ts # Vercel Cron expired-hold release
│   │       └── admin/upload-url/route.ts         # Signed upload URLs with MIME checks
│   ├── components/
│   │   ├── ui/                        # shadcn/ui primitives styled in luxury tokens
│   │   ├── layout/                    # Header, MobileNav, Footer, Breadcrumbs
│   │   ├── catalog/                   # ProductCard, FilterBar, SearchDialog, PriceDisplay
│   │   ├── viewer/                    # SplitProductViewer, ViewerLeftStage, ViewerRightCatalog, ImageZoomLens
│   │   ├── product/                   # ProductGallery, VariantSelector, SpecsAccordion
│   │   ├── cart/                      # CartDrawer, CartItemRow, CheckoutSummary
│   │   ├── tryon/                     # TryOnModal, TryOnStudio, ModeTabs, AdjustmentPanel
│   │   └── admin/                     # DataTables, MetricCards, RevenueChart, VtoCalibrator
│   ├── features/                      # Domain-scoped Server Actions, queries, Zod schemas
│   │   ├── catalog/                   # queries.ts, schemas.ts
│   │   ├── cart/                      # actions.ts, merge.ts, schemas.ts
│   │   ├── wishlist/                  # actions.ts, queries.ts
│   │   ├── checkout/                  # service.ts, schemas.ts, shipping.ts
│   │   ├── orders/                    # queries.ts, actions.ts, schemas.ts
│   │   ├── account/                   # actions.ts, schemas.ts
│   │   └── admin/                     # product-actions.ts, order-actions.ts, inventory-actions.ts, analytics.ts
│   ├── lib/
│   │   ├── env.ts                     # Zod-validated server & client env parsing
│   │   ├── money.ts                   # Centavos <-> PHP formatting, VAT calculation
│   │   ├── rate-limit.ts              # Upstash Redis sliding window limiter
│   │   ├── supabase/
│   │   │   ├── client.ts              # Browser Supabase client
│   │   │   ├── server.ts              # RSC / Action cookie-bound Supabase client
│   │   │   ├── middleware.ts          # Session refresh helper
│   │   │   └── admin.ts               # Service-role client (server-only import guard)
│   │   ├── paymongo/
│   │   │   ├── client.ts              # Typed REST client (Basic auth, server-only)
│   │   │   ├── checkout.ts            # Checkout session builder + PH method eligibility
│   │   │   ├── webhook.ts             # Raw-body HMAC-SHA256 verifier + timestamp check
│   │   │   └── types.ts
│   │   └── vto/                       # Independent, modular Virtual Try-On engine
│   │       ├── types.ts               # Public contracts (VtoAssetConfig, Landmarks, Transform)
│   │       ├── engine.ts              # Orchestrator (model / photo / live-camera modes)
│   │       ├── camera.ts              # WebRTC MediaStream lifecycle & facingMode
│   │       ├── mediapipe/
│   │       │   ├── loader.ts          # Lazy FilesetResolver + GPU/CPU fallback singleton
│   │       │   ├── face.ts            # FaceLandmarker wrapper
│   │       │   ├── hand.ts            # HandLandmarker wrapper
│   │       │   └── pose.ts            # PoseLandmarker wrapper
│   │       ├── positioning/
│   │       │   ├── earring.ts         # Earlobe anchors + head-yaw occlusion
│   │       │   ├── necklace.ts        # Collarbone/neck drape solver
│   │       │   ├── ring.ts            # Finger MCP-PIP placement & rotation
│   │       │   ├── bracelet.ts        # Wrist axis & diameter solver
│   │       │   └── smoothing.ts       # One Euro Filter temporal smoothing
│   │       └── renderer/
│   │           ├── canvas2d.ts        # High-DPI 2D compositing + lighting/shadow blend
│   │           └── snapshot.ts        # Client-side snapshot capture & export
│   └── types/
│       └── database.types.ts          # Generated Supabase TypeScript types
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
└── next.config.ts
```

---

## 3. Payment Integration Architecture (PayMongo)

### 3.1 Why PayMongo Hosted Checkout Sessions

PayMongo's **Checkout Sessions API** (`POST /v1/checkout_sessions`) provides:
- PCI-DSS SAQ-A posture (no card fields rendered or processed by our servers).
- Native support for Philippine payment rails: **Visa/Mastercard**, **GCash**, **Maya**, **GrabPay**, **ShopeePay**, **QR Ph**, **Direct Online Banking (BPI, UnionBank, etc.)**, and **BillEase BNPL**.
- Built-in 3DS authentication and e-wallet redirect handling.

### 3.2 End-to-End Checkout & Fulfillment Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Next as Next.js API (/api/checkout/session)
    participant DB as Supabase PostgreSQL (RPC)
    participant PM as PayMongo API
    participant WH as Webhook (/api/webhooks/paymongo)

    Customer->>Next: POST shipping address + cart variant IDs/qty + idempotency key
    Next->>Next: Validate Zod schema & rate limit
    Next->>DB: Fetch authoritative prices, shipping zone, stock & compute PHP centavos
    Next->>DB: RPC create_order_with_stock_reservation() (SELECT ... FOR UPDATE)
    alt Insufficient stock
        DB-->>Next: Raise INSUFFICIENT_STOCK
        Next-->>Customer: 409 Conflict with updated available stock
    end
    DB-->>Next: Order (status='pending_payment', reservation_expires_at=+20m)
    Next->>PM: POST /v1/checkout_sessions (line_items in centavos, eligible payment_method_types, reference_number=order_number)
    alt PayMongo API fails
        Next->>DB: RPC release_order_reservation(order_id)
        Next-->>Customer: 502 Payment gateway unavailable
    end
    PM-->>Next: checkout_session_id + checkout_url
    Next->>DB: Insert payments row (status='pending', checkout_session_id)
    Next-->>Customer: 200 { checkoutUrl, orderNumber }
    Customer->>PM: Completes payment on PayMongo Hosted Checkout
    PM-->>Customer: Redirect to /checkout/success?order=ORD-...
    Note over Customer,Next: Success page polls/reads order status; NEVER marks order paid from URL redirect!
    PM->>WH: POST webhook (checkout_session.payment.paid) + Paymongo-Signature header
    WH->>WH: Verify HMAC-SHA256 over "{t}.{rawBody}" + replay window (<=300s)
    WH->>DB: INSERT webhook_events (ON CONFLICT event_id DO NOTHING)
    alt Duplicate event_id
        DB-->>WH: Already processed
        WH-->>PM: 200 OK { duplicate: true }
    end
    WH->>DB: RPC confirm_order_payment(order_id, payment_id, amount_centavos, method)
    Note over DB: Verifies amount_centavos == orders.total_centavos, converts reserved -> sold, sets status='paid'
    WH-->>PM: 200 OK { received: true }
    WH->>Customer: Queue order confirmation email (async / waitUntil)
```

### 3.3 Critical Payment Invariants

1. **Authoritative Fulfillment via Webhook Only**: Redirecting to `/checkout/success` displays a pending/confirmed state fetched from the database, polling briefly if the webhook is still in flight. Redirect query parameters never authorize payment fulfillment.
2. **Integer Centavos Everywhere**: All line items, shipping fees, and PayMongo payloads use integer centavos (`amount_centavos = peso * 100`). PayMongo minimum per transaction is `100` centavos (`₱1.00`, or `10000` centavos / `₱100.00` for BillEase).
3. **High-Ticket Luxury Channel Filtering**: Because Philippine e-wallets (GCash/Maya/GrabPay) typically enforce a `₱100,000` single-transaction cap while Visa/Mastercard allow up to `₱10,000,000`, `src/lib/paymongo/checkout.ts` dynamically selects eligible `payment_method_types` based on `order.total_centavos` and informs the customer clearly on the checkout summary page before redirect.
4. **Amount Tamper Verification**: Inside `confirm_order_payment`, the webhook-reported paid amount must equal `orders.total_centavos` and currency must equal `'PHP'`. Any discrepancy flags the order for manual admin review rather than auto-fulfilling.
5. **Reservation Expiry Recovery**: A Vercel Cron job (`/api/cron/release-reservations`, running every 5 minutes with secret bearer auth) calls `release_expired_reservations()` to return uncompleted `pending_payment` stock older than 20 minutes back to available inventory and mark the order `cancelled` / `expired`. If a late webhook arrives after expiry, the handler records it and alerts admin for manual reconciliation/refund instead of overselling stock.
6. **Idempotency at Every Boundary**:
   - Checkout creation uses a client-generated `Idempotency-Key` tied to the pending order/cart hash to prevent double-clicking from reserving stock twice.
   - Webhook processing deduplicates strictly on `webhook_events.event_id` (`UNIQUE`).

---

## 4. Complete Page & Route Structure

### 4.1 Storefront & Customer Routes

| Route | Render Strategy | Auth | Purpose |
| --- | --- | --- | --- |
| `/` | RSC + ISR (`revalidate = 300`) | Public | Luxury homepage: hero, featured collections, bestsellers, split-viewer entry, VTO showcase, brand ethos |
| `/viewer` | RSC shell + Client Split View | Public | Flagship **Split-Screen Product Viewer** (`?category=&product=&q=&sort=`) |
| `/shop` | RSC (dynamic searchParams) | Public | Full filterable, searchable, sortable catalog grid |
| `/categories/[slug]` | RSC + ISR | Public | Category showcase (Earrings, Necklaces, Rings, Bracelets) with filters |
| `/collections/[slug]` | RSC + ISR | Public | Editorial collection storytelling + curated pieces |
| `/products/[slug]` | RSC + Dynamic Stock Island | Public | Product Detail Page (PDP): full gallery, variations, specs, care guide, VTO trigger, related pieces |
| `/try-on` | RSC shell + Client VTO Studio | Public | Standalone Virtual Try-On studio (`?product=&variant=&mode=model\|photo\|camera`) |
| `/cart` | Client-hydrated + Server check | Public | Full shopping bag review, stock check, shipping estimate |
| `/wishlist` | RSC / Client fallback | Public (DB sync if logged in) | Saved jewelry pieces with quick move-to-bag |
| `/checkout` | Dynamic RSC + Client Form | Public (Guest or Auth) | PH shipping address, zone calculation, payment method preview, PayMongo initiation |
| `/checkout/success` | Dynamic RSC + Status Poller | Public (Token or Auth) | Payment confirmation, order summary, tracking link |
| `/checkout/cancel` | Dynamic RSC | Public | Graceful return to cart with option to retry payment |
| `/orders/track` | Client + Server Action | Public | Lookup guest order by `order_number` + `email` or lookup token |
| `/login`, `/register`, `/forgot-password` | RSC + Client Forms | Guest-only | Supabase Auth flows with redirect-back & cart merge |
| `/account` | Dynamic RSC | Auth (`customer`+) | Customer dashboard summary |
| `/account/orders` | Dynamic RSC | Auth (`customer`+) | Full order history list |
| `/account/orders/[id]` | Dynamic RSC | Auth (owner only) | Order detail, payment status, courier tracking, VAT breakdown |
| `/account/addresses` | Dynamic RSC + Actions | Auth (`customer`+) | Saved Philippine shipping addresses CRUD |
| `/account/profile` | Dynamic RSC + Actions | Auth (`customer`+) | Name, phone, password update |

### 4.2 Admin Routes (Strict Server-Side `role = 'admin'` Enforcement)

| Route | Purpose |
| --- | --- |
| `/admin` | Executive dashboard: revenue (PHP), orders, AOV, low-stock alerts, recent orders |
| `/admin/products` | Searchable product table with status toggles, bestseller toggles, VTO status |
| `/admin/products/new` | Create product, variants, gallery images, category/collection links |
| `/admin/products/[id]/edit` | Edit product metadata, variants, pricing (PHP), gallery order |
| `/admin/products/[id]/vto` | Upload transparent VTO asset & interactively calibrate anchor/scale on preset model |
| `/admin/categories` | Category CRUD & display order |
| `/admin/collections` | Collection CRUD, hero banners, merchandising order |
| `/admin/inventory` | Variant stock table, reserved vs available counts, manual adjustment form, movement ledger |
| `/admin/orders` | Filterable orders table (status, payment status, date range, search) |
| `/admin/orders/[id]` | Order detail, payment timeline, status transitions, courier/tracking entry, cancel/refund |
| `/admin/customers` | Customer directory, lifetime spend (PHP), order count (PII-protected) |
| `/admin/analytics` | Time-series PHP revenue charts, category performance, top SKUs, payment method share |
| `/admin/settings` | PH shipping zones/rates, free-shipping threshold, storefront hero/merchandising settings |

### 4.3 API Route Handlers & Server Actions

| Endpoint / Boundary | Method | Purpose & Security |
| --- | --- | --- |
| `/api/checkout/session` | `POST` | Validates cart + address (Zod), reserves stock atomically, creates PayMongo Checkout Session, rate-limited |
| `/api/webhooks/paymongo` | `POST` | Raw-body HMAC-SHA256 verification, timestamp check, event deduplication, atomic payment fulfillment |
| `/api/cron/release-reservations` | `GET`/`POST` | Protected by `CRON_SECRET`; invokes `release_expired_reservations()` every 5 minutes |
| `/api/admin/upload-url` | `POST` | Admin-only signed Supabase Storage upload generator with MIME/extension allowlist |
| `/api/health` | `GET` | Lightweight health probe (no sensitive internals exposed) |
| `/auth/callback` | `GET` | Exchanges Supabase PKCE auth code for cookie session and merges guest cart |
| **Server Actions** (`src/features/*/actions.ts`) | `POST` | Cart mutations, wishlist toggles, profile/address CRUD, guest order lookup, all Admin CRUD mutations — every action enforces Zod validation + `getUser()` / `requireAdmin()` |

---

## 5. Component Architecture

### 5.1 Split-Screen Product Viewer Component Tree

```text
ViewerPage (RSC — fetches initial active product + filtered catalog slice + categories)
└── SplitProductViewer (Client — holds selectedProductId, syncs URL query without hard reload)
    ├── ViewerLeftStage (Sticky left pane on desktop)
    │   ├── ImageZoomStage (High-res image + cursor magnifier lens + lightbox modal trigger)
    │   ├── ThumbnailStrip (Variant-aware image thumbnails)
    │   └── SelectedProductPanel
    │       ├── PriceDisplay (Tabular PHP formatting + compare-at price)
    │       ├── VariantSelector (Metal / purity / size / length pills with stock state)
    │       ├── ActionRow (Add to Bag button, Try On Virtually trigger, Wishlist heart)
    │       └── CompactSpecs (Material, gemstone, weight, link to full PDP)
    └── ViewerRightCatalog (Independently scrollable right pane)
        ├── CatalogControlBar (Category filter pills, search input, sort select, filter drawer)
        ├── CatalogGrid (Scrollable responsive 2-col cards with active gold frame)
        │   └── ViewerProductCard (Selects item for left stage + quick Add to Bag icon button)
        └── Pagination / LoadMoreTrigger
```

### 5.2 Shared State & Persistence Architecture

- **Server State**: Fetched directly in RSCs; invalidated cleanly via `revalidatePath` / `revalidateTag` after admin or cart mutations.
- **Cart Context (`CartProvider`)**:
  - **Guest**: Persisted in `localStorage` (`v1_guest_cart`) storing only `{ variantId, quantity }` (never prices). Hydrated against live server prices/stock via lightweight Server Action when drawer/cart opens.
  - **Authenticated**: Persisted in Supabase `cart_items` table. On sign-in, guest items merge into `cart_items` (clamped to available stock) and localStorage clears.
- **Wishlist Context (`WishlistProvider`)**: Optimistic heart toggle backed by `wishlists` table for authenticated users and `localStorage` for guests (merged on login).
- **VTO Host (`TryOnModal` / `TryOnStudio`)**: Lazily loaded with `next/dynamic(..., { ssr: false })` so MediaPipe WASM and Canvas code never increase initial storefront bundle size.

### 5.3 Admin Dashboard Architecture

- Dedicated `/admin` layout completely separate from storefront header/footer, using clean high-density tables (`@tanstack/react-table` or minimal shadcn DataTable), crisp ivory/slate styling, and Recharts for PHP revenue and payment-method charts.
- Every admin form uses `react-hook-form` + shared Zod schemas from `src/features/admin/schemas.ts`.

---

## 6. Potential Technical Risks & Mitigations

| Risk | Severity | Impact | Planned Solution |
| --- | --- | --- | --- |
| **Inventory Overselling During Concurrent Checkouts** | Critical | Two customers pay for the last 1-of-1 fine jewelry piece | Atomic PostgreSQL RPC using `SELECT ... FOR UPDATE` row locking on `product_variants`, incrementing `reserved_quantity` for a 20-minute hold before PayMongo session creation |
| **PayMongo Webhook Delays, Retries, or Replay** | Critical | Double stock deduction, duplicate confirmation emails, or spoofed payment confirmation | Mandatory raw-body HMAC-SHA256 verification (`Paymongo-Signature`), 5-minute timestamp window, `UNIQUE (event_id)` in `webhook_events`, idempotent `confirm_order_payment` RPC, and status polling on `/checkout/success` |
| **PH E-Wallet Transaction Caps on High-Value Jewelry** | High | Checkout errors if customer tries GCash/Maya on a ₱250,000 ring | Server-side channel eligibility filter in `src/lib/paymongo/checkout.ts` omitting channels whose cap is below `order.total_centavos`, paired with clear UI messaging recommending Card/Bank Transfer |
| **MediaPipe WASM/GPU Failure or Mobile Thermal Throttling** | High | Frozen live camera or crash on mid-range Philippine Android/iOS phones | Lazy dynamic import (`ssr: false`), `delegate: "GPU"` with automatic CPU fallback, 15–24 FPS inference throttling while keeping smooth 60 FPS canvas interpolation via One Euro Filter, instant fallback to Photo Upload or Model Preview |
| **Inaccurate Jewelry Placement / Uncanny Overlay** | High | Customers lose trust if earrings float off ears or rings look pasted | Realistic alpha-channel studio assets, explicit per-product calibration (`vto_configs`), bilateral head-yaw occlusion for earrings, honest UI labeling ("Preview Guide — Adjust for Fit"), and intuitive manual X/Y/scale/rotation sliders |
| **Supabase RLS Misconfiguration or Admin Privilege Escalation** | Critical | Unauthorized viewing of customer PII or tampering with product prices/roles | Default-deny RLS on all tables, `profiles.role` immutable to non-service-role via trigger + RLS, `SECURITY DEFINER` `is_admin()` helper, automated RLS integration tests run before release |
| **Large Jewelry Photography Slowing Storefront** | Medium | Sluggish split-screen switching and poor LCP on Philippine mobile data | Next.js `<Image>` optimization, WebP/AVIF delivery, strict upload size limits (<= 5MB), responsive `sizes`, blur placeholders, and eager preloading of hovered product's primary image in split viewer |
| **Client-Side VTO Memory Leaks on Extended Live Sessions** | Medium | Browser tab crash after prolonged live try-on | Strict `MediaStream` track teardown on unmount/tab-hide (`visibilitychange`), reusable canvas buffers, and explicit `.close()` cleanup of MediaPipe landmarker instances |
| **Late Webhook Arriving After Reservation Timeout** | Medium | Customer completes payment at minute 21 after hold was released | Webhook handler checks order state: if `cancelled/expired` and stock is still available, atomically re-reserves & confirms; if out of stock, marks `requires_manual_refund` and alerts admin immediately |
