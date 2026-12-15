# JEWELRY STORE — PERMANENT DEVELOPMENT RULES

Authoritative repository rules for Luxury Jewelry E-Commerce (Philippines / PHP `₱` — Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui, Lucide React, Framer Motion, Supabase PostgreSQL/Auth/Storage, PayMongo, MediaPipe/WebRTC Virtual Try-On, Vercel).

## General & Reference Docs

- Read `docs/PROJECT_OVERVIEW.md` for design tokens, split-viewer UX, PHP/shipping/VAT behavior, and documented business assumptions.
- Read `docs/SYSTEM_ARCHITECTURE.md` before changing routes, folder layout, PayMongo flows, component boundaries, or cross-cutting state.
- Read `docs/DATABASE_DESIGN.md` for all database schema, ERD, atomic RPC, storage bucket, and RLS changes.
- Read `docs/SECURITY_PLAN.md` for auth, RBAC, Zod validation, upload protection, CSP, rate limiting, and RA 10173 privacy decisions.
- Read `docs/VIRTUAL_TRYON_PLAN.md` for all Virtual Try-On (`src/lib/vto/` and `src/components/tryon/`) work.
- Read `docs/DEVELOPMENT_ROADMAP.md` for phased development order and testing requirements.
- Read `docs/DEPLOYMENT_GUIDE.md` before changing `next.config.ts`, `vercel.json`, `src/lib/env.ts`, or deployment workflows.
- Inspect and read existing project files before modifying them; preserve working features and avoid unnecessary overwrites.

## Coding Standards

- Use TypeScript with `strict: true` and zero `any` (narrow `unknown` or parse with Zod); regenerate `src/types/database.types.ts` after every schema migration.
- Author Next.js App Router pages as Server Components by default; isolate `'use client'` strictly to interactive leaves (split-screen selection/zoom, cart drawer, filters, forms, VTO canvas).
- Build reusable, modular components with clear naming conventions; avoid duplicated code and unnecessary dependencies beyond the approved stack.
- Keep business logic outside presentation components: place Server Actions, queries, and Zod schemas under `src/features/<domain>/` and infrastructure clients under `src/lib/`.
- Validate 100% of external inputs (Server Actions, Route Handlers, URL search params, webhooks, env vars in `src/lib/env.ts`) using Zod.
- Provide explicit loading, empty, error, and success states for every asynchronous or user-interactive view.

## UI / UX

- Maintain the quiet-luxury ivory, champagne, and muted gold visual system (`--surface-ivory`, `--surface-champagne`, `--accent-gold`), consistent spacing/typography, and tabular numerals (`tabular-nums`) for all PHP (`₱`) prices via `src/lib/money.ts`.
- Use Lucide React icons consistently; avoid visual clutter and unnecessary animations (`prefers-reduced-motion`-aware transitions only).
- Prioritize responsive layouts across desktop, tablet, and mobile viewports.
- Preserve the approved two-panel split-screen product viewer (left: large preview, zoom, gallery, details, variant/CTA; right: scrollable filterable catalog updating the left stage on selection + quick add-to-cart).
- Ensure accessibility (semantic HTML, ARIA labels, contrast, focus management) and full keyboard navigation.

## Database and Security

- Use Supabase PostgreSQL with all schema changes exclusively in timestamped `supabase/migrations/*.sql` files.
- Enable default-deny RLS with explicit policies on every `public` table, guard `profiles.role` against non-`service_role` edits via trigger, and test RLS policies across `anon`, `customer`, and `admin` roles.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or other secrets to client bundles; guard server-only clients (`src/lib/supabase/admin.ts`, `src/lib/paymongo/*`) with `import 'server-only'`.
- Enforce server-side authentication via `await supabase.auth.getUser()` (never authorize from `getSession()`) and 4-layer admin protection (middleware, `/admin/layout.tsx`, `requireAdmin()` in every admin Server Action/Route Handler, and PostgreSQL `public.is_admin()`).
- Never trust client-provided prices, totals, or permissions; recompute PHP totals (`BIGINT` `_centavos` columns) from PostgreSQL and execute inventory/order transitions through transactional RPCs (`SELECT ... FOR UPDATE` in deterministic UUID order, executable by `service_role` only).
- Protect customer PII (RA 10173), enforce signed admin-only media uploads (strict `webp`/`png`/`jpeg` MIME allowlist, reject SVG, `<= 5MB`, UUID paths), apply rate limiting, and log all sensitive administrative mutations in `admin_audit_logs`.

## Payments (PayMongo)

- Integrate real PayMongo Hosted Checkout Sessions (`POST /v1/checkout_sessions`) using integer centavos and dynamic Philippine payment channel eligibility.
- Verify payment status strictly on the server via `/api/webhooks/paymongo` after validating `Paymongo-Signature` (`HMAC-SHA256` over `${t}.${rawBody}` via `crypto.timingSafeEqual`, mode-matched `li` vs `te`, `<= 300s` replay window) and checking `paid_centavos === orders.total_centavos`.
- Enforce webhook and checkout idempotency (`UNIQUE (event_id)` in `webhook_events`, `Idempotency-Key` on checkout creation).
- Never simulate real payment success, never fulfill orders from `/checkout/success` redirect query params, and never collect or store payment card credentials (PCI-DSS SAQ-A).

## Virtual Try-On

- Support earrings (`FaceLandmarker` + yaw occlusion), necklaces (`PoseLandmarker` + `FaceLandmarker`), rings (`HandLandmarker` + finger selection), and bracelets (`HandLandmarker` + optional `PoseLandmarker`), smoothed via One Euro Filter.
- Separate tracking, rendering, and product configuration cleanly inside the independent `src/lib/vto/` module (zero imports from commerce, Supabase, PayMongo, or Next.js routing) and lazy-load VTO UI with `next/dynamic(..., { ssr: false })`.
- Support model preview, customer photo upload, and live camera modes with manual X/Y/scale/rotation/lighting adjustments.
- Request camera permission explicitly on user action only, stop all `MediaStreamTrack`s on unmount/tab-hide, process customer photos securely in browser memory (strip EXIF on canvas redraw), and never store uploaded customer photos without explicit consent.
- Clearly identify preview capabilities and limitations; never present static overlays as live AI tracking.

## Development Workflow

- Follow `docs/DEVELOPMENT_ROADMAP.md` strictly, working on **one phase at a time**.
- Inspect existing files before editing; run relevant checks and tests (`typecheck`, `lint`, unit tests, RLS/RPC integration tests, and `next build`) after each significant change and fix all errors before proceeding.
- Never claim a feature works without testing and verifying it; always report modified files and completed features concisely.
- **Approval required before**: destructive database operations, production deployments, or any change involving live payment credentials.

## Completion Standard

- Every delivered feature must be functional, tested, responsive, accessible, and integrated with the existing architecture.
- Never replace required functionality with placeholders, mocks, or stubs without explicit user approval.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
