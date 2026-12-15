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
    <div className="bg-ivory py-10 sm:py-14">
      <Container>
        <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)] xl:gap-8">
          <aside className="space-y-5 rounded-md border border-sand bg-champagne/60 p-6 lg:self-start">
            <div className="flex items-center gap-3 border-b border-sand pb-4">
              <Shield className="size-5.5 shrink-0 text-gold-deep" aria-hidden="true" />
              <div className="min-w-0">
                <p className="text-[16px] font-semibold tracking-[0.18em] text-obsidian uppercase">
                  Admin Console
                </p>
                <p className="truncate text-[17.5px] text-taupe">{admin.email}</p>
              </div>
            </div>

            <nav aria-label="Admin navigation" className="space-y-1.5">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-3 rounded-md px-3.5 py-2.5 text-[18px] font-medium text-obsidian transition-colors hover:bg-ivory"
                  >
                    <Icon className="size-4.5 text-gold-deep" aria-hidden="true" />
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
