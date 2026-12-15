import Link from "next/link";
import { Gem, Sparkles } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { HeaderActions } from "@/components/layout/HeaderActions";
import { MobileNavMenu } from "@/components/layout/MobileNavMenu";
import { getCurrentProfile } from "@/features/auth/guards";

const PRIMARY_NAV_ITEMS = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "Split Viewer", href: "/viewer" },
  { label: "Collections", href: "/collections" },
  { label: "Categories", href: "/categories" },
  { label: "Best Sellers", href: "/best-sellers" },
  { label: "Virtual Try-On", href: "/try-on" },
] as const;

export async function SiteHeader() {
  const profile = await getCurrentProfile();

  return (
    <header className="sticky top-0 z-50 border-b border-sand/80 bg-ivory/95 backdrop-blur-md">
      <Container className="relative flex h-[86px] items-center justify-between gap-4 lg:h-[96px] lg:gap-8">
        <div className="flex shrink-0 items-center gap-3 sm:gap-4">
          <MobileNavMenu items={PRIMARY_NAV_ITEMS} />
          <Link
            href="/"
            className="group inline-flex items-center gap-3.5 rounded-sm py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-gold/60 bg-champagne text-gold-deep transition-colors group-hover:border-gold group-hover:bg-ivory sm:size-12">
              <Gem className="size-6" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-serif text-[30px] font-medium tracking-[0.14em] text-obsidian sm:text-[36px]">
                AURELIA
              </span>
              <span className="mt-1 text-[12px] tracking-[0.22em] text-taupe uppercase sm:text-[13.5px]">
                Manila Atelier
              </span>
            </span>
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden flex-1 items-center justify-center gap-4 whitespace-nowrap xl:flex min-[1440px]:gap-7 2xl:gap-10"
        >
          {PRIMARY_NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex items-center gap-1.5 rounded-sm px-2 py-2.5 text-[15px] font-medium tracking-[0.07em] text-obsidian/85 uppercase transition-colors hover:text-obsidian focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold min-[1440px]:text-[16.5px] min-[1440px]:tracking-[0.08em] 2xl:text-[18px]"
            >
              {item.href === "/try-on" ? (
                <Sparkles className="size-4.5 shrink-0 text-gold-deep" aria-hidden="true" />
              ) : null}
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="shrink-0">
          <HeaderActions
            isAuthenticated={Boolean(profile)}
            isAdmin={profile?.role === "admin"}
          />
        </div>
      </Container>
    </header>
  );
}
