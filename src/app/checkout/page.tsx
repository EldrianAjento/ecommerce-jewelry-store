import { CheckoutClientView } from "@/components/cart/CheckoutClientView";
import { Container } from "@/components/layout/Container";
import {
  mapCustomerAddressRow,
  type SavedCustomerAddress,
} from "@/features/account/types";
import { getCurrentProfile } from "@/features/auth/guards";
import { getShippingZones } from "@/features/catalog/queries";
import { isSupabaseClientEnvConfigured } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Secure Checkout",
  description:
    "Complete your Philippine fine jewelry purchase securely via PayMongo Hosted Checkout.",
};

export default async function CheckoutPage() {
  const [shippingZones, profile] = await Promise.all([
    getShippingZones(),
    getCurrentProfile(),
  ]);

  let savedAddresses: SavedCustomerAddress[] = [];
  if (profile && isSupabaseClientEnvConfigured()) {
    try {
      const supabase = await createServerSupabaseClient();
      const { data, error } = await supabase
        .from("customer_addresses")
        .select("*")
        .eq("user_id", profile.id)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false });

      if (!error && Array.isArray(data)) {
        savedAddresses = (data as unknown as Array<Record<string, unknown>>).map(
          mapCustomerAddressRow
        );
      }
    } catch {
      savedAddresses = [];
    }
  }

  return (
    <div className="overflow-x-clip bg-ivory py-8 sm:py-12 lg:py-14">
      <Container className="max-w-[1440px]">
        <div className="mb-6 space-y-2 sm:mb-9">
          <p className="text-xs font-medium tracking-[0.22em] text-gold-deep uppercase sm:text-sm">
            PayMongo Encrypted Checkout
          </p>
          <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
            Checkout
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-taupe sm:text-base">
            Insured nationwide Philippine delivery with server-verified PHP
            pricing and zero payment card storage.
          </p>
        </div>

        <CheckoutClientView
          shippingZones={shippingZones}
          defaultEmail={profile?.email ?? ""}
          defaultName={profile?.fullName ?? ""}
          defaultPhone={profile?.phone ?? ""}
          savedAddresses={savedAddresses}
        />
      </Container>
    </div>
  );
}
