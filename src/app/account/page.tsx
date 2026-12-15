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
    <div className="space-y-7">
      <div>
        <h1 className="font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Welcome, {profile.fullName || profile.email}
        </h1>
        <p className="mt-2 text-[19px] text-taupe">
          Manage your fine jewelry orders, Philippine delivery addresses, and
          account preferences.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:gap-6">
        <Link
          href="/account/orders"
          className="rounded-md border border-sand bg-alabaster p-6 transition-colors hover:border-gold sm:p-7"
        >
          <Package className="size-5.5 text-gold-deep" aria-hidden="true" />
          <p className="mt-3.5 text-[16.5px] tracking-[0.14em] text-taupe uppercase">
            Orders Placed
          </p>
          <p className="price-php mt-1.5 font-serif text-[46px] font-medium text-obsidian">
            {orderCount ?? 0}
          </p>
        </Link>

        <Link
          href="/account/addresses"
          className="rounded-md border border-sand bg-alabaster p-6 transition-colors hover:border-gold sm:p-7"
        >
          <MapPin className="size-5.5 text-gold-deep" aria-hidden="true" />
          <p className="mt-3.5 text-[16.5px] tracking-[0.14em] text-taupe uppercase">
            Saved Addresses
          </p>
          <p className="price-php mt-1.5 font-serif text-[46px] font-medium text-obsidian">
            {addressCount ?? 0}
          </p>
        </Link>
      </div>

      {profile.role === "admin" ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-gold/60 bg-champagne/50 p-6">
          <div className="flex items-center gap-3.5">
            <Shield className="size-5.5 shrink-0 text-gold-deep" aria-hidden="true" />
            <div>
              <p className="text-[19px] font-semibold text-obsidian">
                Administrator Role Active
              </p>
              <p className="text-[17.5px] text-taupe">
                Access inventory, catalog management, orders, and PHP analytics.
              </p>
            </div>
          </div>
          <Link
            href="/admin"
            className="inline-flex h-11 items-center rounded-md bg-obsidian px-5 text-[17px] font-medium tracking-[0.14em] text-ivory uppercase hover:bg-obsidian/90"
          >
            Open Admin
          </Link>
        </div>
      ) : null}
    </div>
  );
}
