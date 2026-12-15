# Deployment Guide & Environment Requirements

## 1. Environment Topology

To protect live customer data, inventory, and real PHP financial transactions, maintain **three strictly isolated environments**:

| Environment | Hosting | Supabase Instance | PayMongo Mode | Purpose |
| --- | --- | --- | --- | --- |
| **Local** | `localhost:3000` | Local Supabase CLI Docker (`supabase start`) | Test Mode (`sk_test_...`) + CLI tunnel for webhooks | Daily development, SQL migrations, automated RLS/RPC tests |
| **Preview / Staging** | Vercel Preview (`staging` branch / PRs) | Dedicated Staging Supabase project | Test Mode (`sk_test_...`) + Staging Webhook | UAT, PayMongo test checkouts, Playwright E2E, mobile VTO checks |
| **Production** | Vercel Production (`main` branch + custom domain) | Dedicated Production Supabase project (daily backups + PITR) | Live Mode (`sk_live_...`) + Live Webhook | Real Philippine shoppers & live PHP transactions |

*Rule*: Production Supabase and PayMongo Live credentials are **never** placed in `.env.local` or Preview deployments.

---

## 2. Environment Variable Requirements

All environment variables are parsed and validated at boot via `src/lib/env.ts` (Zod). Missing or malformed variables fail the build/startup loudly.

### 2.1 Public Client Variables (`NEXT_PUBLIC_*` — Safe for Browser)

| Variable | Example / Format | Required In | Description |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | `https://aurelia.ph` | All | Canonical origin for redirects, PayMongo `success_url`/`cancel_url`, and OpenGraph |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` | All | Supabase project REST/Auth URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGciOi...` | All | Supabase public anon/publishable key (RLS-protected) |
| `NEXT_PUBLIC_MEDIAPIPE_WASM_URL` | `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.x/wasm` | All | Version-pinned MediaPipe WASM asset root (or `/mediapipe/wasm` if self-hosted) |
| `NEXT_PUBLIC_SENTRY_DSN` | `https://...@o0.ingest.sentry.io/...` | Staging, Prod | Client error reporting (optional in local) |

### 2.2 Server-Only Secrets (NEVER Prefix with `NEXT_PUBLIC_`)

| Variable | Example / Format | Required In | Description |
| --- | --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGciOi...` | All | Privileged Supabase server key for atomic RPCs & webhooks (`server-only`) |
| `PAYMONGO_SECRET_KEY` | `sk_test_...` / `sk_live_...` | All | PayMongo API secret key (Basic auth) |
| `PAYMONGO_WEBHOOK_SECRET` | `whsk_...` | All | PayMongo webhook signing secret for HMAC-SHA256 verification |
| `PAYMONGO_MODE` | `test` \| `live` | All | Selects `te` (test) vs `li` (live) signature validation; must be `live` in Prod |
| `UPSTASH_REDIS_REST_URL` | `https://...upstash.io` | Staging, Prod | Upstash Redis endpoint for distributed rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | `AX...` | Staging, Prod | Upstash Redis bearer token |
| `CRON_SECRET` | 32+ byte random hex | Staging, Prod | Bearer secret authenticating Vercel Cron (`/api/cron/release-reservations`) |
| `RESEND_API_KEY` | `re_...` | Staging, Prod | Transactional email API key for order confirmations & shipping notices |
| `EMAIL_FROM_ADDRESS` | `concierge@aurelia.ph` | Staging, Prod | Verified SPF/DKIM sender address |
| `ORDER_TRACKING_HMAC_SECRET` | 32+ byte random hex | All | Server secret for signing/verifying guest order lookup tokens |
| `SENTRY_AUTH_TOKEN` | `sntrys_...` | CI / Build | Source map upload token (build-time only) |

---

## 3. Vercel Deployment Configuration

### 3.1 Build & Runtime Settings

- **Framework Preset**: Next.js (App Router, Node.js 22.x runtime).
- **Region Selection**: Set Vercel Serverless Function primary region to **Singapore (`sin1`)** and Supabase project region to **Southeast Asia (Singapore, `ap-southeast-1`)** to minimize latency for Philippine customers (~35–55ms RTT to Manila) and co-locate Next.js server functions directly next to PostgreSQL!
- **Image Optimization (`next.config.ts`)**:
  - Whitelist `<project-ref>.supabase.co` under `images.remotePatterns` (`pathname: '/storage/v1/object/public/**'`).
  - Enable `formats: ['image/avif', 'image/webp']`.
- **Route Handler Runtime**:
  - `/api/webhooks/paymongo` and `/api/checkout/session` explicitly declare `export const runtime = 'nodejs';` (required for `node:crypto` `timingSafeEqual` and reliable server SDK execution) and `export const dynamic = 'force-dynamic';`.

### 3.2 Scheduled Reservation Cleanup (`vercel.json`)

Configure Vercel Cron to release abandoned checkout holds every 5 minutes:

```json
{
  "crons": [
    {
      "path": "/api/cron/release-reservations",
      "schedule": "*/5 * * * *"
    }
  ]
}
```

Vercel automatically attaches `Authorization: Bearer ${CRON_SECRET}` when `CRON_SECRET` is configured in Project Environment Variables. The route handler rejects any request without an exact constant-time match.

---

## 4. Supabase Setup & Migration Pipeline

1. **Database Migrations**:
   - All schema changes live in version-controlled `supabase/migrations/*.sql` files — **never edit Production tables manually via the Supabase Table Editor**.
   - CI runs `supabase db push` (or GitHub Actions workflow with `SUPABASE_ACCESS_TOKEN` + `SUPABASE_DB_PASSWORD`) first against Staging, runs integration tests, and then applies migrations to Production prior to deploying breaking Next.js code (expand-and-contract pattern for zero-downtime schema changes).
2. **Auth Configuration (Supabase Dashboard)**:
   - Configure Site URL (`https://<domain>`) and allowed Redirect URLs (`https://<domain>/auth/callback`, `https://<domain>/account/reset-password`).
   - Configure custom SMTP (Resend SMTP) so auth emails arrive reliably from your luxury domain without default Supabase rate limits.
   - Enable TOTP MFA for admin accounts.
3. **Storage & CORS**:
   - Provision `product-media`, `vto-assets`, and `vto-models` buckets via migration/CLI.
   - Verify `Access-Control-Allow-Origin` permits canvas loading of `vto-assets` and `vto-models` from your domain.
4. **Backups & Recovery**:
   - Enable Supabase daily automated backups and Point-in-Time Recovery (PITR) on Production (Pro plan recommended for live e-commerce).

---

## 5. PayMongo Configuration (Staging vs Production)

1. **Account Activation**: Complete PayMongo KYB/business verification for Philippine merchant settlement and confirm enabled channels (Visa/Mastercard, GCash, Maya, GrabPay, QR Ph, Direct Online Banking, BillEase).
2. **Webhook Registration**:
   - Register Staging webhook pointing to `https://<staging-domain>/api/webhooks/paymongo` using Test Mode.
   - Register Production webhook pointing to `https://<prod-domain>/api/webhooks/paymongo` using Live Mode.
   - Subscribe to events:
     - `checkout_session.payment.paid`
     - `payment.paid`
     - `payment.failed`
     - `payment.refunded`
     - `payment.refund.updated`
   - Store the generated `whsk_...` secret strictly in the corresponding Vercel environment (`PAYMONGO_WEBHOOK_SECRET`).
3. **Never Enable Test Signatures in Production**: Verify `PAYMONGO_MODE=live` in Vercel Production so `te` signatures are unconditionally rejected.

---

## 6. CI/CD Pipeline (GitHub Actions + Vercel)

Every Pull Request executes before merge:
1. `npm ci`
2. `npm run typecheck` (`tsc --noEmit`)
3. `npm run lint`
4. `npm run test:unit` (Vitest)
5. Ephemeral Supabase CLI boot (`supabase start`) → apply all migrations → `npm run test:integration` (RLS + atomic RPC concurrency checks)
6. `npm run build` (verifies zero client-bundle imports of `'server-only'` modules or secrets)
7. Vercel Preview deploy → Playwright E2E smoke suite against Preview URL.

Merging to `main` deploys Production after Staging UAT sign-off.

---

## 7. Observability, Monitoring & Rollback Plan

- **Error Tracking**: Sentry (`@sentry/nextjs`) with `beforeSend` scrubber stripping authorization headers, cookies, emails, phone numbers, and shipping addresses.
- **Structured Logging**: JSON logs with `orderNumber`, `checkoutSessionId`, `webhookEventId`, and latency metrics — zero PII or secrets.
- **Alerting Thresholds**:
  - Any `5xx` spike on `/api/webhooks/paymongo` or `/api/checkout/session`.
  - Any `orders.payment_status = 'requires_manual_refund'` event (triggers immediate ops alert).
  - Cron job failure on `/api/cron/release-reservations`.
- **Rollback Strategy**:
  - **Application Rollback**: Instant one-click promotion of the previous healthy deployment in Vercel Deployments (< 30 seconds).
  - **Database Rollback**: Follow expand-and-contract migrations so previous app versions stay compatible during deploys; for severe data incidents, restore via Supabase PITR to the pre-incident timestamp.

---

## 8. Production Go-Live Runbook

1. Verify all environment variables in Vercel Production (`PAYMONGO_MODE=live`, `sin1` region, `CRON_SECRET`, Upstash Redis, Resend verified domain).
2. Apply final production SQL migrations and bootstrap the initial `admin` user account + enable TOTP MFA.
3. Upload verified luxury catalog items, PHP pricing, PH shipping zones, and calibrated VTO assets/preset models.
4. Confirm custom domain SSL, HSTS, CSP headers, and DNS records (SPF/DKIM/DMARC for email).
5. Execute one live internal end-to-end verification order (`₱100.00` test SKU or lowest-price test item), verify:
   - PayMongo hosted checkout completes cleanly.
   - Live webhook arrives with verified `li` signature and inserts `webhook_events`.
   - Order transitions to `paid`, stock decrements atomically, confirmation email arrives.
   - Admin updates tracking, then issues refund and verifies status reconciliation.
6. Archive internal verification SKU and open storefront to customers.
