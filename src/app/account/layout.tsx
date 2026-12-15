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
  { href: "/account/addresses", label: "Shipping Addresses", icon: MapPin },
  { href: "/wishlist", label: "Saved Wishlist", icon: Heart },
  { href: "/account/profile", label: "Profile Settings", icon: User },
] as const;

export default async function AccountLayout({
  children,
}: {
  children: ReactNode;
}) {
  const profile = await requireAuth("/account");

  return (
    <div className="bg-ivory py-10 sm:py-14">
      <Container>
        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-8">
          <aside className="space-y-5 rounded-md border border-sand bg-alabaster p-6 lg:self-start">
            <div className="border-b border-sand pb-4">
              <p className="text-[15.5px] font-medium tracking-[0.2em] text-gold-deep uppercase">
                Client Account
              </p>
              <p className="mt-1.5 font-serif text-[30px] font-medium text-obsidian">
                {profile.fullName || "Atelier Member"}
              </p>
              <p className="truncate text-[17.5px] text-taupe">{profile.email}</p>
            </div>

            <nav aria-label="Account navigation" className="space-y-1.5">
              {ACCOUNT_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 rounded-md px-3.5 py-2.5 text-[18px] font-medium text-obsidian transition-colors hover:bg-champagne"
                  >
                    <Icon className="size-4.5 text-gold-deep" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <form action={logoutAction} className="border-t border-sand pt-4">
              <Button
                type="submit"
                variant="outline"
                className="h-10 w-full border-sand bg-ivory text-[17.5px] text-obsidian hover:bg-champagne"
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
