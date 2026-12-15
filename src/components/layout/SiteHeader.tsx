import Link from "next/link";
import { Gem } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";

const FOUNDATION_NAV_ITEMS = [
  { label: "Foundation", href: "/#foundation" },
  { label: "Design System", href: "/#design-system" },
  { label: "Architecture", href: "/#architecture" },
] as const;

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-sand/80 bg-ivory/90 backdrop-blur-md">
      <div className="border-b border-sand/60 bg-champagne/70 py-1.5 text-center text-[11px] font-medium tracking-[0.22em] text-taupe uppercase">
        Fine Jewelry Atelier · Philippines (PHP ₱)
      </div>

      <Container className="relative flex h-16 items-center justify-between gap-4 sm:h-20">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
        >
          <span className="flex size-8 items-center justify-center rounded-full border border-gold/50 bg-champagne text-gold transition-colors group-hover:border-gold group-hover:bg-ivory">
            <Gem className="size-4" aria-hidden="true" />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-serif text-xl font-medium tracking-[0.14em] text-obsidian sm:text-2xl">
              AURELIA
            </span>
            <span className="text-[10px] tracking-[0.28em] text-taupe uppercase">
              Manila Atelier
            </span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-8 md:flex"
        >
          {FOUNDATION_NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="text-xs font-medium tracking-[0.18em] text-taupe uppercase transition-colors hover:text-obsidian focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <span className="hidden rounded-full border border-sand bg-alabaster px-3 py-1 text-xs font-medium tracking-wider text-obsidian sm:inline-flex">
            PH · ₱ PHP
          </span>
          <MobileNavMenu items={FOUNDATION_NAV_ITEMS} />
        </div>
      </Container>
    </header>
  );
}
