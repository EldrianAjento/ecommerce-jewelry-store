# KASÉRA — Fine Jewelry | Luxury Jewelry E-Commerce & Virtual Try-On (Philippines / PHP `₱`)

A full-stack luxury fine jewelry e-commerce platform tailored for the Philippine market (`PHP ₱`), featuring a minimalist ivory, champagne, and muted gold aesthetic, an interactive split-screen catalog viewer, a browser-native Virtual Try-On Studio, real PayMongo Hosted Checkout & webhook verification, Supabase PostgreSQL with Row Level Security (RLS), and a protected Admin Dashboard.

---

## Project Overview

**KASÉRA — Fine Jewelry** (inspired by founders Kamil and Sarah) delivers an end-to-end luxury shopping and operations experience:

- **Luxury Storefront & Homepage (`/`)**: Full-bleed campaign hero, filterable/sortable Best Sellers, 6 Curated Categories (Rings, Necklaces, Earrings, Bracelets, Pendants, Watches), 5 Featured Collections (New Arrivals, Everyday Essentials, Wedding, Luxury, Gift), Virtual Try-On showcase, Brand Story, Verified Customer Reviews, Newsletter Subscription, and complete client-care footer.
- **Shop & Faceted Discovery (`/shop`, `/categories/[slug]`, `/collections/[slug]`, `/best-sellers`)**: Live, non-reloading filtering by category, collection, PHP price range, precious metal, finish/color, size, stock availability, and VTO availability, paired with 5 sorting options.
- **Interactive Split-Screen Product Viewer (`/viewer`)**: Prominent sticky left preview stage (interactive hover magnifier, high-res lightbox, thumbnail gallery, prev/next controls, variation switcher, Add to Bag, Wishlist, and Try-On launch) synchronized instantaneously with an independently scrollable right catalog grid.
- **Modular Virtual Try-On Studio (`/try-on`)**: Independent `src/lib/vto/` engine supporting earrings (`FaceLandmarker` + yaw occlusion), necklaces (`PoseLandmarker` + `FaceLandmarker`), rings (`HandLandmarker` + selectable finger), and bracelets (`HandLandmarker`), smoothed with a One Euro Filter across **Studio Model**, **Browser-Local Photo Upload** (EXIF-stripped, zero server upload), and **Live WebRTC Camera** modes with manual X/Y/scale/rotation/lighting controls and consented local snapshot export.
- **Product Details (`/products/[slug]`)**: Zoomable high-resolution gallery, live variant pricing & stock status, quantity selector, Add to Cart, Buy Now, Wishlist, Try It On, specifications table, verified customer reviews, and related products.
- **Shopping Bag, Coupons & PayMongo Checkout (`/cart`, `/checkout`, `/api/checkout/session`, `/api/webhooks/paymongo`)**: Integer centavos (`BIGINT`) PHP accounting with 12% VAT breakdown, Philippine shipping zones, server-validated privilege codes, atomic inventory reservations (`SELECT ... FOR UPDATE`), dynamic PayMongo Philippine payment channels (Visa/Mastercard, GCash, Maya, QR Ph, GrabPay, Direct Online Banking, BillEase), and HMAC-SHA256 webhook verification with `event_id` idempotency.
- **Customer Accounts (`/login`, `/register`, `/forgot-password`, `/account/*`, `/orders/track`)**: Real Supabase Auth (PKCE + HTTP-only cookies via `@supabase/ssr`) with order history, guest order lookup, saved Philippine shipping addresses, wishlist, and profile management.
- **Protected Admin Dashboard (`/admin/*`)**: 4-layer protected executive console (`src/proxy.ts` + `/admin/layout.tsx` + `requireAdmin()` + PostgreSQL `public.is_admin()`) with sales KPIs, monthly PHP revenue charts, catalog/bestseller merchandising toggles, atomic inventory ledger adjustments, order fulfillment/courier tracking, customer directory, and audit logging (`admin_audit_logs`).

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Framework & Language** | Next.js `16.5` (App Router, Turbopack, `src/proxy.ts`), React `19`, TypeScript `6` (`strict: true`) |
| **Styling & UI** | Tailwind CSS `v4`, shadcn/ui (Radix UI), Lucide React, Framer Motion |
| **Validation & Charts** | Zod `v4`, Recharts |
| **Database, Auth & Storage** | Supabase PostgreSQL (24 tables, default-deny RLS, atomic RPCs), Supabase Auth (`@supabase/ssr`), Supabase Storage |
| **Payments** | PayMongo Hosted Checkout Sessions & Signed Webhooks (PHP integer centavos, PCI-DSS SAQ-A — zero card storage) |
| **Virtual Try-On** | `@mediapipe/tasks-vision` (Face, Hand, Pose Landmarkers), WebRTC, HTML5 Canvas 2D |
| **Testing & Tooling** | Node.js built-in TypeScript test runner (`node --test`), ESLint 9 flat config, TypeScript `tsc --noEmit` |
| **Deployment** | Vercel (Singapore `sin1` region recommended) + Vercel Cron (`/api/cron/release-reservations`) |

---

## Project Structure

```text
├── docs/                        # Architecture, DB design, security, VTO, roadmap, and deployment docs
├── public/images/               # Studio product photography, campaign imagery, and transparent VTO cutouts
├── src/
│   ├── app/                     # Next.js App Router pages, layouts, and API Route Handlers
│   ├── components/              # Modular UI primitives, storefront, viewer, cart/checkout, VTO, and admin components
│   ├── features/                # Domain logic: auth guards/actions, catalog queries/filters, checkout pricing, admin RPCs
│   ├── lib/                     # Infrastructure clients: Supabase (browser/server/admin), PayMongo, env validation, money, VTO engine
│   ├── proxy.ts                 # Next.js 16 session refresh, route protection, and security headers
│   └── types/                   # Shared catalog & Supabase database TypeScript definitions
├── supabase/
│   ├── migrations/              # Timestamped PostgreSQL schema, triggers, RLS policies, atomic RPCs, and buckets
│   └── seed.sql                 # Philippine shipping zones, categories, collections, coupons, and VTO models
├── tests/                       # Unit tests (PHP money/VAT, PayMongo HMAC, catalog filtering, VTO solvers)
├── .env.example                 # Safe environment variable template (placeholders only)
└── vercel.json                  # Scheduled reservation-release cron configuration
```

---

## Prerequisites

- **Node.js** `>= 20.9` (Node 24+ recommended for native TypeScript unit test execution)
- **npm** `>= 10`
- **Supabase** project (Singapore `ap-southeast-1` recommended for the Philippines)
- **PayMongo** merchant account (Test Mode keys locally/staging; Live Mode keys in production only)

---

## Local Installation & Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/EldrianAjento/ecommerce-jewelry-store.git
   cd ecommerce-jewelry-store
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Create `.env.local` from the template**

   ```bash
   cp .env.example .env.local
   ```

   *(On Windows PowerShell: `Copy-Item .env.example .env.local`)*

4. **Configure environment variables** in `.env.local` (see table below — **never commit `.env.local`**).

5. **Apply Supabase database migrations & seed data**

   Using the Supabase CLI:

   ```bash
   supabase link --project-ref <your-project-ref>
   supabase db push
   ```

   Or run the SQL files in order inside the Supabase SQL Editor:
   1. `supabase/migrations/20261215000001_initial_schema.sql`
   2. `supabase/migrations/20261215000002_rls_and_rpcs.sql`
   3. `supabase/seed.sql`

   To promote your first administrator (via SQL Editor / `service_role` only):

   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'you@example.ph';
   ```

6. **Start the local development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:3000`. Without Supabase credentials configured locally, the public storefront renders the curated development catalog while Authentication, PayMongo Checkout, and Admin routes fail closed (never simulated).

---

## Environment Variables

Copy `.env.example` to `.env.local` and supply your own values. **Never prefix server secrets with `NEXT_PUBLIC_`.**

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Public | Base URL of the site (e.g. `http://localhost:3000`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | Supabase project URL (`https://<ref>.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | Supabase anon/publishable key (protected by PostgreSQL RLS) |
| `NEXT_PUBLIC_MEDIAPIPE_WASM_URL` | Public | CDN URL for MediaPipe Tasks Vision WASM assets |
| `NEXT_PUBLIC_SENTRY_DSN` | Public (optional) | Sentry error tracking DSN |
| `SUPABASE_SERVICE_ROLE_KEY` | **Server-only** | Privileged key for atomic inventory/order RPCs & webhook fulfillment |
| `PAYMONGO_MODE` | **Server-only** | `test` (local/staging) or `live` (production only) |
| `PAYMONGO_SECRET_KEY` | **Server-only** | PayMongo secret API key (`sk_test_...` / `sk_live_...`) |
| `PAYMONGO_WEBHOOK_SECRET` | **Server-only** | PayMongo webhook HMAC signing secret (`whsk_...`) |
| `UPSTASH_REDIS_REST_URL` | **Server-only** (optional) | Upstash Redis REST endpoint for distributed rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | **Server-only** (optional) | Upstash Redis REST bearer token |
| `CRON_SECRET` | **Server-only** | 32+ character secret authenticating `/api/cron/release-reservations` |
| `RESEND_API_KEY` | **Server-only** (optional) | Resend API key for transactional order emails |
| `EMAIL_FROM_ADDRESS` | **Server-only** (optional) | Verified sender email address |
| `ORDER_TRACKING_HMAC_SECRET` | **Server-only** (optional) | 32+ character HMAC signing key for guest order tracking |

---

## Local Development & Verification Commands

| Task | Command | Description |
| --- | --- | --- |
| Development Server | `npm run dev` | Start Next.js Turbopack dev server on `http://localhost:3000` |
| Type Check | `npm run typecheck` | Run TypeScript `tsc --noEmit` (`strict: true`) |
| Lint | `npm run lint` | Run ESLint 9 checks across the repository |
| Unit Tests | `npm test` | Run Node.js native TypeScript unit tests (PHP money/VAT, PayMongo HMAC, catalog filters, VTO solvers) |
| Production Build | `npm run build` | Build optimized production bundle and validate `'server-only'` boundaries |
| Production Server | `npm run start` | Start the built Next.js production server |

---

## Security, Privacy & Deployment Notes

- **Row Level Security & RBAC**: Default-deny RLS across all `public` tables, trigger-enforced protection preventing client-side `profiles.role` escalation, and 4-layer admin authorization.
- **PayMongo Integrity**: Server-recomputed PHP centavos totals, atomic stock reservation, `Idempotency-Key` checkout creation, timing-safe HMAC-SHA256 signature verification (`<= 300s` replay window), and `UNIQUE (event_id)` webhook idempotency.
- **RA 10173 & VTO Privacy**: Customer photos and WebRTC camera frames in Virtual Try-On execute strictly inside browser memory with EXIF stripping and immediate camera track cleanup on unmount/tab-hide; no personal try-on photos are stored on servers.
- **Vercel Deployment**: See [docs/DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) and [docs/SECURITY_PLAN.md](docs/SECURITY_PLAN.md) for configuring Singapore (`sin1`) functions, Preview vs. Production environment variables, PayMongo webhooks, and cron jobs.
