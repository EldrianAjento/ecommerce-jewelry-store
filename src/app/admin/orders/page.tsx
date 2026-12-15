import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateOrderStatusAction } from "@/features/admin/actions";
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
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[46px] leading-[1.12] font-medium text-obsidian sm:text-[52px]">
          Order Fulfillment &amp; Shipping
        </h1>
        <p className="mt-2 text-[19px] text-taupe">
          Update order stages and courier tracking numbers; PayMongo payment confirmation stays webhook-authoritative.
        </p>
      </div>

      <div className="overflow-x-auto rounded-md border border-sand bg-alabaster">
        <table className="w-full min-w-[780px] text-left text-[18px]">
          <thead className="border-b border-sand bg-champagne/60 text-[16px] tracking-[0.14em] text-obsidian uppercase">
            <tr>
              <th className="px-5 py-4">Order</th>
              <th className="px-5 py-4">Payment</th>
              <th className="px-5 py-4">Total (PHP)</th>
              <th className="px-5 py-4">Fulfillment Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-[19px] text-taupe">
                  No orders found yet.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={String(order.id)}>
                  <td className="px-5 py-4 font-mono text-[17.5px] font-semibold text-obsidian">
                    {String(order.order_number)}
                  </td>
                  <td className="px-5 py-4 text-[17px] text-taupe uppercase">
                    {String(order.payment_status)}
                  </td>
                  <td className="price-php px-5 py-4 font-semibold text-obsidian">
                    {formatPhpFromCentavos(Number(order.total_centavos))}
                  </td>
                  <td className="px-5 py-4">
                    <form
                      action={updateOrderStatusAction}
                      className="flex flex-wrap items-center gap-2.5"
                    >
                      <input type="hidden" name="orderId" value={String(order.id)} />
                      <select
                        name="status"
                        defaultValue={String(order.status)}
                        className="h-10 rounded-md border border-sand bg-ivory px-3 text-[17.5px] text-obsidian"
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
                        className="h-10 w-44 border-sand bg-ivory text-[17.5px] md:text-[17.5px]"
                      />
                      <Input
                        name="trackingNumber"
                        defaultValue={String(order.tracking_number ?? "")}
                        placeholder="Tracking #"
                        className="h-10 w-44 border-sand bg-ivory text-[17.5px] md:text-[17.5px]"
                      />
                      <Button type="submit" size="sm" className="h-10 bg-obsidian px-4 text-ivory">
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
