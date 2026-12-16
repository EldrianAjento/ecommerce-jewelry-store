import Link from "next/link";
import { requireAuth } from "@/features/auth/guards";
import { formatPhilippineDateTime } from "@/lib/datetime";
import { formatPhpFromCentavos } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AccountOrdersPage() {
  const profile = await requireAuth("/account/orders");
  const supabase = await createServerSupabaseClient();

  const { data: orders, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, total_centavos, courier_name, tracking_number, created_at"
    )
    .eq("user_id", profile.id)
    .order("created_at", { ascending: false });

  const list = (orders as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Order History
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Verified order history protected by Supabase Row Level Security. Click
          any order reference to inspect items or write a verified review.
        </p>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border border-burgundy/40 bg-burgundy/5 p-4 text-sm text-burgundy"
        >
          Unable to load your order history right now. Please refresh.
        </p>
      ) : list.length === 0 ? (
        <div className="rounded-md border border-sand bg-alabaster p-8 text-center text-sm text-taupe sm:p-12 sm:text-base">
          You have not placed any orders yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
          <table className="w-full min-w-[600px] text-left text-sm sm:text-base">
            <thead className="border-b border-sand bg-champagne/60 text-xs tracking-[0.14em] text-obsidian uppercase">
              <tr>
                <th className="px-4 py-3.5 sm:px-5 sm:py-4">Order</th>
                <th className="px-4 py-3.5 sm:px-5 sm:py-4">Status</th>
                <th className="px-4 py-3.5 sm:px-5 sm:py-4">Payment</th>
                <th className="px-4 py-3.5 sm:px-5 sm:py-4">Total (PHP)</th>
                <th className="px-4 py-3.5 sm:px-5 sm:py-4">Tracking</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/70">
              {list.map((order) => (
                <tr key={String(order.id)}>
                  <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                    <Link
                      href={`/account/orders/${String(order.id)}`}
                      className="font-mono text-xs font-semibold text-obsidian underline decoration-gold/60 underline-offset-4 transition-colors hover:text-gold-deep sm:text-sm"
                    >
                      {String(order.order_number)}
                    </Link>
                    {order.created_at ? (
                      <p className="mt-0.5 text-xs text-taupe">
                        {formatPhilippineDateTime(String(order.created_at), {
                          includeOffset: false,
                        })}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium text-obsidian uppercase sm:px-5 sm:py-4 sm:text-sm">
                    {String(order.status).replaceAll("_", " ")}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-taupe uppercase sm:px-5 sm:py-4 sm:text-sm">
                    {String(order.payment_status).replaceAll("_", " ")}
                  </td>
                  <td className="price-php px-4 py-3.5 font-semibold text-obsidian sm:px-5 sm:py-4">
                    {formatPhpFromCentavos(Number(order.total_centavos))}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-taupe sm:px-5 sm:py-4 sm:text-sm">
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
