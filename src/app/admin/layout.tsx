import Link from "next/link";
import type { ReactNode } from "react";
import {
  BarChart3,
  Boxes,
  Gem,
  LayoutDashboard,
  Package,
  Shield,
  Users,
} from "lucide-react";
import { Container } from "@/components/layout/Container";
import { requireAdmin } from "@/features/auth/guards";

export const dynamic = "force-dynamic";

const ADMIN_NAV = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Products", icon: Gem },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/orders", label: "Orders", icon: Package },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
] as const;

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requireAdmin();

  return (
    <div className="bg-ivory py-8 sm:py-12">
      <Container>
        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-8">
          <aside className="space-y-4 rounded-md border border-sand bg-champagne/60 p-4 sm:p-6 lg:sticky lg:top-28 lg:self-start">
            <div className="flex items-center gap-3 border-b border-sand pb-3.5">
              <Shield
                className="size-5 shrink-0 text-gold-deep"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold tracking-[0.18em] text-obsidian uppercase">
                  KASÉRA Admin Console
                </p>
                <p className="truncate text-xs text-taupe sm:text-sm">
                  {admin.email}
                </p>
              </div>
            </div>

            <nav
              aria-label="Admin navigation"
              className="no-scrollbar flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
            >
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex shrink-0 items-center gap-2 rounded-full border border-sand bg-ivory px-3.5 py-2 text-xs font-medium text-obsidian transition-colors hover:border-gold hover:bg-alabaster sm:text-sm lg:rounded-md lg:border-0 lg:bg-transparent lg:px-3 lg:py-2.5 lg:text-base lg:hover:bg-ivory"
                  >
                    <Icon className="size-4 text-gold-deep" aria-hidden="true" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>

          <div className="min-w-0">{children}</div>
        </div>
      </Container>
    </div>
  );
}
