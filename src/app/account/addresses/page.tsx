import { requireAuth } from "@/features/auth/guards";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AccountAddressesPage() {
  const profile = await requireAuth("/account/addresses");
  const supabase = await createServerSupabaseClient();

  const { data: addresses } = await supabase
    .from("customer_addresses")
    .select("*")
    .eq("user_id", profile.id)
    .order("is_default", { ascending: false });

  const list = (addresses as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Saved Philippine Shipping Addresses
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Addresses saved here are scoped strictly to your authenticated profile
          via RLS.
        </p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-md border border-sand bg-alabaster p-8 text-center text-sm text-taupe sm:p-12 sm:text-base">
          No saved addresses yet. Your shipping details entered at checkout will
          appear here.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-6">
          {list.map((addr) => (
            <div
              key={String(addr.id)}
              className="rounded-md border border-sand bg-alabaster p-5 text-sm sm:p-6 sm:text-base"
            >
              <p className="font-semibold text-obsidian">
                {String(addr.label)} · {String(addr.recipient_name)}
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-taupe">
                {String(addr.street_line1)}, Brgy. {String(addr.barangay)},{" "}
                {String(addr.city_municipality)}, {String(addr.province)}{" "}
                {String(addr.postal_code)}
              </p>
              <p className="mt-1.5 text-sm text-taupe">{String(addr.phone)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
