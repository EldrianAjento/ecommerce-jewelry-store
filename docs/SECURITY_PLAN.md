# Security Plan — Luxury Jewelry E-Commerce

## 1. Threat Model & Core Security Posture

Luxury fine jewelry stores are high-value targets for payment tampering, inventory hoarding/overselling, credential stuffing, unauthorized PII scraping (high-net-worth customer addresses in the Philippines), admin account takeover, and malicious file uploads. Every layer applies **defense in depth**:

1. **Perimeter**: TLS 1.3 (Vercel), strict HTTP Security Headers, Upstash Redis rate limiting.
2. **Application**: Zod schema validation, server-verified Supabase sessions, role assertions, signed uploads, HMAC-SHA256 PayMongo webhook verification.
3. **Database**: Default-deny PostgreSQL RLS, `SELECT ... FOR UPDATE` transactions, `SECURITY DEFINER` non-recursive role checks, immutable audit logs.
4. **Privacy**: Zero card storage (PCI-DSS SAQ-A), client-only VTO photo processing, Philippine Data Privacy Act (RA 10173) compliance.

---

## 2. Authentication & Authorization Strategy

### 2.1 Session Management (Supabase Auth + `@supabase/ssr`)

- Authentication uses **Supabase Auth** with PKCE flow and HTTP-only, `Secure`, `SameSite=Lax` cookies managed by `@supabase/ssr`.
- **Golden Rule — Never Trust `getSession()` on the Server**: Every Server Component, Server Action, and Route Handler verifies identity with `await supabase.auth.getUser()`, which validates the JWT signature against Supabase Auth rather than reading unverified cookie payloads.
- Password policy enforced at signup/reset: minimum 10 characters with mixed character classes (configured in Supabase Auth + Zod schema).
- Auth callback (`/auth/callback`) validates `next` redirect parameters strictly as relative same-origin paths (`/^\/(?!\/)/`) to prevent open redirect attacks.

### 2.2 Role-Based Access Control (RBAC)

Two primary roles live in `public.profiles.role`:
- `customer`: Standard shopper; can view active catalog, manage own cart/wishlist/addresses/profile, and read own orders.
- `admin`: Store operator; granted access to `/admin/*`, catalog/inventory/order management, analytics, and VTO calibration.

**Four-Layer Admin Enforcement**:
1. **Middleware (`src/middleware.ts`)**: Intercepts `/admin/:path*`, refreshes cookies, verifies `getUser()`, queries `profiles.role`, and redirects unauthenticated users to `/login` and non-admins to `/`.
2. **Admin Layout (`src/app/admin/layout.tsx`)**: Re-executes `requireAdmin()` on the server before rendering any child layout or data.
3. **Server Actions & Admin API Routes**: Every admin action begins with `const admin = await requireAdmin();` before touching the database or storage, and writes to `admin_audit_logs`.
4. **PostgreSQL RLS**: Database policies enforce `public.is_admin()` independently even if an application check were bypassed.

**Role Escalation Prevention**:
- Promoting a user to `admin` is performed solely via controlled Supabase SQL / bootstrap script using `service_role`, never through client registration or profile update endpoints.
- A `BEFORE UPDATE` trigger (`prevent_profile_role_escalation`) rejects any attempt to modify `profiles.role` outside `service_role`.
- **Admin MFA Recommendation**: Enable Supabase TOTP Multi-Factor Authentication (AAL2) for all `admin` accounts prior to Production launch.

---

## 3. Input Validation & File Upload Protection

### 3.1 Zod Validation Everywhere

- Every Server Action, API Route Handler body, URL search param filter, and webhook payload is parsed through strict Zod schemas (`z.object(...).strict()` where appropriate).
- Numeric quantities, PHP centavo bounds, UUID formats, Philippine 4-digit postal codes, and `+63` mobile numbers are validated strictly before any database query.
- Rich text product descriptions are stored as plain text / structured markdown and rendered without `dangerouslySetInnerHTML`.

### 3.2 File Upload Security (Admin Product Media & VTO Assets)

- Direct unvalidated uploads from browsers to public buckets are forbidden.
- Upload flow:
  1. Admin requests a signed upload token via `/api/admin/upload-url` (`requireAdmin()` + rate limit + Zod metadata check).
  2. Server validates allowed MIME types (`image/webp`, `image/png`, `image/jpeg` — **never `image/svg+xml` or HTML**), max size (`<= 5 MB`), and generates a randomized UUID storage key (`products/{productId}/{uuid}.{ext}`) stripping user-supplied filenames to prevent path traversal.
  3. Server/bucket policies enforce MIME & byte limits at Supabase Storage level as well.
  4. On upload completion, magic bytes are verified (or re-encoded via Next.js Image Optimization) before linking in `product_images` or `vto_configs`.

### 3.3 Customer VTO Photo Privacy

- Customer photos selected in Virtual Try-On Mode 2 ("Upload Photo") are read via `File` / `URL.createObjectURL()` strictly inside browser memory.
- Validate file type (`image/jpeg`, `image/png`, `image/webp`) and file size (`<= 10 MB`) client-side, downscale to max `1920px` on an offscreen canvas (which also strips EXIF GPS metadata!), and revoke the object URL on clear/unmount.
- **Zero server transmission**: Customer face/hand images are never uploaded to Supabase Storage or logged to analytics.

---

## 4. Payment & Webhook Security (PayMongo)

1. **Zero Card Storage (PCI-DSS SAQ-A)**: No card inputs exist on our domain. Customers complete payment exclusively on PayMongo's hosted checkout page.
2. **Secret Key Isolation**: `PAYMONGO_SECRET_KEY` (`sk_test_...` / `sk_live_...`) and `PAYMONGO_WEBHOOK_SECRET` (`whsk_...`) are server-only variables in `src/lib/env.ts` (enforced with `import 'server-only'`). Never prefixed with `NEXT_PUBLIC_`.
3. **Mandatory Webhook Signature Verification**:
   - Read exact raw request text via `await request.text()` before JSON parsing.
   - Parse `Paymongo-Signature` header (`t=<ts>,te=<test_sig>,li=<live_sig>`).
   - Select `li` when `PAYMONGO_MODE=live` and `te` when `PAYMONGO_MODE=test` (never accept `te` in production live mode!).
   - Reject missing headers or timestamps outside a `±300 seconds` (5-minute) replay window.
   - Compute `HMAC-SHA256(PAYMONGO_WEBHOOK_SECRET, "${t}.${rawBody}")` and compare with `crypto.timingSafeEqual` after length verification.
4. **Duplicate & Replay Prevention**:
   - Insert into `webhook_events(event_id, ...)` with a `UNIQUE` constraint on `event_id` before executing fulfillment. Duplicate deliveries return `200 OK` immediately without side effects.
5. **Server-Side Amount Verification**:
   - `confirm_order_payment` verifies `paid_amount_centavos === orders.total_centavos` and `currency === 'PHP'`.
6. **Transactional Inventory Protection**:
   - `create_order_with_stock_reservation` locks `product_variants` rows with `SELECT ... FOR UPDATE` in deterministic UUID order to prevent overselling and deadlocks.

---

## 5. Rate Limiting & Abuse Prevention

Implemented via **Upstash Redis** (`@upstash/ratelimit` sliding window) in `src/lib/rate-limit.ts` (keyed by client IP + user ID when authenticated):

| Endpoint / Action Class | Limit | Window | Purpose |
| --- | --- | --- | --- |
| Auth (`/login`, `/register`, `/forgot-password`) | 10 requests | 15 min | Prevent brute-force & credential stuffing |
| Checkout Session Creation (`/api/checkout/session`) | 10 requests | 10 min | Prevent stock-reservation exhaustion attacks |
| Guest Order Tracking (`/orders/track`) | 15 requests | 15 min | Prevent order number / email enumeration |
| Catalog Search Queries | 60 requests | 1 min | Protect PostgreSQL FTS/trigram CPU |
| Admin Upload URL Generation | 30 requests | 5 min | Bound storage upload churn |
| Admin Mutations | 100 requests | 5 min | Guard against compromised script loops |
| PayMongo Webhook (`/api/webhooks/paymongo`) | 120 requests | 1 min | Absorb legitimate webhook bursts while blocking floods |

*Note*: Checkout reservation exhaustion is further mitigated by limiting each IP/user to at most 3 concurrent `pending_payment` orders.

---

## 6. HTTP Security Headers & Content Security Policy (CSP)

Configured in `next.config.ts` / `src/middleware.ts`:

- `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()` *(camera enabled strictly for same-origin VTO live tracking; microphone & geolocation denied)*
- `Content-Security-Policy` (key directives):
  - `default-src 'self'`
  - `script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net` *(required for MediaPipe WebAssembly runtime; avoid `unsafe-eval` for JS)*
  - `connect-src 'self' https://<project-ref>.supabase.co https://cdn.jsdelivr.net https://storage.googleapis.com` *(Supabase + pinned MediaPipe `.task`/WASM fetches)*
  - `img-src 'self' blob: data: https://<project-ref>.supabase.co` *(Supabase Storage + local VTO photo preview & snapshots)*
  - `media-src 'self' blob:` *(WebRTC camera stream)*
  - `frame-ancestors 'none'`
  - `form-action 'self'`

---

## 7. Customer Privacy & Philippine Data Privacy Act (RA 10173)

- **Data Minimization**: Collect only delivery/billing fields strictly necessary for fulfillment (name, email, PH mobile, PH shipping address).
- **Masked Logging**: Never log full customer addresses, phone numbers, email tokens, auth cookies, or secret keys in server logs or Sentry payloads.
- **Guest Order Access Security**: Guest tracking tokens are generated with 32 random bytes (`crypto.randomBytes(32)`), stored solely as SHA-256 hashes (`guest_lookup_token_hash`), and compared safely. Public lookup by `order_number + email` masks street address details unless authenticated or presenting the valid signed token.
- **Privacy Notice & Consent**: Explicit privacy notice at checkout and account signup detailing data usage, PayMongo payment processing, courier sharing, and customer rights (access, correction, deletion/anonymization).
- **VTO Camera Consent**: Browser camera permission is requested strictly upon explicit user click ("Start Live Camera"), never on page load, with a visible live indicator and one-click camera stop.

---

## 8. Pre-Production Security Checklist

Use this checklist as a mandatory release gate before Phase 8 Production go-live:

- [ ] **RLS Enabled Everywhere**: Verified via SQL audit query (`SELECT tablename FROM pg_tables WHERE schemaname='public' AND rowsecurity = false;` returns 0 rows).
- [ ] **RLS Automated Tests Pass**: `anon`, `customer A`, `customer B`, and `admin` access matrix verified against staging DB.
- [ ] **Zero Secret Leakage**: Build bundle scanned for `SUPABASE_SERVICE_ROLE_KEY`, `PAYMONGO_SECRET_KEY`, `PAYMONGO_WEBHOOK_SECRET`, `CRON_SECRET`.
- [ ] **Server Auth Verification**: Zero occurrences of `supabase.auth.getSession()` used for authorization decisions on the server (`getUser()` used everywhere).
- [ ] **Admin Defense in Depth**: `/admin` routes, layouts, Server Actions, and API routes all enforce `requireAdmin()`; `profiles.role` escalation trigger verified.
- [ ] **Admin MFA Active**: TOTP MFA enabled for all production admin accounts.
- [ ] **Zod Validation Coverage**: 100% of Server Actions, API endpoints, and env vars validated via Zod.
- [ ] **Upload Guardrails Active**: SVG rejected, 5MB limit enforced, randomized storage paths verified, CORS verified for VTO buckets.
- [ ] **PayMongo Live Webhook Verified**: Raw-body HMAC-SHA256 checked using `li` signature only in live mode; replay window (`<= 300s`) and `event_id` uniqueness tested.
- [ ] **Zero Card Storage Confirmed**: Database schema and logs contain no PAN, CVV, or card expiration fields.
- [ ] **Atomic Inventory Lock Tested**: Concurrent checkout stress test confirms zero overselling when 5 simultaneous requests target 1 remaining unit.
- [ ] **Rate Limiting Verified**: Upstash Redis rate limits trigger HTTP `429` on auth, checkout, search, and tracking endpoints.
- [ ] **Security Headers Active**: CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, and `Permissions-Policy` verified on production URL.
- [ ] **Cron Endpoint Locked**: `/api/cron/release-reservations` rejects requests without valid `Authorization: Bearer <CRON_SECRET>`.
- [ ] **VTO Privacy Verified**: Network tab confirms zero outgoing image upload requests when testing Customer Photo Upload and Live Camera modes.
