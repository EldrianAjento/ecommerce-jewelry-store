import { AlertCircle } from "lucide-react";
import { AddressManager } from "@/components/account/AddressManager";
import { mapCustomerAddressRow } from "@/features/account/types";
import { requireAuth } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Saved Addresses",
};

export default async function AccountAddressesPage() {
  const profile = await requireAuth("/account/addresses");
  const supabase = await createServerSupabaseClient();

  const { data: addresses, error } = await supabase
    .from("customer_addresses")
    .select("*")
    .eq("user_id", profile.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
            Saved Philippine Shipping Addresses
          </h1>
        </div>
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-md border border-burgundy/40 bg-burgundy/5 p-5 text-sm text-burgundy sm:text-base"
        >
          <AlertCircle className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          <span>
            Unable to load your saved shipping addresses right now. Please
            refresh the page or try again shortly.
          </span>
        </div>
      </div>
    );
  }

  const rows = (addresses as unknown as Array<Record<string, unknown>>) ?? [];
  const mapped = rows.map(mapCustomerAddressRow);

  return (
    <AddressManager
      addresses={mapped}
      defaultRecipientName={profile.fullName}
      defaultPhone={profile.phone ?? ""}
    />
  );
}
