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
  const isAuthenticated = Boolean(profile);
  const isAdmin = profile?.role === "admin";

  return (
    <header className="sticky top-0 z-50 border-b border-sand/80 bg-ivory/95 backdrop-blur-md">
      <Container className="relative flex h-16 items-center justify-between gap-2 sm:h-[76px] sm:gap-3 lg:h-[86px] xl:gap-4 2xl:gap-6">
        <div className="flex min-w-0 shrink-0 items-center gap-1.5 min-[375px]:gap-2.5 sm:gap-3.5">
          <MobileNavMenu
            items={PRIMARY_NAV_ITEMS}
            isAuthenticated={isAuthenticated}
            isAdmin={isAdmin}
          />
          <Link
            href="/"
            className="group inline-flex min-w-0 items-center gap-2 rounded-sm py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:gap-3"
          >
            <span className="hidden size-9 shrink-0 items-center justify-center rounded-full border border-gold/60 bg-champagne text-gold-deep transition-colors group-hover:border-gold group-hover:bg-ivory min-[375px]:flex sm:size-11">
              <Gem className="size-4.5 sm:size-5.5" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-none">
              <span className="font-serif text-[20px] font-medium tracking-[0.14em] text-obsidian min-[375px]:text-[22px] sm:text-[28px] lg:text-[34px]">
                KASÉRA
              </span>
              <span className="mt-0.5 text-[9.5px] tracking-[0.22em] text-taupe uppercase sm:mt-1 sm:text-[11px] lg:text-[12.5px]">
                Fine Jewelry
              </span>
            </span>
          </Link>
        </div>

        <nav
          aria-label="Primary navigation"
          className="hidden min-w-0 flex-1 items-center justify-center gap-2.5 whitespace-nowrap xl:flex min-[1366px]:gap-3.5 min-[1440px]:gap-5 2xl:gap-7"
        >
          {PRIMARY_NAV_ITEMS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex items-center gap-1 rounded-sm px-1 py-2 text-[12px] font-medium tracking-[0.06em] text-obsidian/85 uppercase transition-colors hover:text-obsidian focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold min-[1366px]:px-1.5 min-[1366px]:text-[12.5px] min-[1440px]:text-[13.5px] 2xl:px-2 2xl:text-[14.5px]"
            >
              {item.href === "/try-on" ? (
                <Sparkles
                  className="size-3.5 shrink-0 text-gold-deep"
                  aria-hidden="true"
                />
              ) : null}
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="shrink-0">
          <HeaderActions
            isAuthenticated={isAuthenticated}
            isAdmin={isAdmin}
          />
        </div>
      </Container>
    </header>
  );
}
