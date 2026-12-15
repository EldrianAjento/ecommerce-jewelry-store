import { ShieldCheck, Sparkles } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Separator } from "@/components/ui/separator";

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-sand bg-champagne/65 text-obsidian">
      <Container className="py-12 sm:py-16">
        <div className="grid gap-10 md:grid-cols-3">
          <div className="space-y-3">
            <p className="font-serif text-2xl font-medium tracking-[0.12em] text-obsidian">
              AURELIA ATELIER
            </p>
            <p className="max-w-xs text-sm leading-relaxed text-taupe">
              Quiet-luxury fine jewelry platform engineered for the Philippines
              with atomic inventory protection, PayMongo checkout, and
              privacy-first Virtual Try-On.
            </p>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-[0.2em] text-obsidian uppercase">
              Market & Standards
            </p>
            <ul className="space-y-2 text-sm text-taupe">
              <li className="flex items-center gap-2">
                <Sparkles className="size-4 text-gold" aria-hidden="true" />
                <span>Philippine Peso (PHP ₱) · Integer Centavos Accounting</span>
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-gold" aria-hidden="true" />
                <span>Supabase RLS · PCI-DSS SAQ-A · RA 10173 Privacy</span>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-[0.2em] text-obsidian uppercase">
              Current Build Stage
            </p>
            <p className="text-sm leading-relaxed text-taupe">
              Phase 1 — Project Foundation and Setup. Database migrations,
              storefront catalog, split-screen viewer, PayMongo checkout, and
              Virtual Try-On follow sequentially per roadmap approval.
            </p>
          </div>
        </div>

        <Separator className="my-8 bg-sand" />

        <div className="flex flex-col items-start justify-between gap-3 text-xs text-taupe sm:flex-row sm:items-center">
          <p>© {year} Aurelia Atelier Philippines. All rights reserved.</p>
          <p className="tracking-wider uppercase">
            Ivory · Champagne · Muted Gold
          </p>
        </div>
      </Container>
    </footer>
  );
}
