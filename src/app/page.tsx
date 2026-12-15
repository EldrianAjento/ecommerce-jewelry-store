import {
  CheckCircle2,
  Clock,
  FolderTree,
  Layers,
  Lock,
  Palette,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { FadeInSection } from "@/components/layout/FadeInSection";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { formatPhpFromCentavos } from "@/lib/money";

const DESIGN_SWATCHES = [
  { name: "Primary Ivory", token: "--surface-ivory", hex: "#FAF8F4" },
  { name: "Secondary Champagne", token: "--surface-champagne", hex: "#F0E9DE" },
  { name: "Obsidian Ink", token: "--ink-obsidian", hex: "#24221F" },
  { name: "Accent Muted Gold", token: "--accent-gold", hex: "#B69A63" },
  { name: "Secondary Taupe", token: "--ink-taupe", hex: "#77736D" },
] as const;

const FOUNDATION_MODULES = [
  {
    icon: Layers,
    title: "Next.js App Router + React 19",
    detail:
      "Server Components by default, TypeScript strict mode, and Next.js 16 request proxy boundary.",
  },
  {
    icon: ShieldCheck,
    title: "Supabase SSR & Secret Isolation",
    detail:
      "Dedicated browser, server, request-proxy, and `server-only` admin clients backed by Zod env validation.",
  },
  {
    icon: Palette,
    title: "Quiet-Luxury Design System",
    detail:
      "Tailwind CSS v4 + shadcn/ui Radix primitives styled with ivory, champagne, muted gold, and tabular PHP numerals.",
  },
  {
    icon: FolderTree,
    title: "Modular Domain Architecture",
    detail:
      "Clean boundaries across `src/features/`, `src/components/`, `src/lib/supabase/`, `src/lib/paymongo/`, and `src/lib/vto/`.",
  },
] as const;

export default function HomePage() {
  const isSupabaseConfigured = isSupabaseClientEnvConfigured();
  const samplePrice = formatPhpFromCentavos(12850000);

  return (
    <div className="bg-ivory">
      <section id="foundation" className="border-b border-sand/80 py-16 sm:py-24">
        <Container>
          <FadeInSection className="mx-auto max-w-3xl text-center">
            <Badge
              variant="outline"
              className="mb-6 border-gold/60 bg-champagne/70 px-3.5 py-1 text-[11px] font-medium tracking-[0.22em] text-obsidian uppercase"
            >
              <Sparkles className="mr-1.5 size-3.5 text-gold" aria-hidden="true" />
              Phase 1 · Project Foundation Ready
            </Badge>

            <h1 className="font-display text-4xl font-medium leading-[1.08] text-obsidian sm:text-5xl lg:text-6xl">
              Minimalist Luxury Fine Jewelry Architecture
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-taupe sm:text-lg">
              Foundation initialized with Next.js App Router, TypeScript strict
              mode, Tailwind CSS v4, shadcn/ui, Lucide React, Framer Motion, Zod
              environment validation, and Supabase SSR clients.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Button
                asChild
                size="lg"
                className="bg-obsidian px-6 text-ivory hover:bg-obsidian/90"
              >
                <a href="#design-system">Inspect Design Tokens</a>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="border-gold/70 bg-alabaster px-6 text-obsidian hover:bg-champagne"
              >
                <a href="#architecture">View Foundation Status</a>
              </Button>
            </div>
          </FadeInSection>
        </Container>
      </section>

      <section id="design-system" className="border-b border-sand/80 py-14 sm:py-20">
        <Container>
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase">
                Design System Foundation
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-4xl">
                Ivory, Champagne & Muted Gold Tokens
              </h2>
            </div>
            <p className="text-sm text-taupe">
              Tabular PHP preview:{" "}
              <span className="price-php font-medium text-obsidian">
                {samplePrice}
              </span>
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {DESIGN_SWATCHES.map((swatch) => (
              <Card
                key={swatch.token}
                className="overflow-hidden border-sand bg-alabaster shadow-none"
              >
                <div
                  className="h-20 w-full border-b border-sand/80"
                  style={{ backgroundColor: swatch.hex }}
                  aria-hidden="true"
                />
                <CardHeader className="gap-1 p-4">
                  <CardTitle className="font-sans text-sm font-medium text-obsidian">
                    {swatch.name}
                  </CardTitle>
                  <CardDescription className="font-mono text-xs text-taupe">
                    {swatch.hex}
                  </CardDescription>
                </CardHeader>
              </Card>
            ))}
          </div>
        </Container>
      </section>

      <section id="architecture" className="py-14 sm:py-20">
        <Container>
          <div className="mb-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase">
                Infrastructure Readiness
              </p>
              <h2 className="mt-2 font-display text-3xl font-medium text-obsidian sm:text-4xl">
                Verified Phase 1 Modules
              </h2>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-sand bg-alabaster px-4 py-2 text-xs font-medium">
              {isSupabaseConfigured ? (
                <>
                  <CheckCircle2
                    className="size-4 text-emerald"
                    aria-hidden="true"
                  />
                  <span className="text-obsidian">
                    Supabase Public Env Configured
                  </span>
                </>
              ) : (
                <>
                  <Clock className="size-4 text-amber" aria-hidden="true" />
                  <span className="text-taupe">
                    Awaiting <code className="font-mono text-obsidian">.env.local</code> Supabase Keys
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {FOUNDATION_MODULES.map((item) => {
              const Icon = item.icon;
              return (
                <Card
                  key={item.title}
                  className="border-sand bg-alabaster shadow-none transition-colors hover:border-gold/60"
                >
                  <CardHeader className="flex flex-row items-start gap-4 space-y-0">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-gold/40 bg-champagne text-gold-deep">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="space-y-1.5">
                      <CardTitle className="font-serif text-xl font-medium text-obsidian">
                        {item.title}
                      </CardTitle>
                      <CardDescription className="text-sm leading-relaxed text-taupe">
                        {item.detail}
                      </CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              );
            })}
          </div>

          <Separator className="my-10 bg-sand" />

          <Card className="border-sand bg-champagne/55 shadow-none">
            <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <Lock
                  className="mt-0.5 size-5 shrink-0 text-gold-deep"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-obsidian">
                    Strict Security Posture Active
                  </p>
                  <p className="mt-1 text-sm text-taupe">
                    CSP, HSTS (production), Permissions-Policy, fail-closed
                    protected route proxy, and server-only service-role
                    isolation are enforced without placeholder auth or payment
                    stubs.
                  </p>
                </div>
              </div>
              <Badge
                variant="secondary"
                className="shrink-0 border border-gold/40 bg-alabaster text-obsidian"
              >
                Next: Phase 2 DB & RLS
              </Badge>
            </CardContent>
          </Card>
        </Container>
      </section>
    </div>
  );
}
