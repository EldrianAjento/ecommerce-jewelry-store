import Link from "next/link";
import type { ReactNode } from "react";
import { Heart, LogOut, MapPin, Package, User } from "lucide-react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/features/auth/actions";
import { requireAuth } from "@/features/auth/guards";

export const dynamic = "force-dynamic";

const ACCOUNT_LINKS = [
  { href: "/account", label: "Overview", icon: User },
  { href: "/account/orders", label: "Order History", icon: Package },
  { href: "/account/addresses", label: "Addresses", icon: MapPin },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/account/profile", label: "Profile", icon: User },
] as const;

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await requireAuth("/account");

  return (
    <div className="bg-ivory py-8 sm:py-12">
      <Container>
        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-8">
          <aside className="space-y-4 rounded-md border border-sand bg-alabaster p-4 sm:p-6 lg:sticky lg:top-28 lg:self-start">
            <div className="flex items-center justify-between gap-3 border-b border-sand pb-3.5 lg:block">
              <div className="min-w-0">
                <p className="text-xs font-medium tracking-[0.18em] text-gold-deep uppercase">
                  KASÉRA Client Account
                </p>
                <p className="mt-1 truncate font-serif text-xl font-medium text-obsidian sm:text-2xl">
                  {profile.fullName || "KASÉRA Member"}
                </p>
                <p className="truncate text-xs text-taupe sm:text-sm">
                  {profile.email}
                </p>
              </div>

              <form action={logoutAction} className="shrink-0 lg:hidden">
                <Button
                  type="submit"
                  variant="outline"
                  size="sm"
                  className="border-sand bg-ivory text-obsidian hover:bg-champagne"
                >
                  <LogOut className="mr-1.5 size-3.5" aria-hidden="true" />
                  Sign Out
                </Button>
              </form>
            </div>

            <nav
              aria-label="Account navigation"
              className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
            >
              {ACCOUNT_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex shrink-0 items-center gap-2 rounded-full border border-sand bg-ivory px-3.5 py-2 text-xs font-medium text-obsidian transition-colors hover:border-gold hover:bg-champagne sm:text-sm lg:rounded-md lg:border-0 lg:bg-transparent lg:px-3 lg:py-2.5 lg:text-base"
                  >
                    <Icon className="size-4 text-gold-deep" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <form
              action={logoutAction}
              className="hidden border-t border-sand pt-4 lg:block"
            >
              <Button
                type="submit"
                variant="outline"
                className="h-10 w-full border-sand bg-ivory text-sm text-obsidian hover:bg-champagne"
              >
                <LogOut className="mr-2 size-4" aria-hidden="true" />
                Sign Out
              </Button>
            </form>
          </aside>

          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </div>
  );
}
