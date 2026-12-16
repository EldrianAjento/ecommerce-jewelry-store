import Link from "next/link";
import { MapPin, Package, Shield } from "lucide-react";
import { requireAuth } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AccountOverviewPage() {
  const profile = await requireAuth("/account");
  const supabase = await createServerSupabaseClient();

  const [{ count: orderCount }, { count: addressCount }] = await Promise.all([
    supabase
      .from("orders")
      .select("*", { count: "exact", head: true })
      .eq("user_id", profile.id),
    supabase
      .from("customer_addresses")
      .select("*", { count: "exact", head: true })
      .eq("user_id", profile.id),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Welcome, {profile.fullName || profile.email}
        </h1>
        <p className="mt-2 text-sm text-taupe sm:text-base">
          Manage your fine jewelry orders, Philippine delivery addresses, and
          account preferences.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
        <Link
          href="/account/orders"
          className="rounded-md border border-sand bg-alabaster p-5 transition-colors hover:border-gold sm:p-6"
        >
          <Package className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-3 text-xs tracking-[0.14em] text-taupe uppercase sm:text-sm">
            Orders Placed
          </p>
          <p className="price-php mt-1 font-serif text-3xl font-medium text-obsidian sm:text-4xl">
            {orderCount ?? 0}
          </p>
        </Link>

        <Link
          href="/account/addresses"
          className="rounded-md border border-sand bg-alabaster p-5 transition-colors hover:border-gold sm:p-6"
        >
          <MapPin className="size-5 text-gold-deep" aria-hidden="true" />
          <p className="mt-3 text-xs tracking-[0.14em] text-taupe uppercase sm:text-sm">
            Saved Addresses
          </p>
          <p className="price-php mt-1 font-serif text-3xl font-medium text-obsidian sm:text-4xl">
            {addressCount ?? 0}
          </p>
        </Link>
      </div>

      {profile.role === "admin" ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-gold/60 bg-champagne/50 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <Shield className="size-5 shrink-0 text-gold-deep" aria-hidden="true" />
            <div>
              <p className="text-base font-semibold text-obsidian">
                Administrator Role Active
              </p>
              <p className="text-xs text-taupe sm:text-sm">
                Access inventory, catalog management, orders, and PHP analytics.
              </p>
            </div>
          </div>
          <Link
            href="/admin"
            className="inline-flex h-10 items-center rounded-md bg-obsidian px-5 text-xs font-medium tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90 sm:h-11 sm:text-sm"
          >
            Open Admin
          </Link>
        </div>
      ) : null}
    </div>
  );
}
