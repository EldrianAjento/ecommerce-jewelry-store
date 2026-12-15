# Development Roadmap & Testing Strategy

## 1. Phased Delivery Roadmap

Development is organized into **9 sequential phases (Phases 0–8)** with clear entry/exit gates. Each phase delivers a verifiable vertical slice so architectural flaws surface early rather than at launch.

```mermaid
flowchart LR
    P0["Phase 0\nFoundation & Theme"] --> P1["Phase 1\nDB Schema & RLS"]
    P1 --> P2["Phase 2\nAuth & Security Shell"]
    P2 --> P3["Phase 3\nStorefront & Split Viewer"]
    P3 --> P4["Phase 4\nCart & Wishlist"]
    P4 --> P5["Phase 5\nPayMongo & Orders"]
    P3 --> P6["Phase 6\nModular VTO Engine"]
    P5 --> P7["Phase 7\nAdmin & Analytics"]
    P6 --> P7
    P7 --> P8["Phase 8\nHardening & Launch"]
```

*(Note: Once Phase 3 completes, Phase 6 — the independent VTO Engine — can run in parallel with Phases 4–5 if desired, because `src/lib/vto/` has zero dependency on cart or checkout.)*

---

### Phase 0: Project Foundation, Design Tokens & Tooling
- **Scope**:
  - Initialize Next.js (App Router, TypeScript strict mode), Tailwind CSS, shadcn/ui, Lucide React, Framer Motion, Zod.
  - Configure luxury design tokens (`--surface-ivory`, `--surface-champagne`, `--accent-gold`, serif/sans `next/font/google` typography, tabular numeric utilities).
  - Create folder scaffold (`src/lib/`, `src/features/`, `src/components/`, `supabase/`), `src/lib/env.ts` (Zod env parser), `src/lib/money.ts` (PHP centavos formatter & VAT helper).
  - Configure ESLint, Prettier, Vitest, Playwright, and `next.config.ts` security headers.
- **Exit Gate**: `npm run typecheck`, `npm run lint`, `npm run build`, and initial unit tests for `money.ts` pass cleanly.

### Phase 1: Database Schema, Atomic RPCs, Storage & RLS
- **Scope**:
  - Author versioned SQL migrations in `supabase/migrations/` for all 20 tables, enums, constraints, FTS/trigram indexes, triggers (`handle_new_auth_user`, `prevent_profile_role_escalation`, `set_updated_at`), and `public.is_admin()`.
  - Implement atomic PostgreSQL RPC functions (`create_order_with_stock_reservation`, `confirm_order_payment`, `release_order_reservation`, `release_expired_reservations`, `cancel_or_refund_order_and_restock`, `adjust_variant_inventory`).
  - Configure Supabase Storage buckets (`product-media`, `vto-assets`, `vto-models`) with MIME/size limits and CORS policies.
  - Generate `src/types/database.types.ts` and deterministic `supabase/seed.sql` (Philippine shipping zones, 4 jewelry categories, collections, sample luxury catalog, preset VTO models).
- **Exit Gate**: Migrations apply cleanly from scratch; automated RLS & RPC integration tests confirm zero unauthorized reads/writes and deadlock-free atomic reservations.

### Phase 2: Authentication, RBAC Middleware & Customer Portal Shell
- **Scope**:
  - Implement Supabase SSR clients (`client.ts`, `server.ts`, `middleware.ts`, `admin.ts` with `'server-only'`).
  - Build `/login`, `/register`, `/forgot-password`, and `/auth/callback` (PKCE code exchange + safe relative redirect validation).
  - Implement `requireAuth()` and `requireAdmin()` guards plus `/account/profile` and `/account/addresses` (Philippine address Zod validation).
  - Wire Upstash Redis rate limiting utility (`src/lib/rate-limit.ts`).
- **Exit Gate**: Unauthenticated access to `/account` or `/admin` redirects cleanly; customer attempting `/admin` or calling an admin Server Action receives `403`/redirect; role update attempts fail at DB trigger.

### Phase 3: Luxury Storefront, Catalog & Interactive Split-Screen Product Viewer
- **Scope**:
  - Build Luxury Homepage (`/`): editorial hero, featured collections, bestsellers section, split-viewer callout, VTO teaser, craftsmanship narrative.
  - Build `/shop`, `/categories/[slug]`, `/collections/[slug]` with server-side full-text + trigram search, multi-facet filtering (category, collection, metal, gemstone, PHP price range, VTO-enabled, in-stock), and sorting.
  - Build **Interactive Split-Screen Product Viewer** (`/viewer`):
    - Left Panel: large zoomable preview (hover magnifier + lightbox modal), thumbnail gallery, variant selector, PHP price, stock badge, specs, Try On & Add to Bag CTAs.
    - Right Panel: independently scrollable catalog grid with category tabs, search/sort controls, active gold card highlight, instant selection updating Left Panel + URL `?product=<slug>`, and quick Add to Bag.
    - Responsive layouts across desktop, tablet, and mobile.
  - Build dedicated Product Detail Page (`/products/[slug]`) with full craftsmanship gallery, variations, care guide, and structured JSON-LD metadata.
- **Exit Gate**: Clicking any product on the right panel instantaneously updates the left preview with zero full-page reload; filters/search/sorting work accurately; responsive screenshots verified at 1440px, 768px, and 390px.

### Phase 4: Shopping Bag & Wishlist
- **Scope**:
  - Build slide-over `CartDrawer` and `/cart` page with real-time server stock validation and PHP subtotal/shipping estimation.
  - Implement dual persistence: guest `localStorage` storing `{ variantId, quantity }` only (never prices) + authenticated `cart_items` table with automatic stock-clamped merge upon sign-in.
  - Implement Wishlist heart toggle across cards, split viewer, and PDP, backed by `wishlists` table + `/wishlist` page.
- **Exit Gate**: Guest-to-authenticated cart merge preserves items without exceeding live stock; out-of-stock variants cannot be added or checked out.

### Phase 5: PayMongo Checkout, Atomic Orders & Customer Order History
- **Scope**:
  - Build `/checkout` supporting guest & authenticated checkout with Philippine shipping zone lookup and clear display of eligible PayMongo channels for the order's PHP total.
  - Implement `POST /api/checkout/session` (Zod validation, rate limiting, `Idempotency-Key`, atomic `create_order_with_stock_reservation`, PayMongo `POST /v1/checkout_sessions` in integer centavos, failure rollback).
  - Implement `POST /api/webhooks/paymongo` (raw-body HMAC-SHA256 verification against `Paymongo-Signature`, replay window check, `webhook_events.event_id` deduplication, `confirm_order_payment` RPC, async confirmation email via Resend).
  - Build `/checkout/success` (DB polling status UI), `/checkout/cancel`, `/orders/track` (guest lookup), `/account/orders`, and `/account/orders/[id]`.
  - Implement `GET/POST /api/cron/release-reservations` secured by `CRON_SECRET`.
- **Exit Gate**: End-to-end PayMongo Test Mode checkout (Card + GCash + QR Ph) marks order `paid` via webhook only; duplicate webhook replay is a no-op; concurrent 5-way checkout for 1 item succeeds for 1 buyer and returns `409` for 4; expired checkout releases reserved stock automatically.

### Phase 6: Independent Modular Virtual Try-On Engine
- **Scope**:
  - Build isolated `src/lib/vto/` module (zero commerce imports):
    - Lazy MediaPipe Tasks Vision loader (`FaceLandmarker`, `HandLandmarker`, `PoseLandmarker`, GPU delegate + CPU fallback).
    - Category solvers: `earring.ts` (bilateral earlobe + yaw occlusion), `necklace.ts` (shoulder/chin clavicle drape), `ring.ts` (selectable finger MCP-PIP + palm check), `bracelet.ts` (wrist + forearm axis).
    - One Euro Filter smoothing (`smoothing.ts`) and High-DPI Canvas 2D renderer (`canvas2d.ts`) + snapshot export (`snapshot.ts`).
  - Build three modes: Preconfigured Model Preview, Client-Side Photo Upload (zero network upload, EXIF strip), and WebRTC Live Camera (front/rear toggle, selfie mirror, clean stream teardown).
  - Build manual micro-adjustments UI (X/Y nudge, scale, rotation, brightness, opacity, finger selector, reset) and integrate `TryOnModal` into Split Viewer, PDP, and standalone `/try-on`.
- **Exit Gate**: All 4 jewelry types function across all 3 modes; network inspector confirms zero uploaded customer photos; camera LED/stream turns off immediately on close; honest tracking state labels verified.

### Phase 7: Complete Admin Dashboard, Inventory Ledger, VTO Calibration & Analytics
- **Scope**:
  - Build `/admin` executive overview + `/admin/analytics` (PHP revenue, order count, AOV, payment method mix, top SKUs/categories, `Asia/Manila` date ranges).
  - Build Catalog CRUD (`/admin/products`, `/admin/categories`, `/admin/collections`) + signed upload endpoint (`/api/admin/upload-url`).
  - Build Admin VTO Calibration Studio (`/admin/products/[id]/vto`) embedding `VtoEngine` against preset models to verify & publish `vto_configs`.
  - Build Inventory Management (`/admin/inventory`) with available vs reserved counts, low-stock alerts, manual stock adjustments, and movement ledger.
  - Build Order Management (`/admin/orders`, `/admin/orders/[id]`) with status workflow, courier/tracking entry, cancellation/restock, and refund tracking.
  - Build Customer Directory (`/admin/customers`) and Settings (`/admin/settings` for PH shipping zones and storefront merchandising) with audit logging on every mutation.
- **Exit Gate**: Admin can create a luxury product, calibrate its VTO overlay, verify it live on the storefront, fulfill a PayMongo test order, adjust stock, and see accurate PHP analytics & audit logs.

### Phase 8: Hardening, QA, Performance Audit & Production Launch
- **Scope**:
  - Execute full automated test suite (unit + RLS/RPC integration + Playwright E2E).
  - Complete every item in [SECURITY_PLAN.md](./SECURITY_PLAN.md#8-pre-production-security-checklist).
  - Run Core Web Vitals & bundle audit (ensure MediaPipe WASM is never in initial storefront bundle; LCP `< 2.5s` on throttled 4G).
  - Conduct staging UAT across Desktop Chrome/Safari, iOS Safari, and Android Chrome (including live camera VTO and PayMongo redirects).
  - Execute Production cutover per [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md).
- **Exit Gate**: Zero critical/high security findings, 100% E2E pass rate on staging, verified live PayMongo webhook smoke test (`₱1.00` internal verification order refunded immediately).

---

## 2. Testing Strategy

```mermaid
flowchart TB
    E2E["Playwright E2E Tests\n(Storefront, Split Viewer, Checkout, Admin, VTO Modes)"]
    INT["Integration Tests (Vitest + Local Supabase)\n(RLS Policy Matrix, Atomic Stock RPCs, Webhook Route)"]
    UNIT["Unit Tests (Vitest)\n(PHP Centavos Math, Zod Schemas, PayMongo HMAC, VTO Geometry)"]
    UNIT --> INT --> E2E
```

### 2.1 Unit Testing (Vitest)
- **Financial & Tax Math (`src/lib/money.ts`)**: Centavo conversion, `₱` formatting, 12% VAT-inclusive extraction without rounding drift, shipping zone thresholds, PayMongo channel cap eligibility (`<= ₱100k` vs `> ₱100k`).
- **Validation (`src/features/*/schemas.ts`)**: PH mobile numbers, 4-digit postal codes, SKU formats, negative/zero price rejection, upload MIME allowlists.
- **PayMongo Webhook Crypto (`src/lib/paymongo/webhook.ts`)**: Valid `te`/`li` HMAC-SHA256 signatures, tampered body rejection, wrong-mode signature rejection (`te` rejected in `live`), expired timestamp (`> 300s`) rejection, malformed header handling.
- **VTO Positioning & Math (`src/lib/vto/positioning/*`)**: Synthetic 478/21/33 landmark fixtures validating earring earlobe anchor & yaw occlusion fade, necklace shoulder tilt & chin clearance, ring finger axis angle & finger switching, bracelet wrist width scaling, One Euro Filter stability.

### 2.2 Integration Testing (Vitest against Local Supabase CLI Instance)
- **RLS Authorization Matrix**: Execute real queries as `anon`, `customerA`, `customerB`, and `admin` verifying:
  - `customerA` cannot read `customerB`'s `orders`, `customer_addresses`, `cart_items`, or `wishlists`.
  - `customerA` cannot update `profiles.role = 'admin'` (blocked by trigger).
  - `anon` cannot read `draft` products, unverified `vto_configs`, `webhook_events`, or `admin_audit_logs`.
- **Concurrency & Transaction Tests**:
  - Fire 5 parallel calls to `create_order_with_stock_reservation` against a variant with `stock_quantity = 1` → assert exactly 1 succeeds and 4 fail with `INSUFFICIENT_STOCK`.
  - Invoke `confirm_order_payment` twice with the same order → assert idempotency (stock deducted once).
  - Invoke `confirm_order_payment` with mismatched `paid_centavos` → assert rejection/flagging.
  - Invoke `release_expired_reservations` → assert `reserved_quantity` returns to `0` and order marks `expired`.

### 2.3 End-to-End Testing (Playwright)
- **Storefront & Split Viewer**: Navigate `/viewer`, filter by category, search by gemstone, click right-panel cards, assert left preview image/title/price/URL update seamlessly, test zoom lightbox, select variant, add to bag.
- **Cart & Auth Merge**: Add items as guest, sign in, verify cart merges and persists on reload.
- **Checkout & Webhook Simulation**: Complete PH shipping form, mock/intercept PayMongo test session creation, POST a validly signed webhook event to `/api/webhooks/paymongo`, assert `/checkout/success` transitions to `Paid` and order appears in `/account/orders`.
- **VTO Flows**: Open Try-On on a VTO-enabled product, verify Mode 1 (Model Preview renders canvas with non-empty frame), Mode 2 (upload fixture portrait photo, verify landmarks detected & manual sliders respond, assert zero network image upload), Mode 3 (mocked `getUserMedia` video stream or graceful permission-denied fallback).
- **Admin RBAC & CRUD**: Verify non-admin blocked from `/admin`; log in as admin, create product + variant, adjust stock, update order status to `shipped` with tracking number, verify audit log entry created.

### 2.4 Non-Functional & Device QA Matrix
- **Responsive Breakpoints**: 1440×900 (Desktop), 1024×768 (Tablet Landscape), 768×1024 (Tablet Portrait), 390×844 (iPhone), 360×800 (Mid-range Android).
- **VTO Hardware Verification**: Real-device check on iOS Safari (camera permissions + `playsInline` + WebGL/Canvas limits) and Android Chrome (front/rear camera switch + thermal stability).
- **Performance Targets**: Storefront Lighthouse Performance `>= 90`, Accessibility `>= 95`, Best Practices `>= 95`, SEO `>= 95`; zero MediaPipe scripts loaded on `/` or `/shop`.
