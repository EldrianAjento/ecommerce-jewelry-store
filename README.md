# Luxury Jewelry E-Commerce (Philippines / PHP `₱`)

Minimalist luxury fine jewelry e-commerce platform built for the Philippines market using **Next.js App Router**, **React**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui**, **Lucide React**, **Framer Motion**, **Supabase** (PostgreSQL, Auth, Storage), **PayMongo**, and **MediaPipe/WebRTC Virtual Try-On**.

---

## Tech Stack (Phase 1 Foundation)

- **Framework**: Next.js 16 (App Router, Server Components by default, `src/proxy.ts`)
- **Language**: TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Styling & UI**: Tailwind CSS v4, shadcn/ui (Radix primitives), Lucide React, Framer Motion
- **Typography**: `Cormorant Garamond` (editorial serif headings) & `Plus Jakarta Sans` (body sans + tabular PHP numerals)
- **Backend / Auth**: `@supabase/supabase-js` + `@supabase/ssr` (pinned exact versions)
- **Validation**: Zod (`src/lib/env.ts`, `src/lib/env.server.ts`)

---

## Prerequisites

- **Node.js** `>= 20.9` (verified on Node `24.14.0`)
- **npm** `>= 10`
- **Git**
- A **Supabase** project (or local Supabase CLI + Docker for local database development)

---

## Local Setup & Installation

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` and populate your Supabase project credentials:

   ```bash
   cp .env.example .env.local
   ```

   Required variables to connect Supabase:
   - `NEXT_PUBLIC_APP_URL` (`http://localhost:3000` locally)
   - `NEXT_PUBLIC_SUPABASE_URL` (from Supabase Project Settings → API)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable/anon key)
   - `SUPABASE_SERVICE_ROLE_KEY` *(server-only; required once atomic RPCs and webhooks are added in later phases)*

   > **Security Warning**: Never commit `.env.local`, never place secret keys inside `NEXT_PUBLIC_*` variables, and never expose `SUPABASE_SERVICE_ROLE_KEY` to browser code.

3. **Start the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000) in your browser. Health check endpoint is available at `/api/health`.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start local Next.js development server |
| `npm run build` | Create production Next.js build |
| `npm run start` | Serve production build locally |
| `npm run lint` | Run ESLint across the repository |
| `npm run typecheck` | Run TypeScript strict type checking (`tsc --noEmit`) |

---

## Project Structure

```text
├── AGENTS.md                  # Permanent development & security rules
├── docs/                      # Architecture, DB, Security, VTO, Roadmap, Deployment plans
├── public/images/             # Static public image assets
├── supabase/migrations/       # Timestamped PostgreSQL migrations (Phase 2+)
└── src/
    ├── proxy.ts               # Next.js 16 request proxy (Supabase SSR session refresh + route guard)
    ├── app/                   # App Router pages, layout, globals.css, API routes
    ├── components/
    │   ├── ui/                # shadcn/ui Radix primitives
    │   ├── layout/            # Header, mobile nav, footer, container, Framer Motion config
    │   └── catalog|viewer|product|cart|tryon|admin/
    ├── features/              # Domain Server Actions, queries, and Zod schemas
    ├── lib/
    │   ├── env.ts             # Zod client environment validation
    │   ├── env.server.ts      # Server-only Zod secret validation (`import "server-only"`)
    │   ├── money.ts           # Integer centavos <-> PHP (₱) & VAT utilities
    │   ├── utils.ts           # shadcn/ui `cn` helper
    │   ├── supabase/          # client.ts, server.ts, admin.ts (`server-only`), session.ts
    │   ├── paymongo/          # PayMongo integration modules (Phase 5)
    │   └── vto/               # Independent Virtual Try-On engine (Phase 6)
    └── types/
        └── database.types.ts  # Generated Supabase PostgreSQL TypeScript types
```

---

## Planning Documentation

- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [System Architecture](docs/SYSTEM_ARCHITECTURE.md)
- [Database Design & RLS](docs/DATABASE_DESIGN.md)
- [Security Plan](docs/SECURITY_PLAN.md)
- [Virtual Try-On Plan](docs/VIRTUAL_TRYON_PLAN.md)
- [Development Roadmap & Testing Strategy](docs/DEVELOPMENT_ROADMAP.md)
- [Deployment Guide & Environment Variables](docs/DEPLOYMENT_GUIDE.md)
