import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateOrderStatusAction } from "@/features/admin/actions";
import { formatPhilippineDateTime } from "@/lib/datetime";
import { formatPhpFromCentavos } from "@/lib/money";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function AdminOrdersPage() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase
    .from("orders")
    .select(
      "id, order_number, status, payment_status, total_centavos, courier_name, tracking_number, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(50);

  const orders = (data as unknown as Array<Record<string, unknown>>) ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-fluid-h1 font-medium text-obsidian">
          Order Fulfillment &amp; Shipping
        </h1>
        <p className="mt-1.5 text-sm text-taupe sm:text-base">
          Update order stages and courier tracking numbers; PayMongo payment
          confirmation stays webhook-authoritative.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[700px] text-left text-sm sm:text-base">
          <thead className="border-b border-sand bg-champagne/60 text-xs tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Order</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Payment</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Total (PHP)</th>
              <th className="px-4 py-3.5 sm:px-5 sm:py-4">Fulfillment Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {orders.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-5 py-10 text-center text-sm text-taupe sm:text-base"
                >
                  No orders found yet.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={String(order.id)}>
                  <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                    <p className="font-mono text-xs font-semibold text-obsidian sm:text-sm">
                      {String(order.order_number)}
                    </p>
                    {order.created_at ? (
                      <p className="mt-0.5 text-xs text-taupe">
                        {formatPhilippineDateTime(String(order.created_at), {
                          includeOffset: false,
                        })}
                      </p>
                    ) : null}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-taupe uppercase sm:px-5 sm:py-4 sm:text-sm">
                    {String(order.payment_status)}
                  </td>
                  <td className="price-php px-4 py-3.5 font-semibold text-obsidian sm:px-5 sm:py-4">
                    {formatPhpFromCentavos(Number(order.total_centavos))}
                  </td>
                  <td className="px-4 py-3.5 sm:px-5 sm:py-4">
                    <form
                      action={updateOrderStatusAction}
                      className="flex flex-wrap items-center gap-2"
                    >
                      <input type="hidden" name="orderId" value={String(order.id)} />
                      <select
                        name="status"
                        defaultValue={String(order.status)}
                        className="h-9 rounded-md border border-sand bg-ivory px-2.5 text-xs text-obsidian sm:h-10 sm:text-sm"
                      >
                        <option value="pending_payment">Pending Payment</option>
                        <option value="paid">Paid</option>
                        <option value="processing">Processing</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                        <option value="refunded">Refunded</option>
                      </select>
                      <Input
                        name="courierName"
                        defaultValue={String(order.courier_name ?? "")}
                        placeholder="Courier (LBC/Lalamove)"
                        className="h-9 w-36 border-sand bg-ivory text-xs sm:h-10 sm:w-40 sm:text-sm"
                      />
                      <Input
                        name="trackingNumber"
                        defaultValue={String(order.tracking_number ?? "")}
                        placeholder="Tracking #"
                        className="h-9 w-36 border-sand bg-ivory text-xs sm:h-10 sm:w-40 sm:text-sm"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        className="h-9 bg-obsidian px-3.5 text-ivory sm:h-10"
                      >
                        Save
                      </Button>
                    </form>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
