import { requireAuth } from "@/features/auth/guards";
import { formatPhpFromCentavos } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AccountOrdersPage() {
  const profile = await requireAuth("/account/orders");
  const supabase = await createServerSupabaseClient();

  const { data: orders } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, total_centavos, courier_name, tracking_number, created_at"
    )
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  const list = (orders as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Order History
        </h1>
        <p className="mt-2 text-[19px] text-taupe">
          Verified order history protected by Supabase Row Level Security.
        </p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-md border border-sand bg-alabaster p-12 text-center text-[19px] text-taupe">
          You have not placed any orders yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
          <table className="w-full min-w-[640px] text-left text-[18.5px]">
            <thead className="border-b border-sand bg-champagne/60 text-[16px] tracking-[0.14em] text-obsidian uppercase">
              <tr>
                <th className="px-5 py-4">Order</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Payment</th>
                <th className="px-5 py-4">Total (PHP)</th>
                <th className="px-5 py-4">Tracking</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/70">
              {list.map((order) => (
                <tr key={String(order.id)}>
                  <td className="px-5 py-4 font-mono text-[17.5px] font-semibold text-obsidian">
                    {String(order.order_number)}
                  </td>
                  <td className="px-5 py-4 text-[17px] font-medium text-obsidian uppercase">
                    {String(order.status).replace("_", " ")}
                  </td>
                  <td className="px-5 py-4 text-[17px] text-taupe uppercase">
                    {String(order.payment_status)}
                  </td>
                  <td className="price-php px-5 py-4 font-semibold text-obsidian">
                    {formatPhpFromCentavos(Number(order.total_centavos))}
                  </td>
                  <td className="px-5 py-4 text-[17.5px] text-taupe">
                    {order.tracking_number
                      ? `${String(order.courier_name ?? "Courier")}: ${String(order.tracking_number)}`
                      : "Pending dispatch"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
